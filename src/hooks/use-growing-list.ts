"use client";

import { useEffect, useRef, useState } from "react";

const PAGE_SIZE = 60;

/**
 * La liste s'allonge en défilant : des années de transactions restent fluides sur un petit téléphone.
 * `source` : ce qui remet la liste au début quand il change (les filtres, par exemple).
 */
export function useGrowingList<T>(items: readonly T[], source: unknown) {
  const [page, setPage] = useState({ source, limit: PAGE_SIZE });
  const limit = page.source === source ? page.limit : PAGE_SIZE;
  const hasMore = items.length > limit;
  /** À placer sous la liste : la suite se charge avant que l'œil n'y arrive. */
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setPage({ source, limit: limit + PAGE_SIZE }),
      { rootMargin: "600px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, limit, source]);

  return { limit, sentinel };
}
