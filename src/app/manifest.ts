import type { MetadataRoute } from "next";
import { APP_DESCRIPTION, APP_NAME, APP_SLOGAN, BRAND } from "@/lib/app";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: `${APP_NAME} — ${APP_SLOGAN}`,
    short_name: APP_NAME,
    description: APP_DESCRIPTION,
    lang: "fr",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    // Couleurs de l'écran de lancement Android : l'icône se fond dans un aplat rouge.
    background_color: BRAND.red,
    theme_color: BRAND.red,
    categories: ["finance", "lifestyle", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      {
        name: "Ajouter une dépense",
        short_name: "Dépense",
        url: "/ajouter",
        icons: [{ src: "/icons/shortcut-add.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Ajouter un revenu",
        short_name: "Revenu",
        url: "/ajouter/revenu",
        icons: [{ src: "/icons/shortcut-income.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Historique",
        url: "/historique",
        icons: [{ src: "/icons/shortcut-history.png", sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
