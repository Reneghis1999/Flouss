"use client";

import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";

/** Entrées en vert, sorties à l'encre, toujours signées. Un côté vide ne s'affiche pas. */
export function FlowAmounts({ income, expense, className }: { income: number; expense: number; className?: string }) {
  const { money } = useAppData();
  return (
    <span className={cn("flex flex-wrap justify-end gap-x-3 tabular-nums", className)}>
      {income > 0 && <span className="text-income-text">{money.signed(income)}</span>}
      {expense > 0 && <span className="text-foreground">{money.signed(-expense)}</span>}
    </span>
  );
}
