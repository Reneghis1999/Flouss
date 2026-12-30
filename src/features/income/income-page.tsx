"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { CategoryDonut } from "@/components/charts";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { DataReady } from "@/components/common/data-ready";
import { DatePresets } from "@/components/common/date-presets";
import { DateRangeFields } from "@/components/common/date-range-fields";
import { EmptyState } from "@/components/common/empty-state";
import { Hero } from "@/components/common/hero";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { Panel, PanelHeader } from "@/components/common/panel";
import { SearchField } from "@/components/common/search-field";
import { Page, SettingsLink } from "@/components/layout/page";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryRanking } from "@/features/analytics/category-ranking";
import { DEFAULT_HISTORY_FILTERS, resolveFilters, type HistoryFilters } from "@/features/history/history-filters";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { useAppData } from "@/hooks/use-app-data";
import { useGrowingList } from "@/hooks/use-growing-list";
import {
  DATE_PRESET_LABELS,
  filterTransactions,
  groupByMonth,
  summarize,
  totalsByCategory,
  type DatePreset,
} from "@/services/finance";
import { formatMonth, formatRange } from "@/utils/dates";
import { formatInteger } from "@/utils/text";

type IncomeFilters = Pick<HistoryFilters, "preset" | "custom" | "query">;

function Income() {
  const { incomes, categoryMap, today, money } = useAppData();
  const [filters, setFilters] = useState<IncomeFilters>({ preset: "month", custom: null, query: "" });
  const deferred = useDeferredValue(filters);

  const results = useMemo(
    () => filterTransactions(incomes, categoryMap, resolveFilters({ ...DEFAULT_HISTORY_FILTERS, ...deferred }, today)),
    [incomes, categoryMap, deferred, today],
  );
  const summary = useMemo(() => summarize(results), [results]);
  const sources = useMemo(() => totalsByCategory(results), [results]);
  const { limit, sentinel } = useGrowingList(results, deferred);
  const months = useMemo(() => groupByMonth(results.slice(0, limit)), [results, limit]);
  const monthTotals = useMemo(() => new Map(groupByMonth(results).map((m) => [m.date, m.income])), [results]);

  if (!incomes.length) {
    return (
      <EmptyState title="Note ton premier revenu" action={<AddIncomeButton />}>
        Salaire, client, transfert, cadeau : note ce que tu reçois pour voir ce qu&apos;il te reste après tes dépenses.
      </EmptyState>
    );
  }

  const { preset, custom } = filters;
  const periodLabel =
    preset === "all"
      ? "Depuis le début"
      : preset === "custom"
        ? custom
          ? formatRange(custom.start, custom.end)
          : "Toutes les dates"
        : DATE_PRESET_LABELS[preset];
  const selectPreset = (next: DatePreset) => setFilters((f) => ({ ...f, preset: next, custom: next === "custom" ? f.custom : null }));

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <DatePresets value={preset} custom={custom} onSelect={selectPreset} />
        {preset === "custom" && (
          <div className="max-w-md">
            <DateRangeFields value={custom} onChange={(range) => setFilters((f) => ({ ...f, custom: range }))} />
          </div>
        )}

        <Hero aria-label="Total des revenus">
          <div className="flex items-center text-sm font-medium text-muted-foreground">
            <p>
              Total reçu · {periodLabel}
              {filters.query.trim() && ` · « ${filters.query.trim()} »`}
            </p>
            <HideAmountsButton />
          </div>
          <div aria-live="polite">
            <AnimatedAmount value={summary.total} fit="3.25rem" className="mt-1 leading-none font-bold tracking-tight text-income-text" />
          </div>
          <AddIncomeButton className="mt-5 w-full sm:w-auto" />
          <dl className="mt-4 divide-y sm:grid sm:grid-cols-3 sm:gap-6 sm:divide-y-0 sm:border-t sm:pt-4">
            {[
              ["Nombre de revenus", formatInteger(summary.count)],
              ["Revenu moyen", summary.count ? money.format(summary.average) : "Aucun"],
              ["Plus gros revenu", summary.largest ? money.format(summary.largest.amount) : "Aucun"],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 last:pb-0 sm:block sm:py-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </Hero>
      </div>

      <SearchField
        label="Rechercher un revenu"
        value={filters.query}
        onChange={(query) => setFilters((f) => ({ ...f, query }))}
        placeholder="Salaire, client, TMoney…"
      />

      {results.length === 0 ? (
        <p className="rounded-2xl bg-secondary p-5 text-muted-foreground">
          {filters.query.trim() ? "Aucun revenu ne correspond à cette recherche." : "Aucun revenu noté sur cette période."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-x-10">
          <Panel className="self-start">
            <PanelHeader title="Principales sources" hint="Touche une source pour voir ses revenus." />
            <CategoryDonut categories={sources} total={summary.total} />
            <div className="mt-4">
              <CategoryRanking categories={sources} filters={{ type: "income", preset, custom, query: filters.query }} />
            </div>
          </Panel>
          <section aria-labelledby="entrees">
            <h2 id="entrees" className="section-title">
              Derniers revenus
            </h2>
            {months.map((month) => (
              <section key={month.date} aria-labelledby={`mois-${month.date}`} className="pt-3">
                <header className="flex items-baseline justify-between gap-3 py-2">
                  <h3 id={`mois-${month.date}`} className="font-medium text-muted-foreground">
                    {formatMonth(month.date)}
                  </h3>
                  <span className="text-sm font-medium text-income-text tabular-nums">{money.signed(monthTotals.get(month.date) ?? month.income)}</span>
                </header>
                <ul className="-mx-2">
                  {month.items.map((transaction) => (
                    <li key={transaction.id}>
                      <TransactionRow transaction={transaction} showDate />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div ref={sentinel} className="h-px" />
          </section>
        </div>
      )}
    </div>
  );
}

export function IncomePage() {
  return (
    <Page title="Revenus" actions={<SettingsLink />}>
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-11 rounded-full" />
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <Income />
      </DataReady>
    </Page>
  );
}
