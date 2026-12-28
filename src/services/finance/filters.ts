import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { TYPE_LABELS } from "@/lib/transaction-types";
import type { Category, ISODate, Transaction, TransactionType } from "@/types";
import { formatDayFull, startOfMonth } from "@/utils/dates";
import { normalizeText } from "@/utils/text";
import type { DateRange } from "./periods";
import { inRange } from "./stats";

export type SortOrder = "newest" | "oldest";

export interface TransactionFilters {
  /** `null` : revenus et dépenses ensemble. */
  type: TransactionType | null;
  query: string;
  categoryIds: readonly string[];
  range: DateRange | null;
  minAmount: number | null;
  maxAmount: number | null;
  order: SortOrder;
}

export const NO_FILTERS: TransactionFilters = {
  type: null,
  query: "",
  categoryIds: [],
  range: null,
  minAmount: null,
  maxAmount: null,
  order: "newest",
};

/** Ordre chronologique ; dans une même journée, par ordre de saisie. */
export function sortTransactions<T extends Transaction>(transactions: readonly T[], order: SortOrder = "newest"): T[] {
  const direction = order === "newest" ? -1 : 1;
  return [...transactions].sort(
    (a, b) => direction * (a.date.localeCompare(b.date) || a.createdAt - b.createdAt),
  );
}

/**
 * Recherche globale : type, description, catégorie, mode de paiement, date et montant.
 * Chaque mot doit être trouvé ; accents et casse sont ignorés.
 */
export function matchesQuery(transaction: Transaction, category: Category | undefined, query: string): boolean {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  if (!terms.length) return true;
  // « 2 000 » tapé avec une espace doit retrouver 2000.
  const digits = query.replace(/[\s\u00a0\u202f]/g, "");
  const isNumber = /^\d+$/.test(digits);
  if (isNumber && String(transaction.amount).includes(digits)) return true;

  const haystack = normalizeText(
    [
      TYPE_LABELS[transaction.type],
      transaction.description,
      category?.name ?? "",
      transaction.paymentMethod ? PAYMENT_LABELS[transaction.paymentMethod] : "",
      formatDayFull(transaction.date),
      String(transaction.amount),
    ].join(" "),
  );
  // Les morceaux d'un nombre ne se cherchent pas un par un : « 20 000 » n'est pas « 20 » (de 2026) et « 000 ».
  if (isNumber) return haystack.includes(terms.join(" "));
  return terms.every((term) => haystack.includes(term));
}

export function filterTransactions<T extends Transaction>(
  transactions: readonly T[],
  categories: ReadonlyMap<string, Category>,
  filters: TransactionFilters,
): T[] {
  const { type, query, categoryIds, range, minAmount, maxAmount, order } = filters;
  const filtered = transactions.filter(
    (t) =>
      (!type || t.type === type) &&
      (!range || inRange(t, range)) &&
      (!categoryIds.length || categoryIds.includes(t.categoryId)) &&
      (minAmount === null || t.amount >= minAmount) &&
      (maxAmount === null || t.amount <= maxAmount) &&
      matchesQuery(t, categories.get(t.categoryId), query),
  );
  return sortTransactions(filtered, order);
}

export interface TransactionGroup<T extends Transaction = Transaction> {
  /** Le jour, ou le premier jour du mois. */
  date: ISODate;
  income: number;
  expense: number;
  items: T[];
}

function groupByDate<T extends Transaction>(transactions: readonly T[], keyOf: (date: ISODate) => ISODate): TransactionGroup<T>[] {
  const groups: TransactionGroup<T>[] = [];
  for (const transaction of transactions) {
    const date = keyOf(transaction.date);
    let group = groups.at(-1);
    if (group?.date !== date) {
      group = { date, income: 0, expense: 0, items: [] };
      groups.push(group);
    }
    group[transaction.type] += transaction.amount;
    group.items.push(transaction);
  }
  return groups;
}

/** Regroupe par journée, revenus et dépenses comptés à part, en conservant l'ordre reçu. */
export const groupByDay = <T extends Transaction>(transactions: readonly T[]) => groupByDate(transactions, (date) => date);

/** Regroupe par mois calendaire, en conservant l'ordre reçu. */
export const groupByMonth = <T extends Transaction>(transactions: readonly T[]) => groupByDate(transactions, startOfMonth);
