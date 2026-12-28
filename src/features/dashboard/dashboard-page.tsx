"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { LogoMark } from "@/components/brand/logo";
import { CategoryDonut, ExpenseBars } from "@/components/charts";
import { CategoryIcon } from "@/components/common/category-icon";
import { DataReady } from "@/components/common/data-ready";
import { FitAmount } from "@/components/common/fit-amount";
import { EmptyState } from "@/components/common/empty-state";
import { attempt } from "@/components/common/notify";
import { Panel, PanelHeader } from "@/components/common/panel";
import { CalendarLink, SettingsLink, headerButton } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryRanking } from "@/features/analytics/category-ranking";
import { ExpenseRow } from "@/features/expenses/expense-row";
import { useExpenseSheet } from "@/features/expenses/expense-sheet";
import { useAppData, useSettings } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-today";
import { APP_NAME } from "@/lib/app";
import { buildDashboard, type PeriodOverview } from "@/services/finance";
import { saveSettings } from "@/services/settings";
import { WEEKDAYS_SHORT, formatWeekday, weekdayIndex } from "@/utils/dates";
import { QUICK_AMOUNTS, formatShare } from "@/utils/money";
import { capitalize, formatInteger } from "@/utils/text";
import { HeroCard } from "./hero-card";
import { InsightsPanel } from "./insights-panel";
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
  const { openNew } = useExpenseSheet();
  return (
    <section aria-label="Ajout rapide" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      {QUICK_AMOUNTS.map((amount) => (
        <button
          key={amount}
          type="button"
          onClick={() => openNew({ amount })}
          aria-label={`Ajouter une dépense de ${formatInteger(amount)} francs`}
          className="focus-ring h-12 shrink-0 rounded-full bg-card px-4 font-semibold whitespace-nowrap tabular-nums transition-[background-color,scale] hover:bg-accent active:scale-95 lg:flex-1 lg:px-2"
        >
          <span aria-hidden className="mr-0.5 text-brand-text">+</span> {formatInteger(amount)}
        </button>
      ))}
    </section>
  );
}

/** Trois repères du mois, séparés par des filets plutôt que par des cartes. */
function MonthFigures({ month }: { month: PeriodOverview }) {
  const { money, categoryMap } = useAppData();
  const top = month.categories[0];
  const category = top && categoryMap.get(top.categoryId);
  return (
    <dl className="grid grid-cols-2 gap-y-5 sm:grid-cols-[auto_auto_1fr] sm:divide-x">
      <div className="sm:pr-8">
        <dt className="text-sm text-muted-foreground">Transactions du mois</dt>
        <dd className="mt-0.5 text-2xl font-semibold tracking-tight">{formatInteger(month.summary.count)}</dd>
      </div>
      <div className="min-w-0 border-l pl-5 sm:border-l-0 sm:px-8">
        <dt className="text-sm text-muted-foreground">Dépense moyenne</dt>
        <dd className="mt-0.5 font-semibold tracking-tight">
          <FitAmount text={money.format(month.summary.average)} max="1.5rem" className="sm:min-w-32" />
        </dd>
      </div>
      {top && (
        <div className="relative col-span-2 min-w-0 border-t pt-4 pl-14 sm:col-span-1 sm:border-t-0 sm:pt-0 sm:pl-22">
          <dt className="text-sm text-muted-foreground">
            <CategoryIcon category={category} className="absolute bottom-0 left-0 sm:top-0 sm:bottom-auto sm:left-8" />
            Catégorie la plus coûteuse
          </dt>
          <dd className="truncate font-semibold">
            {category?.name ?? "Catégorie supprimée"}, {formatShare(top.share)}
          </dd>
        </div>
      )}
    </dl>
  );
}

const seeAll = "focus-ring -my-1 inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-1 text-sm font-medium text-muted-foreground hover:text-foreground";

function Dashboard() {
  const { expenses, today, money } = useAppData();
  const { openNew } = useExpenseSheet();
  const dashboard = useMemo(() => buildDashboard(expenses, today), [expenses, today]);
  const { month, lastDays, lastDaysTotal, latest } = dashboard;

  if (!expenses.length) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="Note ta première dépense"
          action={
            <Button variant="brand" size="xl" onClick={() => openNew()}>
              Ajouter une dépense
            </Button>
          }
        >
          Un café, un zem, une recharge : même 100 francs comptent. Il suffit d&apos;un montant et d&apos;une catégorie.
        </EmptyState>
        <Notices />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-x-10">
      <div className="space-y-6">
        <HeroCard dashboard={dashboard} />
        <QuickAdd />
        <Notices />
        {month.summary.count > 0 && <MonthFigures month={month} />}
        <Panel>
          <PanelHeader title="7 derniers jours" hint={`${money.format(lastDaysTotal)} au total`} />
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
        <section aria-labelledby="dernieres">
          <header className="mb-1 flex items-center justify-between">
            <h2 id="dernieres" className="text-[1.0625rem] font-semibold tracking-tight">
              Dernières dépenses
            </h2>
            <Link href="/historique" className={seeAll}>
              Tout voir <ArrowRight className="size-4" aria-hidden />
            </Link>
          </header>
          <ul className="-mx-2">
            {latest.map((expense) => (
              <li key={expense.id}>
                <ExpenseRow expense={expense} showDate />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="space-y-6">
        <InsightsPanel />
        {month.categories.length > 0 && (
          <Panel>
            <PanelHeader
              title="Répartition du mois"
              action={
                <Link href="/analyses" className={seeAll}>
                  Analyses <ArrowRight className="size-4" aria-hidden />
                </Link>
              }
            />
            <CategoryDonut categories={month.categories} total={month.summary.total} />
            <div className="mt-4">
              <CategoryRanking categories={month.categories} filters={{ preset: "month" }} limit={5} />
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
            <div className="h-80 rounded-[1.75rem] bg-ink" />
            <Skeleton className="h-12 rounded-full" />
            <Skeleton className="h-56" />
          </div>
        }
      >
        <Dashboard />
      </DataReady>
    </div>
  );
}
