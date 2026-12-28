"use client";

import { CategoryIcon } from "@/components/common/category-icon";
import { useAppData } from "@/hooks/use-app-data";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import type { Expense } from "@/types";
import { formatDayShort, formatRelativeDay } from "@/utils/dates";
import { useExpenseSheet } from "./expense-sheet";

/** Une dépense dans une liste. La toucher ouvre sa modification. */
export function ExpenseRow({ expense, showDate = false }: { expense: Expense; showDate?: boolean }) {
  const { categoryMap, money, today } = useAppData();
  const { openEdit } = useExpenseSheet();
  const category = categoryMap.get(expense.categoryId);
  const name = category?.name ?? "Catégorie supprimée";
  const details = [
    expense.description && name,
    showDate && (formatRelativeDay(expense.date, today).length <= 11 ? formatRelativeDay(expense.date, today) : formatDayShort(expense.date)),
    expense.paymentMethod && PAYMENT_LABELS[expense.paymentMethod],
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={() => openEdit(expense)}
      className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-accent"
    >
      <CategoryIcon category={category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{expense.description || name}</span>
        {details.length > 0 && (
          <span className="block truncate text-sm text-muted-foreground">{details.join(" · ")}</span>
        )}
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{money.format(expense.amount)}</span>
      <span className="sr-only">Modifier</span>
    </button>
  );
}
