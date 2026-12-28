/** Date calendaire locale au format « AAAA-MM-JJ ». Jamais d'heure, donc jamais de décalage de fuseau. */
export type ISODate = string;

export const PAYMENT_METHODS = ["cash", "tmoney", "flooz", "card", "transfer", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Expense {
  id: string;
  /** Montant entier, dans l'unité de la devise (le franc CFA n'a pas de centimes). */
  amount: number;
  categoryId: string;
  description: string;
  date: ISODate;
  paymentMethod: PaymentMethod | null;
  createdAt: number;
  updatedAt: number;
}

export type ExpenseInput = Pick<
  Expense,
  "amount" | "categoryId" | "description" | "date" | "paymentMethod"
>;

export interface Category {
  id: string;
  name: string;
  /** Clé dans le registre d'icônes (`lib/category-icons`). */
  icon: string;
  /** Couleur hexadécimale. */
  color: string;
  createdAt: number;
  updatedAt: number;
}

export type CategoryInput = Pick<Category, "name" | "icon" | "color">;

/** Devises sans sous-unité en usage : les montants entiers restent exacts. */
export const CURRENCIES = ["XOF", "XAF", "GNF"] as const;
export type Currency = (typeof CURRENCIES)[number];

export type CurrencyNotation = "long" | "short";
export type ThemePreference = "system" | "light" | "dark";

export interface Settings {
  currency: Currency;
  currencyNotation: CurrencyNotation;
  hideAmounts: boolean;
  defaultPaymentMethod: PaymentMethod | null;
  lastBackupAt: number | null;
  aiConsentAt: number | null;
  welcomedAt: number | null;
  installDismissedAt: number | null;
  backupReminderDismissedAt: number | null;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}
