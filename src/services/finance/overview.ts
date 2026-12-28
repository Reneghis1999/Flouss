import type { Expense, ISODate } from "@/types";
import { addDays } from "@/utils/dates";
import { sortExpenses } from "./filters";
import { getComparison, getPeriod, type Comparison, type Period } from "./periods";
import {
  buildSeries,
  dailyAverage,
  filterRange,
  highestDay,
  smallExpenses,
  sumAmounts,
  summarize,
  totalsByCategory,
  totalsByDay,
  variation,
  type CategoryTotal,
  type DayTotal,
  type SeriesPoint,
  type Summary,
  type Variation,
} from "./stats";

export interface PeriodOverview {
  period: Period;
  comparison: Comparison;
  expenses: Expense[];
  summary: Summary;
  /** Moyenne par jour écoulé. */
  perDay: number;
  /** Évolution face à la période précédente, à durée écoulée égale. */
  variation: Variation;
  categories: CategoryTotal[];
  highestDay: DayTotal | null;
  /** Jours écoulés sans aucune dépense. */
  quietDays: number;
  small: ReturnType<typeof smallExpenses>;
}

/** Tout ce qu'on peut dire d'une période, calculé une seule fois. */
export function buildOverview(expenses: readonly Expense[], period: Period, today: ISODate): PeriodOverview {
  const own = filterRange(expenses, period);
  const comparison = getComparison(period, today);
  const summary = summarize(own);
  const elapsed = comparison.current;
  const activeDays = totalsByDay(filterRange(own, elapsed)).size;
  return {
    period,
    comparison,
    expenses: own,
    summary,
    perDay: dailyAverage(sumAmounts(filterRange(own, elapsed)), elapsed),
    variation: variation(sumAmounts(filterRange(own, elapsed)), sumAmounts(filterRange(expenses, comparison.previous))),
    categories: totalsByCategory(own),
    highestDay: highestDay(own),
    quietDays: Math.max(0, buildSeries([], elapsed, "day").length - activeDays),
    small: smallExpenses(own),
  };
}

export interface Dashboard {
  month: PeriodOverview;
  todayTotal: number;
  weekTotal: number;
  /** Un point par jour du mois en cours. */
  monthDays: SeriesPoint[];
  /** Les sept derniers jours, aujourd'hui compris. */
  lastDays: SeriesPoint[];
  lastDaysTotal: number;
  latest: Expense[];
}

export function buildDashboard(expenses: readonly Expense[], today: ISODate): Dashboard {
  const month = getPeriod("month", today);
  const lastSevenDays = { start: addDays(today, -6), end: today };
  return {
    month: buildOverview(expenses, month, today),
    todayTotal: sumAmounts(filterRange(expenses, getPeriod("day", today))),
    weekTotal: sumAmounts(filterRange(expenses, getPeriod("week", today))),
    monthDays: buildSeries(expenses, month, "day"),
    lastDays: buildSeries(expenses, lastSevenDays, "day"),
    lastDaysTotal: sumAmounts(filterRange(expenses, lastSevenDays)),
    latest: sortExpenses(expenses).slice(0, 5),
  };
}

export interface TrendPoint {
  /** Rang dans la période, à partir de 0. */
  index: number;
  current: SeriesPoint | null;
  previous: SeriesPoint | null;
  /** Cumuls depuis le début de la période. `null` pour un jour à venir. */
  currentTotal: number | null;
  previousTotal: number | null;
}

/** Superpose une période et la précédente, jour après jour. */
export function buildTrend(expenses: readonly Expense[], period: Period, previous: Period, today: ISODate): TrendPoint[] {
  const now = buildSeries(expenses, period, "day");
  const before = buildSeries(expenses, previous, "day");
  let nowTotal = 0;
  let beforeTotal = 0;
  return Array.from({ length: Math.max(now.length, before.length) }, (_, index) => {
    const current = now[index] ?? null;
    const past = before[index] ?? null;
    nowTotal += current?.total ?? 0;
    beforeTotal += past?.total ?? 0;
    return {
      index,
      current,
      previous: past,
      currentTotal: current && current.start <= today ? nowTotal : null,
      previousTotal: past ? beforeTotal : null,
    };
  });
}

/** Regroupe les plus petites parts : au-delà de six segments, un anneau devient illisible. */
export function foldCategories(categories: readonly CategoryTotal[], max = 6): { shown: CategoryTotal[]; rest: CategoryTotal | null } {
  if (categories.length <= max) return { shown: [...categories], rest: null };
  const shown = categories.slice(0, max - 1);
  const others = categories.slice(max - 1);
  return {
    shown,
    rest: {
      categoryId: "",
      total: others.reduce((s, c) => s + c.total, 0),
      count: others.reduce((s, c) => s + c.count, 0),
      share: others.reduce((s, c) => s + c.share, 0),
    },
  };
}
