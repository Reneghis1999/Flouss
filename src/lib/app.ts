import packageJson from "../../package.json";

export const APP_NAME = "FLOUSS";
export const APP_SLOGAN = "Chaque franc compte.";
export const APP_DESCRIPTION =
  "Note tes revenus et tes dépenses en quelques secondes et comprends où va ton argent. Fonctionne sans connexion.";
export const APP_VERSION: string = packageJson.version;

/**
 * FLOUSS AI s'affiche quand une clé d'IA existe à la compilation (voir `next.config.ts`).
 * Sans clé, il est absent des menus et des réglages, page et route fermées.
 */
export const AI_ENABLED = process.env.NEXT_PUBLIC_FLOUSS_AI === "on";
export const AI_NAME = "FLOUSS AI";
export const AI_SIGNATURE = "Ton argent, tes habitudes, notre analyse.";

export const BRAND = {
  red: "#E63946",
  white: "#FFFFFF",
  charcoal: "#20242C",
  gray: "#F5F6F8",
  green: "#0B8A5A",
} as const;

/** Pages de l'application, toutes statiques et donc disponibles hors connexion. */
export const APP_ROUTES: readonly string[] = [
  "/",
  "/ajouter",
  "/ajouter/revenu",
  "/historique",
  "/revenus",
  "/analyses",
  "/calendrier",
  "/budgets",
  "/epargne",
  "/categories",
  "/parametres",
  ...(AI_ENABLED ? ["/assistant"] : []),
];
