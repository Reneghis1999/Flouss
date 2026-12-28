"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { db } from "@/database/db";
import { toUserMessage } from "@/database/errors";
import { DEFAULT_SETTINGS, readSettings } from "@/services/settings";
import type { Category, Expense, ISODate, Settings } from "@/types";
import { formatCompact, formatMoney } from "@/utils/money";
import { useLiveQuery } from "./use-live-query";
import { useToday } from "./use-today";

interface Money {
  /** « 15 000 FCFA », ou masqué si l'utilisateur l'a demandé. */
  format: (amount: number) => string;
  compact: (amount: number) => string;
  hidden: boolean;
}

export interface AppData {
  expenses: readonly Expense[];
  /** Dans l'ordre de création. */
  categories: readonly Category[];
  categoryMap: ReadonlyMap<string, Category>;
  settings: Settings;
  today: ISODate;
  money: Money;
}

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: AppData };

const AppDataContext = createContext<State>({ status: "loading" });

const loadExpenses = () => db.expenses.toArray();
const loadCategories = async () => (await db.categories.toArray()).sort((a, b) => a.createdAt - b.createdAt);

const HIDDEN = "••••";

/** Une seule lecture d'IndexedDB alimente toute l'application ; chaque écriture la rafraîchit. */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const expenses = useLiveQuery(loadExpenses);
  const categories = useLiveQuery(loadCategories);
  const settings = useLiveQuery(readSettings);
  const today = useToday();

  const state = useMemo<State>(() => {
    const failed = [expenses, categories, settings].find((q) => q.status === "error");
    if (failed) return { status: "error", message: toUserMessage(failed.error) };
    if (!expenses.data || !categories.data || !settings.data || !today) return { status: "loading" };
    const { currency, currencyNotation: notation, hideAmounts: hidden } = settings.data;
    return {
      status: "ready",
      data: {
        expenses: expenses.data,
        categories: categories.data,
        categoryMap: new Map(categories.data.map((c) => [c.id, c])),
        settings: settings.data,
        today,
        money: {
          hidden,
          format: (amount) => (hidden ? HIDDEN : formatMoney(amount, { currency, notation })),
          compact: (amount) => (hidden ? HIDDEN : formatCompact(amount)),
        },
      },
    };
  }, [expenses, categories, settings, today]);

  return <AppDataContext value={state}>{children}</AppDataContext>;
}

export const useAppDataState = () => useContext(AppDataContext);

/** Données prêtes. À n'utiliser que sous `<DataReady>`. */
export function useAppData(): AppData {
  const state = useContext(AppDataContext);
  if (state.status !== "ready") throw new Error("useAppData doit être utilisé dans <DataReady>.");
  return state.data;
}

/** Réglages lisibles partout, avec leurs valeurs par défaut pendant le chargement. */
export function useSettings(): Settings {
  const state = useContext(AppDataContext);
  return state.status === "ready" ? state.data.settings : DEFAULT_SETTINGS;
}
