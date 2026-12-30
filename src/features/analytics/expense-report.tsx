"use client";

import { motion } from "motion/react";
import { useMemo } from "react";
import { Panel, PanelHeader, SeeAll } from "@/components/common/panel";
import { useAppData } from "@/hooks/use-app-data";
import { buildMonthlyReport, buildSeries, type PeriodOverview } from "@/services/finance";
import { formatDayMonth, formatMonth } from "@/utils/dates";
import { MonthDots } from "./month-dots";
import { VariationText } from "./variation-text";

/** Ce que disent les dépenses de la période. Pour un mois, le bilan se lit d'un trait, comme un relevé. */
export function ExpenseReport({ overview }: { overview: PeriodOverview }) {
  const { categoryMap, money, today } = useAppData();
  const { perDay, period, comparison, categories, highestDay } = overview;
  const monthly = period.kind === "month";
  const lines = useMemo(
    () => (monthly ? buildMonthlyReport(overview, categoryMap, money.format) : []),
    [monthly, overview, categoryMap, money],
  );
  const top = categories[0];
  const figures = [
    period.kind !== "day" && ["Moyenne par jour", money.format(perDay)],
    // Le bilan du mois les raconte déjà.
    !monthly && ["Catégorie dominante", top ? (categoryMap.get(top.categoryId)?.name ?? "Catégorie supprimée") : "Aucune"],
    !monthly &&
      period.kind !== "day" && [
        "Journée la plus chère",
        highestDay ? `${formatDayMonth(highestDay.date)}, ${money.format(highestDay.total)}` : "Aucune",
      ],
  ].filter((figure) => figure !== false);

  return (
    <Panel aria-label={monthly ? "Bilan des dépenses" : "Dépenses de la période"}>
      <PanelHeader
        title={monthly ? `Tes dépenses de ${formatMonth(period.start).toLowerCase()}${comparison.partial ? ", à ce jour" : ""}` : "Tes dépenses"}
        action={monthly && <SeeAll href="/calendrier">Calendrier</SeeAll>}
      />
      <VariationText overview={overview} className="-mt-2 text-muted-foreground" strongClassName="text-foreground" />
      {monthly && (
        <div className="mt-5 mb-6">
          <MonthDots days={buildSeries(overview.expenses, period, "day")} today={today} />
        </div>
      )}
      <dl className="mt-4 divide-y border-y">
        {figures.map(([label, value]) => (
          <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-semibold tabular-nums [overflow-wrap:anywhere]">{value}</dd>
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
              <p className="leading-snug text-muted-foreground">
                <span className="font-display text-[1.375rem] font-bold text-foreground">{line.value}</span> {line.text}
              </p>
            </motion.li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
