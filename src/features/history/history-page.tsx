"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Chip } from "@/components/common/chip";
import { DataReady } from "@/components/common/data-ready";
import { EmptyState } from "@/components/common/empty-state";
import { CalendarLink, Page, SettingsLink } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExpenseRow } from "@/features/expenses/expense-row";
import { useExpenseSheet } from "@/features/expenses/expense-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { DATE_PRESETS, DATE_PRESET_LABELS, filterExpenses, groupByDay, sumAmounts } from "@/services/finance";
import { formatRange, formatRelativeDay } from "@/utils/dates";
import { plural } from "@/utils/text";
import { FilterSheet } from "./filter-sheet";
import { DEFAULT_HISTORY_FILTERS, resolveFilters, setHistoryFilters, useHistoryFilters } from "./history-filters";

const PAGE_SIZE = 60;

/** Filtres actifs hors dates, chacun retirable d'un geste. */
function ActiveFilters() {
  const { categoryMap, money } = useAppData();
  const { categoryIds, minAmount, maxAmount, order } = useHistoryFilters();
  const items = [
    ...categoryIds.map((id) => ({
      key: id,
      label: categoryMap.get(id)?.name ?? "Catégorie supprimée",
      remove: () => setHistoryFilters({ categoryIds: categoryIds.filter((c) => c !== id) }),
    })),
    minAmount !== null && {
      key: "min",
      label: `Dès ${money.format(minAmount)}`,
      remove: () => setHistoryFilters({ minAmount: null }),
    },
    maxAmount !== null && {
      key: "max",
      label: `Jusqu'à ${money.format(maxAmount)}`,
      remove: () => setHistoryFilters({ maxAmount: null }),
    },
    order === "oldest" && {
      key: "order",
      label: "Plus anciennes d'abord",
      remove: () => setHistoryFilters({ order: "newest" }),
    },
  ].filter((item) => item !== false);
  if (!items.length) return null;

  return (
    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Filtres actifs">
      {items.map(({ key, label, remove }) => (
        <li key={key}>
          <button
            type="button"
            onClick={remove}
            aria-label={`Retirer le filtre ${label}`}
            className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-full border border-input pr-3 pl-3.5 text-sm font-medium transition-colors hover:bg-accent"
          >
            {label}
            <X className="size-4 text-muted-foreground" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

function History() {
  const { expenses, categoryMap, today, money } = useAppData();
  const { openNew } = useExpenseSheet();
  const filters = useHistoryFilters();
  const [sheetOpen, setSheetOpen] = useState(false);
  const deferred = useDeferredValue(filters);

  const results = useMemo(
    () => filterExpenses(expenses, categoryMap, resolveFilters(deferred, today)),
    [expenses, categoryMap, deferred, today],
  );

  // La liste s'allonge en défilant : des années de dépenses restent fluides sur un petit téléphone.
  const [page, setPage] = useState({ filters: deferred, limit: PAGE_SIZE });
  const limit = page.filters === deferred ? page.limit : PAGE_SIZE;
  const groups = useMemo(() => groupByDay(results.slice(0, limit)), [results, limit]);
  const dayTotals = useMemo(() => new Map(groupByDay(results).map((g) => [g.date, g.total])), [results]);
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = results.length > limit;
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setPage({ filters: deferred, limit: limit + PAGE_SIZE }),
      { rootMargin: "600px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, limit, deferred]);

  if (!expenses.length) {
    return (
      <EmptyState title="Ton historique commence ici" action={<Button size="lg" onClick={() => openNew()}>Ajouter une dépense</Button>}>
        Chaque dépense que tu notes apparaîtra dans cette liste, même la plus petite.
      </EmptyState>
    );
  }

  const advancedCount =
    filters.categoryIds.length + Number(filters.minAmount !== null) + Number(filters.maxAmount !== null) + Number(filters.order === "oldest");
  const filtered = filters !== DEFAULT_HISTORY_FILTERS;

  return (
    <>
      <div className="flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Rechercher une dépense</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={filters.query}
            onChange={(event) => setHistoryFilters({ query: event.target.value })}
            placeholder="Taxi, 2 000, TMoney…"
            enterKeyHint="search"
            autoComplete="off"
            className="focus-ring h-12 w-full rounded-full bg-card pr-4 pl-12 placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
          />
        </label>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label={advancedCount ? `Filtres, ${advancedCount} actifs` : "Filtres"}
          className="focus-ring relative grid size-12 shrink-0 place-items-center rounded-full bg-card transition-colors hover:bg-accent"
        >
          <SlidersHorizontal className="size-5" aria-hidden />
          {advancedCount > 0 && <span aria-hidden className="absolute top-1 right-1 size-2.5 rounded-full bg-primary ring-2 ring-background" />}
        </button>
      </div>

      <div className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Période">
        {DATE_PRESETS.map((preset) => (
          <Chip
            key={preset}
            selected={filters.preset === preset}
            onClick={() => (preset === "custom" ? setSheetOpen(true) : setHistoryFilters({ preset, custom: null }))}
          >
            {preset === "custom" && filters.preset === "custom" && filters.custom
              ? formatRange(filters.custom.start, filters.custom.end)
              : DATE_PRESET_LABELS[preset]}
          </Chip>
        ))}
      </div>
      <ActiveFilters />

      <p className="mt-5 mb-1 flex items-baseline justify-between gap-3 text-muted-foreground" aria-live="polite">
        <span>{plural(results.length, "dépense")}</span>
        <span className="text-lg font-semibold text-foreground tabular-nums">{money.format(sumAmounts(results))}</span>
      </p>

      {results.length === 0 ? (
        <EmptyState
          title="Aucune dépense ne correspond"
          action={
            filtered && (
              <Button variant="secondary" onClick={() => setHistoryFilters(DEFAULT_HISTORY_FILTERS)}>
                Effacer les filtres
              </Button>
            )
          }
        >
          Essaie un autre mot, un montant ou une période plus large.
        </EmptyState>
      ) : (
        <div>
          {groups.map((group) => (
            <section key={group.date} aria-labelledby={`jour-${group.date}`} className="pt-4">
              <header className="flex items-baseline justify-between gap-3 border-b px-2 pb-2">
                <h2 id={`jour-${group.date}`} className="font-semibold">
                  {formatRelativeDay(group.date, today)}
                </h2>
                <span className="text-sm text-muted-foreground tabular-nums">
                  {money.format(dayTotals.get(group.date) ?? group.total)}
                </span>
              </header>
              <ul className="pt-1">
                {group.expenses.map((expense) => (
                  <li key={expense.id}>
                    <ExpenseRow expense={expense} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div ref={sentinel} className="h-px" />
        </div>
      )}
      <FilterSheet open={sheetOpen} onOpenChange={setSheetOpen} />
    </>
  );
}

export function HistoryPage() {
  return (
    <Page title="Historique" actions={
        <>
          <CalendarLink />
          <SettingsLink />
        </>
      } className="max-w-3xl">
      <DataReady
        fallback={
          <div className="space-y-3">
            <Skeleton className="h-12 rounded-full" />
            <Skeleton className="h-11 w-3/4 rounded-full" />
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        }
      >
        <History />
      </DataReady>
    </Page>
  );
}
