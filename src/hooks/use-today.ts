"use client";

import { useSyncExternalStore } from "react";
import type { ISODate } from "@/types";
import { todayISO } from "@/utils/dates";

function subscribe(onChange: () => void) {
  // Passage à minuit, ou retour dans une application restée ouverte depuis la veille.
  const timer = setInterval(onChange, 30_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** Date du jour de l'appareil. `null` pendant le rendu statique : le serveur ne connaît pas ta journée. */
export function useToday(): ISODate | null {
  return useSyncExternalStore(subscribe, () => todayISO(), () => null);
}
