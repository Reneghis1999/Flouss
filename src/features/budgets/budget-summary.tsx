"use client";

import { ChevronRight, Gauge } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Panel, PanelHeader } from "@/components/common/panel";
import { useAppData } from "@/hooks/use-app-data";
import { buildBudgetReport, getPeriod } from "@/services/finance";
import { formatShare } from "@/utils/money";
import { BudgetBar } from "./budget-bar";
import { BudgetStatus } from "./budget-status";

/** Sur l'accueil : les budgets les plus entamés, ou une porte d'entrée discrète s'il n'y en a pas. */
export function BudgetSummary() {
  const { budgets, expenses, categoryMap, today } = useAppData();
  const { categories } = useMemo(() => buildBudgetReport(budgets, expenses, getPeriod("month", today)), [budgets, expenses, today]);

  if (!categories.length) {
    return (
      <Link href="/budgets" className="focus-ring flex min-h-14 items-center gap-3 rounded-2xl bg-card px-4 transition-colors hover:bg-accent">
        <Gauge className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1 font-medium">Fixer un budget par catégorie</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    );
  }
  return (
    <Panel>
      <PanelHeader
        title="Budgets du mois"
        action={
          <Link
            href="/budgets"
            className="focus-ring -my-1 inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Tout voir <ChevronRight className="size-4" aria-hidden />
          </Link>
        }
      />
      <ul className="space-y-4">
        {categories.slice(0, 3).map((usage) => (
          <li key={usage.categoryId}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{categoryMap.get(usage.categoryId)?.name ?? "Catégorie supprimée"}</span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{formatShare(usage.ratio)}</span>
            </p>
            <BudgetBar usage={usage} className="my-1.5" />
            <BudgetStatus usage={usage} className="text-sm" />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
