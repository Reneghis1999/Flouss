import { z } from "zod";
import type { Granularity, SeriesPoint } from "@/services/finance/stats";
import type { ISODate } from "@/types";

// ─── Cartes affichées dans le chat ───────────────────────────────────────────
// Elles sont construites sur l'appareil à partir des résultats des calculs,
// jamais à partir du texte du modèle : leurs montants sont donc toujours exacts.

export interface CardCategory {
  categoryId: string;
  name: string;
  total: number;
  share: number;
}

export type AnalysisCard =
  | {
      type: "summary";
      title: string;
      total: number;
      count: number;
      average: number;
      categories: CardCategory[];
    }
  | {
      type: "comparison";
      title: string;
      a: { label: string; total: number };
      b: { label: string; total: number };
      ratio: number | null;
    }
  | {
      type: "expenses";
      title: string;
      items: { id: string; amount: number; date: ISODate; description: string; categoryId: string }[];
    }
  | { type: "series"; title: string; granularity: Granularity; points: SeriesPoint[] }
  | { type: "flows"; title: string; income: number; expense: number; balance: number }
  /** Budgets consommés ou objectifs d'épargne. `target` vaut `null` sans somme visée. */
  | { type: "progress"; title: string; items: { label: string; value: number; target: number | null; alert?: boolean; color?: string }[] }
  | { type: "weekdays"; title: string; days: { weekday: number; averagePerDay: number }[] };

export interface StoredMessage {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  text: string;
  cards: AnalysisCard[];
  /** Montants cités par le modèle mais absents des calculs locaux. */
  unverifiedAmounts: number[];
  createdAt: number;
}

// ─── Protocole entre l'application et la route serveur ───────────────────────

const toolCallSchema = z.object({
  id: z.string().max(200),
  name: z.string().max(100),
  input: z.unknown(),
});
export type ToolCall = z.infer<typeof toolCallSchema>;

const toolResultSchema = z.object({
  id: z.string().max(200),
  /** JSON sérialisé des agrégats calculés sur l'appareil. */
  content: z.string().max(60_000),
  isError: z.boolean(),
});
export type ToolResult = z.infer<typeof toolResultSchema>;

const chatMessageSchema = z.discriminatedUnion("role", [
  z.object({ role: z.literal("user"), text: z.string().min(1).max(4_000) }),
  z.object({
    role: z.literal("assistant"),
    text: z.string().max(20_000),
    toolCalls: z.array(toolCallSchema).max(30).optional(),
    /** Contenu brut du fournisseur, renvoyé tel quel pendant un même échange. */
    providerState: z.array(z.record(z.string(), z.unknown())).max(60).optional(),
  }),
  z.object({ role: z.literal("tool"), results: z.array(toolResultSchema).min(1).max(30) }),
]);
export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** Le strict nécessaire pour situer une question dans le temps et nommer les catégories. */
const chatContextSchema = z.object({
  today: z.iso.date(),
  weekday: z.string().max(20),
  firstExpenseDate: z.iso.date().nullable(),
  // Absents quand l'appareil n'a pas encore pris la mise à jour.
  firstIncomeDate: z.iso.date().nullable().default(null),
  incomeCategories: z.array(z.string().max(100)).max(200).default([]),
  currency: z.string().max(10),
  categories: z.array(z.string().max(100)).max(200),
});
export type ChatContext = z.infer<typeof chatContextSchema>;

export const chatRequestSchema = z.object({
  context: chatContextSchema,
  messages: z.array(chatMessageSchema).min(1).max(40),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;

// ─── Note vocale ─────────────────────────────────────────────────────────────

export const voiceRequestSchema = z.object({
  text: z.string().trim().min(1).max(300),
  today: z.iso.date(),
  weekday: z.string().max(20),
  categories: z.array(z.object({ name: z.string().max(100), type: z.enum(["expense", "income"]) })).max(200),
});
export type VoiceRequest = z.infer<typeof voiceRequestSchema>;

/** Ce que le modèle a compris. `null` ou « inconnu » : la phrase ne le dit pas. */
export const voiceGuessSchema = z.object({
  montant: z.number().int().positive().nullable(),
  sens: z.enum(["revenu", "depense", "inconnu"]),
  categorie: z.string().nullable(),
  description: z.string().nullable(),
  date: z.string().nullable(),
});
export type VoiceGuess = z.infer<typeof voiceGuessSchema>;

export type ChatErrorCode =
  | "not_configured"
  | "bad_request"
  | "rate_limited"
  | "auth"
  | "billing"
  | "overloaded"
  | "refused"
  | "truncated"
  | "unknown";

export type ChatEvent =
  | { type: "text"; delta: string }
  | { type: "tool_calls"; calls: ToolCall[]; providerState?: Record<string, unknown>[] }
  | { type: "done" }
  | { type: "error"; code: ChatErrorCode };

export interface AIStatus {
  configured: boolean;
  /** Nom lisible du fournisseur, montré dans l'information de confidentialité. */
  provider: string | null;
  /** Le fournisseur peut réutiliser ce qu'il reçoit et le faire lire par des personnes. */
  reusesData: boolean;
}
