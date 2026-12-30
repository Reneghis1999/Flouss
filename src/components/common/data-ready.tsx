"use client";

import { DatabaseZap } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAppDataState } from "@/hooks/use-app-data";

/** Affiche son contenu quand IndexedDB a répondu : jamais de « 0 FCFA » trompeur pendant le chargement. */
export function DataReady({ fallback, children }: { fallback: ReactNode; children: ReactNode }) {
  const state = useAppDataState();
  if (state.status === "loading") {
    return (
      <div aria-busy="true">
        <span className="sr-only" role="status">
          Chargement de tes données…
        </span>
        {fallback}
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 py-20 text-center">
        <DatabaseZap className="size-10 text-brand-text" aria-hidden />
        <h2 className="font-display text-2xl font-bold">Tes données sont inaccessibles pour le moment</h2>
        <p className="text-muted-foreground">{state.message}</p>
        <Button onClick={() => window.location.reload()}>Recharger la page</Button>
      </div>
    );
  }
  return children;
}
