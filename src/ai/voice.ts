import { understand, type VoiceEntry } from "@/services/voice";
import type { Category, ISODate, TransactionType } from "@/types";
import { WEEKDAYS_LONG, isISODate, weekdayIndex } from "@/utils/dates";
import { MAX_AMOUNT } from "@/utils/money";
import { capitalize, normalizeText } from "@/utils/text";
import { voiceGuessSchema, type VoiceGuess, type VoiceRequest } from "./types";

/** Au-delà, la lecture faite sur l'appareil suffit. */
const TIMEOUT = 6_000;

interface Options {
  categories: readonly Category[];
  today: ISODate;
}

/** L'appareil a-t-il tout compris seul ? Le quota gratuit est petit : l'IA ne sert que dans le doute. */
const isComplete = (entry: VoiceEntry | null) => Boolean(entry?.type && entry.categoryId);

/**
 * Complète la lecture de l'appareil avec celle du modèle. Ce que l'appareil a trouvé est gardé :
 * le modèle ne remplit que les trous, et ses valeurs sont vérifiées une par une.
 */
export function mergeGuess(entry: VoiceEntry | null, guess: VoiceGuess, { categories, today }: Options): VoiceEntry | null {
  const amount = entry?.amount ?? guess.montant;
  if (!amount || amount > MAX_AMOUNT) return entry;
  const guessed: TransactionType | null = guess.sens === "inconnu" ? null : guess.sens === "revenu" ? "income" : "expense";
  const type = entry?.type ?? guessed;
  const key = guess.categorie && normalizeText(guess.categorie);
  // Une catégorie proposée pour l'autre sens ne vaut rien.
  const category = type && type === guessed ? categories.find((c) => c.type === type && normalizeText(c.name) === key) : undefined;
  const description = guess.description?.trim().slice(0, 60);
  return {
    amount,
    type,
    categoryId: entry?.categoryId ?? category?.id,
    description: entry?.description ?? (description ? capitalize(description) : undefined),
    date: entry?.date ?? (guess.date && isISODate(guess.date) && guess.date <= today ? guess.date : undefined),
    paymentMethod: entry?.paymentMethod,
    others: entry?.others ?? [],
  };
}

/** Comprend une phrase, avec l'aide du modèle si `useAI`. Sans réseau, sans clé ou quota épuisé : règles de l'appareil. */
export async function understandWithAI(text: string, options: Options, useAI: boolean): Promise<VoiceEntry | null> {
  const entry = understand(text, options);
  if (!useAI || isComplete(entry)) return entry;
  const { categories, today } = options;
  try {
    const response = await fetch("/api/ai/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        today,
        weekday: WEEKDAYS_LONG[weekdayIndex(today)],
        categories: categories.map(({ name, type }) => ({ name, type })),
      } satisfies VoiceRequest),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (!response.ok) return entry;
    return mergeGuess(entry, voiceGuessSchema.parse(await response.json()), options);
  } catch {
    return entry;
  }
}
