"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryIcon } from "@/components/common/category-icon";
import { Coins } from "@/components/common/coins";
import { DataReady } from "@/components/common/data-ready";
import { FitAmount } from "@/components/common/fit-amount";
import { Hero, HeroFigures } from "@/components/common/hero";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { Page } from "@/components/layout/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { buildBudgetReport, filterRange, getPeriod, totalsByCategory, type BudgetUsage } from "@/services/finance";
import type { Category } from "@/types";
import { formatMonth } from "@/utils/dates";
import { formatShare } from "@/utils/money";
import { BudgetBar } from "./budget-bar";
import { BudgetSheet } from "./budget-sheet";
import { BudgetStatus } from "./budget-status";

/** Prévu, dépensé, restant et part consommée, tous budgets réunis. */
function Total({ usage, month }: { usage: BudgetUsage; month: string }) {
  const { money } = useAppData();
  const over = usage.remaining < 0;
  return (
    <Hero aria-label="Ensemble des budgets">
      <div className="flex items-center text-[0.9375rem] text-muted-foreground">
        <h2 className="font-medium">
          {over ? "Dépassé" : "Reste"} · {month}
        </h2>
        <HideAmountsButton />
      </div>
      <FitAmount text={money.format(Math.abs(usage.remaining))} max="3.25rem" className="mt-1 leading-none font-bold tracking-tight" />
      <Coins ratio={usage.ratio} className="mt-5" />
      <p className="mt-2 text-[0.8125rem] text-muted-foreground">{formatShare(usage.ratio)} de tes budgets consommés</p>
      <HeroFigures>
        {[
          ["Prévu", usage.planned],
          ["Dépensé", usage.spent],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-semibold">
              <FitAmount text={money.format(Number(value))} max="1.0625rem" />
            </dd>
          </div>
        ))}
      </HeroFigures>
    </Hero>
  );
}

function Budgets() {
  const { budgets, expenses, expenseCategories, categoryMap, today, money } = useAppData();
  const [sheet, setSheet] = useState<{ key: number; open: boolean; category: Category } | null>(null);
  const edit = (category: Category) => setSheet((current) => ({ key: (current?.key ?? 0) + 1, open: true, category }));

  const month = useMemo(() => getPeriod("month", today), [today]);
  const report = useMemo(() => buildBudgetReport(budgets, expenses, month), [budgets, expenses, month]);
  const free = useMemo(() => {
    const spent = new Map(totalsByCategory(filterRange(expenses, month)).map((c) => [c.categoryId, c.total]));
    const planned = new Set(budgets.map((b) => b.categoryId));
    return expenseCategories
      .filter((category) => !planned.has(category.id))
      .map((category) => ({ category, spent: spent.get(category.id) ?? 0 }))
      .sort((a, b) => b.spent - a.spent);
  }, [budgets, expenses, expenseCategories, month]);

  return (
    <div className="space-y-8">
      {report.categories.length > 0 ? (
        <>
          <Total usage={report.total} month={formatMonth(today)} />
          <section aria-labelledby="mes-budgets">
            <h2 id="mes-budgets" className="mb-1 section-title">
              Mes budgets
            </h2>
            <ul className="-mx-2 space-y-1">
              {report.categories.map((usage) => {
                const category = categoryMap.get(usage.categoryId);
                if (!category) return null;
                return (
                  <li key={usage.categoryId}>
                    <button
                      type="button"
                      onClick={() => edit(category)}
                      className="focus-ring flex w-full items-start gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-accent"
                    >
                      <CategoryIcon category={category} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate font-medium">{category.name}</span>
                          <span className="shrink-0 font-semibold tabular-nums">{formatShare(usage.ratio)}</span>
                        </span>
                        <BudgetBar usage={usage} className="my-2" />
                        <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm text-muted-foreground">
                          <span className="tabular-nums">
                            {money.format(usage.spent)} sur {money.format(usage.planned)}
                          </span>
                          <BudgetStatus usage={usage} />
                        </span>
                      </span>
                      <span className="sr-only">Modifier le budget</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      ) : (
        <p className="rounded-2xl bg-secondary p-5 text-muted-foreground">
          Choisis une catégorie et fixe une limite par mois. FLOUSS te montre ce qu&apos;il reste et te prévient quand tu
          t&apos;en approches.
        </p>
      )}

      {free.length > 0 && (
        <section aria-labelledby="sans-budget">
          <h2 id="sans-budget" className="mb-1 section-title">
            {report.categories.length ? "Sans budget" : "Tes catégories de dépenses"}
          </h2>
          <ul className="-mx-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
            {free.map(({ category, spent }) => (
              <li key={category.id}>
                <button
                  type="button"
                  onClick={() => edit(category)}
                  className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-accent"
                >
                  <CategoryIcon category={category} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{category.name}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {spent ? `${money.format(spent)} ce mois-ci` : "Rien ce mois-ci"}
                    </span>
                  </span>
                  <span className="sr-only">Fixer un budget</span>
                  {report.categories.length ? (
                    <Plus className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  ) : (
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-muted-foreground">
        Les budgets repartent de zéro le 1er de chaque mois. Un revenu ne les augmente jamais.
      </p>
      {sheet && (
        <BudgetSheet
          key={sheet.key}
          category={sheet.category}
          open={sheet.open}
          onClose={() => setSheet((current) => current && { ...current, open: false })}
        />
      )}
    </div>
  );
}

export function BudgetsPage() {
  return (
    <Page back title="Budgets" subtitle="Une limite par mois et par catégorie." className="max-w-3xl">
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-60 rounded-[1.75rem]" />
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        }
      >
        <Budgets />
      </DataReady>
    </Page>
  );
}
