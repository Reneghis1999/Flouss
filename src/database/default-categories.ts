import type { Category } from "@/types";

/** Identifiants stables : une sauvegarde restaurée sur un autre appareil retrouve ses catégories. */
const DEFAULTS: ReadonlyArray<Pick<Category, "id" | "name" | "icon" | "color">> = [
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

export function createDefaultCategories(now = Date.now()): Category[] {
  // +index : l'ordre de création reflète l'ordre d'affichage voulu.
  return DEFAULTS.map((category, index) => ({ ...category, createdAt: now + index, updatedAt: now + index }));
}
