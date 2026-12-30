import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Largeur moyenne d'un caractère de montant en Gabarito gras, en `em`, pour les chiffres les plus larges. */
const CHAR_WIDTH = 0.54;

/**
 * Affiche un montant sur une ligne en réduisant sa taille s'il ne tient pas :
 * un gros montant sur un petit écran reste lisible en entier, jamais coupé.
 */
export function FitAmount({
  text,
  max,
  className,
  children,
}: {
  /** Montant formaté : sa longueur détermine la taille. */
  text: string;
  /** Taille maximale, en CSS. `cqi` vaut 1 % de la largeur disponible. */
  max: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span className={cn("@container block w-full min-w-0 font-display", className)}>
      <span className="block whitespace-nowrap" style={{ fontSize: `min(${max}, 100cqi / ${(text.length * CHAR_WIDTH).toFixed(2)})` }}>
        {children ?? text}
      </span>
    </span>
  );
}
