"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { DataReady } from "@/components/common/data-ready";
import { PeriodNav } from "@/components/common/period-nav";
import { Page, SettingsLink } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { dotRadius } from "@/features/dashboard/month-dots";
import { ExpenseRow } from "@/features/expenses/expense-row";
import { useExpenseSheet } from "@/features/expenses/expense-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { filterRange, formatPeriod, getPeriod, shiftPeriod, sortExpenses, sumAmounts, totalsByDay } from "@/services/finance";
import type { ISODate } from "@/types";
import { WEEKDAYS_LONG, WEEKDAYS_SHORT, eachDay, formatDayMonth, formatRelativeDay, startOfMonth, weekdayIndex } from "@/utils/dates";
import { cn } from "@/lib/utils";
import { plural } from "@/utils/text";

const DOT_BOX = 40;

function DayDetail({ day }: { day: ISODate }) {
  const { expenses, today, money } = useAppData();
  const { openNew } = useExpenseSheet();
  const own = sortExpenses(filterRange(expenses, { start: day, end: day }));
  return (
    <section aria-labelledby="jour-choisi" aria-live="polite">
      <header className="flex items-end justify-between gap-3 border-b pb-3">
        <div>
          <h2 id="jour-choisi" className="text-lg font-semibold tracking-tight">
            {formatRelativeDay(day, today)}
          </h2>
          <p className="text-muted-foreground">
            {own.length ? `${plural(own.length, "dépense")}, ${money.format(sumAmounts(own))}` : "Aucune dépense notée"}
          </p>
        </div>
        {day <= today && (
          <Button variant="secondary" onClick={() => openNew({ date: day })}>
            <Plus aria-hidden />
            Ajouter
          </Button>
        )}
      </header>
      <ul className="-mx-2 pt-1">
        {own.map((expense) => (
          <li key={expense.id}>
            <ExpenseRow expense={expense} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Calendar() {
  const { expenses, today, money } = useAppData();
  const [selected, setSelected] = useState<ISODate | null>(null);
  const day = selected ?? today;
  const period = useMemo(() => getPeriod("month", day), [day]);
  const days = useMemo(() => eachDay(period.start, period.end), [period]);
  const totals = useMemo(() => totalsByDay(filterRange(expenses, period)), [expenses, period]);
  const max = Math.max(0, ...totals.values());
  const monthTotal = useMemo(() => sumAmounts(filterRange(expenses, period)), [expenses, period]);

  const move = (step: number) => {
    const next = shiftPeriod(period, step);
    setSelected(startOfMonth(today) === next.start ? null : next.start);
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
      <div>
        <PeriodNav label={formatPeriod(period)} onPrevious={() => move(-1)} onNext={() => move(1)} nextDisabled={period.end >= today} />
        <p className="mb-4 text-center text-muted-foreground">
          <AnimatedAmount value={monthTotal} className="font-semibold text-foreground" /> dépensés
        </p>
        <div aria-hidden className="grid grid-cols-7 text-center text-sm text-muted-foreground">
          {WEEKDAYS_SHORT.map((name) => (
            <span key={name} className="py-1.5">
              {name}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {days.map((date, i) => {
            const total = totals.get(date) ?? 0;
            const isSelected = date === day;
            const radius = dotRadius(total, max, DOT_BOX / 2, 4);
            return (
              <button
                key={date}
                type="button"
                aria-pressed={isSelected}
                aria-current={date === today ? "date" : undefined}
                onClick={() => setSelected(date)}
                style={i === 0 ? { gridColumnStart: weekdayIndex(date) + 1 } : undefined}
                className={cn(
                  "focus-ring relative flex flex-col items-center rounded-xl pt-1.5 pb-1.5 transition-colors",
                  isSelected ? "bg-card" : "hover:bg-card/60",
                  date > today && "text-muted-foreground",
                )}
              >
                <span className="sr-only">
                  {WEEKDAYS_LONG[weekdayIndex(date)]} {formatDayMonth(date)}, {total ? money.format(total) : "aucune dépense"}
                </span>
                <span aria-hidden className={cn("text-sm font-medium", date === today && "rounded-full bg-foreground px-2 text-background")}>
                  {Number(date.slice(8))}
                </span>
                <svg aria-hidden viewBox={`0 0 ${DOT_BOX} ${DOT_BOX}`} className="my-0.5 w-9 sm:w-11">
                  {radius ? (
                    <circle cx={DOT_BOX / 2} cy={DOT_BOX / 2} r={radius} className="fill-primary" />
                  ) : (
                    <circle cx={DOT_BOX / 2} cy={DOT_BOX / 2} r={1.5} className="fill-input" />
                  )}
                </svg>
                <span aria-hidden className="h-4 text-[0.6875rem] leading-4 whitespace-nowrap text-muted-foreground tabular-nums sm:text-xs">
                  {total ? money.compact(total) : ""}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <DayDetail day={day} />
    </div>
  );
}

export function CalendarPage() {
  return (
    <Page title="Calendrier" actions={<SettingsLink />}>
      <DataReady fallback={<Skeleton className="h-[28rem]" />}>
        <Calendar />
      </DataReady>
    </Page>
  );
}
