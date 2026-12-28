import type { ISODate } from "@/types";
import { capitalize } from "./text";

/*
 * Une dépense appartient à une journée, pas à un instant. On stocke donc une date
 * calendaire « AAAA-MM-JJ » et tous les calculs se font en UTC sur cette date :
 * ni le fuseau, ni le changement d'heure ne peuvent faire glisser une dépense d'un jour.
 * Le fuseau de l'appareil n'intervient qu'à un seul endroit : `todayISO`.
 */

const DAY_MS = 86_400_000;
const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number, size = 2) => String(n).padStart(size, "0");

export function toISO(year: number, month: number, day: number): ISODate {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function toUTC(date: ISODate): number {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromUTC(ms: number): ISODate {
  const d = new Date(ms);
  return toISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== "string" || !ISO_PATTERN.test(value)) return false;
  // Rejette le 31 février : l'aller-retour doit redonner la même date.
  return fromUTC(toUTC(value)) === value;
}

/** Date du jour dans le fuseau de l'appareil. */
export function todayISO(now: Date = new Date()): ISODate {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function addDays(date: ISODate, days: number): ISODate {
  return fromUTC(toUTC(date) + days * DAY_MS);
}

/** Ajoute des mois en bornant au dernier jour : 31 janvier + 1 mois = 28 ou 29 février. */
export function addMonths(date: ISODate, months: number): ISODate {
  const [year, month, day] = date.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return toISO(target.getUTCFullYear(), target.getUTCMonth() + 1, Math.min(day, lastDay));
}

/** Nombre de jours de `from` à `to` (0 si identiques). */
export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((toUTC(to) - toUTC(from)) / DAY_MS);
}

/** 0 = lundi … 6 = dimanche. */
export function weekdayIndex(date: ISODate): number {
  return (new Date(toUTC(date)).getUTCDay() + 6) % 7;
}

export const startOfWeek = (date: ISODate): ISODate => addDays(date, -weekdayIndex(date));
export const endOfWeek = (date: ISODate): ISODate => addDays(startOfWeek(date), 6);
export const startOfMonth = (date: ISODate): ISODate => `${date.slice(0, 7)}-01`;
export const endOfMonth = (date: ISODate): ISODate => addDays(addMonths(startOfMonth(date), 1), -1);
export const startOfYear = (date: ISODate): ISODate => `${date.slice(0, 4)}-01-01`;
export const endOfYear = (date: ISODate): ISODate => `${date.slice(0, 4)}-12-31`;

export function startOfQuarter(date: ISODate): ISODate {
  const month = Number(date.slice(5, 7));
  return toISO(Number(date.slice(0, 4)), Math.floor((month - 1) / 3) * 3 + 1, 1);
}
export const endOfQuarter = (date: ISODate): ISODate => addDays(addMonths(startOfQuarter(date), 3), -1);

export function eachDay(start: ISODate, end: ISODate): ISODate[] {
  const days: ISODate[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return days;
}

export const minDate = (a: ISODate, b: ISODate): ISODate => (a < b ? a : b);
export const maxDate = (a: ISODate, b: ISODate): ISODate => (a > b ? a : b);

// ─── Affichage ───────────────────────────────────────────────────────────────

const formatters = new Map<string, Intl.DateTimeFormat>();

function format(date: ISODate, options: Intl.DateTimeFormatOptions): string {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("fr-FR", { ...options, timeZone: "UTC" });
    formatters.set(key, formatter);
  }
  return formatter.format(toUTC(date)).replace(/^1 /, "1er ");
}

export const WEEKDAYS_SHORT = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"] as const;
export const WEEKDAYS_LONG = [
  "lundi",
  "mardi",
  "mercredi",
  "jeudi",
  "vendredi",
  "samedi",
  "dimanche",
] as const;

/** « 28 déc. » */
export const formatDayShort = (date: ISODate) => format(date, { day: "numeric", month: "short" });
/** « 28 décembre » */
export const formatDayMonth = (date: ISODate) => format(date, { day: "numeric", month: "long" });
/** « 28 décembre 2026 » */
export const formatDayFull = (date: ISODate) =>
  format(date, { day: "numeric", month: "long", year: "numeric" });
/** « Lundi 28 décembre » */
export const formatWeekday = (date: ISODate) =>
  `${capitalize(WEEKDAYS_LONG[weekdayIndex(date)])} ${formatDayMonth(date)}`;
/** « Décembre 2026 » */
export const formatMonth = (date: ISODate) =>
  capitalize(format(date, { month: "long", year: "numeric" }));
/** « déc. » */
export const formatMonthShort = (date: ISODate) => format(date, { month: "short" });

/** « Aujourd'hui », « Hier », sinon « Lundi 28 décembre » (avec l'année si elle diffère). */
export function formatRelativeDay(date: ISODate, today: ISODate): string {
  if (date === today) return "Aujourd'hui";
  if (date === addDays(today, -1)) return "Hier";
  const label = formatWeekday(date);
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${date.slice(0, 4)}`;
}

export function formatRange(start: ISODate, end: ISODate): string {
  if (start === end) return formatDayFull(start);
  if (start.slice(0, 7) === end.slice(0, 7)) {
    const first = Number(start.slice(8)) === 1 ? "1er" : String(Number(start.slice(8)));
    return `${first} – ${formatDayFull(end)}`;
  }
  if (start.slice(0, 4) === end.slice(0, 4)) return `${formatDayShort(start)} – ${formatDayFull(end)}`;
  return `${formatDayFull(start)} – ${formatDayFull(end)}`;
}

/** « 28 déc. 2026 à 14:05 », dans le fuseau de l'appareil. */
export function formatTimestamp(ms: number): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(ms);
}
