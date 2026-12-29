import { randomUUID } from "node:crypto";
import { createSerwistRoute } from "@serwist/turbopack";
import { APP_ROUTES } from "@/lib/app";

// Change à chaque compilation : les pages HTML n'ont pas de nom versionné, contrairement aux scripts.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: "src/pwa/sw.ts",
  useNativeEsbuild: true,
  globPatterns: [".next/static/**/*.{js,css,woff2}", "public/icons/*.png", "public/favicon.svg", "public/fonts/*.ttf"],
  additionalPrecacheEntries: [...APP_ROUTES, "/manifest.webmanifest"].map((url) => ({ url, revision })),
  maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
  esbuildOptions: {
    define: { __APP_ROUTES__: JSON.stringify(APP_ROUTES), __REVISION__: JSON.stringify(revision) },
  },
});
