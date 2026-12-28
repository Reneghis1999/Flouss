import type { Expense, ISODate, Transaction } from "@/types";
import { addDays } from "@/utils/dates";
import { buildFlowOverview, type FlowOverview, type Ledger } from "./balance";
import { sortTransactions } from "./filters";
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
  /** Revenus, dépenses, solde théorique et nombre de transactions de la période choisie. */
  flows: FlowOverview;
  /** Détail des dépenses de la même période. */
  overview: PeriodOverview;
  /** Dépenses de chaque jour du mois en cours. */
  monthDays: SeriesPoint[];
  /** Dépenses des sept derniers jours, aujourd'hui compris. */
  lastDays: SeriesPoint[];
  lastDaysTotal: number;
  /** Dernières transactions, revenus et dépenses mêlés. */
  latest: Transaction[];
}

export function buildDashboard(ledger: Ledger, period: Period, today: ISODate): Dashboard {
  const { incomes, expenses } = ledger;
  const lastSevenDays = { start: addDays(today, -6), end: today };
  return {
    flows: buildFlowOverview(ledger, period, today),
    overview: buildOverview(expenses, period, today),
    monthDays: buildSeries(expenses, getPeriod("month", today), "day"),
    lastDays: buildSeries(expenses, lastSevenDays, "day"),
    lastDaysTotal: sumAmounts(filterRange(expenses, lastSevenDays)),
    latest: sortTransactions<Transaction>([...incomes, ...expenses]).slice(0, 5),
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
