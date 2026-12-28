"use client";

import { useMemo, useState } from "react";
import { CategoryDonut, ExpenseBars, TrendChart } from "@/components/charts";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { DataReady } from "@/components/common/data-ready";
import { EmptyState } from "@/components/common/empty-state";
import { Panel, PanelHeader } from "@/components/common/panel";
import { PeriodNav } from "@/components/common/period-nav";
import { Segmented } from "@/components/common/segmented";
import { Page, SettingsLink } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ExpenseRow } from "@/features/expenses/expense-row";
import { useExpenseSheet } from "@/features/expenses/expense-sheet";
import { useAppData } from "@/hooks/use-app-data";
import {
  PERIOD_KINDS,
  PERIOD_LABELS,
  buildOverview,
  buildSeries,
  buildTrend,
  formatPeriod,
  getPeriod,
  lastMonths,
  shiftPeriod,
  type PeriodKind,
  type PeriodOverview,
} from "@/services/finance";
import type { Expense, ISODate } from "@/types";
import {
  WEEKDAYS_SHORT,
  addDays,
  formatDayMonth,
  formatMonth,
  formatMonthShort,
  formatRange,
  formatWeekday,
  weekdayIndex,
} from "@/utils/dates";
import { capitalize, formatInteger } from "@/utils/text";
import { CategoryRanking } from "./category-ranking";
import { MonthlyReport } from "./monthly-report";
import { PREVIOUS, VariationText } from "./variation-text";

function Headline({ overview }: { overview: PeriodOverview }) {
  const { money, categoryMap } = useAppData();
  const { summary, perDay, highestDay, categories, period } = overview;
  const top = categories[0];
  const figures = [
    ["Transactions", formatInteger(summary.count)],
    ["Dépense moyenne", money.format(summary.average)],
    ["Dépense la plus élevée", summary.largest ? money.format(summary.largest.amount) : "Aucune"],
    ["Catégorie dominante", top ? (categoryMap.get(top.categoryId)?.name ?? "Catégorie supprimée") : "Aucune"],
    ...(period.kind === "day"
      ? []
      : [
          ["Moyenne par jour", money.format(perDay)],
          ["Journée la plus chère", highestDay ? `${formatDayMonth(highestDay.date)}, ${money.format(highestDay.total)}` : "Aucune"],
        ]),
  ];

  return (
    <section aria-label="Chiffres clés">
      <AnimatedAmount value={summary.total} className="block text-[clamp(2.25rem,11vw,3.25rem)] leading-tight font-bold tracking-tight" />
      <VariationText overview={overview} className="mt-1 text-muted-foreground" strongClassName="text-foreground" />
      <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3">
        {figures.map(([label, value]) => (
          <div key={label} className="border-t pt-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type TrendMode = "total" | "rhythm";

/** Évolution dans la période : cumul face à la précédente, ou rythme jour par jour. */
function Evolution({ overview, expenses, today }: { overview: PeriodOverview; expenses: readonly Expense[]; today: ISODate }) {
  const [mode, setMode] = useState<TrendMode>("total");
  const { period } = overview;
  const weekly = period.kind === "quarter";
  const trend = useMemo(() => buildTrend(expenses, period, shiftPeriod(period, -1), today), [expenses, period, today]);
  const bars = useMemo(
    () =>
      buildSeries(expenses, period, weekly ? "week" : "day").map((point) => ({
        key: point.start,
        label:
          period.kind === "week"
            ? capitalize(WEEKDAYS_SHORT[weekdayIndex(point.start)])
            : weekly
              ? `${Number(point.start.slice(8))}/${point.start.slice(5, 7)}`
              : String(Number(point.start.slice(8))),
        fullLabel: weekly ? formatRange(point.start, point.end) : formatWeekday(point.start),
        total: point.total,
        emphasis: point.start <= today && today <= point.end,
      })),
    [expenses, period, weekly, today],
  );

  return (
    <Panel>
      <PanelHeader title="Évolution" hint={mode === "total" ? "Dépenses cumulées au fil de la période" : weekly ? "Dépenses par semaine" : "Dépenses par jour"} />
      <Segmented
        on="card"
        label="Type de courbe"
        value={mode}
        onChange={setMode}
        options={[
          { value: "total", label: "Cumul" },
          { value: "rhythm", label: weekly ? "Par semaine" : "Par jour" },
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
                  : `${Number(point.current.start.slice(8))}/${point.current.start.slice(5, 7)}`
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
      <PanelHeader title="Les 7 jours qui y mènent" />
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
      <PanelHeader title="Mois par mois" hint={average ? `Moyenne des mois avec dépenses : ${money.format(average)}` : undefined} />
      <ExpenseBars
        caption="Comparaison des six derniers mois"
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
  const { expenses, today } = useAppData();
  const { openNew } = useExpenseSheet();
  const [selection, setSelection] = useState<{ kind: PeriodKind; anchor: ISODate | null }>({ kind: "month", anchor: null });
  // Sans choix explicite, la période suit la date du jour.
  const anchor = selection.anchor ?? today;
  const period = useMemo(() => getPeriod(selection.kind, anchor), [selection.kind, anchor]);
  const overview = useMemo(() => buildOverview(expenses, period, today), [expenses, period, today]);
  const move = (step: number) => {
    const next = shiftPeriod(period, step);
    setSelection({ kind: next.kind, anchor: next.start });
  };

  if (!expenses.length) {
    return (
      <EmptyState
        title="Tes analyses arrivent"
        action={
          <Button size="lg" onClick={() => openNew()}>
            Ajouter une dépense
          </Button>
        }
      >
        Dès ta première dépense, tu verras ici son évolution, sa répartition et tes mois comparés.
      </EmptyState>
    );
  }

  const isCurrent = today >= period.start && today <= period.end;
  return (
    <div className="space-y-6">
      <div className="space-y-3">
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-x-8">
        <div className="space-y-6">
          {period.kind === "month" ? <MonthlyReport overview={overview} /> : <Headline overview={overview} />}
          {overview.summary.count === 0 && (
            <p className="rounded-2xl bg-card p-5 text-muted-foreground">Aucune dépense notée sur cette période.</p>
          )}
          {period.kind === "day" && (
            <DayContext overview={overview} expenses={expenses} onSelect={(day) => setSelection({ kind: "day", anchor: day })} />
          )}
          {period.kind !== "day" && <Evolution overview={overview} expenses={expenses} today={today} />}
        </div>
        <div className="space-y-6">
          {overview.categories.length > 0 && (
            <Panel>
              <PanelHeader title="Où va ton argent" hint="Touche une catégorie pour voir ses dépenses." />
              <CategoryDonut categories={overview.categories} total={overview.summary.total} />
              <div className="mt-4">
                <CategoryRanking
                  categories={overview.categories}
                  filters={{ preset: "custom", custom: { start: period.start, end: period.end } }}
                />
              </div>
            </Panel>
          )}
          {period.kind === "day" && overview.expenses.length > 0 && (
            <section>
              <h2 className="mb-1 text-[1.0625rem] font-semibold tracking-tight">Dépenses du jour</h2>
              <ul className="-mx-2">
                {overview.expenses.map((expense) => (
                  <li key={expense.id}>
                    <ExpenseRow expense={expense} />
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
