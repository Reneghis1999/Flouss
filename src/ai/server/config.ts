import type { AIStatus } from "../types";

export type ProviderId = "groq" | "anthropic" | "openai";

const PROVIDER_LABELS: Record<ProviderId, string> = { groq: "Groq", anthropic: "Anthropic (Claude)", openai: "OpenAI" };

/** Groq a une offre gratuite : c'est le fournisseur par défaut, une clé suffit. */
const DEFAULT_PROVIDER: ProviderId = "groq";
const DEFAULT_MODELS: Partial<Record<ProviderId, string>> = { groq: "openai/gpt-oss-120b" };

export interface AIConfig {
  provider: ProviderId;
  apiKey: string;
  model: string;
  baseURL?: string;
}

const isProvider = (id: string): id is ProviderId => Object.hasOwn(PROVIDER_LABELS, id);

/** Lit la configuration à chaque requête, côté serveur uniquement. `null` si elle est incomplète. */
export function readAIConfig(env: Record<string, string | undefined> = process.env): AIConfig | null {
  const provider = env.AI_PROVIDER?.trim().toLowerCase() || DEFAULT_PROVIDER;
  const apiKey = env.AI_API_KEY?.trim();
  if (!isProvider(provider) || !apiKey) return null;
  const model = env.AI_MODEL?.trim() || DEFAULT_MODELS[provider];
  if (!model) return null;
  return { provider, apiKey, model, baseURL: env.AI_BASE_URL?.trim() || undefined };
}

export function getAIStatus(config = readAIConfig()): AIStatus {
  return { configured: config !== null, provider: config && PROVIDER_LABELS[config.provider] };
}
