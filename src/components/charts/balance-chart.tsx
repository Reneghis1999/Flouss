"use client";

import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppData } from "@/hooks/use-app-data";
import type { BalancePoint } from "@/services/finance";
import { formatDayMonth, formatWeekday } from "@/utils/dates";
import { moneyTicks } from "@/utils/money";
import { ChartTable, TooltipBox, axisTick } from "./chart-parts";

const isPoint = (value: unknown): value is BalancePoint => typeof value === "object" && value !== null && "balance" in value;

/**
 * Solde théorique au fil de la période. La ligne du zéro reste marquée : en dessous, on a noté
 * plus de dépenses que de revenus. Couleur neutre : le vert et le rouge désignent déjà les
 * revenus et les dépenses.
 */
export default function BalanceChart({
  data,
  caption,
  tickLabel,
}: {
  data: BalancePoint[];
  caption: string;
  tickLabel: (point: BalancePoint) => string;
}) {
  const { money } = useAppData();
  const last = data.findLastIndex((p) => p.balance !== null);
  const ticks = moneyTicks(data.flatMap((p) => p.balance ?? []));

  return (
    <figure aria-label={caption}>
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={tickLabel} tickLine={false} axisLine={false} tick={axisTick} tickMargin={6} height={26} interval="preserveStartEnd" minTickGap={18} />
            <YAxis
              width={50}
              tickLine={false}
              axisLine={false}
              tick={axisTick}
              // Le zéro reste toujours visible : c'est lui qui dit si le solde est positif ou négatif.
              ticks={ticks}
              domain={[ticks[0], ticks[ticks.length - 1]]}
              tickFormatter={money.compact}
            />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point: unknown = payload[0]?.payload;
                return active && isPoint(point) && point.balance !== null ? (
                  <TooltipBox title={`Au ${formatDayMonth(point.date)}`}>
                    <p className="font-semibold tabular-nums">{money.signed(point.balance)}</p>
                  </TooltipBox>
                ) : null;
              }}
            />
            <Area
              dataKey="balance"
              // En marches : le solde ne change que les jours où une transaction est notée.
              type="stepAfter"
              baseValue={0}
              stroke="var(--foreground)"
              strokeWidth={2.5}
              strokeLinecap="round"
              fill="var(--foreground)"
              fillOpacity={0.08}
              animationDuration={600}
              activeDot={{ r: 5, fill: "var(--foreground)", stroke: "var(--card)", strokeWidth: 2 }}
              dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
                index === last && cx !== undefined && cy !== undefined ? (
                  <circle key="fin" cx={cx} cy={cy} r={5} fill="var(--foreground)" stroke="var(--card)" strokeWidth={2} />
                ) : (
                  <g key={index} />
                )
              }
            />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeWidth={1.5} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={caption}
        columns={["Jour", "Solde théorique"]}
        rows={data.flatMap((p) => (p.balance === null ? [] : [[formatWeekday(p.date), money.signed(p.balance)]]))}
      />
    </figure>
  );
}
