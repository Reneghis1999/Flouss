"use client";

import { Pie, PieChart, ResponsiveContainer, Sector, Tooltip, type PieSectorShapeProps } from "recharts";
import { useAppData } from "@/hooks/use-app-data";
import { foldCategories, type CategoryTotal } from "@/services/finance";
import { formatShare } from "@/utils/money";
import { TooltipBox } from "./chart-parts";

interface Slice {
  name: string;
  color: string;
  total: number;
  share: number;
}

const isSlice = (value: unknown): value is Slice => typeof value === "object" && value !== null && "share" in value;

/** Anneau de répartition. Toujours accompagné d'une liste : les couleurs seules ne suffisent pas. */
export default function CategoryDonut({ categories, total }: { categories: readonly CategoryTotal[]; total: number }) {
  const { categoryMap, money } = useAppData();
  const { shown, rest } = foldCategories(categories);
  const slices: Slice[] = [
    ...shown.map((c) => ({
      name: categoryMap.get(c.categoryId)?.name ?? "Catégorie supprimée",
      color: categoryMap.get(c.categoryId)?.color ?? "#97A0AF",
      total: c.total,
      share: c.share,
    })),
    ...(rest ? [{ name: "Les autres", color: "var(--chart-neutral)", total: rest.total, share: rest.share }] : []),
  ];

  return (
    <div className="relative mx-auto size-44" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart accessibilityLayer={false}>
          <Tooltip
            isAnimationActive={false}
            wrapperStyle={{ zIndex: 10 }}
            content={({ active, payload }) => {
              const slice: unknown = payload[0]?.payload;
              return active && isSlice(slice) ? (
                <TooltipBox title={slice.name}>
                  <p className="font-semibold whitespace-nowrap tabular-nums">
                    {money.format(slice.total)} · {formatShare(slice.share)}
                  </p>
                </TooltipBox>
              ) : null;
            }}
          />
          <Pie
            data={slices}
            dataKey="total"
            nameKey="name"
            rootTabIndex={-1}
            innerRadius="70%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            stroke="var(--card)"
            strokeWidth={slices.length > 1 ? 2 : 0}
            animationDuration={500}
            shape={(props: PieSectorShapeProps) => {
              const slice: unknown = props.payload;
              return <Sector {...props} fill={isSlice(slice) ? slice.color : undefined} />;
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="text-lg font-semibold tabular-nums">{money.compact(total)}</span>
      </div>
    </div>
  );
}
