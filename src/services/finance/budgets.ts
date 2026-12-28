import type { Budget, Expense } from "@/types";
import type { DateRange } from "./periods";
import { filterRange, totalsByCategory } from "./stats";

/** À partir de cette part consommée, un budget est signalé comme presque atteint. */
export const BUDGET_NEAR_RATIO = 0.8;

export type BudgetState = "ok" | "near" | "reached" | "over";

export interface BudgetUsage {
  planned: number;
  spent: number;
  /** Négatif quand le budget est dépassé. */
  remaining: number;
  /** Part consommée : 0,5 = 50 %. Dépasse 1 en cas de dépassement. */
  ratio: number;
  state: BudgetState;
}

export interface CategoryBudget extends BudgetUsage {
  categoryId: string;
}

export function budgetUsage(planned: number, spent: number): BudgetUsage {
  const ratio = planned ? spent / planned : 0;
  return {
    planned,
    spent,
    remaining: planned - spent,
    ratio,
    state: spent > planned ? "over" : spent === planned ? "reached" : ratio >= BUDGET_NEAR_RATIO ? "near" : "ok",
  };
}

export interface BudgetReport {
  /** Du plus consommé au moins consommé. */
  categories: CategoryBudget[];
  /** Ensemble des budgets fixés. Les dépenses sans budget n'y sont pas comptées. */
  total: BudgetUsage;
}

/** Budgets d'un mois. Seules les dépenses comptent : un revenu ne change jamais un budget. */
export function buildBudgetReport(budgets: readonly Budget[], expenses: readonly Expense[], month: DateRange): BudgetReport {
  const spent = new Map(totalsByCategory(filterRange(expenses, month)).map((c) => [c.categoryId, c.total]));
  const categories = budgets
    .map(({ categoryId, amount }) => ({ categoryId, ...budgetUsage(amount, spent.get(categoryId) ?? 0) }))
    .sort((a, b) => b.ratio - a.ratio || a.categoryId.localeCompare(b.categoryId));
  return {
    categories,
    total: budgetUsage(
      categories.reduce((sum, c) => sum + c.planned, 0),
      categories.reduce((sum, c) => sum + c.spent, 0),
    ),
  };
}
