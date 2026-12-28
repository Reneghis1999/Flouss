import { db } from "@/database/db";
import { UserError } from "@/database/errors";
import { PAYMENT_METHODS, type Expense, type ExpenseInput } from "@/types";
import { isISODate } from "@/utils/dates";
import { createId } from "@/utils/id";
import { isValidAmount } from "@/utils/money";

export const MAX_DESCRIPTION_LENGTH = 140;

function clean(input: ExpenseInput): ExpenseInput {
  if (!isValidAmount(input.amount)) throw new UserError("Saisis un montant supérieur à zéro.");
  if (!input.categoryId) throw new UserError("Choisis une catégorie.");
  if (!isISODate(input.date)) throw new UserError("La date n'est pas valide.");
  if (input.paymentMethod !== null && !PAYMENT_METHODS.includes(input.paymentMethod)) {
    throw new UserError("Ce mode de paiement n'existe pas.");
  }
  return {
    amount: input.amount,
    categoryId: input.categoryId,
    date: input.date,
    paymentMethod: input.paymentMethod,
    description: input.description.replace(/\s+/g, " ").trim().slice(0, MAX_DESCRIPTION_LENGTH),
  };
}

async function requireCategory(id: string) {
  if (!(await db.categories.get(id))) throw new UserError("Cette catégorie n'existe plus. Choisis-en une autre.");
}

export async function addExpense(input: ExpenseInput): Promise<Expense> {
  const values = clean(input);
  const now = Date.now();
  const expense: Expense = { id: createId(), ...values, createdAt: now, updatedAt: now };
  // Même transaction : la catégorie ne peut pas être supprimée entre la vérification et l'écriture.
  await db.transaction("rw", db.expenses, db.categories, async () => {
    await requireCategory(values.categoryId);
    await db.expenses.add(expense);
  });
  return expense;
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  const values = clean(input);
  await db.transaction("rw", db.expenses, db.categories, async () => {
    await requireCategory(values.categoryId);
    const updated = await db.expenses.update(id, { ...values, updatedAt: Date.now() });
    if (!updated && !(await db.expenses.get(id))) throw new UserError("Cette dépense n'existe plus.");
  });
}

export async function deleteExpense(id: string): Promise<void> {
  await db.expenses.delete(id);
}

/** Remet une dépense telle qu'elle était, pour « Annuler ». */
export async function restoreExpense(expense: Expense): Promise<void> {
  await db.expenses.put(expense);
}
