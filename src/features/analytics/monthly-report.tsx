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
        className="mt-1 block text-[clamp(2.25rem,11vw,3.25rem)] leading-tight font-bold tracking-tight"
      />
      <VariationText overview={overview} className="mt-1 text-ink-muted" strongClassName="text-white" />

      <dl className="mt-6 grid grid-cols-3 border-y border-ink-line py-4">
        {[
          ["Transactions", formatInteger(summary.count)],
          ["En moyenne", money.format(summary.average)],
          ["Par jour", money.format(perDay)],
        ].map(([label, value]) => (
          <div key={label} className="border-l border-ink-line pl-3 first:border-l-0 first:pl-0">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="mt-0.5 font-semibold">{value}</dd>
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
