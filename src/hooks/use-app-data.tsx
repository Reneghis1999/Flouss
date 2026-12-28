"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { db } from "@/database/db";
import { toUserMessage } from "@/database/errors";
import { recoverLateExpenses } from "@/database/legacy-expenses";
import { splitTransactions } from "@/services/finance";
import { DEFAULT_SETTINGS, readSettings } from "@/services/settings";
import type { Budget, Category, Expense, Income, ISODate, SavingsGoal, SavingsMove, Settings, Transaction } from "@/types";
import { formatCompact, formatMoney, formatSigned } from "@/utils/money";
import { useLiveQuery } from "./use-live-query";
import { useToday } from "./use-today";

interface Money {
  /** « 15 000 FCFA », ou masqué si l'utilisateur l'a demandé. */
  format: (amount: number) => string;
  /** Avec son signe : « +5 000 FCFA », « −5 000 FCFA ». */
  signed: (amount: number) => string;
  compact: (amount: number) => string;
  hidden: boolean;
}

export interface AppData {
  /** Revenus et dépenses ensemble, pour les lister. Les calculs partent des deux listes ci-dessous. */
  transactions: readonly Transaction[];
  expenses: readonly Expense[];
  incomes: readonly Income[];
  /** Dans l'ordre de création. */
  expenseCategories: readonly Category[];
  /** Sources de revenus, dans l'ordre de création. */
  incomeCategories: readonly Category[];
  /** Toutes les catégories, des deux types. */
  categoryMap: ReadonlyMap<string, Category>;
  budgets: readonly Budget[];
  /** Objectifs d'épargne, dans l'ordre de création. */
  savingsGoals: readonly SavingsGoal[];
  savingsMoves: readonly SavingsMove[];
  settings: Settings;
  today: ISODate;
  money: Money;
}

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: AppData };

const AppDataContext = createContext<State>({ status: "loading" });

const loadTransactions = () => db.transactions.toArray();
const loadCategories = async () => (await db.categories.toArray()).sort((a, b) => a.createdAt - b.createdAt);
const loadBudgets = () => db.budgets.toArray();
const loadSavings = () =>
  db.transaction("r", db.savingsGoals, db.savingsMoves, async () => ({
    goals: (await db.savingsGoals.toArray()).sort((a, b) => a.createdAt - b.createdAt),
    moves: await db.savingsMoves.toArray(),
  }));

const HIDDEN = "••••";

/** Une seule lecture d'IndexedDB alimente toute l'application ; chaque écriture la rafraîchit. */
export function AppDataProvider({ children }: { children: ReactNode }) {
  const transactions = useLiveQuery(loadTransactions);
  const categories = useLiveQuery(loadCategories);
  const budgets = useLiveQuery(loadBudgets);
  const savings = useLiveQuery(loadSavings);
  const settings = useLiveQuery(readSettings);
  const today = useToday();

  // Dexie attend en silence quand la base ne s'ouvre pas (stockage bloqué, version plus récente) :
  // sans ce contrôle, l'application resterait sur « Chargement ».
  const [openError, setOpenError] = useState<unknown>(null);
  useEffect(() => {
    db.open().catch(setOpenError);
  }, []);

  // Une seule fois par ouverture, sans retarder l'affichage : la liste se met à jour d'elle-même.
  const opened = transactions.status === "ready";
  useEffect(() => {
    if (opened) recoverLateExpenses(db).catch((error) => console.warn("Reprise des anciennes dépenses impossible :", error));
  }, [opened]);

  // Séparées ici une fois pour toutes : changer un réglage ne relance pas les calculs des écrans.
  const ledger = useMemo(() => transactions.data && splitTransactions(transactions.data), [transactions.data]);

  const state = useMemo<State>(() => {
    const error = openError ?? [transactions, categories, budgets, savings, settings].find((q) => q.status === "error")?.error;
    if (error) return { status: "error", message: toUserMessage(error) };
    if (!transactions.data || !ledger || !categories.data || !budgets.data || !savings.data || !settings.data || !today) return { status: "loading" };
    const { currency, currencyNotation: notation, hideAmounts: hidden } = settings.data;
    return {
      status: "ready",
      data: {
        transactions: transactions.data,
        ...ledger,
        expenseCategories: categories.data.filter((c) => c.type !== "income"),
        incomeCategories: categories.data.filter((c) => c.type === "income"),
        budgets: budgets.data,
        savingsGoals: savings.data.goals,
        savingsMoves: savings.data.moves,
        categoryMap: new Map(categories.data.map((c) => [c.id, c])),
        settings: settings.data,
        today,
        money: {
          hidden,
          format: (amount) => (hidden ? HIDDEN : formatMoney(amount, { currency, notation })),
          signed: (amount) => (hidden ? HIDDEN : formatSigned(amount, { currency, notation })),
          compact: (amount) => (hidden ? HIDDEN : formatCompact(amount)),
        },
      },
    };
  }, [openError, transactions, ledger, categories, budgets, savings, settings, today]);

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
