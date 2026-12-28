/*
 * Limite de débit en mémoire, par adresse IP. Elle protège la clé API d'un usage abusif ordinaire.
 * Chaque instance serveur a son propre compteur : pour un vrai service public, il faudra une
 * authentification et un compteur partagé.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5_000) {
      for (const [k, times] of hits) if (now - (times.at(-1) ?? 0) >= windowMs) hits.delete(k);
    }
    return true;
  };
}
