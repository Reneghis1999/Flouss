import Dexie from "dexie";
import { beforeEach, describe, expect, it } from "vitest";
import { FloussDatabase, db } from "@/database/db";
import { toUserMessage } from "@/database/errors";
import { createBackup, importBackup, parseBackup, resetAllData, toCSV } from "@/services/backup";
import { addCategory, deleteCategory, updateCategory } from "@/services/categories";
import { addExpense, deleteExpense, restoreExpense, updateExpense } from "@/services/expenses";
import { DEFAULT_SETTINGS, readSettings, saveSettings } from "@/services/settings";
import type { ExpenseInput } from "@/types";
import { categories, expense } from "./fixtures";

const input = (overrides: Partial<ExpenseInput> = {}): ExpenseInput => ({
  amount: 2_000,
  categoryId: "cat-coiffure",
  description: "",
  date: "2026-12-28",
  paymentMethod: "cash",
  ...overrides,
});

beforeEach(() => resetAllData());

describe("dépenses", () => {
  it("survit à la fermeture de la base", async () => {
    const saved = await addExpense(input({ description: "  Coupe   dégradé " }));
    db.close();
    const reopened = new FloussDatabase();
    expect(await reopened.expenses.get(saved.id)).toMatchObject({ amount: 2_000, description: "Coupe dégradé" });
    reopened.close();
    await db.open();
  });

  it("refuse une saisie invalide sans rien écrire", async () => {
    await expect(addExpense(input({ amount: 0 }))).rejects.toThrow("montant");
    await expect(addExpense(input({ amount: 12.5 }))).rejects.toThrow("montant");
    await expect(addExpense(input({ categoryId: "" }))).rejects.toThrow("catégorie");
    await expect(addExpense(input({ categoryId: "disparue" }))).rejects.toThrow("n'existe plus");
    await expect(addExpense(input({ date: "2026-02-30" }))).rejects.toThrow("date");
    expect(await db.expenses.count()).toBe(0);
  });

  it("modifie, supprime et restaure", async () => {
    const saved = await addExpense(input());
    await updateExpense(saved.id, input({ amount: 2_500, paymentMethod: null }));
    const updated = (await db.expenses.get(saved.id))!;
    expect(updated).toMatchObject({ amount: 2_500, paymentMethod: null, createdAt: saved.createdAt });
    await deleteExpense(saved.id);
    expect(await db.expenses.count()).toBe(0);
    await expect(updateExpense(saved.id, input())).rejects.toThrow("n'existe plus");
    await restoreExpense(updated);
    expect(await db.expenses.get(saved.id)).toEqual(updated);
  });
});

describe("catégories", () => {
  it("installe les douze catégories de départ une seule fois", async () => {
    expect(await db.categories.count()).toBe(12);
    db.close();
    await db.open();
    expect(await db.categories.count()).toBe(12);
  });

  it("refuse les doublons, accents et casse ignorés", async () => {
    const values = { icon: "gift", color: "#123456" };
    await expect(addCategory({ name: "santé ", ...values })).rejects.toThrow("existe déjà");
    const gifts = await addCategory({ name: "Cadeaux", ...values });
    await updateCategory(gifts.id, { name: "Cadeaux", icon: "gift", color: "#654321" });
    expect(await db.categories.get(gifts.id)).toMatchObject({ color: "#654321" });
  });

  it("déplace les dépenses avant de supprimer une catégorie utilisée", async () => {
    const saved = await addExpense(input());
    await expect(deleteCategory("cat-coiffure")).rejects.toThrow("Choisis où déplacer");
    expect(await db.categories.get("cat-coiffure")).toBeDefined();
    expect(await deleteCategory("cat-coiffure", "cat-autres")).toEqual({ moved: 1 });
    expect(await db.expenses.get(saved.id)).toMatchObject({ categoryId: "cat-autres" });
    expect(await deleteCategory("cat-shopping")).toEqual({ moved: 0 });
  });

  it("garde toujours une catégorie", async () => {
    const ids = await db.categories.toCollection().primaryKeys();
    for (const id of ids.slice(1)) await deleteCategory(id);
    await expect(deleteCategory(ids[0])).rejects.toThrow("au moins une");
  });
});

describe("réglages", () => {
  it("complète avec les valeurs par défaut", async () => {
    await saveSettings({ hideAmounts: true });
    expect(await readSettings()).toEqual({ ...DEFAULT_SETTINGS, hideAmounts: true });
  });
});

describe("sauvegarde et restauration", () => {
  const roundTrip = async () => JSON.stringify(await createBackup(await readSettings()));

  it("restaure à l'identique après une réinitialisation", async () => {
    const custom = await addCategory({ name: "Tontine", icon: "users", color: "#0e9f8e" });
    await addExpense(input({ categoryId: custom.id, description: "Semaine 3 ; « spéciale »" }));
    await saveSettings({ currencyNotation: "short" });
    const file = await roundTrip();
    const before = { expenses: await db.expenses.toArray(), categories: await db.categories.toArray() };

    await resetAllData();
    expect(await db.expenses.count()).toBe(0);
    expect(await db.categories.get(custom.id)).toBeUndefined();

    await importBackup(parseBackup(file), "replace");
    expect({ expenses: await db.expenses.toArray(), categories: await db.categories.toArray() }).toEqual(before);
    expect(await readSettings()).toMatchObject({ currencyNotation: "short" });
  });

  it("fusionne sans doublon et garde la version la plus récente", async () => {
    const kept = await addExpense(input());
    const file = parseBackup(await roundTrip());
    await db.expenses.update(kept.id, { amount: 9_000, updatedAt: kept.updatedAt + 1_000 });
    const local = await addExpense(input({ amount: 100 }));
    file.data.expenses.push(expense("2026-12-01", 700, { id: "nouveau" }));

    expect(await importBackup(file, "merge")).toEqual({ added: 1, updated: 0, unchanged: 1 });
    expect(await db.expenses.count()).toBe(3);
    expect(await db.expenses.get(kept.id)).toMatchObject({ amount: 9_000 });
    expect(await db.expenses.get(local.id)).toBeDefined();
  });

  it("rejette les fichiers douteux avec un message clair", async () => {
    await addExpense(input());
    const valid = JSON.parse(await roundTrip());
    const variant = (edit: (b: typeof valid) => void) => {
      const copy = structuredClone(valid);
      edit(copy);
      return () => parseBackup(JSON.stringify(copy));
    };
    expect(() => parseBackup("{oups")).toThrow("JSON lisible");
    expect(() => parseBackup('{"app":"autre"}')).toThrow("pas une sauvegarde FLOUSS");
    expect(variant((b) => (b.schemaVersion = 99))).toThrow("plus récente");
    expect(variant((b) => (b.data.expenses[0].amount = -5))).toThrow("La dépense n° 1 du fichier est invalide (montant)");
    expect(variant((b) => (b.data.expenses[0].amount = 10.5))).toThrow("montant");
    expect(variant((b) => (b.data.expenses[0].date = "2026-02-31"))).toThrow("date");
    expect(variant((b) => (b.data.expenses[0].categoryId = "x"))).toThrow("catégorie absente");
    expect(variant((b) => b.data.expenses.push(b.data.expenses[0]))).toThrow("double");
    expect(variant((b) => delete b.data.categories)).toThrow("incomplet");
    expect(await db.expenses.count()).toBe(1);
  });

  it("annule tout si l'import échoue en cours de route", async () => {
    await addExpense(input());
    const file = parseBackup(await roundTrip());
    file.data.expenses.push({ ...file.data.expenses[0] }); // clé en double → échec de l'écriture
    await expect(importBackup(file, "replace")).rejects.toThrow();
    expect(await db.expenses.count()).toBe(1);
    expect(await db.categories.count()).toBe(12);
  });

  it("produit un CSV lisible par Excel et sans formule active", () => {
    const csv = toCSV(
      [
        expense("2026-12-28", 2_000, { description: 'Pain ; "complet"', paymentMethod: "tmoney" }),
        expense("2026-12-01", 500, { description: "=SOMME(A1)" }),
      ],
      categories,
      "FCFA",
    );
    expect(csv.startsWith("\uFEFFDate;Montant;Devise;Catégorie;Description;Mode de paiement\r\n")).toBe(true);
    expect(csv.split("\r\n")[1]).toBe("2026-12-01;500;FCFA;Alimentation;'=SOMME(A1);");
    expect(csv.split("\r\n")[2]).toBe('2026-12-28;2000;FCFA;Alimentation;"Pain ; ""complet""";TMoney');
  });
});

describe("erreurs de stockage", () => {
  it("explique un disque plein, même emballé par Dexie", () => {
    const quota = Object.assign(new Error("plein"), { name: "QuotaExceededError" });
    expect(toUserMessage(new Dexie.AbortError("transaction", quota))).toContain("plein");
    expect(toUserMessage(new Error("?"))).toContain("échoué");
  });
});
