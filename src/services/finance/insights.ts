import type { Category, Expense, ISODate } from "@/types";
import { addDays, diffDays, formatDayMonth } from "@/utils/dates";
import { formatShare, formatVariation } from "@/utils/money";
import { formatInteger, plural } from "@/utils/text";
import { getComparison, getPeriod } from "./periods";
import {
  compareCategories,
  filterRange,
  highestDay,
  smallExpenses,
  sumAmounts,
  totalsByCategory,
  unusualExpenses,
} from "./stats";

/*
 * Observations calculées sur l'appareil, sans IA et sans réseau.
 * Elles décrivent ce qui est mesuré. Elles ne conseillent jamais quoi faire.
 */

export type InsightKind =
  | "today"
  | "top-category"
  | "unusual"
  | "highest-day"
  | "category-trend"
  | "small-expenses"
  | "count"
  | "gap";

export interface Insight {
  id: string;
  kind: InsightKind;
  text: string;
  categoryId?: string;
}

interface InsightContext {
  expenses: readonly Expense[];
  categories: ReadonlyMap<string, Category>;
  today: ISODate;
  money: (amount: number) => string;
}

const categoryName = (categories: ReadonlyMap<string, Category>, id: string) =>
  categories.get(id)?.name ?? "Catégorie supprimée";

export function buildInsights({ expenses, categories, today, money }: InsightContext): Insight[] {
  if (!expenses.length) return [];
  const insights: Insight[] = [];

  const month = getPeriod("month", today);
  const week = getPeriod("week", today);
  const upToToday = expenses.filter((e) => e.date <= today);
  const monthExpenses = filterRange(upToToday, month);
  const weekExpenses = filterRange(upToToday, week);
  const todayTotal = sumAmounts(filterRange(expenses, { start: today, end: today }));

  if (todayTotal > 0) {
    insights.push({
      id: "today",
      kind: "today",
      text: `Tu as déjà dépensé ${money(todayTotal)} aujourd'hui.`,
    });
  }

  // Inhabituel : les 30 derniers jours, comparés aux 180 derniers.
  const history = filterRange(upToToday, { start: addDays(today, -179), end: today });
  const recent = filterRange(history, { start: addDays(today, -29), end: today });
  const [unusual] = unusualExpenses(recent, history);
  if (unusual) {
    const { expense, average, factor } = unusual;
    const label = expense.description || categoryName(categories, expense.categoryId);
    insights.push({
      id: `unusual-${expense.id}`,
      kind: "unusual",
      categoryId: expense.categoryId,
      text: `« ${label} », ${money(expense.amount)} le ${formatDayMonth(expense.date)} : environ ${formatInteger(Math.round(factor))} fois ta dépense moyenne (${money(average)}).`,
    });
  }

  const [top] = totalsByCategory(weekExpenses);
  if (top && weekExpenses.length >= 3 && top.share >= 0.3 && top.share < 1) {
    insights.push({
      id: "top-week",
      kind: "top-category",
      categoryId: top.categoryId,
      text: `${categoryName(categories, top.categoryId)} : ${formatShare(top.share)} de tes dépenses cette semaine.`,
    });
  }

  // Évolution d'une catégorie, à nombre de jours écoulés identique.
  const comparison = getComparison(month, today);
  const current = filterRange(expenses, comparison.current);
  const previous = filterRange(expenses, comparison.previous);
  const previousTotal = sumAmounts(previous);
  const trend = compareCategories(current, previous)
    .filter((c) => c.ratio !== null && Math.abs(c.ratio) >= 0.25 && Math.abs(c.delta) >= previousTotal * 0.05)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
  if (trend && trend.ratio !== null) {
    insights.push({
      id: `trend-${trend.categoryId}`,
      kind: "category-trend",
      categoryId: trend.categoryId,
      text: `${categoryName(categories, trend.categoryId)} : ${formatVariation(trend.ratio)} par rapport au mois dernier à la même date (${money(trend.previous)} → ${money(trend.current)}).`,
    });
  }

  const best = highestDay(monthExpenses);
  if (best && new Set(monthExpenses.map((e) => e.date)).size >= 3) {
    insights.push({
      id: "highest-day",
      kind: "highest-day",
      text: `Ta journée la plus dépensière du mois : le ${formatDayMonth(best.date)}, avec ${money(best.total)}.`,
    });
  }

  const small = smallExpenses(monthExpenses);
  if (small.count >= 5) {
    insights.push({
      id: "small",
      kind: "small-expenses",
      text: `${plural(small.count, "petite dépense", "petites dépenses")} de ${money(small.limit)} ou moins ce mois-ci : ${money(small.total)} au total.`,
    });
  }

  if (monthExpenses.length >= 2) {
    insights.push({
      id: "count",
      kind: "count",
      text: `Tu as effectué ${plural(monthExpenses.length, "transaction")} ce mois-ci.`,
    });
  }

  const last = upToToday.reduce<ISODate>((max, e) => (e.date > max ? e.date : max), "0000-00-00");
  const gap = last === "0000-00-00" ? 0 : diffDays(last, today);
  if (gap >= 2) {
    insights.unshift({
      id: "gap",
      kind: "gap",
      text: `Ta dernière dépense notée date du ${formatDayMonth(last)}, il y a ${plural(gap, "jour")}.`,
    });
  }

  return insights;
}
