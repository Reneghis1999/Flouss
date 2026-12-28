import type { AIStatus } from "../types";

export type ProviderId = "anthropic" | "openai";

const PROVIDER_LABELS: Record<ProviderId, string> = { anthropic: "Anthropic (Claude)", openai: "OpenAI" };

export interface AIConfig {
  provider: ProviderId;
  apiKey: string;
  model: string;
  baseURL?: string;
}

/** Lit la configuration à chaque requête, côté serveur uniquement. `null` si elle est incomplète. */
export function readAIConfig(env: Record<string, string | undefined> = process.env): AIConfig | null {
  const provider = env.AI_PROVIDER?.trim().toLowerCase();
  const apiKey = env.AI_API_KEY?.trim();
  const model = env.AI_MODEL?.trim();
  if ((provider !== "anthropic" && provider !== "openai") || !apiKey || !model) return null;
  return { provider, apiKey, model, baseURL: env.AI_BASE_URL?.trim() || undefined };
}

export function getAIStatus(config = readAIConfig()): AIStatus {
  return { configured: config !== null, provider: config && PROVIDER_LABELS[config.provider] };
}
