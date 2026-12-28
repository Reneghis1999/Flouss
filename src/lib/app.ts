import packageJson from "../../package.json";

export const APP_NAME = "FLOUSS";
export const APP_SLOGAN = "Chaque franc compte.";
export const APP_DESCRIPTION =
  "Note chaque dépense en quelques secondes et comprends où va ton argent. Fonctionne sans connexion.";
export const APP_VERSION: string = packageJson.version;

export const AI_NAME = "FLOUSS AI";
export const AI_SIGNATURE = "Ton argent, tes habitudes, notre analyse.";

export const BRAND = {
  red: "#E63946",
  white: "#FFFFFF",
  charcoal: "#20242C",
  gray: "#F5F6F8",
} as const;

/** Pages de l'application, toutes statiques et donc disponibles hors connexion. */
export const APP_ROUTES = [
  "/",
  "/ajouter",
  "/historique",
  "/analyses",
  "/calendrier",
  "/assistant",
  "/categories",
  "/parametres",
] as const;
