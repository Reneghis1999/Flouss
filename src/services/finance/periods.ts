import type { ISODate } from "@/types";
import {
  addDays,
  addMonths,
  diffDays,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  endOfYear,
  formatDayFull,
  formatMonth,
  formatRange,
  minDate,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
  startOfYear,
} from "@/utils/dates";

export interface DateRange {
  start: ISODate;
  end: ISODate;
}

export const PERIOD_KINDS = ["day", "week", "month", "quarter", "year"] as const;
export type PeriodKind = (typeof PERIOD_KINDS)[number];

export interface Period extends DateRange {
  kind: PeriodKind;
}

export const PERIOD_LABELS: Record<PeriodKind, string> = {
  day: "Jour",
  week: "Semaine",
  month: "Mois",
  quarter: "Trimestre",
  year: "Année",
};

/** Période calendaire contenant `anchor`. La semaine commence le lundi. */
export function getPeriod(kind: PeriodKind, anchor: ISODate): Period {
  switch (kind) {
    case "day":
      return { kind, start: anchor, end: anchor };
    case "week":
      return { kind, start: startOfWeek(anchor), end: endOfWeek(anchor) };
    case "month":
      return { kind, start: startOfMonth(anchor), end: endOfMonth(anchor) };
    case "quarter":
      return { kind, start: startOfQuarter(anchor), end: endOfQuarter(anchor) };
    case "year":
      return { kind, start: startOfYear(anchor), end: endOfYear(anchor) };
  }
}

export function shiftPeriod(period: Period, step: number): Period {
  switch (period.kind) {
    case "day":
      return getPeriod("day", addDays(period.start, step));
    case "week":
      return getPeriod("week", addDays(period.start, step * 7));
    case "month":
      return getPeriod("month", addMonths(period.start, step));
    case "quarter":
      return getPeriod("quarter", addMonths(period.start, step * 3));
    case "year":
      return getPeriod("year", addMonths(period.start, step * 12));
  }
}

export interface Comparison {
  current: DateRange;
  previous: DateRange;
  /** Vrai si la période est en cours : on compare alors au même nombre de jours écoulés. */
  partial: boolean;
}

/**
 * Comparer 10 jours de décembre à 30 jours de novembre fausserait l'évolution.
 * Pour une période en cours, on compare donc à la même portion de la période précédente.
 */
export function getComparison(period: Period, today: ISODate): Comparison {
  const previous = shiftPeriod(period, -1);
  const partial = today >= period.start && today < period.end;
  if (!partial) return { current: period, previous, partial };

  const elapsed = diffDays(period.start, today);
  return {
    current: { start: period.start, end: today },
    previous: { start: previous.start, end: minDate(addDays(previous.start, elapsed), previous.end) },
    partial,
  };
}

export function formatPeriod(period: Period): string {
  switch (period.kind) {
    case "day":
      return formatDayFull(period.start);
    case "week":
      return formatRange(period.start, period.end);
    case "month":
      return formatMonth(period.start);
    case "quarter": {
      const quarter = Math.floor((Number(period.start.slice(5, 7)) - 1) / 3) + 1;
      return `${quarter === 1 ? "1er" : `${quarter}e`} trimestre ${period.start.slice(0, 4)}`;
    }
    case "year":
      return `Année ${period.start.slice(0, 4)}`;
  }
}

// ─── Filtres rapides de l'historique ─────────────────────────────────────────

export const DATE_PRESETS = [
  "all",
  "today",
  "yesterday",
  "week",
  "month",
  "quarter",
  "year",
  "custom",
] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];

export const DATE_PRESET_LABELS: Record<DatePreset, string> = {
  all: "Tout",
  today: "Aujourd'hui",
  yesterday: "Hier",
  week: "Cette semaine",
  month: "Ce mois-ci",
  quarter: "3 derniers mois",
  year: "Cette année",
  custom: "Période personnalisée",
};

export function presetRange(preset: Exclude<DatePreset, "all" | "custom">, today: ISODate): DateRange {
  switch (preset) {
    case "today":
      return { start: today, end: today };
    case "yesterday": {
      const yesterday = addDays(today, -1);
      return { start: yesterday, end: yesterday };
    }
    case "week":
      return { start: startOfWeek(today), end: endOfWeek(today) };
    case "month":
      return { start: startOfMonth(today), end: endOfMonth(today) };
    case "quarter":
      // Trois mois glissants, jour pour jour, aujourd'hui inclus.
      return { start: addDays(addMonths(today, -3), 1), end: today };
    case "year":
      return { start: startOfYear(today), end: endOfYear(today) };
  }
}
