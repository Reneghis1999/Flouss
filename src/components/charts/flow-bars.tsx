"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppData } from "@/hooks/use-app-data";
import type { Flows } from "@/services/finance";
import { moneyTicks } from "@/utils/money";
import { ChartTable, LegendSwatch, TooltipBox, axisTick } from "./chart-parts";

export interface FlowDatum extends Flows {
  key: string;
  /** Sous les barres. */
  label: string;
  /** Dans l'info-bulle et pour les lecteurs d'écran. */
  fullLabel: string;
}

const isDatum = (value: unknown): value is FlowDatum => typeof value === "object" && value !== null && "fullLabel" in value;

/** Revenus et dépenses côte à côte, sur le même axe : les hauteurs se comparent directement. */
export default function FlowBars({ data, caption }: { data: FlowDatum[]; caption: string }) {
  const { money } = useAppData();
  const dense = data.length > 14;
  const ticks = moneyTicks(data.flatMap((d) => [d.income, d.expense]));

  return (
    <figure aria-label={caption}>
      <figcaption className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <LegendSwatch color="var(--chart-income)">Revenus</LegendSwatch>
        <LegendSwatch color="var(--chart-emphasis)">Dépenses</LegendSwatch>
      </figcaption>
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
            barGap={dense ? 0 : 2}
            barCategoryGap={dense ? 1 : "22%"}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} tickMargin={6} height={26} interval={data.length > 7 ? "preserveStartEnd" : 0} minTickGap={8} />
            <YAxis width={44} tickLine={false} axisLine={false} tick={axisTick} ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={money.compact} />
            <Tooltip
              cursor={{ fill: "var(--foreground)", fillOpacity: 0.05, radius: 8 }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const datum: unknown = payload[0]?.payload;
                return active && isDatum(datum) ? (
                  <TooltipBox title={datum.fullLabel}>
                    <dl className="grid grid-cols-[auto_auto] gap-x-4 tabular-nums">
                      <dt>Revenus</dt>
                      <dd className="text-right font-semibold">{money.format(datum.income)}</dd>
                      <dt>Dépenses</dt>
                      <dd className="text-right font-semibold">{money.format(datum.expense)}</dd>
                      <dt>Solde</dt>
                      <dd className="text-right font-semibold">{money.signed(datum.balance)}</dd>
                    </dl>
                  </TooltipBox>
                ) : null;
              }}
            />
            <Bar dataKey="income" fill="var(--chart-income)" maxBarSize={22} radius={dense ? [2, 2, 0, 0] : [4, 4, 0, 0]} animationDuration={450} />
            <Bar dataKey="expense" fill="var(--chart-emphasis)" maxBarSize={22} radius={dense ? [2, 2, 0, 0] : [4, 4, 0, 0]} animationDuration={450} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={caption}
        columns={["Période", "Revenus", "Dépenses", "Solde théorique"]}
        rows={data.map((d) => [d.fullLabel, money.format(d.income), money.format(d.expense), money.signed(d.balance)])}
      />
    </figure>
  );
}
