"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryIcon } from "@/components/common/category-icon";
import { DataReady } from "@/components/common/data-ready";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { totalsByCategory } from "@/services/finance";
import type { Category } from "@/types";
import { plural } from "@/utils/text";
import { CategorySheet } from "./category-sheet";

function Categories() {
  const { categories, expenses, money } = useAppData();
  const [sheet, setSheet] = useState<{ key: number; open: boolean; category: Category | null }>({ key: 0, open: false, category: null });
  const show = (category: Category | null) => setSheet(({ key }) => ({ key: key + 1, open: true, category }));
  const usage = useMemo(() => new Map(totalsByCategory(expenses).map((t) => [t.categoryId, t])), [expenses]);

  return (
    <>
      <Button variant="secondary" size="lg" className="mb-4 w-full sm:w-auto" onClick={() => show(null)}>
        <Plus aria-hidden />
        Nouvelle catégorie
      </Button>
      <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {categories.map((category) => {
          const total = usage.get(category.id);
          return (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => show(category)}
                className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-accent"
              >
                <CategoryIcon category={category} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{category.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {total ? `${plural(total.count, "dépense")} · ${money.format(total.total)}` : "Pas encore utilisée"}
                  </span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {sheet.key > 0 && (
        <CategorySheet
          key={sheet.key}
          category={sheet.category}
          open={sheet.open}
          onClose={() => setSheet((current) => ({ ...current, open: false }))}
        />
      )}
    </>
  );
}

export function CategoriesPage() {
  return (
    <Page title="Catégories" subtitle="Touche une catégorie pour la modifier." className="max-w-3xl">
      <DataReady
        fallback={
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        }
      >
        <Categories />
      </DataReady>
    </Page>
  );
}
