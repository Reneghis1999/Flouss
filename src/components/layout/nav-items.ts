import {
  CalendarDays,
  ChartColumn,
  Gauge,
  HandCoins,
  House,
  PiggyBank,
  ReceiptText,
  Settings,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import { AI_ENABLED } from "@/lib/app";

export interface NavItem {
  href: string;
  label: string;
  /** `null` : le personnage de FLOUSS AI. */
  icon: LucideIcon | null;
}

export const HOME: NavItem = { href: "/", label: "Accueil", icon: House };
export const HISTORY: NavItem = { href: "/historique", label: "Historique", icon: ReceiptText };
export const INCOME: NavItem = { href: "/revenus", label: "Revenus", icon: HandCoins };
export const ANALYTICS: NavItem = { href: "/analyses", label: "Analyses", icon: ChartColumn };
export const CALENDAR: NavItem = { href: "/calendrier", label: "Calendrier", icon: CalendarDays };
export const BUDGETS: NavItem = { href: "/budgets", label: "Budgets", icon: Gauge };
export const SAVINGS: NavItem = { href: "/epargne", label: "Épargne", icon: PiggyBank };
export const ASSISTANT: NavItem = { href: "/assistant", label: "FLOUSS AI", icon: null };
export const CATEGORIES: NavItem = { href: "/categories", label: "Catégories", icon: Shapes };
export const SETTINGS: NavItem = { href: "/parametres", label: "Paramètres", icon: Settings };

export const SIDEBAR_ITEMS = [
  HOME,
  HISTORY,
  INCOME,
  ANALYTICS,
  BUDGETS,
  SAVINGS,
  CALENDAR,
  ...(AI_ENABLED ? [ASSISTANT] : []),
  CATEGORIES,
  SETTINGS,
];
