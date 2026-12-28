import type { TransactionType } from "@/types";
import { plural } from "@/utils/text";

export const TYPE_LABELS: Record<TransactionType, string> = { income: "Revenu", expense: "Dépense" };

/** « 3 revenus », « 1 dépense », ou « 4 transactions » quand les deux types sont mêlés. */
export const countLabel = (count: number, type: TransactionType | null): string =>
  plural(count, type ? TYPE_LABELS[type].toLowerCase() : "transaction");
