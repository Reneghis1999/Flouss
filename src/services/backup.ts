import { z } from "zod";
import { SCHEMA_VERSION, db } from "@/database/db";
import { createDefaultCategories, createIncomeCategories } from "@/database/default-categories";
import { UserError } from "@/database/errors";
import { APP_VERSION } from "@/lib/app";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { TYPE_LABELS } from "@/lib/transaction-types";
import { CURRENCIES, PAYMENT_METHODS, SAVINGS_KINDS, TRANSACTION_TYPES, type Category, type Settings, type Transaction } from "@/types";
import { isISODate } from "@/utils/dates";
import { MAX_AMOUNT } from "@/utils/money";
import { saveSettings } from "./settings";

const BACKUP_APP_ID = "flouss";
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const timestamp = z.number().int().nonnegative();

const categorySchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum(TRANSACTION_TYPES),
  name: z.string().trim().min(1).max(100),
  icon: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const transactionSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.enum(TRANSACTION_TYPES),
  amount: z.number().int().positive().max(MAX_AMOUNT),
  categoryId: z.string().min(1).max(100),
  description: z.string().max(500),
  date: z.string().refine(isISODate),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const budgetSchema = z.object({
  categoryId: z.string().min(1).max(100),
  amount: z.number().int().positive().max(MAX_AMOUNT),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const savingsGoalSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  icon: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  target: z.number().int().positive().max(MAX_AMOUNT).nullable(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const savingsMoveSchema = z.object({
  id: z.string().min(1).max(100),
  goalId: z.string().min(1).max(100),
  kind: z.enum(SAVINGS_KINDS),
  amount: z.number().int().positive().max(MAX_AMOUNT),
  date: z.string().refine(isISODate),
  createdAt: timestamp,
  updatedAt: timestamp,
});

/** Seules les préférences qui ont un sens sur un autre appareil sont sauvegardées. */
const preferencesSchema = z.object({
  currency: z.enum(CURRENCIES),
  currencyNotation: z.enum(["long", "short"]),
  defaultPaymentMethod: z.enum(PAYMENT_METHODS).nullable(),
});

const backupSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.literal(SCHEMA_VERSION),
  appVersion: z.string(),
  exportedAt: z.string(),
  data: z.object({
    categories: z.array(categorySchema).min(1),
    transactions: z.array(transactionSchema),
    budgets: z.array(budgetSchema),
    savingsGoals: z.array(savingsGoalSchema),
    savingsMoves: z.array(savingsMoveSchema),
    preferences: preferencesSchema.partial().optional(),
  }),
});

export type Backup = z.infer<typeof backupSchema>;

/**
 * Migrations des anciens fichiers : `BACKUP_MIGRATIONS[n]` transforme un fichier de version n
 * en version n + 1. Le contenu n'est pas encore vérifié : ce qui est mal formé passe tel quel et
 * sera refusé, avec une explication, par la validation qui suit.
 */
const BACKUP_MIGRATIONS: Record<number, (backup: Record<string, unknown>) => Record<string, unknown>> = {
  // Version 1 : uniquement des dépenses, et des catégories de dépenses.
  1: (backup) => {
    if (typeof backup.data !== "object" || backup.data === null) return backup;
    const { expenses, categories, ...data } = backup.data as Record<string, unknown>;
    const asExpense = (item: unknown) => (typeof item === "object" && item !== null ? { ...item, type: "expense" } : item);
    return {
      ...backup,
      data: {
        ...data,
        transactions: Array.isArray(expenses) ? expenses.map(asExpense) : expenses,
        // Sans ces sources, « Remplacer mes données » laisserait FLOUSS sans aucune source de revenus.
        // Datées de l'origine : elles n'écrasent jamais une source que l'utilisateur a personnalisée.
        categories: Array.isArray(categories) ? [...categories.map(asExpense), ...createIncomeCategories(0)] : categories,
        budgets: [],
      },
    };
  },
  // Version 2 : avant l'épargne.
  2: (backup) => {
    if (typeof backup.data !== "object" || backup.data === null) return backup;
    return { ...backup, data: { ...backup.data, savingsGoals: [], savingsMoves: [] } };
  },
};

/** Tables écrites dans une sauvegarde. Les réglages suivent leur propre chemin. */
const BACKUP_TABLES = [db.categories, db.transactions, db.budgets, db.savingsGoals, db.savingsMoves] as const;

// ─── Export ──────────────────────────────────────────────────────────────────

export async function createBackup(settings: Settings): Promise<Backup> {
  const [categories, transactions, budgets, savingsGoals, savingsMoves] = await db.transaction("r", [...BACKUP_TABLES], () =>
    Promise.all([
      db.categories.toArray(),
      db.transactions.toArray(),
      db.budgets.toArray(),
      db.savingsGoals.toArray(),
      db.savingsMoves.toArray(),
    ]),
  );
  return {
    app: BACKUP_APP_ID,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      categories,
      transactions,
      budgets,
      savingsGoals,
      savingsMoves,
      preferences: {
        currency: settings.currency,
        currencyNotation: settings.currencyNotation,
        defaultPaymentMethod: settings.defaultPaymentMethod,
      },
    },
  };
}

function csvCell(value: string | number): string {
  let text = String(value);
  // Un tableur exécuterait une description commençant par « = » comme une formule.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV pour Excel en français : séparateur « ; », encodage UTF-8 avec BOM. */
export function toCSV(
  transactions: readonly Transaction[],
  categories: ReadonlyMap<string, Category>,
  currency: string,
): string {
  const header = ["Date", "Type", "Montant", "Devise", "Catégorie", "Description", "Mode de paiement ou de réception"];
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((t) => [
      t.date,
      TYPE_LABELS[t.type],
      t.amount,
      currency,
      categories.get(t.categoryId)?.name ?? "",
      t.description,
      t.paymentMethod ? PAYMENT_LABELS[t.paymentMethod] : "",
    ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")}\r\n`;
}

// ─── Import ──────────────────────────────────────────────────────────────────

const FIELD_LABELS: Record<string, string> = {
  type: "type",
  amount: "montant",
  date: "date",
  categoryId: "catégorie",
  description: "description",
  paymentMethod: "mode de paiement",
  color: "couleur",
  name: "nom",
  icon: "icône",
  target: "somme visée",
  goalId: "objectif",
  kind: "sens",
};

const ITEM_LABELS: Record<string, string> = {
  transactions: "La transaction",
  categories: "La catégorie",
  budgets: "Le budget",
  savingsGoals: "L'objectif d'épargne",
  savingsMoves: "Le mouvement d'épargne",
};

function describeIssue(issue: z.core.$ZodIssue): string {
  const [, list, index, field] = issue.path;
  const item = typeof list === "string" && typeof index === "number" ? ITEM_LABELS[list] : undefined;
  if (item) {
    const label = typeof field === "string" ? (FIELD_LABELS[field] ?? field) : "contenu";
    return `${item} n° ${Number(index) + 1} du fichier est invalide (${label}).`;
  }
  return "Le contenu du fichier est incomplet ou endommagé.";
}

/** Vérifie entièrement un fichier avant toute écriture. Lève une `UserError` explicite sinon. */
export function parseBackup(text: string): Backup {
  if (text.length > MAX_BACKUP_BYTES) throw new UserError("Ce fichier est trop volumineux pour une sauvegarde FLOUSS.");
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new UserError("Ce fichier n'est pas un JSON lisible. Choisis une sauvegarde exportée depuis FLOUSS.");
  }
  if (typeof raw !== "object" || raw === null || (raw as { app?: unknown }).app !== BACKUP_APP_ID) {
    throw new UserError("Ce fichier n'est pas une sauvegarde FLOUSS.");
  }
  let candidate = raw as Record<string, unknown>;
  let version = candidate.schemaVersion;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new UserError("La version de cette sauvegarde est illisible.");
  }
  if (version > SCHEMA_VERSION) {
    throw new UserError("Cette sauvegarde vient d'une version plus récente de FLOUSS. Mets l'application à jour puis réessaie.");
  }
  for (; version < SCHEMA_VERSION; version++) {
    const migrate = BACKUP_MIGRATIONS[version];
    if (!migrate) throw new UserError("Cette sauvegarde est trop ancienne pour être restaurée.");
    candidate = { ...migrate(candidate), schemaVersion: version + 1 };
  }

  const result = backupSchema.safeParse(candidate);
  if (!result.success) throw new UserError(`${describeIssue(result.error.issues[0])} Rien n'a été modifié.`);

  const { categories, transactions, budgets, savingsGoals, savingsMoves } = result.data.data;
  const categoryIds = new Set(categories.map((c) => c.id));
  const repeated = (ids: string[]) => new Set(ids).size !== ids.length;
  if (
    [categories, transactions, savingsGoals, savingsMoves].some((items) => repeated(items.map((item) => item.id))) ||
    repeated(budgets.map((b) => b.categoryId))
  ) {
    throw new UserError("Ce fichier contient des éléments en double. Rien n'a été modifié.");
  }
  if ([...transactions, ...budgets].some((item) => !categoryIds.has(item.categoryId))) {
    throw new UserError("Un élément du fichier utilise une catégorie absente. Rien n'a été modifié.");
  }
  const goalIds = new Set(savingsGoals.map((goal) => goal.id));
  if (savingsMoves.some((move) => !goalIds.has(move.goalId))) {
    throw new UserError("Un mouvement d'épargne du fichier n'a pas d'objectif. Rien n'a été modifié.");
  }
  return result.data;
}

export type ImportMode = "merge" | "replace";

/** `added`, `updated` et `unchanged` comptent les transactions. */
export interface ImportResult {
  added: number;
  updated: number;
  unchanged: number;
  /** Mouvements d'épargne ajoutés ou mis à jour. */
  savings: number;
}

function planMerge<T extends { updatedAt: number }>(incoming: T[], existing: T[], keyOf: (item: T) => string) {
  const current = new Map(existing.map((item) => [keyOf(item), item]));
  const result = { write: [] as T[], added: 0, updated: 0, unchanged: 0 };
  for (const item of incoming) {
    const known = current.get(keyOf(item));
    if (!known) result.added += 1;
    else if (item.updatedAt > known.updatedAt) result.updated += 1;
    else {
      result.unchanged += 1;
      continue;
    }
    result.write.push(item);
  }
  return result;
}

/**
 * « merge » ajoute ce qui manque et garde la version la plus récente en cas de conflit.
 * « replace » repart exactement du fichier.
 * Tout se passe dans une seule transaction : en cas d'échec, les données d'origine sont intactes.
 */
export async function importBackup(backup: Backup, mode: ImportMode): Promise<ImportResult> {
  const { categories, transactions, budgets, savingsGoals, savingsMoves, preferences } = backup.data;
  return db.transaction("rw", [...BACKUP_TABLES, db.settings], async () => {
    if (mode === "replace") {
      await Promise.all(BACKUP_TABLES.map((table) => table.clear()));
      await db.categories.bulkAdd(categories);
      await db.transactions.bulkAdd(transactions);
      await db.budgets.bulkAdd(budgets);
      await db.savingsGoals.bulkAdd(savingsGoals);
      await db.savingsMoves.bulkAdd(savingsMoves);
      if (preferences) await saveSettings(preferences);
      return { added: transactions.length, updated: 0, unchanged: 0, savings: savingsMoves.length };
    }
    await db.categories.bulkPut(planMerge(categories, await db.categories.toArray(), (c) => c.id).write);
    await db.budgets.bulkPut(planMerge(budgets, await db.budgets.toArray(), (b) => b.categoryId).write);
    await db.savingsGoals.bulkPut(planMerge(savingsGoals, await db.savingsGoals.toArray(), (g) => g.id).write);
    const moves = planMerge(savingsMoves, await db.savingsMoves.toArray(), (m) => m.id).write;
    await db.savingsMoves.bulkPut(moves);
    const { write, ...counts } = planMerge(transactions, await db.transactions.toArray(), (t) => t.id);
    await db.transactions.bulkPut(write);
    return { ...counts, savings: moves.length };
  });
}

/** Efface tout : transactions, budgets, épargne, catégories personnalisées, conversations, réglages et copie de secours. */
export async function resetAllData(): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.categories.bulkAdd(createDefaultCategories());
  });
}
