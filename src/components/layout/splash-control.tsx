"use client";

import { useEffect } from "react";
import { useAppDataState } from "@/hooks/use-app-data";
import { runSplash } from "@/lib/splash";

/** Lève l'écran de lancement quand les données ont répondu, même par une erreur, et le remet à chaque retour. */
export function SplashControl() {
  const loading = useAppDataState().status === "loading";
  useEffect(() => (loading ? undefined : runSplash()), [loading]);
  return null;
}
