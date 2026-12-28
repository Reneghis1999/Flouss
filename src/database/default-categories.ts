import type { Category, TransactionType } from "@/types";

/** Identifiants stables : une sauvegarde restaurée sur un autre appareil retrouve ses catégories. */
type Seed = Pick<Category, "id" | "name" | "icon" | "color">;

const EXPENSE_DEFAULTS: readonly Seed[] = [
  { id: "cat-alimentation", name: "Alimentation", icon: "utensils", color: "#E63946" },
  { id: "cat-transport", name: "Transport", icon: "bus", color: "#2F74F0" },
  { id: "cat-logement", name: "Logement", icon: "house", color: "#0B9E9A" },
  { id: "cat-sante", name: "Santé", icon: "heart-pulse", color: "#6C9A1F" },
  { id: "cat-coiffure", name: "Coiffure et soins personnels", icon: "scissors", color: "#C9478B" },
  { id: "cat-shopping", name: "Shopping", icon: "shopping-bag", color: "#E8702A" },
  { id: "cat-loisirs", name: "Loisirs et sorties", icon: "party-popper", color: "#8257DB" },
  { id: "cat-internet", name: "Internet et abonnements", icon: "wifi", color: "#1F93C4" },
  { id: "cat-famille", name: "Famille", icon: "users", color: "#BF8A0C" },
  { id: "cat-business", name: "Business", icon: "briefcase", color: "#6B778C" },
  { id: "cat-education", name: "Éducation", icon: "graduation-cap", color: "#5B6BDB" },
  { id: "cat-autres", name: "Autres", icon: "shapes", color: "#97A0AF" },
];

const INCOME_DEFAULTS: readonly Seed[] = [
  { id: "rev-salaire", name: "Salaire", icon: "banknote", color: "#6C9A1F" },
  { id: "rev-freelance", name: "Freelance", icon: "laptop", color: "#2F74F0" },
  { id: "rev-client", name: "Paiement client", icon: "handshake", color: "#0B9E9A" },
  { id: "rev-business", name: "Business", icon: "briefcase", color: "#6B778C" },
  { id: "rev-commission", name: "Commission", icon: "badge-percent", color: "#BF8A0C" },
  { id: "rev-aide", name: "Aide familiale", icon: "users", color: "#8257DB" },
  { id: "rev-transfert", name: "Transfert reçu", icon: "send", color: "#1F93C4" },
  { id: "rev-cadeau", name: "Cadeau", icon: "gift", color: "#C9478B" },
  { id: "rev-autres", name: "Autres revenus", icon: "shapes", color: "#97A0AF" },
];

// +index : l'ordre de création reflète l'ordre d'affichage voulu.
const create = (seeds: readonly Seed[], type: TransactionType, now: number): Category[] =>
  seeds.map((seed, index) => ({ ...seed, type, createdAt: now + index, updatedAt: now + index }));

export const createIncomeCategories = (now = Date.now()) => create(INCOME_DEFAULTS, "income", now);

export const createDefaultCategories = (now = Date.now()): Category[] => [
  ...create(EXPENSE_DEFAULTS, "expense", now),
  ...createIncomeCategories(now),
];
