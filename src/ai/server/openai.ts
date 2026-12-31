import { SYSTEM_PROMPT, buildContextPrompt } from "../prompt";
import { readLines } from "../stream";
import { getToolSpecs } from "../tools";
import type { ChatEvent, ChatMessage, ChatRequest, ToolCall } from "../types";
import type { AIConfig } from "./config";
import { ProviderError, codeFromStatus } from "./provider";

/*
 * API Chat Completions, parlée directement en HTTP : elle est aussi exposée par la plupart
 * des passerelles et serveurs compatibles (via AI_BASE_URL), sans dépendance supplémentaire.
 */

const BASE_URLS = { openai: "https://api.openai.com/v1", gemini: "https://generativelanguage.googleapis.com/v1beta/openai", anthropic: undefined };

/** L'offre gratuite de Gemini compte les demandes par minute : une courte attente suffit souvent. */
const MAX_WAIT_SECONDS = 20;

function wait(seconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, seconds * 1000);
    if (signal.aborted) stop();
    else signal.addEventListener("abort", stop, { once: true });
  });
}

/** Attente annoncée, en secondes : en-tête standard, ou corps de l'erreur chez Gemini. Inutile d'attendre un quota du jour. */
function retryDelay(response: Response, body: string): number {
  if (/PerDay/i.test(body)) return Infinity;
  const announced = response.headers.get("retry-after") ?? /"retryDelay":\s*"([\d.]+)s"/.exec(body)?.[1];
  return Number(announced ?? NaN);
}

/** Envoie une demande. Quand le fournisseur annonce une attente courte, réessaie une seule fois. */
export async function postCompletion(
  config: AIConfig,
  body: Record<string, unknown>,
  signal: AbortSignal,
  maxWait = MAX_WAIT_SECONDS,
): Promise<Response> {
  const send = () =>
    fetch(`${(config.baseURL ?? BASE_URLS[config.provider] ?? "").replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
      body: JSON.stringify(body),
    });
  let response: Response;
  try {
    response = await send();
    if (response.status === 429) {
      const detail = await response.text();
      const delay = retryDelay(response, detail);
      if (!(delay <= maxWait)) throw new ProviderError("rate_limited", detail.slice(0, 500));
      await wait(delay, signal);
      response = await send();
    }
  } catch (error) {
    if (signal.aborted || error instanceof ProviderError) throw error;
    throw new ProviderError("overloaded", String(error));
  }
  if (!response.ok || !response.body) {
    const detail = (await response.text().catch(() => "")).slice(0, 500);
    // Gemini signale une clé refusée par une erreur 400.
    throw new ProviderError(/valid API key|API_KEY_INVALID/i.test(detail) ? "auth" : codeFromStatus(response.status), detail);
  }
  return response;
}

function toOpenAIMessages(message: ChatMessage): Record<string, unknown>[] {
  switch (message.role) {
    case "user":
      return [{ role: "user", content: message.text }];
    case "assistant":
      return [
        {
          role: "assistant",
          content: message.text || null,
          ...(message.toolCalls?.length && {
            tool_calls: message.toolCalls.map((call) => ({
              id: call.id,
              type: "function",
              function: { name: call.name, arguments: JSON.stringify(call.input) },
              // Signature de Gemini : sans elle, il refuse la suite de l'échange.
              ...message.providerState?.find((state) => state.id === call.id)?.extra as object | undefined,
            })),
          }),
        },
      ];
    case "tool":
      return message.results.map((r) => ({ role: "tool", tool_call_id: r.id, content: r.content }));
  }
}

interface Chunk {
  error?: { message?: string };
  choices?: {
    finish_reason?: string | null;
    delta?: {
      content?: string | null;
      refusal?: string | null;
      tool_calls?: { index?: number; id?: string; extra_content?: unknown; function?: { name?: string; arguments?: string } }[];
    };
  }[];
}

function parseArguments(raw: string): unknown {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    // Arguments illisibles : la validation locale les refusera et le modèle pourra se corriger.
    return raw;
  }
}

export async function* streamOpenAI(
  config: AIConfig,
  request: ChatRequest,
  signal: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const response = await postCompletion(
    config,
    {
      model: config.model,
      stream: true,
      messages: [
        { role: "system", content: `${SYSTEM_PROMPT}\n\n${buildContextPrompt(request.context)}` },
        ...request.messages.flatMap(toOpenAIMessages),
      ],
      tools: getToolSpecs().map((tool) => ({ type: "function", function: tool })),
    },
    signal,
  );

  const calls: { id: string; name: string; arguments: string; extra?: unknown }[] = [];
  let finishReason: string | null = null;
  let refused = false;
  for await (const line of readLines(response.body!)) {
    if (!line.startsWith("data:")) continue;
    const data = line.slice(5).trim();
    if (data === "[DONE]") break;
    const chunk = JSON.parse(data) as Chunk;
    if (chunk.error) throw new ProviderError("overloaded", chunk.error.message);
    const choice = chunk.choices?.[0];
    if (!choice) continue;
    finishReason = choice.finish_reason ?? finishReason;
    if (choice.delta?.content) yield { type: "text", delta: choice.delta.content };
    if (choice.delta?.refusal) refused = true;
    for (const part of choice.delta?.tool_calls ?? []) {
      // Gemini envoie chaque appel entier, parfois sans `index` ou avec un `index` répété.
      let at = part.index ?? (part.function?.name ? calls.length : calls.length - 1);
      if (part.id && calls[at]?.id && calls[at].id !== part.id) at = calls.length;
      const call = (calls[at] ??= { id: "", name: "", arguments: "" });
      if (part.id) call.id = part.id;
      if (part.extra_content) call.extra = part.extra_content;
      if (part.function?.name) call.name += part.function.name;
      if (part.function?.arguments) call.arguments += part.function.arguments;
    }
  }

  if (refused || finishReason === "content_filter") throw new ProviderError("refused");
  if (finishReason === "length") throw new ProviderError("truncated");
  if (finishReason === null) throw new ProviderError("overloaded", "Flux interrompu avant la fin");
  if (calls.length) {
    calls.forEach((call, i) => (call.id ||= `appel_${i}`));
    const signed = calls.filter((c) => c.extra);
    yield {
      type: "tool_calls",
      calls: calls.map((c): ToolCall => ({ id: c.id, name: c.name, input: parseArguments(c.arguments) })),
      ...(signed.length && { providerState: signed.map((c) => ({ id: c.id, extra: { extra_content: c.extra } })) }),
    };
  } else yield { type: "done" };
}
