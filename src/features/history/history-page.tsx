"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { DataReady } from "@/components/common/data-ready";
import { DatePresets } from "@/components/common/date-presets";
import { EmptyState } from "@/components/common/empty-state";
import { SearchField } from "@/components/common/search-field";
import { Segmented } from "@/components/common/segmented";
import { CalendarLink, Page, SettingsLink } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FlowAmounts } from "@/features/transactions/flow-amounts";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { useGrowingList } from "@/hooks/use-growing-list";
import { countLabel } from "@/lib/transaction-types";
import { filterTransactions, groupByDay, splitTransactions, sumAmounts, theoreticalBalance } from "@/services/finance";
import { formatRelativeDay } from "@/utils/dates";
import { FilterSheet } from "./filter-sheet";
import { DEFAULT_HISTORY_FILTERS, resolveFilters, setHistoryFilters, useHistoryFilters } from "./history-filters";

const TYPES = [
  { value: "all", label: "Toutes" },
  { value: "income", label: "Revenus", dot: "bg-income" },
  { value: "expense", label: "Dépenses", dot: "bg-primary" },
] as const;

/** `/historique#recherche` : la loupe de l'accueil amène directement au champ. */
const SEARCH_ID = "recherche";

/** Filtres actifs hors type et dates, chacun retirable d'un geste. */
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
  const { transactions, categoryMap, today, money } = useAppData();
  const { openNew } = useTransactionSheet();
  const filters = useHistoryFilters();
  const [sheetOpen, setSheetOpen] = useState(false);
  const deferred = useDeferredValue(filters);

  const results = useMemo(
    () => filterTransactions(transactions, categoryMap, resolveFilters(deferred, today)),
    [transactions, categoryMap, deferred, today],
  );
  const totals = useMemo(() => {
    const { incomes, expenses } = splitTransactions(results);
    return { income: sumAmounts(incomes), expense: sumAmounts(expenses) };
  }, [results]);

  useEffect(() => {
    if (window.location.hash === `#${SEARCH_ID}`) document.getElementById(SEARCH_ID)?.focus();
  }, []);

  const { limit, sentinel } = useGrowingList(results, deferred);
  const groups = useMemo(() => groupByDay(results.slice(0, limit)), [results, limit]);
  // Les totaux d'une journée portent sur toute la journée, même si la liste s'arrête au milieu.
  const days = useMemo(() => new Map(groupByDay(results).map((group) => [group.date, group])), [results]);

  if (!transactions.length) {
    return (
      <EmptyState
        title="Ton historique commence ici"
        action={
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button size="lg" onClick={() => openNew()}>Ajouter une dépense</Button>
            <Button size="lg" variant="income" onClick={() => openNew({ type: "income" })}>Ajouter un revenu</Button>
          </div>
        }
      >
        Chaque revenu et chaque dépense que tu notes apparaîtront dans cette liste, même les plus petits.
      </EmptyState>
    );
  }

  const advancedCount =
    filters.categoryIds.length + Number(filters.minAmount !== null) + Number(filters.maxAmount !== null) + Number(filters.order === "oldest");
  const filtered = filters !== DEFAULT_HISTORY_FILTERS;

  return (
    <>
      <Segmented
        label="Type de transactions"
        value={filters.type ?? "all"}
        options={TYPES}
        onChange={(value) => {
          const type = value === "all" ? null : value;
          // Une catégorie de l'autre type ne donnerait plus aucun résultat.
          const categoryIds = type ? filters.categoryIds.filter((id) => categoryMap.get(id)?.type === type) : filters.categoryIds;
          setHistoryFilters({ type, categoryIds });
        }}
        className="mb-3"
      />
      <div className="flex gap-2">
        <SearchField
          id={SEARCH_ID}
          label="Rechercher une transaction"
          value={filters.query}
          onChange={(query) => setHistoryFilters({ query })}
          placeholder="Taxi, salaire, 2 000…"
        />
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label={advancedCount ? `Filtres, ${advancedCount} actifs` : "Filtres"}
          className="focus-ring relative grid size-12 shrink-0 place-items-center rounded-full bg-secondary transition-colors hover:bg-accent"
        >
          <SlidersHorizontal className="size-5" aria-hidden />
          {advancedCount > 0 && <span aria-hidden className="absolute top-1 right-1 size-2.5 rounded-full bg-primary ring-2 ring-background" />}
        </button>
      </div>

      <div className="mt-3">
        <DatePresets
          value={filters.preset}
          custom={filters.custom}
          onSelect={(preset) => (preset === "custom" ? setSheetOpen(true) : setHistoryFilters({ preset, custom: null }))}
        />
      </div>
      <ActiveFilters />

      <div className="mt-5 mb-1 flex flex-wrap items-start justify-between gap-x-3" aria-live="polite">
        <p className="shrink-0 text-muted-foreground">{countLabel(results.length, deferred.type)}</p>
        <div className="ml-auto text-right">
          <FlowAmounts {...totals} className="text-lg font-semibold" />
          {totals.income > 0 && totals.expense > 0 && (
            <p className="text-sm text-muted-foreground">
              Solde théorique :{" "}
              <span className="font-semibold text-foreground tabular-nums">
                {money.signed(theoreticalBalance(totals.income, totals.expense))}
              </span>
            </p>
          )}
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          title="Aucune transaction ne correspond"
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
          {groups.map((group) => {
            const { income, expense } = days.get(group.date) ?? group;
            return (
              <section key={group.date} aria-labelledby={`jour-${group.date}`} className="pt-4">
                <header className="flex flex-wrap items-baseline justify-between gap-x-3 border-b px-2 pb-2">
                  <h2 id={`jour-${group.date}`} className="shrink-0 font-semibold">
                    {formatRelativeDay(group.date, today)}
                  </h2>
                  <FlowAmounts income={income} expense={expense} className="ml-auto text-sm" />
                </header>
                <ul className="pt-1">
                  {group.items.map((transaction) => (
                    <li key={transaction.id}>
                      <TransactionRow transaction={transaction} showType />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <div ref={sentinel} className="h-px" />
        </div>
      )}
      <FilterSheet open={sheetOpen} onOpenChange={setSheetOpen} />
    </>
  );
}

export function HistoryPage() {
  return (
    <Page
      title="Historique"
      actions={
        <>
          <CalendarLink />
          <SettingsLink />
        </>
      }
      className="max-w-3xl"
    >
      <DataReady
        fallback={
          <div className="space-y-3">
            <Skeleton className="h-12 rounded-full" />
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
