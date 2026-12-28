import type { Currency, CurrencyNotation, TransactionType } from "@/types";
import { formatInteger } from "./text";

/** Plafond de saisie : largement au-dessus d'une dépense personnelle, loin de la limite des entiers sûrs. */
export const MAX_AMOUNT = 1_000_000_000;

export const QUICK_AMOUNTS: Record<TransactionType, readonly number[]> = {
  expense: [500, 1_000, 2_000, 5_000, 10_000, 20_000],
  income: [5_000, 10_000, 25_000, 50_000, 100_000, 200_000],
};

const LABELS: Record<Currency, Record<CurrencyNotation, string>> = {
  XOF: { long: "FCFA", short: "F" },
  XAF: { long: "FCFA", short: "F" },
  GNF: { long: "GNF", short: "FG" },
};

export interface MoneyFormat {
  currency: Currency;
  notation: CurrencyNotation;
}

export const DEFAULT_MONEY_FORMAT: MoneyFormat = { currency: "XOF", notation: "long" };

export function currencyLabel({ currency, notation }: MoneyFormat = DEFAULT_MONEY_FORMAT): string {
  return LABELS[currency][notation];
}

/** 15000 → « 15 000 FCFA » */
export function formatMoney(amount: number, format: MoneyFormat = DEFAULT_MONEY_FORMAT): string {
  return `${formatInteger(amount)}\u00a0${currencyLabel(format)}`;
}

/** Montant qui porte son sens : « +15 000 FCFA » ou « −15 000 FCFA ». Zéro reste sans signe. */
export function formatSigned(amount: number, format: MoneyFormat = DEFAULT_MONEY_FORMAT): string {
  const sign = amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${formatMoney(Math.abs(amount), format)}`;
}

/** 15000 → « 15 k », 1250000 → « 1,3 M » : réservé aux axes et aux cases étroites. */
export function formatCompact(amount: number): string {
  if (amount < 0) return `−${formatCompact(-amount)}`;
  const decimals = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
  if (amount >= 999_950) return `${decimals.format(amount / 1_000_000)}\u00a0M`;
  if (amount >= 1_000) {
    const thousands = amount / 1_000;
    return `${amount >= 100_000 ? formatInteger(Math.round(thousands)) : decimals.format(thousands)}\u00a0k`;
  }
  return formatInteger(amount);
}

/** Ne garde que les chiffres d'une saisie libre (« 2 000 F » → 2000). `null` si vide. */
export function parseAmount(raw: string): number | null {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return null;
  return Math.min(Number(digits.slice(0, 12)), MAX_AMOUNT);
}

export function isValidAmount(amount: unknown): amount is number {
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0 && amount <= MAX_AMOUNT;
}

/** 0,234 → « 23 % ». Une part non nulle n'est jamais affichée « 0 % ». */
export function formatShare(share: number): string {
  const percent = Math.round(share * 100);
  if (percent === 0 && share > 0) return "<\u00a01\u00a0%";
  return `${percent}\u00a0%`;
}

/** Pour une phrase « … par rapport à » : une variation arrondie à 0 % se lit « Stable ». */
export function formatChange(ratio: number): string {
  return Math.round(ratio * 100) === 0 ? "Stable" : formatVariation(ratio);
}

/** 0,234 → « +23 % » */
export function formatVariation(ratio: number): string {
  const percent = Math.round(ratio * 100);
  const sign = percent > 0 ? "+" : percent < 0 ? "−" : "";
  return `${sign}${formatInteger(Math.abs(percent))}\u00a0%`;
}

/** Graduations rondes d'un axe de montants, du plus petit au plus grand. Zéro en fait toujours partie. */
export function moneyTicks(values: readonly number[], intervals = 4): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (min === max) return [0, 1];
  const raw = (max - min) / intervals;
  const power = 10 ** Math.floor(Math.log10(raw));
  // Les francs n'ont pas de décimales : le pas est au moins de 1.
  const step = Math.max(1, ([1, 2, 5, 10].find((n) => n * power >= raw) ?? 10) * power);
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}
