"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";

export type LiveQuery<T> =
  | { status: "loading"; data?: undefined; error?: undefined }
  | { status: "ready"; data: T; error?: undefined }
  | { status: "error"; data?: undefined; error: unknown };

/**
 * Suit une requête IndexedDB et se met à jour à chaque écriture, y compris depuis un autre onglet.
 * `query` doit être stable (déclarée hors du composant ou mémorisée).
 */
export function useLiveQuery<T>(query: () => Promise<T>): LiveQuery<T> {
  const [state, setState] = useState<LiveQuery<T>>({ status: "loading" });
  useEffect(() => {
    const subscription = liveQuery(query).subscribe({
      next: (data) => setState({ status: "ready", data }),
      error: (error) => setState({ status: "error", error }),
    });
    return () => subscription.unsubscribe();
  }, [query]);
  return state;
}
