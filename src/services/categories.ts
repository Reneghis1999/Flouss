import { db } from "@/database/db";
import { UserError } from "@/database/errors";
import type { Category, CategoryInput } from "@/types";
import { createId } from "@/utils/id";
import { normalizeText } from "@/utils/text";

export const MAX_CATEGORY_NAME_LENGTH = 40;

async function clean(input: CategoryInput, ignoreId?: string): Promise<CategoryInput> {
  const name = input.name.replace(/\s+/g, " ").trim().slice(0, MAX_CATEGORY_NAME_LENGTH);
  if (!name) throw new UserError("Donne un nom à la catégorie.");
  if (!/^#[0-9a-f]{6}$/i.test(input.color)) throw new UserError("Choisis une couleur.");
  if (!input.icon) throw new UserError("Choisis une icône.");
  const key = normalizeText(name);
  const existing = await db.categories.toArray();
  if (existing.some((c) => c.id !== ignoreId && normalizeText(c.name) === key)) {
    throw new UserError(`La catégorie « ${name} » existe déjà.`);
  }
  return { name, icon: input.icon, color: input.color };
}

export async function addCategory(input: CategoryInput): Promise<Category> {
  return db.transaction("rw", db.categories, async () => {
    const values = await clean(input);
    const now = Date.now();
    const category: Category = { id: createId(), ...values, createdAt: now, updatedAt: now };
    await db.categories.add(category);
    return category;
  });
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  await db.transaction("rw", db.categories, async () => {
    const values = await clean(input, id);
    if (!(await db.categories.get(id))) throw new UserError("Cette catégorie n'existe plus.");
    await db.categories.update(id, { ...values, updatedAt: Date.now() });
  });
}

/**
 * Supprime une catégorie. Si des dépenses l'utilisent, elles doivent être déplacées vers
 * `moveToId` : aucune dépense ne se retrouve orpheline et aucune n'est supprimée.
 */
export async function deleteCategory(id: string, moveToId?: string): Promise<{ moved: number }> {
  return db.transaction("rw", db.categories, db.expenses, async () => {
    if ((await db.categories.count()) <= 1) {
      throw new UserError("Garde au moins une catégorie pour pouvoir classer tes dépenses.");
    }
    const used = await db.expenses.where("categoryId").equals(id).count();
    if (used > 0) {
      if (!moveToId || moveToId === id) {
        throw new UserError("Cette catégorie est utilisée. Choisis où déplacer ses dépenses.");
      }
      if (!(await db.categories.get(moveToId))) throw new UserError("La catégorie de destination n'existe plus.");
      await db.expenses.where("categoryId").equals(id).modify({ categoryId: moveToId, updatedAt: Date.now() });
    }
    await db.categories.delete(id);
    return { moved: used };
  });
}
