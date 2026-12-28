import { z } from "zod";
import { SCHEMA_VERSION, db } from "@/database/db";
import { createDefaultCategories } from "@/database/default-categories";
import { UserError } from "@/database/errors";
import { APP_VERSION } from "@/lib/app";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { CURRENCIES, PAYMENT_METHODS, type Category, type Expense, type Settings } from "@/types";
import { isISODate } from "@/utils/dates";
import { MAX_AMOUNT } from "@/utils/money";
import { saveSettings } from "./settings";

const BACKUP_APP_ID = "flouss";
const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const timestamp = z.number().int().nonnegative();

const categorySchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  icon: z.string().min(1).max(50),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  createdAt: timestamp,
  updatedAt: timestamp,
});

const expenseSchema = z.object({
  id: z.string().min(1).max(100),
  amount: z.number().int().positive().max(MAX_AMOUNT),
  categoryId: z.string().min(1).max(100),
  description: z.string().max(500),
  date: z.string().refine(isISODate),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable(),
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
    expenses: z.array(expenseSchema),
    preferences: preferencesSchema.partial().optional(),
  }),
});

export type Backup = z.infer<typeof backupSchema>;

/**
 * Migrations des anciens fichiers : `BACKUP_MIGRATIONS[n]` transforme un fichier de version n
 * en version n + 1. Vide tant que le schéma est en version 1.
 */
const BACKUP_MIGRATIONS: Record<number, (backup: Record<string, unknown>) => Record<string, unknown>> = {};

// ─── Export ──────────────────────────────────────────────────────────────────

export async function createBackup(settings: Settings): Promise<Backup> {
  const [categories, expenses] = await db.transaction("r", db.categories, db.expenses, () =>
    Promise.all([db.categories.toArray(), db.expenses.toArray()]),
  );
  return {
    app: BACKUP_APP_ID,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      categories,
      expenses,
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
  expenses: readonly Expense[],
  categories: ReadonlyMap<string, Category>,
  currency: string,
): string {
  const header = ["Date", "Montant", "Devise", "Catégorie", "Description", "Mode de paiement"];
  const rows = [...expenses]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((e) => [
      e.date,
      e.amount,
      currency,
      categories.get(e.categoryId)?.name ?? "",
      e.description,
      e.paymentMethod ? PAYMENT_LABELS[e.paymentMethod] : "",
    ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")}\r\n`;
}

// ─── Import ──────────────────────────────────────────────────────────────────

const FIELD_LABELS: Record<string, string> = {
  amount: "montant",
  date: "date",
  categoryId: "catégorie",
  description: "description",
  paymentMethod: "mode de paiement",
  color: "couleur",
  name: "nom",
  icon: "icône",
};

function describeIssue(issue: z.core.$ZodIssue): string {
  const [, list, index, field] = issue.path;
  if ((list === "expenses" || list === "categories") && typeof index === "number") {
    const item = list === "expenses" ? "La dépense" : "La catégorie";
    const label = typeof field === "string" ? (FIELD_LABELS[field] ?? field) : "contenu";
    return `${item} n° ${index + 1} du fichier est invalide (${label}).`;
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

  const { categories, expenses } = result.data.data;
  const categoryIds = new Set(categories.map((c) => c.id));
  if (categoryIds.size !== categories.length || new Set(expenses.map((e) => e.id)).size !== expenses.length) {
    throw new UserError("Ce fichier contient des éléments en double. Rien n'a été modifié.");
  }
  if (expenses.some((e) => !categoryIds.has(e.categoryId))) {
    throw new UserError("Une dépense du fichier utilise une catégorie absente. Rien n'a été modifié.");
  }
  return result.data;
}

export type ImportMode = "merge" | "replace";

export interface ImportResult {
  added: number;
  updated: number;
  unchanged: number;
}

function planMerge<T extends { id: string; updatedAt: number }>(incoming: T[], existing: T[]) {
  const current = new Map(existing.map((item) => [item.id, item]));
  const result = { write: [] as T[], added: 0, updated: 0, unchanged: 0 };
  for (const item of incoming) {
    const known = current.get(item.id);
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
  const { categories, expenses, preferences } = backup.data;
  return db.transaction("rw", db.categories, db.expenses, db.settings, async () => {
    if (mode === "replace") {
      await db.expenses.clear();
      await db.categories.clear();
      await db.categories.bulkAdd(categories);
      await db.expenses.bulkAdd(expenses);
      if (preferences) await saveSettings(preferences);
      return { added: expenses.length, updated: 0, unchanged: 0 };
    }
    await db.categories.bulkPut(planMerge(categories, await db.categories.toArray()).write);
    const { write, ...counts } = planMerge(expenses, await db.expenses.toArray());
    await db.expenses.bulkPut(write);
    return counts;
  });
}

/** Efface tout : dépenses, catégories personnalisées, conversations et réglages. */
export async function resetAllData(): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.categories.bulkAdd(createDefaultCategories());
  });
}
