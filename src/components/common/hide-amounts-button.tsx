"use client";

import { Eye, EyeOff } from "lucide-react";
import { useSettings } from "@/hooks/use-app-data";
import { saveSettings } from "@/services/settings";
import { attempt } from "./notify";

/** L'œil placé à côté d'un gros montant : masque tous les montants de l'application. */
export function HideAmountsButton() {
  const { hideAmounts } = useSettings();
  const Icon = hideAmounts ? EyeOff : Eye;
  return (
    <button
      type="button"
      aria-pressed={hideAmounts}
      aria-label="Masquer les montants"
      onClick={() => void attempt(() => saveSettings({ hideAmounts: !hideAmounts }))}
      // 44 px à toucher, sans écarter le libellé du montant.
      className="focus-ring -mx-1 -my-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
    >
      <Icon className="size-[1.125rem]" aria-hidden />
    </button>
  );
}
