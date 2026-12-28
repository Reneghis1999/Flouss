import Dexie, { type EntityTable, type Transaction as DexieTransaction } from "dexie";
import type { StoredMessage } from "@/ai/types";
import type { Budget, Category, Conversation, SavingsGoal, SavingsMove, Settings, Transaction } from "@/types";
import { createDefaultCategories } from "./default-categories";
import { migrateToTransactions } from "./legacy-expenses";

export interface SettingRow {
  key: keyof Settings;
  value: Settings[keyof Settings];
}

/**
 * Version du schéma des données. Elle est écrite dans chaque sauvegarde JSON.
 *
 * Pour faire évoluer le schéma :
 *   1. ajouter `this.version(n + 1).stores({…}).upgrade(tx => …)` SANS toucher aux versions précédentes ;
 *   2. augmenter SCHEMA_VERSION ;
 *   3. ajouter la migration correspondante dans `services/backup.ts` pour les anciens fichiers.
 */
export const SCHEMA_VERSION = 3;

export class FloussDatabase extends Dexie {
  transactions!: EntityTable<Transaction, "id">;
  budgets!: EntityTable<Budget, "categoryId">;
  categories!: EntityTable<Category, "id">;
  savingsGoals!: EntityTable<SavingsGoal, "id">;
  savingsMoves!: EntityTable<SavingsMove, "id">;
  settings!: EntityTable<SettingRow, "key">;
  conversations!: EntityTable<Conversation, "id">;
  messages!: EntityTable<StoredMessage, "id">;

  constructor(name = "flouss") {
    super(name);

    this.version(1).stores({
      expenses: "id, date, categoryId",
      categories: "id",
      settings: "key",
      conversations: "id, updatedAt",
      messages: "id, conversationId",
    });

    // Les revenus arrivent : les dépenses rejoignent une table commune. L'ancienne table
    // `expenses` reste en place comme copie de secours (voir `legacy-expenses.ts`).
    this.version(2)
      .stores({ transactions: "id, date, categoryId, type", budgets: "categoryId" })
      .upgrade(migrateToTransactions);

    // L'épargne arrive : deux tables neuves, rien d'existant n'est touché.
    this.version(3).stores({ savingsGoals: "id", savingsMoves: "id, goalId, date" });

    // Exécuté une seule fois, à la création de la base.
    this.on("populate", (tx: DexieTransaction) => {
      tx.table("categories").bulkAdd(createDefaultCategories());
    });

    // Un autre onglet ouvre une version plus récente : on libère la base au lieu de le bloquer.
    this.on("versionchange", () => {
      this.close();
      if (typeof window !== "undefined") window.location.reload();
    });
  }
}

export const db = new FloussDatabase();
