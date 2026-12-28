"use client";

import { CategoryIcon } from "@/components/common/category-icon";
import { useAppData } from "@/hooks/use-app-data";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { TYPE_LABELS } from "@/lib/transaction-types";
import { cn } from "@/lib/utils";
import type { Transaction } from "@/types";
import { formatDayShort, formatRelativeDay } from "@/utils/dates";
import { useTransactionSheet } from "./transaction-sheet";

/** Une transaction dans une liste. La toucher ouvre sa modification. */
export function TransactionRow({
  transaction,
  showDate = false,
  showType = false,
}: {
  transaction: Transaction;
  showDate?: boolean;
  /** Dans une liste qui mélange revenus et dépenses : le type s'écrit aussi en toutes lettres. */
  showType?: boolean;
}) {
  const { categoryMap, money, today } = useAppData();
  const { openEdit } = useTransactionSheet();
  const { type, amount, date, description, paymentMethod } = transaction;
  const income = type === "income";
  const category = categoryMap.get(transaction.categoryId);
  const name = category?.name ?? "Catégorie supprimée";
  const relative = formatRelativeDay(date, today);
  // Rien n'est coupé : sur un petit écran, la date et le mode passent à la ligne.
  const details = [
    description && name,
    showDate && (relative.length <= 11 ? relative : formatDayShort(date)),
    paymentMethod && PAYMENT_LABELS[paymentMethod],
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={() => openEdit(transaction)}
      className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-accent"
    >
      <CategoryIcon category={category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{description || name}</span>
        {details.length > 0 && (
          <span className="block text-sm text-muted-foreground">{details.join("\u00a0· ")}</span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <span className={cn("block font-semibold tabular-nums", income ? "text-income-text" : "text-brand-text")}>
          {money.signed(income ? amount : -amount)}
        </span>
        <span className={cn(showType ? "block text-sm text-muted-foreground" : "sr-only")}>{TYPE_LABELS[type]}</span>
      </span>
      <span className="sr-only">Modifier</span>
    </button>
  );
}
