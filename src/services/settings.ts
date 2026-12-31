import { db, type SettingRow } from "@/database/db";
import type { Settings } from "@/types";

export const DEFAULT_SETTINGS: Settings = {
  currency: "XOF",
  currencyNotation: "long",
  hideAmounts: false,
  defaultPaymentMethod: null,
  lastBackupAt: null,
  aiConsentAt: null,
  aiConsentVersion: null,
  welcomedAt: null,
  installDismissedAt: null,
  installedAt: null,
  backupReminderDismissedAt: null,
};

/** À augmenter quand ce qui est envoyé à l'IA, ou son destinataire, change : l'accord est alors redemandé. */
const AI_TERMS_VERSION = 2;
export const hasAIConsent = ({ aiConsentAt, aiConsentVersion }: Pick<Settings, "aiConsentAt" | "aiConsentVersion">) =>
  aiConsentAt !== null && aiConsentVersion === AI_TERMS_VERSION;
export const aiConsent = (allowed: boolean): Pick<Settings, "aiConsentAt" | "aiConsentVersion"> =>
  allowed ? { aiConsentAt: Date.now(), aiConsentVersion: AI_TERMS_VERSION } : { aiConsentAt: null, aiConsentVersion: null };

export async function readSettings(): Promise<Settings> {
  const rows = await db.settings.toArray();
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) } as Settings;
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const rows = Object.entries(patch).map(([key, value]) => ({ key, value }) as SettingRow);
  await db.settings.bulkPut(rows);
}
