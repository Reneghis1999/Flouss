"use client";

import Link from "next/link";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { useAppData } from "@/hooks/use-app-data";
import type { Dashboard } from "@/services/finance";
import { formatMonth } from "@/utils/dates";
import { formatChange } from "@/utils/money";
import { MonthDots } from "./month-dots";

export function HeroCard({ dashboard }: { dashboard: Dashboard }) {
  const { today, money } = useAppData();
  const { month, todayTotal, weekTotal, monthDays } = dashboard;
  const { ratio, previous } = month.variation;

  return (
    <section className="rounded-[1.75rem] bg-ink p-6 text-ink-foreground sm:p-8" aria-label="Dépenses du mois">
      <p className="text-ink-muted">{formatMonth(today)}</p>
      <AnimatedAmount
        value={month.summary.total}
        fit="min(3.5rem, 14cqi)"
        className="mt-1 leading-tight font-bold tracking-tight"
      />
      <p className="mt-1 min-h-6 text-ink-muted">
        {ratio !== null && (
          <>
            <span className="font-semibold text-white">{formatChange(ratio)}</span>
            {" par rapport au mois dernier"}
            {month.comparison.partial && " à la même date"} ({money.format(previous)})
          </>
        )}
      </p>

      <Link href="/calendrier" className="focus-ring mt-5 block rounded-lg py-3" aria-label="Voir le calendrier du mois">
        <MonthDots days={monthDays} today={today} />
      </Link>

      <dl className="mt-4 grid grid-cols-2 border-t border-ink-line pt-5">
        <div className="min-w-0 pr-3">
          <dt className="text-sm text-ink-muted">Aujourd&apos;hui</dt>
          <dd className="mt-0.5 font-semibold">
            <AnimatedAmount value={todayTotal} fit="1.25rem" />
          </dd>
        </div>
        <div className="min-w-0 border-l border-ink-line pl-5">
          <dt className="text-sm text-ink-muted">Cette semaine</dt>
          <dd className="mt-0.5 font-semibold">
            <AnimatedAmount value={weekTotal} fit="1.25rem" />
          </dd>
        </div>
      </dl>
    </section>
  );
}
