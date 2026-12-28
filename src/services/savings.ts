import { db } from "@/database/db";
import { UserError } from "@/database/errors";
import { SAVINGS_KINDS, type ISODate, type SavingsGoal, type SavingsGoalInput, type SavingsKind, type SavingsMove } from "@/types";
import { isISODate } from "@/utils/dates";
import { createId } from "@/utils/id";
import { isValidAmount } from "@/utils/money";
import { normalizeText } from "@/utils/text";
import { netSavings } from "./finance/savings";

export const MAX_GOAL_NAME_LENGTH = 40;

/** Pour mettre de côté sans rien préparer : l'objectif créé au premier versement. */
export const FIRST_GOAL: SavingsGoalInput = { name: "Mon épargne", icon: "piggy-bank", color: "#E63946", target: null };

async function clean(input: SavingsGoalInput, ownId?: string): Promise<SavingsGoalInput> {
  const name = input.name.replace(/\s+/g, " ").trim().slice(0, MAX_GOAL_NAME_LENGTH);
  if (!name) throw new UserError("Donne un nom à cet objectif.");
  if (input.target !== null && !isValidAmount(input.target)) throw new UserError("La somme visée doit être supérieure à zéro.");
  const goals = await db.savingsGoals.toArray();
  if (goals.some((goal) => goal.id !== ownId && normalizeText(goal.name) === normalizeText(name))) {
    throw new UserError(`Tu as déjà un objectif « ${name} ».`);
  }
  return { name, icon: input.icon, color: input.color, target: input.target };
}

export async function addGoal(input: SavingsGoalInput): Promise<SavingsGoal> {
  return db.transaction("rw", db.savingsGoals, async () => {
    const values = await clean(input);
    const now = Date.now();
    const goal: SavingsGoal = { id: createId(), ...values, createdAt: now, updatedAt: now };
    await db.savingsGoals.add(goal);
    return goal;
  });
}

export async function updateGoal(id: string, input: SavingsGoalInput): Promise<void> {
  await db.transaction("rw", db.savingsGoals, async () => {
    if (!(await db.savingsGoals.get(id))) throw new UserError("Cet objectif n'existe plus.");
    await db.savingsGoals.update(id, { ...(await clean(input, id)), updatedAt: Date.now() });
  });
}

/** Un objectif et tous ses mouvements, pour pouvoir annuler sa suppression. */
export interface RemovedGoal {
  goal: SavingsGoal;
  moves: SavingsMove[];
}

export async function deleteGoal(id: string): Promise<RemovedGoal> {
  return db.transaction("rw", db.savingsGoals, db.savingsMoves, async () => {
    const goal = await db.savingsGoals.get(id);
    if (!goal) throw new UserError("Cet objectif n'existe plus.");
    const moves = await db.savingsMoves.where("goalId").equals(id).toArray();
    await db.savingsMoves.bulkDelete(moves.map((move) => move.id));
    await db.savingsGoals.delete(id);
    return { goal, moves };
  });
}

export async function restoreGoal({ goal, moves }: RemovedGoal): Promise<void> {
  await db.transaction("rw", db.savingsGoals, db.savingsMoves, async () => {
    await db.savingsGoals.put(goal);
    await db.savingsMoves.bulkPut(moves);
  });
}

export interface SavingsMoveInput {
  /** `null` : premier versement, `FIRST_GOAL` est créé au passage. */
  goalId: string | null;
  kind: SavingsKind;
  amount: number;
  date: ISODate;
}

/** Met de côté ou retire. On ne retire jamais plus que ce qui a été mis de côté. */
export async function addMove({ goalId, kind, amount, date }: SavingsMoveInput): Promise<SavingsMove> {
  if (!SAVINGS_KINDS.includes(kind)) throw new UserError("Ce mouvement n'existe pas.");
  if (!isValidAmount(amount)) throw new UserError("Saisis un montant supérieur à zéro.");
  if (!isISODate(date)) throw new UserError("La date n'est pas valide.");
  return db.transaction("rw", db.savingsGoals, db.savingsMoves, async () => {
    const goal = goalId === null ? await addGoal(FIRST_GOAL) : await db.savingsGoals.get(goalId);
    if (!goal) throw new UserError("Cet objectif n'existe plus.");
    if (kind === "withdrawal" && netSavings(await db.savingsMoves.where("goalId").equals(goal.id).toArray()) < amount) {
      throw new UserError(`Tu n'as pas mis autant de côté pour « ${goal.name} ».`);
    }
    const now = Date.now();
    const move: SavingsMove = { id: createId(), goalId: goal.id, kind, amount, date, createdAt: now, updatedAt: now };
    await db.savingsMoves.add(move);
    return move;
  });
}

export async function deleteMove(id: string): Promise<void> {
  await db.transaction("rw", db.savingsMoves, async () => {
    const move = await db.savingsMoves.get(id);
    if (!move) return;
    const others = (await db.savingsMoves.where("goalId").equals(move.goalId).toArray()).filter((other) => other.id !== id);
    if (netSavings(others) < 0) throw new UserError("Une partie de cette somme a déjà été retirée. Supprime d'abord le retrait.");
    await db.savingsMoves.delete(id);
  });
}

export async function restoreMove(move: SavingsMove): Promise<void> {
  await db.savingsMoves.put(move);
}
