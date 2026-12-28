"use client";

import { ArrowRight, Eye, EyeOff, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { CategoryDonut, ExpenseBars } from "@/components/charts";
import { DataReady } from "@/components/common/data-ready";
import { EmptyState } from "@/components/common/empty-state";
import { attempt } from "@/components/common/notify";
import { Panel, PanelHeader } from "@/components/common/panel";
import { Segmented } from "@/components/common/segmented";
import { CalendarLink, SettingsLink, headerButton } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryRanking } from "@/features/analytics/category-ranking";
import { VariationText } from "@/features/analytics/variation-text";
import { BudgetSummary } from "@/features/budgets/budget-summary";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData, useSettings } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-today";
import { APP_NAME } from "@/lib/app";
import { buildDashboard, getPeriod, type DatePreset, type PeriodOverview, type SeriesPoint } from "@/services/finance";
import { saveSettings } from "@/services/settings";
import { WEEKDAYS_SHORT, formatWeekday, weekdayIndex } from "@/utils/dates";
import { QUICK_AMOUNTS, formatShare } from "@/utils/money";
import { capitalize, formatInteger } from "@/utils/text";
import { BalanceCard } from "./balance-card";
import { InsightsPanel } from "./insights-panel";
import { MonthDots } from "./month-dots";
import { Notices } from "./notices";

function Header() {
  const today = useToday();
  const { hideAmounts } = useSettings();
  return (
    <header className="mb-4 flex min-h-11 items-center justify-between gap-3 lg:mb-7">
      <div className="flex items-center gap-3">
        <LogoMark className="lg:hidden" />
        <div>
          <h1 className="text-xl font-bold tracking-tight lg:text-3xl">
            <span className="lg:hidden">{APP_NAME}</span>
            <span className="hidden lg:inline">Accueil</span>
          </h1>
          <p className="min-h-5 text-sm text-muted-foreground lg:min-h-6 lg:text-base">{today && formatWeekday(today)}</p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-pressed={hideAmounts}
          aria-label="Masquer les montants"
          onClick={() => void attempt(() => saveSettings({ hideAmounts: !hideAmounts }))}
          className={headerButton}
        >
          {hideAmounts ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
        </button>
        <CalendarLink />
        <SettingsLink />
      </div>
    </header>
  );
}

function QuickAdd() {
  const { incomes } = useAppData();
  const { openNew } = useTransactionSheet();
  return (
    <section aria-label="Ajout rapide" className="space-y-3">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      {QUICK_AMOUNTS.expense.map((amount) => (
        <button
          key={amount}
          type="button"
          onClick={() => openNew({ amount })}
          aria-label={`Ajouter une dépense de ${formatInteger(amount)} francs`}
          className="focus-ring h-12 shrink-0 rounded-full bg-card px-4 font-semibold whitespace-nowrap tabular-nums transition-[background-color,scale] hover:bg-accent active:scale-95 lg:flex-1 lg:px-2"
        >
          <span aria-hidden className="mr-0.5 text-brand-text">−</span> {formatInteger(amount)}
        </button>
      ))}
      </div>
      {/* Sans aucun revenu, la carte du solde porte déjà ce bouton. */}
      {incomes.length > 0 && <AddIncomeButton className="w-full" />}
    </section>
  );
}

const seeAll = "focus-ring -my-1 inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-medium text-muted-foreground hover:text-foreground";

/** L'essentiel des dépenses de la période, et leur rythme jour par jour pour le mois en cours. */
function ExpenseFigures({ overview, monthDays }: { overview: PeriodOverview; monthDays: SeriesPoint[] }) {
  const { money, categoryMap, today } = useAppData();
  const top = overview.categories[0];
  const category = top && categoryMap.get(top.categoryId);
  return (
    <Panel>
      <PanelHeader
        title="Tes dépenses en bref"
        action={
          <Link href="/calendrier" className={seeAll}>
            Calendrier <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      />
      <VariationText overview={overview} className="-mt-2 text-muted-foreground" strongClassName="text-foreground" />
      {overview.period.kind === "month" && (
        <div className="mt-5 mb-6">
          <MonthDots days={monthDays} today={today} />
        </div>
      )}
      <dl className="mt-4 divide-y border-t">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-3">
          <dt className="text-muted-foreground">Dépense moyenne</dt>
          <dd className="font-semibold tabular-nums">{money.format(overview.summary.average)}</dd>
        </div>
        {top && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 pt-3">
            <dt className="text-muted-foreground">Catégorie la plus coûteuse</dt>
            <dd className="font-semibold">
              {category?.name ?? "Catégorie supprimée"}, {formatShare(top.share)}
            </dd>
          </div>
        )}
      </dl>
    </Panel>
  );
}

const PERIODS = [
  { value: "day", label: "Aujourd'hui" },
  { value: "week", label: "Semaine" },
  { value: "month", label: "Mois" },
  { value: "year", label: "Année" },
] as const;
type HomePeriod = (typeof PERIODS)[number]["value"];

const HISTORY_PRESETS: Record<HomePeriod, DatePreset> = { day: "today", week: "week", month: "month", year: "year" };
const DISTRIBUTION_TITLES: Record<HomePeriod, string> = {
  day: "Dépenses d'aujourd'hui",
  week: "Dépenses de la semaine",
  month: "Dépenses du mois",
  year: "Dépenses de l'année",
};

function Dashboard() {
  const { transactions, incomes, expenses, today, money } = useAppData();
  const { openNew } = useTransactionSheet();
  const [kind, setKind] = useState<HomePeriod>("month");
  const dashboard = useMemo(
    () => buildDashboard({ incomes, expenses }, getPeriod(kind, today), today),
    [incomes, expenses, kind, today],
  );
  const { overview, lastDays, lastDaysTotal, latest } = dashboard;

  if (!transactions.length) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="Note ta première dépense"
          action={
            <div className="flex flex-col gap-2.5">
              <Button variant="brand" size="xl" onClick={() => openNew()}>
                <Plus aria-hidden strokeWidth={2.6} />
                Ajouter une dépense
              </Button>
              <AddIncomeButton className="h-14" />
            </div>
          }
        >
          Un café, un zem, une recharge : même 100 francs comptent. Il suffit d&apos;un montant.
        </EmptyState>
        <Notices />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-x-10">
      <div className="space-y-6">
        <div className="space-y-3">
          <Segmented label="Période affichée" value={kind} options={PERIODS} onChange={setKind} />
          <BalanceCard flows={dashboard.flows} />
        </div>
        <QuickAdd />
        <section aria-labelledby="dernieres">
          <header className="mb-1 flex items-center justify-between">
            <h2 id="dernieres" className="text-[1.0625rem] font-semibold tracking-tight">
              Dernières transactions
            </h2>
            <Link href="/historique" className={seeAll}>
              Tout voir <ArrowRight className="size-4" aria-hidden />
            </Link>
          </header>
          <ul className="-mx-2">
            {latest.map((transaction) => (
              <li key={transaction.id}>
                <TransactionRow transaction={transaction} showDate showType />
              </li>
            ))}
          </ul>
        </section>
        <Notices />
        <BudgetSummary />
        {overview.summary.count > 0 && <ExpenseFigures overview={overview} monthDays={dashboard.monthDays} />}
      </div>
      <div className="space-y-6">
        <InsightsPanel />
        {expenses.length > 0 && (
          <Panel>
            <PanelHeader title="Dépenses des 7 derniers jours" hint={`${money.format(lastDaysTotal)} au total`} />
            <ExpenseBars
              caption="Dépenses des sept derniers jours"
              data={lastDays.map((day) => ({
                key: day.start,
                label: capitalize(WEEKDAYS_SHORT[weekdayIndex(day.start)]),
                fullLabel: formatWeekday(day.start),
                total: day.total,
                emphasis: day.start === today,
              }))}
            />
          </Panel>
        )}
        {overview.categories.length > 0 && (
          <Panel>
            <PanelHeader
              title={DISTRIBUTION_TITLES[kind]}
              action={
                <Link href="/analyses" className={seeAll}>
                  Analyses <ArrowRight className="size-4" aria-hidden />
                </Link>
              }
            />
            <CategoryDonut categories={overview.categories} total={overview.summary.total} />
            <div className="mt-4">
              <CategoryRanking categories={overview.categories} filters={{ type: "expense", preset: HISTORY_PRESETS[kind] }} limit={5} />
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10">
      <Header />
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-12 rounded-full" />
            <div className="h-96 rounded-[1.75rem] bg-ink" />
            <Skeleton className="h-56" />
          </div>
        }
      >
        <Dashboard />
      </DataReady>
    </div>
  );
}
