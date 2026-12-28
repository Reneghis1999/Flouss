import type { Dexie, Table, Transaction as DexieTransaction } from "dexie";
import type { Category, Expense, Transaction } from "@/types";
import { createIncomeCategories } from "./default-categories";

/*
 * Passage du schéma 1 (table `expenses`) au schéma 2 (table `transactions`).
 *
 * L'ancienne table n'est jamais vidée : c'est une copie de secours, que l'application ne lit plus.
 * Une ancienne version de FLOUSS (onglet oublié, retour en arrière) peut encore y écrire ;
 * `recoverLateExpenses` récupère alors ce qu'elle a noté.
 */

/** Dépense du schéma 1. `seenAt` : valeur de `updatedAt` au moment de sa reprise dans `transactions`. */
type LegacyExpense = Omit<Expense, "type"> & { seenAt?: number };

const FALLBACK_CATEGORY_ID = "cat-autres";

const toExpense = ({ seenAt: _, ...expense }: LegacyExpense): Expense => ({ ...expense, type: "expense" });
const markSeen = (expense: LegacyExpense): LegacyExpense => ({ ...expense, seenAt: expense.updatedAt });

const sum = (rows: readonly { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);

/** Exécutée par Dexie dans une transaction unique : au moindre échec, la base reste au schéma 1, intacte. */
export async function migrateToTransactions(tx: DexieTransaction): Promise<void> {
  const legacy: Table<LegacyExpense, string> = tx.table("expenses");
  const transactions: Table<Transaction, string> = tx.table("transactions");
  const categories: Table<Category, string> = tx.table("categories");

  const before = await legacy.toArray();
  await transactions.bulkAdd(before.map(toExpense));

  const after = await transactions.toArray();
  if (after.length !== before.length || sum(after) !== sum(before)) {
    throw new Error("La copie des dépenses est incomplète : migration annulée.");
  }

  await legacy.bulkPut(before.map(markSeen));
  await categories.toCollection().modify({ type: "expense" });
  await categories.bulkPut(createIncomeCategories());
}

/**
 * Récupère les dépenses ajoutées ou modifiées par une ancienne version après la migration.
 * Une dépense supprimée depuis dans FLOUSS ne réapparaît pas, sauf si l'ancienne version l'a modifiée.
 */
export async function recoverLateExpenses(db: Dexie): Promise<number> {
  const legacy: Table<LegacyExpense, string> = db.table("expenses");
  const transactions: Table<Transaction, string> = db.table("transactions");
  const categories: Table<Category, string> = db.table("categories");

  return db.transaction("rw", legacy, transactions, categories, async () => {
    // L'ancienne version ignore les types : ses catégories sont des catégories de dépenses.
    await categories.filter((category) => !category.type).modify({ type: "expense" });
    const all = await categories.toArray();
    // Elle a pu tout réinitialiser : il faut toujours au moins une source de revenus.
    if (!all.some((c) => c.type === "income")) await categories.bulkPut(createIncomeCategories());

    const late = await legacy.filter((row) => row.seenAt === undefined || row.updatedAt > row.seenAt).toArray();
    if (!late.length) return 0;

    const current = await transactions.bulkGet(late.map((row) => row.id));
    const usable = new Set(all.filter((c) => c.type === "expense").map((c) => c.id));
    const recovered = late
      .filter((row, i) => row.updatedAt > (current[i]?.updatedAt ?? -1))
      .map((row) => {
        const expense = toExpense(row);
        const keep = usable.has(expense.categoryId) || !usable.has(FALLBACK_CATEGORY_ID);
        return keep ? expense : { ...expense, categoryId: FALLBACK_CATEGORY_ID };
      });
    await transactions.bulkPut(recovered);
    await legacy.bulkPut(late.map(markSeen));
    return recovered.length;
  });
}
