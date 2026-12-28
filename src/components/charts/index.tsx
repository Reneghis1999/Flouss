"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/* Recharts pèse lourd : les graphiques arrivent après le contenu, sans retarder l'ouverture. */

export const ExpenseBars = dynamic(() => import("./expense-bars"), {
  ssr: false,
  loading: () => <Skeleton className="h-44 w-full bg-muted" />,
});
export const FlowBars = dynamic(() => import("./flow-bars"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full bg-muted" />,
});
export const BalanceChart = dynamic(() => import("./balance-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-56 w-full bg-muted" />,
});
export const TrendChart = dynamic(() => import("./trend-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full bg-muted" />,
});
export const CategoryDonut = dynamic(() => import("./category-donut"), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto size-44 rounded-full bg-muted" />,
});
