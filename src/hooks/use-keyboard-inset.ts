"use client";

import { useEffect, useState } from "react";

/**
 * Hauteur masquée par le clavier virtuel. Safari iOS ne redimensionne pas la page quand le
 * clavier s'ouvre : sans cette marge, le bouton d'enregistrement resterait caché derrière.
 */
export function useKeyboardInset(enabled: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!enabled || !viewport) return;
    const update = () => {
      const hidden = window.innerHeight - viewport.height - viewport.offsetTop;
      setInset(hidden > 80 && viewport.scale === 1 ? Math.round(hidden) : 0);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      setInset(0);
    };
  }, [enabled]);
  return inset;
}
