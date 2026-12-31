import type { AIStatus } from "../types";

export type ProviderId = "gemini" | "anthropic" | "openai";

const PROVIDER_LABELS: Record<ProviderId, string> = { gemini: "Google (Gemini)", anthropic: "Anthropic (Claude)", openai: "OpenAI" };

/** Gemini a une offre gratuite : c'est le fournisseur par défaut, une clé suffit. */
const DEFAULT_PROVIDER: ProviderId = "gemini";
const DEFAULT_MODELS: Partial<Record<ProviderId, string>> = {
  // Flash-Lite : environ 500 demandes gratuites par jour, contre 20 pour les modèles Flash plus gros.
  gemini: "gemini-3.5-flash-lite",
};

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
  return {
    configured: config !== null,
    provider: config && PROVIDER_LABELS[config.provider],
    // Conditions de l'offre gratuite de Gemini. Une clé payante n'est pas concernée, mais le serveur ne peut pas le savoir.
    reusesData: config?.provider === "gemini",
  };
}
