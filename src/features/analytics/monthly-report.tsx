"use client";

import { motion } from "motion/react";
import { useMemo } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { useAppData } from "@/hooks/use-app-data";
import { buildMonthlyReport, type PeriodOverview } from "@/services/finance";
import { formatMonth } from "@/utils/dates";
import { formatInteger } from "@/utils/text";
import { VariationText } from "./variation-text";

/** Bilan mensuel : le total, puis quelques constats à lire d'un trait, comme un relevé. */
export function MonthlyReport({ overview }: { overview: PeriodOverview }) {
  const { categoryMap, money } = useAppData();
  const lines = useMemo(() => buildMonthlyReport(overview, categoryMap, money.format), [overview, categoryMap, money]);
  const { summary, perDay, period, comparison } = overview;

  return (
    <section aria-labelledby="bilan" className="rounded-[1.75rem] bg-ink p-6 text-ink-foreground sm:p-7">
      <h2 id="bilan" className="text-ink-muted">
        Bilan de {formatMonth(period.start).toLowerCase()}
        {comparison.partial && ", à ce jour"}
      </h2>
      <AnimatedAmount
        value={summary.total}
        fit="min(3.25rem, 14cqi)"
        className="mt-1 leading-tight font-bold tracking-tight"
      />
      <VariationText overview={overview} className="mt-1 text-ink-muted" strongClassName="text-white" />

      <dl className="mt-6 divide-y divide-ink-line border-y border-ink-line">
        {[
          ["Transactions", formatInteger(summary.count)],
          ["Moyenne par dépense", money.format(summary.average)],
          ["Moyenne par jour", money.format(perDay)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      {lines.length > 0 && (
        <ul className="mt-5 space-y-4">
          {lines.map((line, i) => (
            <motion.li
              key={`${period.start}-${line.id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
              className="grid grid-cols-[auto_1fr] gap-x-3"
            >
              <span aria-hidden className="mt-[0.7rem] size-2 rounded-full bg-primary" />
              <p className="leading-snug text-ink-muted">
                <span className="text-xl font-semibold tracking-tight text-white">{line.value}</span> {line.text}
              </p>
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}
