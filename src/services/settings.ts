import { db, type SettingRow } from "@/database/db";
import type { Settings } from "@/types";

export const DEFAULT_SETTINGS: Settings = {
  currency: "XOF",
  currencyNotation: "long",
  hideAmounts: false,
  defaultPaymentMethod: null,
  lastBackupAt: null,
  aiConsentAt: null,
  welcomedAt: null,
  installDismissedAt: null,
  backupReminderDismissedAt: null,
  savingsHintDismissedAt: null,
};

export async function readSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const rows = Object.entries(patch).map(([key, value]) => ({ key, value }) as SettingRow);
  await db.settings.bulkPut(rows);
}
