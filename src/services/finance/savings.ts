import type { SavingsGoal, SavingsMove } from "@/types";
import type { DateRange } from "./periods";

const signed = (move: SavingsMove) => (move.kind === "deposit" ? move.amount : -move.amount);

/** Mis de côté moins retiré. Sur une période, négatif si l'on a surtout retiré. */
export function netSavings(moves: readonly SavingsMove[], range?: DateRange): number {
  return moves.reduce((sum, move) => (!range || (move.date >= range.start && move.date <= range.end) ? sum + signed(move) : sum), 0);
}

export interface GoalProgress {
  goal: SavingsGoal;
  saved: number;
  /** Part de la somme visée : 0,5 = 50 %. `null` sans somme visée. */
  ratio: number | null;
  /** Ce qu'il manque, jamais négatif. `null` sans somme visée. */
  remaining: number | null;
  reached: boolean;
}

export interface SavingsReport {
  /** Dans l'ordre reçu. */
  goals: GoalProgress[];
  total: number;
}

export function buildSavingsReport(goals: readonly SavingsGoal[], moves: readonly SavingsMove[]): SavingsReport {
  const saved = new Map<string, number>();
  for (const move of moves) saved.set(move.goalId, (saved.get(move.goalId) ?? 0) + signed(move));
  const progress = goals.map((goal) => {
    const amount = saved.get(goal.id) ?? 0;
    return {
      goal,
      saved: amount,
      ratio: goal.target ? amount / goal.target : null,
      remaining: goal.target ? Math.max(0, goal.target - amount) : null,
      reached: goal.target !== null && amount >= goal.target,
    };
  });
  return { goals: progress, total: progress.reduce((sum, { saved: amount }) => sum + amount, 0) };
}

/** Mouvements d'un objectif, du plus récent au plus ancien. */
export function goalMoves(moves: readonly SavingsMove[], goalId: string): SavingsMove[] {
  return moves.filter((move) => move.goalId === goalId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}
