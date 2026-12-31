import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Micro : pour dicter une dépense ou un revenu, depuis FLOUSS uniquement.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Toutes les pages sont des coquilles statiques : les données vivent dans IndexedDB.
  // C'est ce qui permet au service worker de servir l'application entière hors connexion.
  poweredByHeader: false,
  // `npm run dev` ouvert depuis un téléphone du même Wi-Fi : sans cela, Next.js bloque ses scripts et l'écran reste inerte.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*", ...Array.from({ length: 16 }, (_, i) => `172.${i + 16}.*.*`)],
  reactStrictMode: true,
  // FLOUSS AI apparaît dès qu'une clé est configurée. Seul ce oui/non est publié, jamais la clé.
  // NEXT_PUBLIC_FLOUSS_AI=on ou off force le choix.
  env: { NEXT_PUBLIC_FLOUSS_AI: process.env.NEXT_PUBLIC_FLOUSS_AI || (process.env.AI_API_KEY?.trim() ? "on" : "off") },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/serwist/:path*",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default withSerwist(nextConfig);
