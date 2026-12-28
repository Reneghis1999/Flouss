import { db } from "@/database/db";
import { UserError } from "@/database/errors";
import type { Category, CategoryInput, TransactionType } from "@/types";
import { createId } from "@/utils/id";
import { normalizeText } from "@/utils/text";

export const MAX_CATEGORY_NAME_LENGTH = 40;

/** Une catégorie créée par une ancienne version n'a pas de type : elle sert aux dépenses. */
const typeOf = (category: Category): TransactionType => category.type ?? "expense";

async function clean(input: CategoryInput, type: TransactionType, ignoreId?: string): Promise<CategoryInput> {
  const name = input.name.replace(/\s+/g, " ").trim().slice(0, MAX_CATEGORY_NAME_LENGTH);
  if (!name) throw new UserError("Donne un nom à la catégorie.");
  if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new UserError("Choisis une couleur.");
  if (!input.icon) throw new UserError("Choisis une icône.");
  const key = normalizeText(name);
  const existing = await db.categories.toArray();
  // « Business » peut exister des deux côtés : un nom n'est unique que dans son type.
  if (existing.some((c) => c.id !== ignoreId && typeOf(c) === type && normalizeText(c.name) === key)) {
    throw new UserError(`La catégorie « ${name} » existe déjà.`);
  }
  return { name, icon: input.icon, color: input.color };
}

export async function addCategory(input: CategoryInput, type: TransactionType = "expense"): Promise<Category> {
  return db.transaction("rw", db.categories, async () => {
    const values = await clean(input, type);
    const now = Date.now();
    const category: Category = { id: createId(), type, ...values, createdAt: now, updatedAt: now };
    await db.categories.add(category);
    return category;
  });
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  await db.transaction("rw", db.categories, async () => {
    const category = await db.categories.get(id);
    if (!category) throw new UserError("Cette catégorie n'existe plus.");
    const values = await clean(input, typeOf(category), id);
    await db.categories.update(id, { ...values, updatedAt: Date.now() });
  });
}

/**
 * Supprime une catégorie. Si des transactions l'utilisent, elles doivent être déplacées vers
 * `moveToId`, du même type : aucune ne se retrouve orpheline et aucune n'est supprimée.
 * Le budget fixé sur la catégorie disparaît avec elle.
 */
export async function deleteCategory(id: string, moveToId?: string): Promise<{ moved: number }> {
  return db.transaction("rw", db.categories, db.transactions, db.budgets, async () => {
    const category = await db.categories.get(id);
    if (!category) return { moved: 0 };
    const type = typeOf(category);
    if ((await db.categories.filter((c) => typeOf(c) === type).count()) <= 1) {
      throw new UserError(
        type === "income"
          ? "Garde au moins une source pour pouvoir classer tes revenus."
          : "Garde au moins une catégorie pour pouvoir classer tes dépenses.",
      );
    }
    const used = await db.transactions.where("categoryId").equals(id).count();
    if (used > 0) {
      if (!moveToId || moveToId === id) {
        throw new UserError("Cette catégorie est utilisée. Choisis où déplacer ses transactions.");
      }
      const destination = await db.categories.get(moveToId);
      if (!destination || typeOf(destination) !== type) throw new UserError("La catégorie de destination n'existe plus.");
      await db.transactions.where("categoryId").equals(id).modify({ categoryId: moveToId, updatedAt: Date.now() });
    }
    await db.budgets.delete(id);
    await db.categories.delete(id);
    return { moved: used };
  });
}
