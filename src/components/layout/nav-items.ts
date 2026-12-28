import { CalendarDays, ChartColumn, House, ReceiptText, Settings, Shapes, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  /** `null` : pictogramme de FLOUSS AI. */
  icon: LucideIcon | null;
}

export const HOME: NavItem = { href: "/", label: "Accueil", icon: House };
export const HISTORY: NavItem = { href: "/historique", label: "Historique", icon: ReceiptText };
export const ANALYTICS: NavItem = { href: "/analyses", label: "Analyses", icon: ChartColumn };
export const CALENDAR: NavItem = { href: "/calendrier", label: "Calendrier", icon: CalendarDays };
export const ASSISTANT: NavItem = { href: "/assistant", label: "FLOUSS AI", icon: null };
export const CATEGORIES: NavItem = { href: "/categories", label: "Catégories", icon: Shapes };
export const SETTINGS: NavItem = { href: "/parametres", label: "Paramètres", icon: Settings };

export const SIDEBAR_ITEMS = [HOME, HISTORY, ANALYTICS, CALENDAR, ASSISTANT, CATEGORIES, SETTINGS];
