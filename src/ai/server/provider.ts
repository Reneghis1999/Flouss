import type { ChatErrorCode, ChatEvent, ChatRequest } from "../types";
import { streamAnthropic } from "./anthropic";
import type { AIConfig } from "./config";
import { streamOpenAI } from "./openai";

/** Échec traduit dans un vocabulaire commun à tous les fournisseurs. */
export class ProviderError extends Error {
  constructor(
    readonly code: ChatErrorCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export type ProviderStream = (config: AIConfig, request: ChatRequest, signal: AbortSignal) => AsyncGenerator<ChatEvent>;

export const PROVIDERS: Record<AIConfig["provider"], ProviderStream> = {
  anthropic: streamAnthropic,
  openai: streamOpenAI,
  gemini: streamOpenAI,
};

export function codeFromStatus(status: number | undefined): ChatErrorCode {
  switch (status) {
    case 400:
    case 404:
    case 413:
    case 422:
      return "bad_request";
    case 401:
    case 403:
      return "auth";
    case 402:
      return "billing";
    case 429:
      return "rate_limited";
    case 500:
    case 502:
    case 503:
    case 504:
    case 529:
      return "overloaded";
    default:
      return "unknown";
  }
}
