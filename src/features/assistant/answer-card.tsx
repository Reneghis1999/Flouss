"use client";

import type { AnalysisCard } from "@/ai/types";
import { ExpenseBars } from "@/components/charts";
import { CategoryIcon } from "@/components/common/category-icon";
import { useAppData } from "@/hooks/use-app-data";
import {
  WEEKDAYS_LONG,
  WEEKDAYS_SHORT,
  formatDayFull,
  formatDayShort,
  formatMonth,
  formatMonthShort,
  formatRange,
} from "@/utils/dates";
import { formatShare, formatVariation } from "@/utils/money";
import { capitalize, plural } from "@/utils/text";

function Bar({ share, color }: { share: number; color: string }) {
  return (
    <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-muted">
      <span className="block h-full rounded-full" style={{ width: `${Math.max(2, share * 100)}%`, backgroundColor: color }} />
    </span>
  );
}

function CardBody({ card }: { card: AnalysisCard }) {
  const { money, categoryMap } = useAppData();
  switch (card.type) {
    case "summary":
      return (
        <>
          <p className="text-2xl font-bold tracking-tight">{money.format(card.total)}</p>
          <p className="text-sm text-muted-foreground">
            {plural(card.count, "transaction")}
            {card.count > 1 && `, ${money.format(card.average)} en moyenne`}
          </p>
          {card.categories.length > 0 && (
            <ul className="mt-4 space-y-3">
              {card.categories.map((c) => (
                <li key={c.categoryId}>
                  <p className="mb-1 flex justify-between gap-3 text-sm">
                    <span className="truncate">{c.name}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {money.format(c.total)} <span className="font-normal text-muted-foreground">{formatShare(c.share)}</span>
                    </span>
                  </p>
                  <Bar share={c.share} color={categoryMap.get(c.categoryId)?.color ?? "#97A0AF"} />
                </li>
              ))}
            </ul>
          )}
        </>
      );
    case "comparison": {
      const max = Math.max(card.a.total, card.b.total, 1);
      return (
        <>
          {card.ratio !== null && <p className="mb-3 text-2xl font-bold tracking-tight">{formatVariation(card.ratio)}</p>}
          <ul className="space-y-3">
            {[card.a, card.b].map((side, i) => (
              <li key={i}>
                <p className="mb-1 flex justify-between gap-3 text-sm">
                  <span>{side.label}</span>
                  <span className="font-medium tabular-nums">{money.format(side.total)}</span>
                </p>
                <Bar share={side.total / max} color={i === 1 ? "var(--chart-emphasis)" : "var(--chart-neutral)"} />
              </li>
            ))}
          </ul>
        </>
      );
    }
    case "expenses":
      return (
        <ul className="divide-y">
          {card.items.map((item) => {
            const category = categoryMap.get(item.categoryId);
            return (
              <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <CategoryIcon category={category} className="size-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.9375rem] font-medium">{item.description || category?.name || "Dépense"}</span>
                  <span className="block text-sm text-muted-foreground">{formatDayShort(item.date)}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {category?.type === "income" ? money.signed(item.amount) : money.format(item.amount)}
                </span>
              </li>
            );
          })}
        </ul>
      );
    case "series": {
      const max = Math.max(...card.points.map((p) => p.total));
      return (
        <ExpenseBars
          caption={card.title}
          height={170}
          axis={card.points.length > 8}
          data={card.points.map((p) => ({
            key: p.start,
            label: card.granularity === "month" ? capitalize(formatMonthShort(p.start)) : formatDayShort(p.start),
            fullLabel:
              card.granularity === "month" ? formatMonth(p.start) : card.granularity === "week" ? formatRange(p.start, p.end) : formatDayFull(p.start),
            total: p.total,
            emphasis: p.total === max && max > 0,
          }))}
        />
      );
    }
    case "flows":
      return (
        <>
          <p className="text-2xl font-bold tracking-tight">{money.format(card.balance)}</p>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <dt>Revenus</dt>
              <dd className="font-medium tabular-nums">{money.format(card.income)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Dépenses</dt>
              <dd className="font-medium tabular-nums">{money.format(card.expense)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Revenus notés moins dépenses notées, pas le solde d&apos;un compte.</p>
        </>
      );
    case "progress":
      return (
        <ul className="space-y-3">
          {card.items.map((item, i) => (
            <li key={i}>
              <p className="mb-1 flex justify-between gap-3 text-sm">
                <span className="truncate">{item.label}</span>
                <span className="shrink-0 font-medium tabular-nums">
                  {money.format(item.value)}
                  {item.target !== null && <span className="font-normal text-muted-foreground"> / {money.format(item.target)}</span>}
                </span>
              </p>
              {item.target !== null && item.target > 0 && (
                <Bar share={Math.min(1, item.value / item.target)} color={item.color ?? (item.alert ? "var(--primary)" : "var(--chart-emphasis)")} />
              )}
            </li>
          ))}
        </ul>
      );
    case "weekdays": {
      const max = Math.max(...card.days.map((d) => d.averagePerDay));
      return (
        <ExpenseBars
          caption={card.title}
          height={170}
          data={card.days.map((d) => ({
            key: String(d.weekday),
            label: capitalize(WEEKDAYS_SHORT[d.weekday]),
            fullLabel: `${capitalize(WEEKDAYS_LONG[d.weekday])}, en moyenne`,
            total: d.averagePerDay,
            emphasis: d.averagePerDay === max && max > 0,
          }))}
        />
      );
    }
  }
}

/** Carte construite avec les calculs de l'appareil, jamais avec le texte du modèle. */
export function AnswerCard({ card }: { card: AnalysisCard }) {
  return (
    <section className="rounded-2xl border bg-card p-4" aria-label={card.title}>
      <h3 className="mb-2.5 text-sm font-medium text-muted-foreground">{card.title}</h3>
      <CardBody card={card} />
    </section>
  );
}
