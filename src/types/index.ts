/** Date calendaire locale au format « AAAA-MM-JJ ». Jamais d'heure, donc jamais de décalage de fuseau. */
export type ISODate = string;

export const PAYMENT_METHODS = ["cash", "tmoney", "flooz", "card", "transfer", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const TRANSACTION_TYPES = ["income", "expense"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

interface TransactionFields {
  id: string;
  /** Montant entier, dans l'unité de la devise (le franc CFA n'a pas de centimes). */
  amount: number;
  /** Catégorie de dépense, ou source pour un revenu. */
  categoryId: string;
  description: string;
  /** Jour réel de l'opération. Tous les calculs s'appuient sur elle, jamais sur `createdAt`. */
  date: ISODate;
  /** Mode de paiement, ou de réception pour un revenu. */
  paymentMethod: PaymentMethod | null;
  createdAt: number;
  updatedAt: number;
}

/** Argent sorti. */
export interface Expense extends TransactionFields {
  type: "expense";
}

/** Argent reçu. */
export interface Income extends TransactionFields {
  type: "income";
}

/** Le montant est toujours positif : c'est `type` qui donne le sens de l'opération. */
export type Transaction = Expense | Income;

export type TransactionInput = Pick<
  TransactionFields,
  "amount" | "categoryId" | "description" | "date" | "paymentMethod"
>;

export interface Category {
  id: string;
  /** Une catégorie sert aux dépenses ou aux revenus, jamais aux deux. */
  type: TransactionType;
  name: string;
  /** Clé dans le registre d'icônes (`lib/category-icons`). */
  icon: string;
  /** Couleur hexadécimale. */
  color: string;
  createdAt: number;
  updatedAt: number;
}

export type CategoryInput = Pick<Category, "name" | "icon" | "color">;

/** Limite de dépenses que l'utilisateur se fixe par mois, pour une catégorie. Sans lien avec les revenus. */
export interface Budget {
  categoryId: string;
  amount: number;
  createdAt: number;
  updatedAt: number;
}

/** Ce pour quoi l'utilisateur met de l'argent de côté. */
export interface SavingsGoal {
  id: string;
  name: string;
  /** Clé dans le registre d'icônes (`lib/category-icons`). */
  icon: string;
  color: string;
  /** Somme visée. `null` : on épargne sans chiffre précis. */
  target: number | null;
  createdAt: number;
  updatedAt: number;
}

export type SavingsGoalInput = Pick<SavingsGoal, "name" | "icon" | "color" | "target">;

export const SAVINGS_KINDS = ["deposit", "withdrawal"] as const;
export type SavingsKind = (typeof SAVINGS_KINDS)[number];

/**
 * Argent mis de côté, ou retiré. Ni un revenu ni une dépense : l'argent appartient toujours à
 * l'utilisateur, donc ces mouvements n'entrent jamais dans les totaux ni dans les budgets.
 */
export interface SavingsMove {
  id: string;
  goalId: string;
  kind: SavingsKind;
  /** Toujours positif : c'est `kind` qui donne le sens. */
  amount: number;
  date: ISODate;
  createdAt: number;
  updatedAt: number;
}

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
  /** Version du texte accepté. */
  aiConsentVersion: number | null;
  welcomedAt: number | null;
  installDismissedAt: number | null;
  /** Vue ouverte comme une application sur cet appareil. Sur iPhone, l'onglet Safari ne peut pas le savoir. */
  installedAt: number | null;
  backupReminderDismissedAt: number | null;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}
