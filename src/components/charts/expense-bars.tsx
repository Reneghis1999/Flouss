"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { useAppData } from "@/hooks/use-app-data";
import { ChartTable, TooltipBox, axisTick } from "./chart-parts";

export interface BarDatum {
  key: string;
  /** Sous la barre. */
  label: string;
  /** Dans l'info-bulle et pour les lecteurs d'écran. */
  fullLabel: string;
  total: number;
  /** Barre rouge : la période en cours ou choisie. */
  emphasis?: boolean;
}

interface ExpenseBarsProps {
  data: BarDatum[];
  caption: string;
  height?: number;
  /** Ligne pointillée de moyenne. */
  average?: number;
  /** Axe vertical : utile quand les barres sont trop nombreuses pour être étiquetées. */
  axis?: boolean;
  onSelect?: (datum: BarDatum) => void;
}

const isDatum = (value: unknown): value is BarDatum => typeof value === "object" && value !== null && "fullLabel" in value;

export default function ExpenseBars({ data, caption, height = 180, average, axis = false, onSelect }: ExpenseBarsProps) {
  const { money } = useAppData();
  const max = Math.max(...data.map((d) => d.total));
  // Étiquettes choisies : la plus haute barre et celle mise en avant, jamais toutes.
  const labelled = new Set(axis ? [] : data.filter((d) => d.total > 0 && (d.emphasis || d.total === max)).map((d) => d.key));

  return (
    <figure aria-label={caption}>
      <div style={{ height }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: axis ? 8 : 24, right: 0, bottom: 0, left: 0 }}
            barCategoryGap={data.length > 14 ? 2 : "22%"}
            accessibilityLayer={false}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} tickMargin={6} height={26} interval={data.length > 12 ? "preserveStartEnd" : 0} minTickGap={12} />
            <YAxis hide={!axis} width={44} tickLine={false} axisLine={false} tick={axisTick} tickCount={4} tickFormatter={money.compact} domain={[0, max || 1]} />
            <Tooltip
              cursor={{ fill: "var(--foreground)", fillOpacity: 0.05, radius: 8 }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                const datum: unknown = payload[0]?.payload;
                return active && isDatum(datum) ? (
                  <TooltipBox title={datum.fullLabel}>
                    <p className="font-semibold tabular-nums">{money.format(datum.total)}</p>
                  </TooltipBox>
                ) : null;
              }}
            />
            {average !== undefined && average > 0 && (
              <ReferenceLine y={average} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth={1.5} />
            )}
            <Bar
              dataKey="total"
              maxBarSize={24}
              animationDuration={450}
              onClick={onSelect && ((_, index) => onSelect(data[index]))}
              className={onSelect && "cursor-pointer"}
              shape={(props: BarShapeProps) => (
                <Rectangle
                  {...props}
                  radius={[4, 4, 0, 0]}
                  fill={isDatum(props.payload) && props.payload.emphasis ? "var(--chart-emphasis)" : "var(--chart-neutral)"}
                />
              )}
            >
              <LabelList
                dataKey={(entry: BarDatum) => (labelled.has(entry.key) ? money.compact(entry.total) : "")}
                position="top"
                offset={7}
                fill="var(--foreground)"
                fontSize={13}
                fontWeight={600}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable caption={caption} columns={["Période", "Montant"]} rows={data.map((d) => [d.fullLabel, money.format(d.total)])} />
    </figure>
  );
}
