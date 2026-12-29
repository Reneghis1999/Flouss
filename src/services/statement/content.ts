import {
  buildBudgetReport,
  buildFlowOverview,
  buildFlowSeries,
  buildSavingsReport,
  filterRange,
  formatPeriod,
  groupByDay,
  netSavings,
  sortTransactions,
  totalsByCategory,
  type BudgetUsage,
  type CategoryTotal,
  type FlowOverview,
  type FlowPoint,
  type Period,
  type TransactionGroup,
} from "@/services/finance";
import type { Budget, Category, Expense, Income, ISODate, SavingsGoal, SavingsMove, Transaction } from "@/types";
import { formatDayFull, formatRange } from "@/utils/dates";
import { capitalize, normalizeText } from "@/utils/text";

/*
 * Contenu du bilan à partager. Les chiffres viennent des mêmes calculs que les écrans : le fichier
 * ne peut pas dire autre chose que l'application.
 */

export interface StatementData {
  incomes: readonly Income[];
  expenses: readonly Expense[];
  budgets: readonly Budget[];
  savingsGoals: readonly SavingsGoal[];
  savingsMoves: readonly SavingsMove[];
  categoryMap: ReadonlyMap<string, Category>;
}

interface Named {
  name: string;
  color: string;
}

export type StatementShare = Named & CategoryTotal;
export type StatementBudget = Named & BudgetUsage;

export interface StatementGoal extends Named {
  saved: number;
  target: number | null;
}

export interface Statement {
  /** « Bilan de décembre 2026 » */
  title: string;
  /** « Du 1er au 31 décembre 2026 », puis la date d'arrêt si la période est en cours. */
  dates: string;
  flows: FlowOverview;
  /** Trimestre ou année : du premier mois noté au mois en cours. Vide s'il n'y en a qu'un. */
  months: FlowPoint[];
  expenses: StatementShare[];
  incomes: StatementShare[];
  /** Un budget vaut pour un mois : vide pour toute autre période. */
  budgets: StatementBudget[];
  /** `null` si rien n'a encore été mis de côté à la fin de la période. */
  savings: { moved: number; total: number; until: ISODate; goals: StatementGoal[] } | null;
  /** Du premier au dernier jour. */
  days: TransactionGroup[];
}

const UNKNOWN: Named = { name: "Catégorie supprimée", color: "#97A0AF" };

/** « 22 – 28 décembre 2026 » se lit « du 22 au 28 décembre 2026 » dans une phrase. */
const spoken = (range: string) => `du ${range.replace(" – ", " au ")}`;

/** « Bilan de décembre 2026 », « Bilan d'août 2026 », « Bilan du 4e trimestre 2026 » */
export function statementTitle(period: Period): string {
  const label = formatPeriod(period);
  switch (period.kind) {
    case "month": {
      const month = label.toLowerCase();
      return `Bilan ${/^[aeiou]/.test(month) ? "d'" : "de "}${month}`;
    }
    case "year":
      return `Bilan de l'${label.toLowerCase()}`;
    default:
      return `Bilan ${spoken(label)}`;
  }
}

/** « flouss-bilan-decembre-2026.pdf » */
export const statementFileName = (period: Period): string =>
  `flouss-bilan-${normalizeText(formatPeriod(period)).replace(/[^a-z0-9]+/g, "-")}.pdf`;

/** Les mois d'avant la première note n'ont pas « 0 F » de dépenses : on n'en sait rien. */
function notedMonths(data: StatementData, period: Period, today: ISODate): FlowPoint[] {
  const months = buildFlowSeries(data, period, "month");
  const noted = months.slice(months.findIndex((month) => month.count > 0)).filter((month) => month.count > 0 || month.start <= today);
  return noted.length > 1 ? noted : [];
}

export function buildStatement(data: StatementData, period: Period, today: ISODate): Statement {
  const { categoryMap, savingsMoves } = data;
  const named = (id: string): Named => categoryMap.get(id) ?? UNKNOWN;
  const expenses = filterRange(data.expenses, period);
  const incomes = filterRange(data.incomes, period);
  const flows = buildFlowOverview(data, period, today);

  const saved = savingsMoves.filter((move) => move.date <= period.end);
  const savings = buildSavingsReport(data.savingsGoals, saved);

  return {
    title: statementTitle(period),
    dates: capitalize(
      [
        // Le titre d'une journée ou d'une semaine dit déjà ses dates.
        period.kind !== "day" && period.kind !== "week" && spoken(formatRange(period.start, period.end)),
        flows.partial && `chiffres au ${formatDayFull(today)}`,
      ]
        .filter(Boolean)
        .join(", "),
    ),
    flows,
    months: period.kind === "quarter" || period.kind === "year" ? notedMonths(data, period, today) : [],
    expenses: totalsByCategory(expenses).map((total) => ({ ...total, ...named(total.categoryId) })),
    incomes: totalsByCategory(incomes).map((total) => ({ ...total, ...named(total.categoryId) })),
    budgets:
      period.kind === "month"
        ? buildBudgetReport(data.budgets, data.expenses, period).categories.map((usage) => ({ ...usage, ...named(usage.categoryId) }))
        : [],
    savings: saved.length
      ? {
          moved: netSavings(saved, period),
          total: savings.total,
          until: flows.partial ? today : period.end,
          // Un objectif créé après la période n'y avait encore rien.
          goals: savings.goals
            .filter(({ goal }) => saved.some((move) => move.goalId === goal.id))
            .map(({ goal, saved: amount }) => ({ name: goal.name, color: goal.color, saved: amount, target: goal.target })),
        }
      : null,
    days: groupByDay(sortTransactions<Transaction>([...incomes, ...expenses], "oldest")),
  };
}
