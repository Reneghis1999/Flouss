"use client";

import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import type { PeriodKind, PeriodOverview } from "@/services/finance";
import { formatChange } from "@/utils/money";

export const PREVIOUS: Record<PeriodKind, { name: string; to: string; with: string }> = {
  day: { name: "Veille", to: "à la veille", with: "la veille" },
  week: { name: "Semaine précédente", to: "à la semaine précédente", with: "la semaine précédente" },
  month: { name: "Mois précédent", to: "au mois précédent", with: "le mois précédent" },
  quarter: { name: "Trimestre précédent", to: "au trimestre précédent", with: "le trimestre précédent" },
  year: { name: "Année précédente", to: "à l'année précédente", with: "l'année précédente" },
};

/** « +27 % par rapport au mois précédent, à la même date (124 800 FCFA) » */
export function VariationText({
  overview,
  className,
  strongClassName,
}: {
  overview: PeriodOverview;
  className?: string;
  strongClassName?: string;
}) {
  const { money } = useAppData();
  const { variation, comparison, period } = overview;
  const previous = PREVIOUS[period.kind];
  if (variation.ratio === null) {
    // En cours de période, la comparaison s'arrête au même jour : la période précédente
    // peut très bien contenir des dépenses plus tardives.
    return (
      <p className={className}>
        Rien n&apos;avait été dépensé {previous.with}
        {comparison.partial && ", au même stade"}.
      </p>
    );
  }
  return (
    <p className={className}>
      <span className={cn("font-semibold", strongClassName)}>{formatChange(variation.ratio)}</span> par rapport {previous.to}
      {comparison.partial && ", au même stade"} ({money.format(variation.previous)})
    </p>
  );
}
