import { PAYMENT_LABELS } from "@/lib/payment-methods";
import type { Category, Expense } from "@/types";
import { formatDayFull } from "@/utils/dates";
import { normalizeText } from "@/utils/text";
import type { DateRange } from "./periods";
import { inRange } from "./stats";

export type SortOrder = "newest" | "oldest";

export interface ExpenseFilters {
  query: string;
  categoryIds: readonly string[];
  range: DateRange | null;
  minAmount: number | null;
  maxAmount: number | null;
  order: SortOrder;
}

export const NO_FILTERS: ExpenseFilters = {
  query: "",
  categoryIds: [],
  range: null,
  minAmount: null,
  maxAmount: null,
  order: "newest",
};

/** Ordre chronologique ; dans une même journée, par ordre de saisie. */
export function sortExpenses(expenses: readonly Expense[], order: SortOrder = "newest"): Expense[] {
  const direction = order === "newest" ? -1 : 1;
  return [...expenses].sort(
    (a, b) => direction * (a.date.localeCompare(b.date) || a.createdAt - b.createdAt),
  );
}

/**
 * Recherche globale : description, catégorie, mode de paiement, date et montant.
 * Chaque mot doit être trouvé ; accents et casse sont ignorés.
 */
export function matchesQuery(expense: Expense, category: Category | undefined, query: string): boolean {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  if (!terms.length) return true;
  // « 2 000 » tapé avec une espace doit retrouver 2000.
  const digits = query.replace(/[\s\u00a0\u202f]/g, "");
  if (/^\d+$/.test(digits) && String(expense.amount).includes(digits)) return true;

  const haystack = normalizeText(
    [
      expense.description,
      category?.name ?? "",
      expense.paymentMethod ? PAYMENT_LABELS[expense.paymentMethod] : "",
      formatDayFull(expense.date),
      String(expense.amount),
    ].join(" "),
  );
  return terms.every((term) => haystack.includes(term));
}

export function filterExpenses(
  expenses: readonly Expense[],
  categories: ReadonlyMap<string, Category>,
  filters: ExpenseFilters,
): Expense[] {
  const { query, categoryIds, range, minAmount, maxAmount, order } = filters;
  const filtered = expenses.filter(
    (e) =>
      (!range || inRange(e, range)) &&
      (!categoryIds.length || categoryIds.includes(e.categoryId)) &&
      (minAmount === null || e.amount >= minAmount) &&
      (maxAmount === null || e.amount <= maxAmount) &&
      matchesQuery(e, categories.get(e.categoryId), query),
  );
  return sortExpenses(filtered, order);
}

export interface DayGroup {
  date: string;
  total: number;
  expenses: Expense[];
}

/** Regroupe par journée en conservant l'ordre reçu. */
export function groupByDay(expenses: readonly Expense[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const expense of expenses) {
    let group = groups.at(-1);
    if (group?.date !== expense.date) {
      group = { date: expense.date, total: 0, expenses: [] };
      groups.push(group);
    }
    group.total += expense.amount;
    group.expenses.push(expense);
  }
  return groups;
}
