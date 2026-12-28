import type { Category } from "@/types";

/** Identifiants stables : une sauvegarde restaurée sur un autre appareil retrouve ses catégories. */
const DEFAULTS: ReadonlyArray<Pick<Category, "id" | "name" | "icon" | "color">> = [
  { id: "cat-alimentation", name: "Alimentation", icon: "utensils", color: "#E63946" },
  { id: "cat-transport", name: "Transport", icon: "bus", color: "#2F6FED" },
  { id: "cat-logement", name: "Logement", icon: "house", color: "#0E9F8E" },
  { id: "cat-sante", name: "Santé", icon: "heart-pulse", color: "#3E9B4F" },
  { id: "cat-coiffure", name: "Coiffure et soins personnels", icon: "scissors", color: "#C2417C" },
  { id: "cat-shopping", name: "Shopping", icon: "shopping-bag", color: "#E8762B" },
  { id: "cat-loisirs", name: "Loisirs et sorties", icon: "party-popper", color: "#7A4FD0" },
  { id: "cat-internet", name: "Internet et abonnements", icon: "wifi", color: "#1D8FB8" },
  { id: "cat-famille", name: "Famille", icon: "users", color: "#C98A04" },
  { id: "cat-business", name: "Business", icon: "briefcase", color: "#5B6678" },
  { id: "cat-education", name: "Éducation", icon: "graduation-cap", color: "#4456C7" },
  { id: "cat-autres", name: "Autres", icon: "shapes", color: "#8A93A3" },
];

export function createDefaultCategories(now = Date.now()): Category[] {
  // +index : l'ordre de création reflète l'ordre d'affichage voulu.
  return DEFAULTS.map((category, index) => ({ ...category, createdAt: now + index, updatedAt: now + index }));
}
