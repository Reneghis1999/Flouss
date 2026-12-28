"use client";

import { TriangleAlert } from "lucide-react";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import type { BudgetUsage } from "@/services/finance";

/** « Reste 12 000 FCFA », « Budget atteint » ou « Dépassé de 3 000 FCFA ». */
export function BudgetStatus({ usage, className }: { usage: BudgetUsage; className?: string }) {
  const { money } = useAppData();
  const { state, remaining } = usage;
  if (state === "ok") return <span className={className}>Reste {money.format(remaining)}</span>;
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-medium text-brand-text", className)}>
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      {state === "over"
        ? `Dépassé de ${money.format(-remaining)}`
        : state === "reached"
          ? "Budget atteint"
          : `Plus que ${money.format(remaining)}`}
    </span>
  );
}
