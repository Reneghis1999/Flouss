"use client";

import { useId, useState } from "react";
import { AmountInput } from "@/components/common/amount-input";
import { Chip } from "@/components/common/chip";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppData } from "@/hooks/use-app-data";
import { filterExpenses } from "@/services/finance";
import { plural } from "@/utils/text";
import { DEFAULT_HISTORY_FILTERS, resolveFilters, setHistoryFilters, useHistoryFilters, type HistoryFilters } from "./history-filters";

const legend = "mb-2.5 text-sm font-medium text-muted-foreground";

function FilterForm({ onClose }: { onClose: () => void }) {
  const { categories, categoryMap, expenses, today } = useAppData();
  const applied = useHistoryFilters();
  const [draft, setDraft] = useState<HistoryFilters>(applied);
  const id = useId();
  const patch = (values: Partial<HistoryFilters>) => setDraft((d) => ({ ...d, ...values }));

  const { custom } = draft;
  const setCustom = (key: "start" | "end", value: string) => {
    if (!value) return;
    const next = { start: custom?.start ?? value, end: custom?.end ?? today, [key]: value };
    // Une période saisie à l'envers est remise dans l'ordre plutôt que refusée.
    patch({ preset: "custom", custom: next.start <= next.end ? next : { start: next.end, end: next.start } });
  };
  const { minAmount, maxAmount } = draft;
  const ordered =
    minAmount !== null && maxAmount !== null && minAmount > maxAmount
      ? { ...draft, minAmount: maxAmount, maxAmount: minAmount }
      : draft;
  const count = filterExpenses(expenses, categoryMap, resolveFilters(ordered, today)).length;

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
        <div className="grid grid-cols-2 gap-3">
          {(["start", "end"] as const).map((key) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`${id}-${key}`}>{key === "start" ? "Du" : "Au"}</Label>
              <Input
                id={`${id}-${key}`}
                type="date"
                value={draft.preset === "custom" ? (custom?.[key] ?? "") : ""}
                onChange={(event) => setCustom(key, event.target.value)}
              />
            </div>
          ))}
        </div>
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

      <fieldset>
        <legend className={legend}>Catégories</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map(({ id: categoryId, name }) => {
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
          onClick={() => setDraft({ ...DEFAULT_HISTORY_FILTERS, query: draft.query })}
        >
          Effacer
        </Button>
        <Button type="submit" size="lg" className="flex-1">
          {count ? `Voir ${plural(count, "dépense")}` : "Aucune dépense"}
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
