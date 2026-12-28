import { Serwist, type PrecacheEntry, type SerwistGlobalConfig } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

/** Injectés à la compilation par `app/serwist/[path]/route.ts`. */
declare const __APP_ROUTES__: string[];
declare const __REVISION__: string;

/*
 * Stratégie : l'application entière (HTML, scripts, styles, polices, icônes) est installée
 * d'un bloc et servie depuis l'appareil. Une version reste donc toujours cohérente avec
 * elle-même, en ligne comme hors ligne, jusqu'à ce que l'utilisateur accepte la suivante.
 * Les appels à /api ne sont jamais mis en cache.
 */

const PAYLOAD_PREFIX = "flouss-pages-";
const PAYLOAD_CACHE = `${PAYLOAD_PREFIX}${__REVISION__}`;
const routes = new Set(__APP_ROUTES__);

const normalize = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname);

/**
 * Next.js navigue en demandant des « charges utiles » à la même URL que la page, distinguées
 * par des en-têtes. Le paramètre `_rsc` varie selon la page de départ : on ne garde donc que
 * le chemin et le segment demandé comme clé de cache.
 */
const payloadKey = (pathname: string, segment: string | null) =>
  new Request(`${self.location.origin}/__payload${pathname}?segment=${encodeURIComponent(segment ?? "")}`);

async function storePayload(key: Request, response: Response): Promise<Response> {
  // Nouvelle réponse : retire `Vary` et la trace d'une éventuelle redirection.
  const headers = new Headers(response.headers);
  headers.delete("vary");
  const copy = new Response(await response.blob(), { status: response.status, headers });
  if (response.ok) await (await caches.open(PAYLOAD_CACHE)).put(key, copy.clone());
  return copy;
}

async function precachePayloads(): Promise<void> {
  const requests = __APP_ROUTES__.flatMap((route) => {
    const page = route === "/" ? "/__PAGE__" : `${route}/__PAGE__`;
    return [null, "/_tree", page].map((segment) => ({ route, segment }));
  });
  await Promise.all(
    requests.map(async ({ route, segment }) => {
      const headers: Record<string, string> = { RSC: "1" };
      if (segment) {
        headers["Next-Router-Prefetch"] = "1";
        headers["Next-Router-Segment-Prefetch"] = segment;
      }
      const response = await fetch(route, { headers, cache: "no-store" });
      // La charge complète suffit à naviguer ; les segments ne font qu'accélérer.
      if (!response.ok && !segment) throw new Error(`Page ${route} indisponible (${response.status})`);
      await storePayload(payloadKey(route, segment), response);
    }),
  );
}

self.addEventListener("install", (event) => event.waitUntil(precachePayloads()));

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => names.filter((name) => name.startsWith(PAYLOAD_PREFIX) && name !== PAYLOAD_CACHE))
      .then((stale) => Promise.all(stale.map((name) => caches.delete(name)))),
  );
});

const serwist: Serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  precacheOptions: { cleanupOutdatedCaches: true, concurrency: 8 },
  // L'utilisateur décide du moment de la mise à jour (message SKIP_WAITING).
  skipWaiting: false,
  clientsClaim: true,
  runtimeCaching: [
    {
      matcher: ({ request, url, sameOrigin }) =>
        sameOrigin && request.headers.get("RSC") === "1" && routes.has(normalize(url.pathname)),
      handler: async ({ request, url }) => {
        const key = payloadKey(normalize(url.pathname), request.headers.get("Next-Router-Segment-Prefetch"));
        const cached = await caches.match(key, { cacheName: PAYLOAD_CACHE });
        return cached ?? storePayload(key, await fetch(request));
      },
    },
    {
      // Ouverture ou rechargement d'une page, paramètres d'URL compris.
      matcher: ({ request, url, sameOrigin }) =>
        sameOrigin && request.mode === "navigate" && !url.pathname.startsWith("/api/"),
      handler: async ({ request, url }) => {
        const pathname = normalize(url.pathname);
        if (routes.has(pathname)) {
          const page = await serwist.matchPrecache(pathname);
          if (page) return page;
        }
        try {
          return await fetch(request);
        } catch {
          // Adresse inconnue et pas de réseau : l'accueil, lui, est toujours disponible.
          return Response.redirect("/", 302);
        }
      },
    },
  ],
});

serwist.addEventListeners();
