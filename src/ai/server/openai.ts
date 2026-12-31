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

const BASE_URLS = { openai: "https://api.openai.com/v1", groq: "https://api.groq.com/openai/v1", anthropic: undefined };

/** L'offre gratuite de Groq compte les mots par minute : une courte attente suffit souvent. */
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
    const delay = Number(response.headers.get("retry-after") ?? NaN);
    if (response.status === 429 && delay <= maxWait) {
      await response.body?.cancel();
      await wait(delay, signal);
      response = await send();
    }
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ProviderError("overloaded", String(error));
  }
  if (!response.ok || !response.body) {
    throw new ProviderError(codeFromStatus(response.status), (await response.text().catch(() => "")).slice(0, 500));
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
      tool_calls?: { index: number; id?: string; function?: { name?: string; arguments?: string } }[];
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
      // Choisir un outil et rédiger quelques phrases : un effort faible garde le chat réactif et ménage le quota.
      ...(config.provider === "groq" && config.model.startsWith("openai/gpt-oss-") && { reasoning_effort: "low" }),
    },
    signal,
  );

  const calls: { id: string; name: string; arguments: string }[] = [];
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
      const call = (calls[part.index] ??= { id: "", name: "", arguments: "" });
      if (part.id) call.id = part.id;
      if (part.function?.name) call.name += part.function.name;
      if (part.function?.arguments) call.arguments += part.function.arguments;
    }
  }

  if (refused || finishReason === "content_filter") throw new ProviderError("refused");
  if (finishReason === "length") throw new ProviderError("truncated");
  if (finishReason === null) throw new ProviderError("overloaded", "Flux interrompu avant la fin");
  if (calls.length) {
    yield {
      type: "tool_calls",
      calls: calls.map((c): ToolCall => ({ id: c.id, name: c.name, input: parseArguments(c.arguments) })),
    };
  } else yield { type: "done" };
}
