import type { Expense, Income, ISODate, Transaction } from "@/types";
import { maxDate } from "@/utils/dates";
import type { DateRange, Period } from "./periods";
import { getComparison } from "./periods";
import { buildSeries, filterRange, sumAmounts, summarize, variation, type Granularity, type Summary, type Variation } from "./stats";

/*
 * Revenus face aux dépenses.
 *
 * Le solde est THÉORIQUE : revenus notés moins dépenses notées, sur la période demandée et rien
 * d'autre. Il part donc de zéro à chaque période. Ce n'est jamais le solde d'un compte bancaire,
 * et les écrans doivent le dire.
 */

/** Les deux listes restent séparées de bout en bout : aucune fonction ne les additionne. */
export interface Ledger {
  incomes: readonly Income[];
  expenses: readonly Expense[];
}

export function splitTransactions(transactions: readonly Transaction[]): { incomes: Income[]; expenses: Expense[] } {
  const incomes: Income[] = [];
  const expenses: Expense[] = [];
  for (const transaction of transactions) {
    if (transaction.type === "income") incomes.push(transaction);
    else expenses.push(transaction);
  }
  return { incomes, expenses };
}

export const incomeTotal = (incomes: readonly Income[], range: DateRange): number => sumAmounts(filterRange(incomes, range));

export const expenseTotal = (expenses: readonly Expense[], range: DateRange): number => sumAmounts(filterRange(expenses, range));

export const theoreticalBalance = (income: number, expense: number): number => income - expense;

export interface Flows {
  income: number;
  expense: number;
  /** Solde théorique : `income - expense`. */
  balance: number;
}

const toFlows = (income: number, expense: number): Flows => ({ income, expense, balance: theoreticalBalance(income, expense) });

export const flowsIn = ({ incomes, expenses }: Ledger, range: DateRange): Flows =>
  toFlows(incomeTotal(incomes, range), expenseTotal(expenses, range));

export interface FlowComparison {
  income: Variation;
  expense: Variation;
  /** Écart en francs seulement : un pourcentage n'a pas de sens quand un solde peut être négatif. */
  balance: Pick<Variation, "current" | "previous" | "delta">;
}

/** Compare deux périodes quelconques. */
export function compareFlows(ledger: Ledger, current: DateRange, previous: DateRange): FlowComparison {
  const now = flowsIn(ledger, current);
  const before = flowsIn(ledger, previous);
  return {
    income: variation(now.income, before.income),
    expense: variation(now.expense, before.expense),
    balance: { current: now.balance, previous: before.balance, delta: now.balance - before.balance },
  };
}

export interface FlowOverview extends Flows {
  period: Period;
  /** Total, nombre, moyenne et plus gros montant de chaque côté. */
  incomes: Summary<Income>;
  expenses: Summary<Expense>;
  /** Nombre de transactions, revenus et dépenses confondus. */
  count: number;
  /** Face à la période précédente, à durée écoulée égale. */
  comparison: FlowComparison;
  partial: boolean;
}

/** Les indicateurs financiers d'une période, calculés une seule fois. */
export function buildFlowOverview(ledger: Ledger, period: Period, today: ISODate): FlowOverview {
  const incomes = summarize(filterRange(ledger.incomes, period));
  const expenses = summarize(filterRange(ledger.expenses, period));
  const { current, previous, partial } = getComparison(period, today);
  return {
    ...toFlows(incomes.total, expenses.total),
    period,
    incomes,
    expenses,
    count: incomes.count + expenses.count,
    comparison: compareFlows(ledger, current, previous),
    partial,
  };
}

export interface FlowPoint extends Flows {
  start: ISODate;
  end: ISODate;
  count: number;
}

/** Entrées et sorties par jour, semaine ou mois. Les pas vides valent 0. */
export function buildFlowSeries({ incomes, expenses }: Ledger, range: DateRange, granularity: Granularity): FlowPoint[] {
  const out = buildSeries(expenses, range, granularity);
  return buildSeries(incomes, range, granularity).map((entry, i) => ({
    start: entry.start,
    end: entry.end,
    count: entry.count + out[i].count,
    ...toFlows(entry.total, out[i].total),
  }));
}

export interface BalancePoint {
  date: ISODate;
  /** Solde théorique cumulé depuis le début de la période. `null` pour un jour à venir. */
  balance: number | null;
}

/** Évolution du solde, jour après jour. Le dernier point connu est le solde affiché pour la période. */
export function buildBalanceSeries(ledger: Ledger, range: DateRange, today: ISODate): BalancePoint[] {
  const days = buildFlowSeries(ledger, range, "day");
  // Une transaction importée peut être datée de demain : la courbe va alors jusqu'à elle.
  const last = days.reduce((max, day) => (day.count ? maxDate(max, day.start) : max), today);
  let balance = 0;
  return days.map(({ start, balance: net }) => {
    balance += net;
    return { date: start, balance: start <= last ? balance : null };
  });
}
