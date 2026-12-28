import Dexie, { type EntityTable, type Transaction } from "dexie";
import type { StoredMessage } from "@/ai/types";
import type { Category, Conversation, Expense, Settings } from "@/types";
import { createDefaultCategories } from "./default-categories";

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
export const SCHEMA_VERSION = 1;

export class FloussDatabase extends Dexie {
  expenses!: EntityTable<Expense, "id">;
  categories!: EntityTable<Category, "id">;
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

    // Exécuté une seule fois, à la création de la base.
    this.on("populate", (tx: Transaction) => {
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
