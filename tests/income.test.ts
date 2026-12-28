import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import { createBackup, importBackup, parseBackup, resetAllData } from "@/services/backup";
import { deleteBudget, setBudget } from "@/services/budgets";
import { addCategory, deleteCategory } from "@/services/categories";
import { readSettings } from "@/services/settings";
import { addTransaction, deleteTransaction, restoreTransaction, updateTransaction } from "@/services/transactions";
import type { TransactionInput } from "@/types";
import { expense } from "./fixtures";

const salary = (overrides: Partial<TransactionInput> = {}): TransactionInput => ({
  amount: 250_000,
  categoryId: "rev-salaire",
  description: "",
  date: "2026-12-28",
  paymentMethod: "transfer",
  ...overrides,
});

beforeEach(() => resetAllData());

describe("revenus enregistrés", () => {
  it("ajoute, modifie, supprime et restaure", async () => {
    const saved = await addTransaction("income", salary({ description: " Salaire   décembre " }));
    expect(saved).toMatchObject({ type: "income", amount: 250_000, description: "Salaire décembre" });
    await updateTransaction(saved.id, salary({ amount: 260_000, categoryId: "rev-freelance", date: "2026-11-30" }));
    const updated = (await db.transactions.get(saved.id))!;
    expect(updated).toMatchObject({ type: "income", amount: 260_000, categoryId: "rev-freelance", date: "2026-11-30" });
    await deleteTransaction(saved.id);
    expect(await db.transactions.count()).toBe(0);
    await restoreTransaction(updated);
    expect(await db.transactions.get(saved.id)).toEqual(updated);
  });

  it("exige une source, et une vraie source de revenus", async () => {
    await expect(addTransaction("income", salary({ categoryId: "" }))).rejects.toThrow("source");
    await expect(addTransaction("income", salary({ categoryId: "cat-business" }))).rejects.toThrow("réservée aux dépenses");
    await expect(addTransaction("expense", salary())).rejects.toThrow("réservée aux revenus");
    await expect(addTransaction("income", salary({ amount: -1 }))).rejects.toThrow("montant");
    expect(await db.transactions.count()).toBe(0);
  });

  it("ne range jamais une dépense dans une source de revenus en la modifiant", async () => {
    const taxi = await addTransaction("expense", salary({ categoryId: "cat-transport" }));
    await expect(updateTransaction(taxi.id, salary())).rejects.toThrow("réservée aux revenus");
    expect(await db.transactions.get(taxi.id)).toMatchObject({ type: "expense", categoryId: "cat-transport" });
  });

  it("accepte le même nom des deux côtés, pas deux fois du même", async () => {
    const values = { name: "Tontine", icon: "users", color: "#123456" };
    expect((await addCategory(values)).type).toBe("expense");
    expect((await addCategory(values, "income")).type).toBe("income");
    await expect(addCategory(values, "income")).rejects.toThrow("existe déjà");
  });

  it("ne déplace pas des revenus vers une catégorie de dépenses", async () => {
    const saved = await addTransaction("income", salary());
    await expect(deleteCategory("rev-salaire", "cat-autres")).rejects.toThrow("destination");
    expect(await deleteCategory("rev-salaire", "rev-autres")).toEqual({ moved: 1 });
    expect(await db.transactions.get(saved.id)).toMatchObject({ categoryId: "rev-autres", type: "income" });
  });
});

describe("budgets enregistrés", () => {
  it("fixe, remplace et retire une limite", async () => {
    await setBudget("cat-transport", 20_000);
    const first = (await db.budgets.get("cat-transport"))!;
    await setBudget("cat-transport", 30_000);
    expect(await db.budgets.toArray()).toMatchObject([{ categoryId: "cat-transport", amount: 30_000, createdAt: first.createdAt }]);
    await deleteBudget("cat-transport");
    expect(await db.budgets.count()).toBe(0);
  });

  it("refuse un montant nul et une source de revenus", async () => {
    await expect(setBudget("cat-transport", 0)).rejects.toThrow("supérieur à zéro");
    await expect(setBudget("rev-salaire", 1_000)).rejects.toThrow("pas des revenus");
  });

  it("disparaît avec sa catégorie, sans toucher aux dépenses", async () => {
    await setBudget("cat-shopping", 10_000);
    const saved = await addTransaction("expense", salary({ categoryId: "cat-shopping" }));
    await deleteCategory("cat-shopping", "cat-autres");
    expect(await db.budgets.count()).toBe(0);
    expect(await db.transactions.get(saved.id)).toMatchObject({ categoryId: "cat-autres" });
    // La sauvegarde reste donc toujours restaurable.
    expect(parseBackup(JSON.stringify(await createBackup(await readSettings()))).data.transactions).toHaveLength(1);
  });
});

describe("anciennes sauvegardes (version 1, dépenses seules)", () => {
  const oldFile = () => {
    const strip = <T extends { type?: unknown }>({ type: _, ...rest }: T) => rest;
    return {
      app: "flouss",
      schemaVersion: 1,
      appVersion: "1.0.0",
      exportedAt: "2026-12-20T10:00:00.000Z",
      data: {
        categories: [
          { id: "cat-alimentation", name: "Alimentation", icon: "utensils", color: "#E63946", createdAt: 5, updatedAt: 5 },
          { id: "perso", name: "Tontine", icon: "users", color: "#123456", createdAt: 6, updatedAt: 6 },
        ],
        expenses: [strip(expense("2026-12-01", 700, { id: "a" })), strip(expense("2026-12-02", 900, { id: "b", categoryId: "perso" }))],
        preferences: { currencyNotation: "short" },
      },
    };
  };

  it("deviennent des transactions de type dépense, et les sources de revenus restent là", async () => {
    await importBackup(parseBackup(JSON.stringify(oldFile())), "replace");
    expect(await db.transactions.toArray()).toMatchObject([
      { id: "a", type: "expense", amount: 700 },
      { id: "b", type: "expense", amount: 900 },
    ]);
    const all = await db.categories.toArray();
    expect(all.filter((c) => c.type === "expense").map((c) => c.id).sort()).toEqual(["cat-alimentation", "perso"]);
    expect(all.filter((c) => c.type === "income")).toHaveLength(9);
    await expect(addTransaction("income", salary())).resolves.toMatchObject({ type: "income" });
  });

  it("s'ajoutent sans toucher aux revenus ni aux sources personnalisées", async () => {
    const kept = await addTransaction("income", salary());
    await db.categories.update("rev-salaire", { name: "Paie", updatedAt: Date.now() });
    expect(await importBackup(parseBackup(JSON.stringify(oldFile())), "merge")).toEqual({ added: 2, updated: 0, unchanged: 0, savings: 0 });
    expect(await db.transactions.get(kept.id)).toEqual(kept);
    expect(await db.categories.get("rev-salaire")).toMatchObject({ name: "Paie" });
  });

  it("restent refusées clairement si elles sont abîmées", () => {
    const broken = (edit: (file: ReturnType<typeof oldFile>) => void) => {
      const file = oldFile();
      edit(file);
      return () => parseBackup(JSON.stringify(file));
    };
    expect(broken((f) => (f.data.expenses[1].amount = -5))).toThrow("La transaction n° 2 du fichier est invalide (montant)");
    expect(broken((f) => ((f.data as { expenses: unknown }).expenses = "x"))).toThrow("incomplet");
    expect(broken((f) => ((f as { data: unknown }).data = null))).toThrow("incomplet");
    expect(broken((f) => (f.data.expenses[0].categoryId = "x"))).toThrow("catégorie absente");
  });
});
