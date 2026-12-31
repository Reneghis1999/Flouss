"use client";

import { useMemo, useState } from "react";
import { BalanceChart, CategoryDonut, ExpenseBars, FlowBars, TrendChart } from "@/components/charts";
import { DataReady } from "@/components/common/data-ready";
import { EmptyState } from "@/components/common/empty-state";
import { Panel, PanelHeader } from "@/components/common/panel";
import { PeriodNav } from "@/components/common/period-nav";
import { Segmented } from "@/components/common/segmented";
import { Page, SettingsLink } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData } from "@/hooks/use-app-data";
import {
  PERIOD_KINDS,
  PERIOD_LABELS,
  buildBalanceSeries,
  buildFlowOverview,
  buildFlowSeries,
  buildOverview,
  buildSeries,
  buildTrend,
  filterRange,
  formatPeriod,
  getPeriod,
  lastMonths,
  shiftPeriod,
  sortTransactions,
  totalsByCategory,
  type Granularity,
  type Ledger,
  type Period,
  type PeriodKind,
  type PeriodOverview,
} from "@/services/finance";
import type { Expense, ISODate, Transaction } from "@/types";
import {
  WEEKDAYS_SHORT,
  addDays,
  formatMonth,
  formatMonthShort,
  formatRange,
  formatWeekday,
  weekdayIndex,
} from "@/utils/dates";
import { capitalize } from "@/utils/text";
import { CategoryRanking } from "./category-ranking";
import { ExpenseReport } from "./expense-report";
import { FlowSummary } from "./flow-summary";
import { InsightsPanel } from "./insights-panel";
import { ShareStatement } from "./share-statement";
import { PREVIOUS } from "./variation-text";

/** « 28/12 » */
const shortDate = (date: ISODate) => `${Number(date.slice(8))}/${date.slice(5, 7)}`;

/** Libellés d'un pas de graphique, court sous l'axe et complet dans l'info-bulle. */
function pointLabels({ start, end }: { start: ISODate; end: ISODate }, step: Granularity, weekdays: boolean) {
  if (step === "month") return { label: capitalize(formatMonthShort(start)), fullLabel: formatMonth(start) };
  if (step === "week") return { label: shortDate(start), fullLabel: formatRange(start, end) };
  return {
    label: weekdays ? capitalize(WEEKDAYS_SHORT[weekdayIndex(start)]) : String(Number(start.slice(8))),
    fullLabel: formatWeekday(start),
  };
}

const STEP_LABELS: Record<Granularity, string> = { day: "Par jour", week: "Par semaine", month: "Par mois" };

/** Pas proposés pour chaque durée : assez fins pour comparer, jamais au point d'être illisibles. */
const STEPS: Record<PeriodKind, readonly Granularity[]> = {
  day: ["day"],
  week: ["day"],
  month: ["week", "day"],
  quarter: ["month", "week"],
  year: ["month"],
};

/** Revenus face aux dépenses, par jour, semaine ou mois. */
function FlowComparison({ ledger, period }: { ledger: Ledger; period: Period }) {
  const steps = STEPS[period.kind];
  const [chosen, setChosen] = useState<Granularity | null>(null);
  const step = chosen && steps.includes(chosen) ? chosen : steps[0];
  const single = period.kind === "day";
  const data = useMemo(() => {
    // Une journée seule ne se compare à rien : on montre la semaine qui y mène.
    const range = single ? { start: addDays(period.start, -6), end: period.end } : period;
    return buildFlowSeries(ledger, range, step).map((point) => ({
      key: point.start,
      ...pointLabels(point, step, single || period.kind === "week"),
      income: point.income,
      expense: point.expense,
      balance: point.balance,
    }));
  }, [ledger, period, single, step]);

  return (
    <Panel>
      <PanelHeader title="Revenus et dépenses" hint={single ? "Les 7 jours qui y mènent" : STEP_LABELS[step]} />
      {steps.length > 1 && (
        <Segmented
          label="Regroupement"
          value={step}
          onChange={setChosen}
          options={steps.map((value) => ({ value, label: STEP_LABELS[value] }))}
          className="mb-4"
        />
      )}
      <FlowBars data={data} caption={`Revenus et dépenses, ${formatPeriod(period)}`} />
    </Panel>
  );
}

function BalanceEvolution({ ledger, period, today }: { ledger: Ledger; period: Period; today: ISODate }) {
  const data = useMemo(() => buildBalanceSeries(ledger, period, today), [ledger, period, today]);
  return (
    <Panel>
      <PanelHeader title="Évolution du solde théorique" hint="Il part de zéro au début de la période." />
      <BalanceChart
        data={data}
        caption={`Solde théorique, ${formatPeriod(period)}`}
        tickLabel={({ date }) =>
          period.kind === "week"
            ? capitalize(WEEKDAYS_SHORT[weekdayIndex(date)])
            : period.kind === "month"
              ? String(Number(date.slice(8)))
              : shortDate(date)
        }
      />
    </Panel>
  );
}

type TrendMode = "total" | "rhythm";

/** Évolution des dépenses dans la période : cumul face à la précédente, ou rythme jour par jour. */
function Evolution({ overview, expenses, today }: { overview: PeriodOverview; expenses: readonly Expense[]; today: ISODate }) {
  const [mode, setMode] = useState<TrendMode>("total");
  const { period } = overview;
  const step: Granularity = period.kind === "year" ? "month" : period.kind === "quarter" ? "week" : "day";
  const trend = useMemo(() => buildTrend(expenses, period, shiftPeriod(period, -1), today), [expenses, period, today]);
  const bars = useMemo(
    () =>
      buildSeries(expenses, period, step).map((point) => ({
        key: point.start,
        ...pointLabels(point, step, period.kind === "week"),
        total: point.total,
        emphasis: point.start <= today && today <= point.end,
      })),
    [expenses, period, step, today],
  );

  return (
    <Panel>
      <PanelHeader title="Évolution des dépenses" hint={mode === "total" ? "Cumul au fil de la période" : STEP_LABELS[step]} />
      <Segmented
        label="Type de courbe"
        value={mode}
        onChange={setMode}
        options={[
          { value: "total", label: "Cumul" },
          { value: "rhythm", label: STEP_LABELS[step] },
        ]}
        className="mb-4"
      />
      {mode === "total" ? (
        <TrendChart
          data={trend}
          currentName={capitalize(formatPeriod(period))}
          previousName={PREVIOUS[period.kind].name}
          tickLabel={(point) =>
            point.current
              ? period.kind === "week"
                ? capitalize(WEEKDAYS_SHORT[weekdayIndex(point.current.start)])
                : period.kind === "month"
                  ? String(Number(point.current.start.slice(8)))
                  : shortDate(point.current.start)
              : ""
          }
          caption={`Dépenses cumulées, ${formatPeriod(period)}`}
        />
      ) : (
        <ExpenseBars caption={`Dépenses, ${formatPeriod(period)}`} data={bars} height={256} axis={bars.length > 7} />
      )}
    </Panel>
  );
}

/** Pour une seule journée : la semaine qui y mène, puis le détail. */
function DayContext({ overview, expenses, onSelect }: { overview: PeriodOverview; expenses: readonly Expense[]; onSelect: (day: ISODate) => void }) {
  const day = overview.period.start;
  const data = buildSeries(expenses, { start: addDays(day, -6), end: day }, "day").map((point) => ({
    key: point.start,
    label: capitalize(WEEKDAYS_SHORT[weekdayIndex(point.start)]),
    fullLabel: formatWeekday(point.start),
    total: point.total,
    emphasis: point.start === day,
  }));
  return (
    <Panel>
      <PanelHeader title="Dépenses des 7 derniers jours" hint="Touche une barre pour ouvrir cette journée." />
      <ExpenseBars caption="Dépenses des sept jours précédents" data={data} onSelect={(datum) => onSelect(datum.key)} />
    </Panel>
  );
}

function MonthlyComparison({ expenses, anchor, onSelect }: { expenses: readonly Expense[]; anchor: ISODate; onSelect: (month: ISODate) => void }) {
  const { money } = useAppData();
  const months = lastMonths(expenses, anchor, 6);
  const active = months.filter((m) => m.total > 0);
  const average = active.length > 1 ? Math.round(active.reduce((s, m) => s + m.total, 0) / active.length) : undefined;
  return (
    <Panel>
      <PanelHeader title="Dépenses mois par mois" hint={average ? `Moyenne des mois avec dépenses : ${money.format(average)}` : undefined} />
      <ExpenseBars
        caption="Dépenses des six derniers mois"
        height={210}
        average={average}
        data={months.map((m) => ({
          key: m.start,
          label: capitalize(formatMonthShort(m.start)),
          fullLabel: formatMonth(m.start),
          total: m.total,
          emphasis: m.start.slice(0, 7) === anchor.slice(0, 7),
        }))}
        onSelect={(datum) => onSelect(datum.key)}
      />
    </Panel>
  );
}

function Analytics() {
  const { transactions, incomes, expenses, today } = useAppData();
  const { openNew } = useTransactionSheet();
  const ledger = useMemo(() => ({ incomes, expenses }), [incomes, expenses]);
  const [selection, setSelection] = useState<{ kind: PeriodKind; anchor: ISODate | null }>({ kind: "month", anchor: null });
  // Sans choix explicite, la période suit la date du jour.
  const anchor = selection.anchor ?? today;
  const period = useMemo(() => getPeriod(selection.kind, anchor), [selection.kind, anchor]);
  const overview = useMemo(() => buildOverview(expenses, period, today), [expenses, period, today]);
  const flows = useMemo(() => buildFlowOverview(ledger, period, today), [ledger, period, today]);
  const periodIncomes = useMemo(() => filterRange(incomes, period), [incomes, period]);
  const sources = useMemo(() => totalsByCategory(periodIncomes), [periodIncomes]);
  const move = (step: number) => {
    const next = shiftPeriod(period, step);
    setSelection({ kind: next.kind, anchor: next.start });
  };

  if (!transactions.length) {
    return (
      <EmptyState
        title="Tes analyses arrivent"
        action={
          <div className="flex flex-wrap justify-center gap-2.5">
            <Button size="lg" onClick={() => openNew()}>
              Ajouter une dépense
            </Button>
            <AddIncomeButton />
          </div>
        }
      >
        Dès ta première transaction, tu verras ici ton solde, son évolution et la répartition de ton argent.
      </EmptyState>
    );
  }

  const isCurrent = today >= period.start && today <= period.end;
  const historyFilters = { preset: "custom", custom: { start: period.start, end: period.end } } as const;
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Segmented
          label="Durée analysée"
          value={selection.kind}
          options={PERIOD_KINDS.map((value) => ({ value, label: PERIOD_LABELS[value] }))}
          // Changer de durée revient à la période en cours si on y était.
          onChange={(kind) => setSelection({ kind, anchor: isCurrent ? null : anchor })}
        />
        <PeriodNav
          label={period.kind === "day" ? formatWeekday(period.start) : formatPeriod(period)}
          onPrevious={() => move(-1)}
          onNext={() => move(1)}
          nextDisabled={period.end >= today}
        />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-x-8">
        <div className="space-y-8">
          <FlowSummary flows={flows} />
          {flows.count > 0 ? (
            <ShareStatement period={period} />
          ) : (
            <p className="rounded-2xl border bg-card p-5 text-muted-foreground">Aucune transaction notée sur cette période.</p>
          )}
          {isCurrent && <InsightsPanel />}
          <FlowComparison ledger={ledger} period={period} />
          {period.kind !== "day" && <BalanceEvolution ledger={ledger} period={period} today={today} />}
          {period.kind !== "day" && <Evolution overview={overview} expenses={expenses} today={today} />}
        </div>
        <div className="space-y-8">
          {overview.categories.length > 0 && (
            <Panel>
              <PanelHeader title="Où va ton argent" hint="Répartition des dépenses. Touche une catégorie pour les voir." />
              <CategoryDonut categories={overview.categories} total={overview.summary.total} />
              <div className="mt-4">
                <CategoryRanking categories={overview.categories} filters={{ ...historyFilters, type: "expense" }} />
              </div>
            </Panel>
          )}
          {sources.length > 0 && (
            <Panel>
              <PanelHeader title="D'où vient ton argent" hint="Répartition des revenus. Touche une source pour les voir." />
              <CategoryDonut categories={sources} total={flows.income} />
              <div className="mt-4">
                <CategoryRanking categories={sources} filters={{ ...historyFilters, type: "income" }} />
              </div>
            </Panel>
          )}
          {overview.summary.count > 0 && <ExpenseReport overview={overview} />}
          {period.kind === "day" && (
            <DayContext overview={overview} expenses={expenses} onSelect={(day) => setSelection({ kind: "day", anchor: day })} />
          )}
          {period.kind === "day" && flows.count > 0 && (
            <section>
              <h2 className="mb-1 text-[1.0625rem] font-bold tracking-tight">Transactions du jour</h2>
              <ul className="-mx-2">
                {sortTransactions<Transaction>([...periodIncomes, ...overview.expenses]).map((transaction) => (
                  <li key={transaction.id}>
                    <TransactionRow transaction={transaction} showType />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(period.kind === "month" || period.kind === "quarter") && (
            <MonthlyComparison
              expenses={expenses}
              anchor={period.kind === "month" ? period.start : isCurrent ? today : period.end}
              onSelect={(month) => setSelection({ kind: "month", anchor: month })}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  return (
    <Page title="Analyses" actions={<SettingsLink />}>
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-12 rounded-full" />
            <Skeleton className="h-28" />
            <Skeleton className="h-72" />
          </div>
        }
      >
        <Analytics />
      </DataReady>
    </Page>
  );
}
