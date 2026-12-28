import type { Category, Expense, ISODate } from "@/types";
import { addDays } from "@/utils/dates";

/** Catégories les plus utilisées ces 60 derniers jours en premier, les autres dans leur ordre d'origine. */
export function sortCategoriesByUsage(
  categories: readonly Category[],
  expenses: readonly Expense[],
  today: ISODate,
): Category[] {
  const since = addDays(today, -60);
  const uses = new Map<string, number>();
  for (const { date, categoryId } of expenses) {
    if (date >= since) uses.set(categoryId, (uses.get(categoryId) ?? 0) + 1);
  }
  // Tri stable : à égalité, l'ordre d'origine est conservé.
  return [...categories].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0));
}
