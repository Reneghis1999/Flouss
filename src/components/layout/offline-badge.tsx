"use client";

import { WifiOff } from "lucide-react";
import { useOnline } from "@/hooks/use-online";

/** Rappel discret sur téléphone. Rien n'est bloqué : seule l'IA a besoin du réseau. */
export function OfflineBadge() {
  if (useOnline()) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-ink px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-sm font-medium text-ink-foreground lg:hidden"
    >
      <WifiOff className="size-4" aria-hidden />
      Hors connexion. Tes dépenses s&apos;enregistrent normalement.
    </div>
  );
}
