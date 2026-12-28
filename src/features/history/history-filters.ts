"use client";

import { useSyncExternalStore } from "react";
import { NO_FILTERS, presetRange, type DatePreset, type DateRange, type TransactionFilters } from "@/services/finance";
import type { ISODate } from "@/types";

export interface HistoryFilters extends Omit<TransactionFilters, "range"> {
  preset: DatePreset;
  /** Utilisée quand `preset` vaut « custom ». */
  custom: DateRange | null;
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilters = {
  type: NO_FILTERS.type,
  query: NO_FILTERS.query,
  categoryIds: NO_FILTERS.categoryIds,
  minAmount: NO_FILTERS.minAmount,
  maxAmount: NO_FILTERS.maxAmount,
  order: NO_FILTERS.order,
  preset: "all",
  custom: null,
};

/*
 * Conservés hors de la page : on retrouve ses filtres en revenant à l'historique, et un
 * graphique peut ouvrir l'historique déjà filtré.
 */
let current = DEFAULT_HISTORY_FILTERS;
const listeners = new Set<() => void>();

export function setHistoryFilters(patch: Partial<HistoryFilters>): void {
  current = { ...current, ...patch };
  listeners.forEach((listener) => listener());
}

/** Remplace tous les filtres : à utiliser depuis une autre page. */
export const openHistoryWith = (patch: Partial<HistoryFilters>) =>
  setHistoryFilters({ ...DEFAULT_HISTORY_FILTERS, ...patch });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useHistoryFilters = () =>
  useSyncExternalStore(subscribe, () => current, () => DEFAULT_HISTORY_FILTERS);

export function resolveFilters(filters: HistoryFilters, today: ISODate): TransactionFilters {
  const { preset, custom, ...rest } = filters;
  const range = preset === "all" ? null : preset === "custom" ? custom : presetRange(preset, today);
  return { ...rest, range };
}
