import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FloussDatabase } from "@/database/db";
import { recoverLateExpenses } from "@/database/legacy-expenses";
import * as defaults from "@/database/default-categories";

/** La base telle que FLOUSS 1.0 la crée. */
function openOldVersion(name: string) {
  const old = new Dexie(name);
  old.version(1).stores({
    expenses: "id, date, categoryId",
    categories: "id",
    settings: "key",
    conversations: "id, updatedAt",
    messages: "id, conversationId",
  });
  return old;
}

const oldExpense = (id: string, amount: number, extra = {}) => ({
  id,
  amount,
  categoryId: "cat-transport",
  description: `Note ${id}`,
  date: "2026-12-01",
  paymentMethod: "tmoney",
  createdAt: 10,
  updatedAt: 10,
  ...extra,
});

const oldCategory = (id: string, name: string) => ({ id, name, icon: "bus", color: "#2F74F0", createdAt: 1, updatedAt: 1 });

let count = 0;
async function seedOldVersion(expenses: object[]) {
  const name = `ancienne-${(count += 1)}`;
  const old = openOldVersion(name);
  await old.open();
  await old.table("categories").bulkAdd([oldCategory("cat-transport", "Transport"), oldCategory("cat-autres", "Autres")]);
  await old.table("expenses").bulkAdd(expenses);
  await old.table("settings").add({ key: "hideAmounts", value: true });
  await old.table("conversations").add({ id: "c", title: "Question", createdAt: 1, updatedAt: 1 });
  old.close();
  return name;
}

afterEach(() => vi.restoreAllMocks());

describe("passage de FLOUSS 2 à FLOUSS 3", () => {
  it("ajoute l'épargne sans toucher à une seule ligne existante", async () => {
    const name = "version-2";
    const old = openOldVersion(name);
    old.version(2).stores({ transactions: "id, date, categoryId, type", budgets: "categoryId" });
    await old.open();
    const rows: Record<string, object[]> = {
      transactions: Array.from({ length: 300 }, (_, i) => oldExpense(`t${i}`, 100 + i, { type: i % 5 ? "expense" : "income" })),
      budgets: [{ categoryId: "cat-transport", amount: 9_000, createdAt: 1, updatedAt: 1 }],
      categories: [{ ...oldCategory("cat-transport", "Transport"), type: "expense" }],
      settings: [{ key: "hideAmounts", value: true }],
      expenses: [oldExpense("t1", 101)],
    };
    for (const [table, items] of Object.entries(rows)) await old.table(table).bulkAdd(items);
    const before = Object.fromEntries(await Promise.all(Object.keys(rows).map(async (table) => [table, await old.table(table).toArray()])));
    old.close();

    const db = new FloussDatabase(name);
    for (const table of Object.keys(rows)) expect(await db.table(table).toArray()).toEqual(before[table]);
    expect(await db.savingsGoals.count()).toBe(0);
    expect(await db.savingsMoves.count()).toBe(0);
    db.close();
  });
});

describe("passage de FLOUSS 1 à FLOUSS 2", () => {
  it("garde chaque dépense au franc près et la marque comme dépense", async () => {
    const before = Array.from({ length: 500 }, (_, i) => oldExpense(`e${i}`, 100 + i * 7));
    const name = await seedOldVersion(before);

    const db = new FloussDatabase(name);
    const after = await db.transactions.orderBy("id").toArray();
    expect(after).toHaveLength(500);
    expect(after.every((t) => t.type === "expense")).toBe(true);
    const byId = new Map(after.map(({ type: _, ...rest }) => [rest.id, rest]));
    for (const expense of before) expect(byId.get(expense.id)).toEqual(expense);

    // Le reste suit : catégories typées, sources de revenus, réglages, conversations, copie de secours.
    expect(await db.categories.get("cat-transport")).toMatchObject({ name: "Transport", type: "expense" });
    expect(await db.categories.filter((c) => c.type === "income").count()).toBe(9);
    expect(await db.settings.get("hideAmounts")).toMatchObject({ value: true });
    expect(await db.conversations.count()).toBe(1);
    expect(await db.table("expenses").count()).toBe(500);
    db.close();
  });

  it("laisse tout intact si la migration échoue, puis réussit au prochain essai", async () => {
    const name = await seedOldVersion([oldExpense("a", 500), oldExpense("b", 700)]);
    // La panne survient après la copie des dépenses, avant la fin de la migration.
    vi.spyOn(defaults, "createIncomeCategories").mockImplementationOnce(() => {
      throw new Error("coupure");
    });
    const failing = new FloussDatabase(name);
    await expect(failing.open()).rejects.toThrow("coupure");
    failing.close();

    const old = openOldVersion(name);
    await old.open();
    expect(await old.table("expenses").toArray()).toEqual([oldExpense("a", 500), oldExpense("b", 700)]);
    old.close();

    const db = new FloussDatabase(name);
    expect(await db.transactions.count()).toBe(2);
    db.close();
  });

  it("récupère ce qu'une ancienne version a noté après coup", async () => {
    const name = await seedOldVersion([oldExpense("a", 500), oldExpense("supprimee", 900), oldExpense("corrigee", 300)]);
    let db = new FloussDatabase(name);
    await db.transactions.delete("supprimee");
    expect(await recoverLateExpenses(db)).toBe(0);
    db.close();

    const old = openOldVersion(name);
    await old.open();
    await old.table("categories").add(oldCategory("nouvelle", "Zem"));
    await old.table("expenses").add(oldExpense("tardive", 999, { categoryId: "nouvelle", updatedAt: 50 }));
    await old.table("expenses").add(oldExpense("egaree", 111, { categoryId: "rev-salaire", updatedAt: 50 }));
    await old.table("expenses").update("corrigee", { amount: 350, updatedAt: 60 });
    old.close();

    db = new FloussDatabase(name);
    expect(await recoverLateExpenses(db)).toBe(3);
    expect(await db.transactions.get("tardive")).toMatchObject({ type: "expense", amount: 999, categoryId: "nouvelle" });
    expect(await db.transactions.get("tardive")).not.toHaveProperty("seenAt");
    expect(await db.transactions.get("egaree")).toMatchObject({ categoryId: "cat-autres" });
    expect(await db.transactions.get("corrigee")).toMatchObject({ amount: 350 });
    expect(await db.categories.get("nouvelle")).toMatchObject({ type: "expense" });

    // Une seule fois : ce qui est supprimé ensuite ne réapparaît pas.
    await db.transactions.delete("tardive");
    expect(await recoverLateExpenses(db)).toBe(0);
    expect(await db.transactions.get("supprimee")).toBeUndefined();
    expect(await db.transactions.get("tardive")).toBeUndefined();
    db.close();
  });

  it("n'écrase pas une correction faite dans la nouvelle version", async () => {
    const name = await seedOldVersion([oldExpense("a", 500)]);
    const db = new FloussDatabase(name);
    await db.transactions.update("a", { amount: 800, updatedAt: 100 });
    await db.table("expenses").update("a", { amount: 600, updatedAt: 50 });
    expect(await recoverLateExpenses(db)).toBe(0);
    expect(await db.transactions.get("a")).toMatchObject({ amount: 800 });
    db.close();
  });
});
