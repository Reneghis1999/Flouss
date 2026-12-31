"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { CategoryIcon } from "@/components/common/category-icon";
import { DataReady } from "@/components/common/data-ready";
import { Segmented } from "@/components/common/segmented";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { totalsByCategory } from "@/services/finance";
import { countLabel } from "@/lib/transaction-types";
import type { Category, TransactionType } from "@/types";
import { CategorySheet } from "./category-sheet";

function Categories() {
  const { expenseCategories, incomeCategories, expenses, incomes, money } = useAppData();
  const [type, setType] = useState<TransactionType>("expense");
  const income = type === "income";
  const [sheet, setSheet] = useState<{ key: number; open: boolean; category: Category | null }>({ key: 0, open: false, category: null });
  const show = (category: Category | null) => setSheet(({ key }) => ({ key: key + 1, open: true, category }));
  const usage = useMemo(
    () => new Map([...totalsByCategory(expenses), ...totalsByCategory(incomes)].map((t) => [t.categoryId, t])),
    [expenses, incomes],
  );

  return (
    <>
      <Segmented
        label="Type de catégories"
        value={type}
        onChange={setType}
        options={[
          { value: "expense", label: "Dépenses", dot: "bg-primary" },
          { value: "income", label: "Revenus", dot: "bg-income" },
        ]}
        className="mb-5"
      />
      <Button variant="secondary" size="lg" className="mb-6 w-full sm:w-auto" onClick={() => show(null)}>
        <Plus aria-hidden />
        {income ? "Nouvelle source de revenus" : "Nouvelle catégorie"}
      </Button>
      <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {(income ? incomeCategories : expenseCategories).map((category) => {
          const total = usage.get(category.id);
          return (
            <li key={category.id}>
              <button
                type="button"
                onClick={() => show(category)}
                className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-3.5 text-left transition-colors hover:bg-accent"
              >
                <CategoryIcon category={category} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{category.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {total ? `${countLabel(total.count, type)} · ${money.format(total.total)}` : "Pas encore utilisée"}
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
          type={type}
          open={sheet.open}
          onClose={() => setSheet((current) => ({ ...current, open: false }))}
        />
      )}
    </>
  );
}

export function CategoriesPage() {
  return (
    <Page back title="Catégories" subtitle="Touche une catégorie pour la modifier." className="max-w-3xl">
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
