import type { Expense, Income, ISODate, Transaction } from "@/types";
import {
  addMonths,
  diffDays,
  eachDay,
  maxDate,
  minDate,
  startOfMonth,
  startOfWeek,
  addDays,
  weekdayIndex,
} from "@/utils/dates";
import type { DateRange } from "./periods";

/*
 * Source unique de tous les calculs financiers de FLOUSS.
 * Fonctions pures : mêmes transactions en entrée, même résultat en sortie. Les montants sont
 * des entiers en francs, additionnés sans arrondi. Seule la date de l'opération compte.
 */

/**
 * Des dépenses seules, ou des revenus seuls. Une liste mélangée est refusée à la compilation :
 * additionner de l'argent reçu et de l'argent dépensé donnerait un total faux.
 */
export type SameKind = readonly Expense[] | readonly Income[];

export const inRange = (item: { date: ISODate }, { start, end }: DateRange): boolean =>
  item.date >= start && item.date <= end;

export const filterRange = <T extends { date: ISODate }>(items: readonly T[], range: DateRange): T[] =>
  items.filter((item) => inRange(item, range));

export function sumAmounts(items: SameKind): number {
  let total = 0;
  for (const { amount } of items) total += amount;
  return total;
}

export interface Summary<T extends Transaction = Expense> {
  total: number;
  count: number;
  /** Moyenne par transaction, arrondie au franc. */
  average: number;
  largest: T | null;
}

export function summarize(expenses: readonly Expense[]): Summary<Expense>;
export function summarize(incomes: readonly Income[]): Summary<Income>;
export function summarize(items: SameKind): Summary<Transaction> {
  const total = sumAmounts(items);
  const count = items.length;
  let largest: Transaction | null = null;
  for (const item of items) {
    if (!largest || item.amount > largest.amount) largest = item;
  }
  return { total, count, average: count ? Math.round(total / count) : 0, largest };
}

export interface CategoryTotal {
  categoryId: string;
  total: number;
  count: number;
  /** Part du total, entre 0 et 1. */
  share: number;
}

/** Totaux par catégorie de dépenses, ou par source de revenus, du plus élevé au plus faible. */
export function totalsByCategory(items: SameKind): CategoryTotal[] {
  const totals = new Map<string, { total: number; count: number }>();
  for (const { categoryId, amount } of items) {
    const entry = totals.get(categoryId) ?? { total: 0, count: 0 };
    entry.total += amount;
    entry.count += 1;
    totals.set(categoryId, entry);
  }
  const grandTotal = sumAmounts(items);
  return Array.from(totals, ([categoryId, { total, count }]) => ({
    categoryId,
    total,
    count,
    share: grandTotal ? total / grandTotal : 0,
  })).sort((a, b) => b.total - a.total || a.categoryId.localeCompare(b.categoryId));
}

export function totalsByDay(items: SameKind): Map<ISODate, number> {
  const totals = new Map<ISODate, number>();
  for (const { date, amount } of items) totals.set(date, (totals.get(date) ?? 0) + amount);
  return totals;
}

export interface DayTotal {
  date: ISODate;
  total: number;
}

/** Journée la plus dépensière. À égalité, la plus récente. */
export function highestDay(expenses: readonly Expense[]): DayTotal | null {
  let best: DayTotal | null = null;
  for (const [date, total] of totalsByDay(expenses)) {
    if (!best || total > best.total || (total === best.total && date > best.date)) best = { date, total };
  }
  return best;
}

export type Granularity = "day" | "week" | "month";

export interface SeriesPoint {
  /** Premier jour du pas de temps. */
  start: ISODate;
  /** Dernier jour du pas de temps, borné à la plage demandée. */
  end: ISODate;
  total: number;
  count: number;
}

const bucketStart = (date: ISODate, granularity: Granularity): ISODate =>
  granularity === "day" ? date : granularity === "week" ? startOfWeek(date) : startOfMonth(date);

const nextBucket = (start: ISODate, granularity: Granularity): ISODate =>
  granularity === "day" ? addDays(start, 1) : granularity === "week" ? addDays(start, 7) : addMonths(start, 1);

/** Série continue : les pas sans transaction valent 0 au lieu de disparaître. */
export function buildSeries(
  items: SameKind,
  range: DateRange,
  granularity: Granularity,
): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  const index = new Map<ISODate, SeriesPoint>();
  for (let start = bucketStart(range.start, granularity); start <= range.end; start = nextBucket(start, granularity)) {
    const point: SeriesPoint = {
      start: maxDate(start, range.start),
      end: minDate(addDays(nextBucket(start, granularity), -1), range.end),
      total: 0,
      count: 0,
    };
    points.push(point);
    index.set(start, point);
  }
  for (const item of items) {
    if (!inRange(item, range)) continue;
    const point = index.get(bucketStart(item.date, granularity));
    if (!point) continue;
    point.total += item.amount;
    point.count += 1;
  }
  return points;
}

/** Les `count` derniers mois calendaires, le mois de `today` compris. */
export function lastMonths(items: SameKind, today: ISODate, count: number): SeriesPoint[] {
  const start = addMonths(startOfMonth(today), -(count - 1));
  return buildSeries(items, { start, end: addDays(addMonths(startOfMonth(today), 1), -1) }, "month");
}

export function topExpenses(expenses: readonly Expense[], limit: number): Expense[] {
  return [...expenses]
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    .slice(0, limit);
}

export interface Variation {
  current: number;
  previous: number;
  delta: number;
  /** Évolution relative (0,2 = +20 %). `null` quand la base est nulle : un pourcentage n'aurait pas de sens. */
  ratio: number | null;
}

export function variation(current: number, previous: number): Variation {
  return {
    current,
    previous,
    delta: current - previous,
    ratio: previous === 0 ? null : (current - previous) / previous,
  };
}

export interface CategoryVariation extends Variation {
  categoryId: string;
}

/** Évolution de chaque catégorie, de la plus forte hausse à la plus forte baisse (en valeur). */
export function compareCategories(
  current: readonly Expense[],
  previous: readonly Expense[],
): CategoryVariation[] {
  const now = new Map(totalsByCategory(current).map((c) => [c.categoryId, c.total]));
  const before = new Map(totalsByCategory(previous).map((c) => [c.categoryId, c.total]));
  return Array.from(new Set([...now.keys(), ...before.keys()]), (categoryId) => ({
    categoryId,
    ...variation(now.get(categoryId) ?? 0, before.get(categoryId) ?? 0),
  })).sort((a, b) => b.delta - a.delta || a.categoryId.localeCompare(b.categoryId));
}

export interface WeekdayStat {
  /** 0 = lundi … 6 = dimanche */
  weekday: number;
  total: number;
  count: number;
  /** Moyenne par occurrence de ce jour dans la plage, jours sans dépense compris. */
  averagePerDay: number;
}

export function weekdayStats(expenses: readonly Expense[], range: DateRange): WeekdayStat[] {
  const stats = Array.from({ length: 7 }, (_, weekday) => ({ weekday, total: 0, count: 0, days: 0 }));
  for (const day of eachDay(range.start, range.end)) stats[weekdayIndex(day)].days += 1;
  for (const expense of expenses) {
    if (!inRange(expense, range)) continue;
    const stat = stats[weekdayIndex(expense.date)];
    stat.total += expense.amount;
    stat.count += 1;
  }
  return stats.map(({ days, ...stat }) => ({
    ...stat,
    averagePerDay: days ? Math.round(stat.total / days) : 0,
  }));
}

/** Seuil des « petites dépenses », celles qui passent inaperçues une par une. */
export const SMALL_EXPENSE_LIMIT = 1_000;

export function smallExpenses(expenses: readonly Expense[], limit = SMALL_EXPENSE_LIMIT) {
  const small = expenses.filter((e) => e.amount <= limit);
  return { count: small.length, total: sumAmounts(small), limit };
}

/** Moyenne par jour écoulé, jours sans dépense compris. */
export function dailyAverage(total: number, range: DateRange): number {
  return Math.round(total / (diffDays(range.start, range.end) + 1));
}

export interface UnusualExpense {
  expense: Expense;
  /** Moyenne personnelle hors cette dépense. */
  average: number;
  /** Nombre de fois la moyenne. */
  factor: number;
}

/**
 * Dépenses inhabituelles par rapport à la moyenne personnelle.
 * Une dépense est retenue si elle dépasse la moyenne des autres de plus de deux écarts-types
 * ET vaut au moins trois fois cette moyenne. Il faut un historique suffisant pour en parler.
 */
export function unusualExpenses(
  expenses: readonly Expense[],
  history: readonly Expense[] = expenses,
  minimumHistory = 10,
): UnusualExpense[] {
  const n = history.length;
  if (n < minimumHistory + 1) return [];
  const total = sumAmounts(history);
  const squares = history.reduce((s, e) => s + e.amount * e.amount, 0);
  const historyIds = new Set(history.map((e) => e.id));

  return expenses
    .filter((e) => historyIds.has(e.id))
    .map((expense) => {
      const average = (total - expense.amount) / (n - 1);
      const variance = Math.max(0, (squares - expense.amount ** 2) / (n - 1) - average ** 2);
      return { expense, average, deviation: Math.sqrt(variance) };
    })
    .filter(
      ({ expense, average, deviation }) =>
        expense.amount > average + 2 * deviation && expense.amount >= 3 * average,
    )
    .map(({ expense, average }) => ({
      expense,
      average: Math.round(average),
      factor: expense.amount / average,
    }))
    .sort((a, b) => b.expense.amount - a.expense.amount);
}
