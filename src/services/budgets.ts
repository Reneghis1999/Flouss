import { db } from "@/database/db";
import { UserError } from "@/database/errors";
import { isValidAmount } from "@/utils/money";

/** Fixe la limite mensuelle d'une catégorie de dépenses, ou remplace la précédente. */
export async function setBudget(categoryId: string, amount: number): Promise<void> {
  if (!isValidAmount(amount)) throw new UserError("Saisis un budget supérieur à zéro.");
  await db.transaction("rw", db.budgets, db.categories, async () => {
    const category = await db.categories.get(categoryId);
    if (!category) throw new UserError("Cette catégorie n'existe plus.");
    if (category.type === "income") throw new UserError("Un budget limite des dépenses, pas des revenus.");
    const now = Date.now();
    const existing = await db.budgets.get(categoryId);
    await db.budgets.put({ categoryId, amount, createdAt: existing?.createdAt ?? now, updatedAt: now });
  });
}

export async function deleteBudget(categoryId: string): Promise<void> {
  await db.budgets.delete(categoryId);
}
