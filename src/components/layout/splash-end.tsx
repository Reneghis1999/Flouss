"use client";

import { useEffect } from "react";
import { useAppDataState } from "@/hooks/use-app-data";
import { endSplash } from "@/lib/splash";

/** Lève l'écran de lancement quand les données ont répondu, même par une erreur. */
export function SplashEnd() {
  const loading = useAppDataState().status === "loading";
  useEffect(() => (loading ? undefined : endSplash()), [loading]);
  return null;
}
