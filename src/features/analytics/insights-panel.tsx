"use client";

import { CalendarClock, Coins, Flame, ReceiptText, Sun, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import { useMemo } from "react";
import { CategoryIcon } from "@/components/common/category-icon";
import { useAppData } from "@/hooks/use-app-data";
import { buildInsights, type InsightKind } from "@/services/finance";

const ICONS: Record<InsightKind, LucideIcon> = {
  today: Sun,
  "top-category": Coins,
  unusual: Zap,
  "highest-day": Flame,
  "category-trend": TrendingUp,
  "small-expenses": Coins,
  count: ReceiptText,
  gap: CalendarClock,
};

/** Observations factuelles, calculées sur l'appareil. */
export function InsightsPanel({ limit = 4 }: { limit?: number }) {
  const { expenses, categoryMap, today, money } = useAppData();
  const insights = useMemo(
    () => buildInsights({ expenses, categories: categoryMap, today, money: money.format }).slice(0, limit),
    [expenses, categoryMap, today, money, limit],
  );
  if (!insights.length) return null;

  return (
    <section aria-labelledby="observations">
      <h2 id="observations" className="mb-1 text-[1.0625rem] font-bold tracking-tight">
        À noter
      </h2>
      <ul className="divide-y">
        {insights.map((insight) => {
          const Icon = ICONS[insight.kind];
          const category = insight.categoryId ? categoryMap.get(insight.categoryId) : undefined;
          return (
            <li key={insight.id} className="flex items-center gap-3 py-3">
              {category ? (
                <CategoryIcon category={category} className="size-9" />
              ) : (
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary">
                  <Icon className="size-[46%]" strokeWidth={2.2} />
                </span>
              )}
              <p className="leading-snug">{insight.text}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
