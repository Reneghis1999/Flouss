"use client";

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAppData } from "@/hooks/use-app-data";
import type { TrendPoint } from "@/services/finance";
import { formatDayMonth } from "@/utils/dates";
import { ChartTable, TooltipBox, axisTick } from "./chart-parts";

interface TrendChartProps {
  data: TrendPoint[];
  currentName: string;
  previousName: string;
  tickLabel: (point: TrendPoint) => string;
  caption: string;
}

const isPoint = (value: unknown): value is TrendPoint => typeof value === "object" && value !== null && "currentTotal" in value;

const Key = ({ color, dashed, children }: { color: string; dashed?: boolean; children: string }) => (
  <span className="inline-flex items-center gap-2">
    <svg width="18" height="8" aria-hidden>
      <line x1="1" y1="4" x2="17" y2="4" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={dashed ? "3 5" : undefined} />
    </svg>
    {children}
  </span>
);

/** Dépenses cumulées de la période, face à la précédente au même rythme. */
export default function TrendChart({ data, currentName, previousName, tickLabel, caption }: TrendChartProps) {
  const { money } = useAppData();
  const last = data.findLast((p) => p.currentTotal !== null);

  return (
    <figure aria-label={caption}>
      <figcaption className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <Key color="var(--chart-emphasis)">{currentName}</Key>
        <Key color="var(--muted-foreground)" dashed>
          {previousName}
        </Key>
      </figcaption>
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey={tickLabel} tickLine={false} axisLine={false} tick={axisTick} tickMargin={6} height={26} interval="preserveStartEnd" minTickGap={18} />
            <YAxis width={44} tickLine={false} axisLine={false} tick={axisTick} tickCount={4} tickFormatter={money.compact} />
            <Tooltip
              cursor={{ stroke: "var(--muted-foreground)", strokeWidth: 1 }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const point: unknown = payload[0]?.payload;
                if (!active || !isPoint(point)) return null;
                return (
                  <TooltipBox title={point.current ? `Au ${formatDayMonth(point.current.start)}` : `Jour ${point.index + 1}`}>
                    {point.currentTotal !== null && (
                      <p className="font-semibold tabular-nums">{money.format(point.currentTotal)}</p>
                    )}
                    {point.previousTotal !== null && (
                      <p className="text-muted-foreground tabular-nums">
                        {previousName} : {money.format(point.previousTotal)}
                      </p>
                    )}
                  </TooltipBox>
                );
              }}
            />
            <Line
              dataKey="previousTotal"
              type="monotone"
              stroke="var(--muted-foreground)"
              strokeWidth={2}
              strokeDasharray="3 5"
              strokeLinecap="round"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
            <Area
              dataKey="currentTotal"
              type="monotone"
              stroke="var(--chart-emphasis)"
              strokeWidth={2.5}
              strokeLinecap="round"
              fill="var(--chart-emphasis)"
              fillOpacity={0.1}
              animationDuration={600}
              activeDot={{ r: 5, fill: "var(--chart-emphasis)", stroke: "var(--card)", strokeWidth: 2 }}
              // Le point final marque où on en est aujourd'hui.
              dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
                index === last?.index && cx !== undefined && cy !== undefined ? (
                  <circle key="fin" cx={cx} cy={cy} r={5} fill="var(--chart-emphasis)" stroke="var(--card)" strokeWidth={2} />
                ) : (
                  <g key={index} />
                )
              }
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={caption}
        columns={["Jour", currentName, previousName]}
        rows={data.map((p) => [
          p.current ? formatDayMonth(p.current.start) : `Jour ${p.index + 1}`,
          p.currentTotal === null ? "" : money.format(p.currentTotal),
          p.previousTotal === null ? "" : money.format(p.previousTotal),
        ])}
      />
    </figure>
  );
}
