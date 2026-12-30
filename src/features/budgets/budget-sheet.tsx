"use client";

import { Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { AmountInput } from "@/components/common/amount-input";
import { CategoryIcon } from "@/components/common/category-icon";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { deleteBudget, setBudget } from "@/services/budgets";
import { filterRange, getPeriod, shiftPeriod, sumAmounts } from "@/services/finance";
import type { Category } from "@/types";
import { formatMonth } from "@/utils/dates";
import { currencyLabel } from "@/utils/money";

export function BudgetSheet({ category, open, onClose }: { category: Category; open: boolean; onClose: () => void }) {
  const { budgets, expenses, settings, today, money } = useAppData();
  const id = useId();
  const existing = budgets.find((b) => b.categoryId === category.id);
  const [amount, setAmount] = useState<number | null>(existing?.amount ?? null);
  const [error, setError] = useState(false);

  // Un repère réel pour fixer la limite : ce qui a été dépensé, jamais une estimation.
  const own = expenses.filter((e) => e.categoryId === category.id);
  const month = getPeriod("month", today);
  const spent = [month, shiftPeriod(month, -1)].map((period) => ({ period, total: sumAmounts(filterRange(own, period)) }));

  async function save() {
    if (!amount) {
      setError(true);
      document.getElementById(id)?.focus();
      return;
    }
    if (!(await attempt(() => setBudget(category.id, amount)))) return;
    toast.success(`Budget ${category.name} : ${money.format(amount)} par mois.`);
    onClose();
  }

  async function remove() {
    if (!existing || !(await attempt(() => deleteBudget(category.id)))) return;
    onClose();
    toast(`Budget ${category.name} retiré. Tes dépenses ne changent pas.`, {
      action: { label: "Annuler", onClick: () => void attempt(() => setBudget(category.id, existing.amount)) },
    });
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={`Budget ${category.name}`}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        document.getElementById(id)?.focus();
      }}
      footer={
        <div className="flex gap-2.5">
          {existing && (
            <button
              type="button"
              onClick={() => void remove()}
              aria-label="Retirer ce budget"
              className="focus-ring grid h-14 shrink-0 place-items-center rounded-full bg-secondary px-4 text-brand-text transition-colors hover:bg-accent"
            >
              <Trash2 className="size-5" aria-hidden />
            </button>
          )}
          <Button type="submit" form={`${id}-form`} variant="brand" size="xl" className="flex-1">
            Enregistrer
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label htmlFor={id} className="mb-2 flex items-center gap-3 font-medium">
          <CategoryIcon category={category} />
          Limite à ne pas dépasser chaque mois
        </label>
        <div className="flex items-baseline gap-2 border-b-2 border-input pb-1 transition-colors focus-within:border-primary">
          <AmountInput
            id={id}
            value={amount}
            onValueChange={(value) => {
              setAmount(value);
              if (value) setError(false);
            }}
            enterKeyHint="done"
            aria-invalid={error}
            aria-describedby={error ? `${id}-error` : undefined}
            className="w-full min-w-0 bg-transparent font-display text-[2.75rem] leading-tight font-bold tracking-tight outline-none placeholder:text-input"
          />
          <span className="text-xl font-semibold text-muted-foreground">
            {currencyLabel({ currency: settings.currency, notation: "short" })}
          </span>
        </div>
        {error && (
          <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-medium text-brand-text">
            Saisis un budget supérieur à zéro.
          </p>
        )}
        <dl className="mt-5 space-y-2 text-muted-foreground">
          {spent.map(({ period, total }) => (
            <div key={period.start} className="flex justify-between gap-4">
              <dt>Dépensé en {formatMonth(period.start).toLowerCase()}</dt>
              <dd className="font-medium text-foreground tabular-nums">{money.format(total)}</dd>
            </div>
          ))}
        </dl>
      </form>
    </SheetPanel>
  );
}
