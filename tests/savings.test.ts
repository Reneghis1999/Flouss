import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import { createBackup, importBackup, parseBackup, resetAllData } from "@/services/backup";
import { buildDashboard, buildSavingsReport, getPeriod, goalMoves, netSavings } from "@/services/finance";
import { addGoal, addMove, deleteGoal, deleteMove, restoreGoal, restoreMove, updateGoal } from "@/services/savings";
import { readSettings } from "@/services/settings";
import type { SavingsGoalInput, SavingsKind } from "@/types";
import { expense, income } from "./fixtures";

const phone: SavingsGoalInput = { name: "Téléphone", icon: "smartphone", color: "#2F74F0", target: 100_000 };
const move = (goalId: string | null, kind: SavingsKind, amount: number, date = "2026-12-28") => addMove({ goalId, kind, amount, date });
const report = async () => buildSavingsReport(await db.savingsGoals.toArray(), await db.savingsMoves.toArray());

beforeEach(() => resetAllData());

describe("épargne", () => {
  it("suit chaque objectif et le total", async () => {
    const goal = await addGoal(phone);
    const free = await addGoal({ ...phone, name: "Urgences", target: null });
    await move(goal.id, "deposit", 60_000);
    await move(goal.id, "withdrawal", 15_000);
    await move(free.id, "deposit", 5_000);

    const { goals, total } = await report();
    const find = (id: string) => goals.find((g) => g.goal.id === id);
    expect(total).toBe(50_000);
    expect(find(goal.id)).toMatchObject({ saved: 45_000, ratio: 0.45, remaining: 55_000, reached: false });
    expect(find(free.id)).toMatchObject({ saved: 5_000, ratio: null, remaining: null, reached: false });

    await move(goal.id, "deposit", 70_000);
    expect((await report()).goals.find((g) => g.goal.id === goal.id)).toMatchObject({ saved: 115_000, remaining: 0, reached: true });
  });

  it("crée « Mon épargne » au premier versement, en une seule fois", async () => {
    await move(null, "deposit", 2_000);
    expect(await db.savingsGoals.toArray()).toMatchObject([{ name: "Mon épargne", target: null }]);
    expect((await report()).total).toBe(2_000);
    // Un versement refusé ne laisse pas d'objectif vide derrière lui.
    await resetAllData();
    await expect(move(null, "withdrawal", 500)).rejects.toThrow("autant de côté");
    expect(await db.savingsGoals.count()).toBe(0);
  });

  it("ne laisse jamais retirer plus que ce qui est de côté", async () => {
    const goal = await addGoal(phone);
    const deposit = await move(goal.id, "deposit", 10_000);
    await expect(move(goal.id, "withdrawal", 10_001)).rejects.toThrow("autant de côté");
    const withdrawal = await move(goal.id, "withdrawal", 4_000);
    await expect(deleteMove(deposit.id)).rejects.toThrow("déjà été retirée");
    await deleteMove(withdrawal.id);
    await deleteMove(deposit.id);
    await restoreMove(deposit);
    expect((await report()).total).toBe(10_000);
  });

  it("refuse une saisie invalide sans rien écrire", async () => {
    const goal = await addGoal(phone);
    await expect(addGoal({ ...phone, name: "  telephone " })).rejects.toThrow("déjà un objectif");
    await expect(addGoal({ ...phone, name: " " })).rejects.toThrow("nom");
    await expect(addGoal({ ...phone, name: "Moto", target: 0 })).rejects.toThrow("somme visée");
    await expect(move(goal.id, "deposit", 0)).rejects.toThrow("supérieur à zéro");
    await expect(move(goal.id, "deposit", 10.5)).rejects.toThrow("supérieur à zéro");
    await expect(move(goal.id, "deposit", 500, "2026-02-31")).rejects.toThrow("date");
    await expect(move("inconnu", "deposit", 500)).rejects.toThrow("n'existe plus");
    expect([await db.savingsGoals.count(), await db.savingsMoves.count()]).toEqual([1, 0]);
  });

  it("modifie, supprime et restaure un objectif avec ses mouvements", async () => {
    const goal = await addGoal(phone);
    await updateGoal(goal.id, { ...phone, name: "iPhone", target: 200_000 });
    await move(goal.id, "deposit", 1_000, "2026-12-01");
    await move(goal.id, "deposit", 2_000, "2026-12-20");
    expect(goalMoves(await db.savingsMoves.toArray(), goal.id).map((m) => m.amount)).toEqual([2_000, 1_000]);

    const removed = await deleteGoal(goal.id);
    expect([await db.savingsGoals.count(), await db.savingsMoves.count()]).toEqual([0, 0]);
    await restoreGoal(removed);
    expect((await report()).goals).toMatchObject([{ goal: { name: "iPhone", target: 200_000 }, saved: 3_000 }]);
  });

  it("ne change ni les revenus, ni les dépenses, ni le solde", async () => {
    const goal = await addGoal(phone);
    await move(goal.id, "deposit", 20_000);
    await move(goal.id, "deposit", 7_000, "2026-11-30");
    const today = "2026-12-28";
    const month = getPeriod("month", today);
    const { flows } = buildDashboard({ incomes: [income(today, 50_000)], expenses: [expense(today, 10_000)] }, month, today);
    expect(flows).toMatchObject({ income: 50_000, expense: 10_000, balance: 40_000 });
    expect(netSavings(await db.savingsMoves.toArray(), month)).toBe(20_000);
  });
});

describe("épargne dans les sauvegardes", () => {
  const file = async () => JSON.parse(JSON.stringify(await createBackup(await readSettings())));

  it("fusionne sans doublon", async () => {
    const goal = await addGoal(phone);
    await move(goal.id, "deposit", 5_000);
    const backup = await file();
    await move(goal.id, "deposit", 300);
    expect(await importBackup(parseBackup(JSON.stringify(backup)), "merge")).toMatchObject({ savings: 0 });
    expect((await report()).total).toBe(5_300);
    await resetAllData();
    expect(await importBackup(parseBackup(JSON.stringify(backup)), "merge")).toMatchObject({ savings: 1 });
    expect((await report()).total).toBe(5_000);
  });

  it("lit encore une sauvegarde faite avant l'épargne", async () => {
    const backup = await file();
    delete backup.data.savingsGoals;
    delete backup.data.savingsMoves;
    backup.schemaVersion = 2;
    expect(parseBackup(JSON.stringify(backup)).data).toMatchObject({ savingsGoals: [], savingsMoves: [] });
  });

  it("refuse un mouvement sans objectif ou au montant invalide", async () => {
    await move(null, "deposit", 5_000);
    const orphan = await file();
    orphan.data.savingsGoals = [];
    expect(() => parseBackup(JSON.stringify(orphan))).toThrow("n'a pas d'objectif");
    const negative = await file();
    negative.data.savingsMoves[0].amount = -1;
    expect(() => parseBackup(JSON.stringify(negative))).toThrow("Le mouvement d'épargne n° 1 du fichier est invalide (montant)");
  });
});
