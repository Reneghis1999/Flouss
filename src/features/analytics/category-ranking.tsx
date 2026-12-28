"use client";

import { useRouter } from "next/navigation";
import { openHistoryWith, type HistoryFilters } from "@/features/history/history-filters";
import { useAppData } from "@/hooks/use-app-data";
import type { CategoryTotal } from "@/services/finance";
import { formatShare } from "@/utils/money";
import { CategoryIcon } from "@/components/common/category-icon";

/** Classement des catégories. Toucher une ligne ouvre l'historique filtré. */
export function CategoryRanking({
  categories,
  filters,
  limit,
}: {
  categories: readonly CategoryTotal[];
  /** Filtres de période à reprendre dans l'historique. */
  filters: Partial<HistoryFilters>;
  limit?: number;
}) {
  const { categoryMap, money } = useAppData();
  const router = useRouter();
  const max = categories[0]?.total ?? 1;

  return (
    <ol className="-mx-1.5 space-y-1">
      {categories.slice(0, limit).map(({ categoryId, total, share }) => {
        const category = categoryMap.get(categoryId);
        return (
          <li key={categoryId}>
            <button
              type="button"
              onClick={() => {
                openHistoryWith({ ...filters, categoryIds: [categoryId] });
                router.push("/historique");
              }}
              className="focus-ring flex w-full items-center gap-3 rounded-xl px-1.5 py-2 text-left transition-colors hover:bg-accent"
            >
              <CategoryIcon category={category} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 leading-snug font-medium text-pretty">{category?.name ?? "Catégorie supprimée"}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{money.format(total)}</span>
                </span>
                <span className="mt-1.5 flex items-center gap-3">
                  <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${Math.max(2, (total / max) * 100)}%`, backgroundColor: category?.color ?? "#97A0AF" }}
                    />
                  </span>
                  <span className="w-9 shrink-0 text-right text-sm text-muted-foreground tabular-nums">{formatShare(share)}</span>
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
