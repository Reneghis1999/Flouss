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
  installedAt: null,
  backupReminderDismissedAt: null,
};

/** L'accord porte sur ce qui est envoyé et à qui. Un accord donné avant l'arrivée de Gemini et des notes vocales est redemandé. */
const AI_TERMS_DATE = Date.UTC(2026, 11, 31);
export const hasAIConsent = ({ aiConsentAt }: Pick<Settings, "aiConsentAt">) => aiConsentAt !== null && aiConsentAt >= AI_TERMS_DATE;

export async function readSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const rows = Object.entries(patch).map(([key, value]) => ({ key, value }) as SettingRow);
  await db.settings.bulkPut(rows);
}
