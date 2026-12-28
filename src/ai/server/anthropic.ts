import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, buildContextPrompt } from "../prompt";
import { getToolSpecs } from "../tools";
import type { ChatEvent, ChatMessage, ChatRequest } from "../types";
import type { AIConfig } from "./config";
import { ProviderError, codeFromStatus } from "./provider";

type Beta = Anthropic.Beta.Messages.BetaMessageParam;

const MAX_TOKENS = 16_000;

/** Le réglage `effort` existe depuis Claude 4.6. Un modèle plus ancien refuserait la requête. */
const supportsEffort = (model: string) => /^claude-(?:fable|mythos|opus|sonnet|haiku)-(?:5|4-[6-9])/.test(model);

/** Modèles pour lesquels l'API sait relayer une question refusée à tort vers un autre modèle Claude. */
const supportsFallbacks = ({ model, baseURL }: AIConfig) =>
  !baseURL && /^claude-(?:fable-5|opus-5|sonnet-5-[56])/.test(model);

function toAnthropicMessage(message: ChatMessage): Beta {
  switch (message.role) {
    case "user":
      return { role: "user", content: message.text };
    case "assistant":
      // Pendant un échange, le contenu brut est renvoyé tel quel : les blocs de réflexion doivent rester intacts.
      return {
        role: "assistant",
        content: message.providerState
          ? (message.providerState as unknown as Anthropic.Beta.Messages.BetaContentBlockParam[])
          : message.text,
      };
    case "tool":
      return {
        role: "user",
        content: message.results.map((r) => ({
          type: "tool_result" as const,
          tool_use_id: r.id,
          content: r.content,
          is_error: r.isError,
        })),
      };
  }
}

export async function* streamAnthropic(
  config: AIConfig,
  request: ChatRequest,
  signal: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const client = new Anthropic({ apiKey: config.apiKey, authToken: null, baseURL: config.baseURL });
  try {
    const stream = client.beta.messages.stream(
      {
        model: config.model,
        max_tokens: MAX_TOKENS,
        system: [
          { type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } },
          { type: "text", text: buildContextPrompt(request.context) },
        ],
        tools: getToolSpecs().map((tool) => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.parameters as Anthropic.Beta.Messages.BetaTool.InputSchema,
          // Les arguments sont validés sur l'appareil avant tout calcul (voir `runTool`).
          eager_input_streaming: true,
        })),
        messages: request.messages.map(toAnthropicMessage),
        // Choisir un outil et rédiger quelques phrases : un effort faible garde le chat réactif.
        ...(supportsEffort(config.model) && { output_config: { effort: "low" as const } }),
        ...(supportsFallbacks(config) && {
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default" as const,
        }),
      },
      { signal },
    );

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        yield { type: "text", delta: event.delta.text };
      }
    }

    const message = await stream.finalMessage();
    switch (message.stop_reason) {
      case "tool_use":
        yield {
          type: "tool_calls",
          calls: message.content
            .filter((block) => block.type === "tool_use")
            .map(({ id, name, input }) => ({ id, name, input })),
          providerState: message.content as unknown as Record<string, unknown>[],
        };
        return;
      case "refusal":
        throw new ProviderError("refused");
      case "max_tokens":
      case "model_context_window_exceeded":
        throw new ProviderError("truncated");
      default:
        yield { type: "done" };
    }
  } catch (error) {
    if (error instanceof ProviderError || error instanceof Anthropic.APIUserAbortError) throw error;
    if (error instanceof Anthropic.APIConnectionError) throw new ProviderError("overloaded", error.message);
    if (error instanceof Anthropic.APIError) {
      // Une erreur survenue en cours de flux n'a pas de statut HTTP : son type fait foi.
      const code = error.type === "overloaded_error" ? "overloaded" : codeFromStatus(error.status);
      throw new ProviderError(code, error.message);
    }
    throw error;
  }
}
