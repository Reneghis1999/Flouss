"use client";

import { useMemo } from "react";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { buildBudgetReport, getPeriod } from "@/services/finance";
import { plural } from "@/utils/text";

/** Nombre de budgets dépassés ce mois-ci. Rien ne s'affiche tant que tout va bien. */
export function OverBudgetBadge({ className }: { className?: string }) {
  const { budgets, expenses, today } = useAppData();
  const over = useMemo(
    () => buildBudgetReport(budgets, expenses, getPeriod("month", today)).categories.filter((c) => c.state === "over").length,
    [budgets, expenses, today],
  );
  if (!over) return null;
  return (
    <span
      className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-primary-strong px-1 text-xs font-bold text-white tabular-nums", className)}
    >
      <span aria-hidden>{over}</span>
      <span className="sr-only">, {plural(over, "budget dépassé", "budgets dépassés")}</span>
    </span>
  );
}
