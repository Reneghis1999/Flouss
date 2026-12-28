import { db } from "@/database/db";
import { UserError } from "@/database/errors";
import { PAYMENT_METHODS, type Transaction, type TransactionInput, type TransactionType } from "@/types";
import { isISODate } from "@/utils/dates";
import { createId } from "@/utils/id";
import { isValidAmount } from "@/utils/money";

export const MAX_DESCRIPTION_LENGTH = 140;

function clean(type: TransactionType, input: TransactionInput): TransactionInput {
  if (!isValidAmount(input.amount)) throw new UserError("Saisis un montant supérieur à zéro.");
  if (!input.categoryId) {
    throw new UserError(type === "income" ? "Choisis la source de ce revenu." : "Choisis une catégorie.");
  }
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

/** Un revenu ne se range que dans une source de revenus, une dépense que dans une catégorie de dépenses. */
async function requireCategory(id: string, type: TransactionType) {
  const category = await db.categories.get(id);
  if (!category) throw new UserError("Cette catégorie n'existe plus. Choisis-en une autre.");
  if ((category.type ?? "expense") !== type) {
    throw new UserError(
      type === "income" ? "Cette catégorie est réservée aux dépenses." : "Cette catégorie est réservée aux revenus.",
    );
  }
}

export async function addTransaction(type: TransactionType, input: TransactionInput): Promise<Transaction> {
  const values = clean(type, input);
  const now = Date.now();
  const transaction: Transaction = { id: createId(), type, ...values, createdAt: now, updatedAt: now };
  // Même transaction IndexedDB : la catégorie ne peut pas disparaître entre la vérification et l'écriture.
  await db.transaction("rw", db.transactions, db.categories, async () => {
    await requireCategory(values.categoryId, type);
    await db.transactions.add(transaction);
  });
  return transaction;
}

/** Modifie une transaction. Son type ne change jamais : un revenu ne devient pas une dépense par accident. */
export async function updateTransaction(id: string, input: TransactionInput): Promise<void> {
  await db.transaction("rw", db.transactions, db.categories, async () => {
    const existing = await db.transactions.get(id);
    if (!existing) throw new UserError("Cette transaction n'existe plus.");
    const values = clean(existing.type, input);
    await requireCategory(values.categoryId, existing.type);
    await db.transactions.update(id, { ...values, updatedAt: Date.now() });
  });
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transactions.delete(id);
}

/** Remet une transaction telle qu'elle était, pour « Annuler ». */
export async function restoreTransaction(transaction: Transaction): Promise<void> {
  await db.transactions.put(transaction);
}
