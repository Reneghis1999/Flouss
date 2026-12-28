"use client";

import { useId, useState } from "react";
import { AmountInput } from "@/components/common/amount-input";
import { Chip } from "@/components/common/chip";
import { DateRangeFields } from "@/components/common/date-range-fields";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useAppData } from "@/hooks/use-app-data";
import { countLabel } from "@/lib/transaction-types";
import { filterTransactions } from "@/services/finance";
import { DEFAULT_HISTORY_FILTERS, resolveFilters, setHistoryFilters, useHistoryFilters, type HistoryFilters } from "./history-filters";

const legend = "mb-2.5 text-sm font-medium text-muted-foreground";

function FilterForm({ onClose }: { onClose: () => void }) {
  const { expenseCategories, incomeCategories, categoryMap, transactions, today } = useAppData();
  const applied = useHistoryFilters();
  const [draft, setDraft] = useState<HistoryFilters>(applied);
  const id = useId();
  const patch = (values: Partial<HistoryFilters>) => setDraft((d) => ({ ...d, ...values }));

  const { minAmount, maxAmount } = draft;
  const ordered =
    minAmount !== null && maxAmount !== null && minAmount > maxAmount
      ? { ...draft, minAmount: maxAmount, maxAmount: minAmount }
      : draft;
  const count = filterTransactions(transactions, categoryMap, resolveFilters(ordered, today)).length;
  const groups = [
    { type: "expense", title: "Catégories de dépenses", choices: expenseCategories },
    { type: "income", title: "Sources de revenus", choices: incomeCategories },
  ].filter((group) => !draft.type || group.type === draft.type);

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        setHistoryFilters(ordered);
        onClose();
      }}
    >
      <fieldset>
        <legend className={legend}>Période personnalisée</legend>
        <DateRangeFields
          value={draft.preset === "custom" ? draft.custom : null}
          onChange={(custom) => patch({ preset: "custom", custom })}
        />
      </fieldset>

      <fieldset>
        <legend className={legend}>Montant</legend>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-min`}>Minimum</Label>
            <AmountInput
              id={`${id}-min`}
              value={minAmount}
              onValueChange={(value) => patch({ minAmount: value })}
              className="focus-ring h-12 w-full rounded-xl border border-input bg-card px-3.5"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-max`}>Maximum</Label>
            <AmountInput
              id={`${id}-max`}
              value={maxAmount}
              onValueChange={(value) => patch({ maxAmount: value })}
              placeholder="Sans limite"
              className="focus-ring h-12 w-full rounded-xl border border-input bg-card px-3.5"
            />
          </div>
        </div>
      </fieldset>

      {groups.map(({ type, title, choices }) => (
      <fieldset key={type}>
        <legend className={legend}>{title}</legend>
        <div className="flex flex-wrap gap-2">
          {choices.map(({ id: categoryId, name }) => {
            const selected = draft.categoryIds.includes(categoryId);
            return (
              <Chip
                key={categoryId}
                selected={selected}
                onClick={() =>
                  patch({
                    categoryIds: selected
                      ? draft.categoryIds.filter((c) => c !== categoryId)
                      : [...draft.categoryIds, categoryId],
                  })
                }
              >
                {name}
              </Chip>
            );
          })}
        </div>
      </fieldset>
      ))}

      <fieldset>
        <legend className={legend}>Ordre</legend>
        <div className="flex gap-2">
          <Chip selected={draft.order === "newest"} onClick={() => patch({ order: "newest" })}>
            Plus récentes d&apos;abord
          </Chip>
          <Chip selected={draft.order === "oldest"} onClick={() => patch({ order: "oldest" })}>
            Plus anciennes
          </Chip>
        </div>
      </fieldset>

      <div className="sticky -bottom-5 -mx-5 flex gap-2.5 border-t bg-popover px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => setDraft({ ...DEFAULT_HISTORY_FILTERS, type: draft.type, query: draft.query })}
        >
          Effacer
        </Button>
        <Button type="submit" size="lg" className="flex-1">
          {count ? `Voir ${countLabel(count, draft.type)}` : "Aucun résultat"}
        </Button>
      </div>
    </form>
  );
}

export function FilterSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <SheetPanel open={open} onOpenChange={onOpenChange} title="Filtrer l'historique" onOpenAutoFocus={(event) => event.preventDefault()}>
      <FilterForm onClose={() => onOpenChange(false)} />
    </SheetPanel>
  );
}
