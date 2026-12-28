"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/utils/money";
import type { TransactionFormState } from "./use-transaction-form";

const side =
  "focus-ring grid h-14 shrink-0 place-items-center rounded-full bg-secondary px-4 text-foreground transition-colors hover:bg-accent active:scale-[0.97] disabled:opacity-60";

/** Boutons d'enregistrement. `formId` relie le bouton principal à son formulaire. */
export function TransactionActions({
  form,
  formId,
  onDelete,
}: {
  form: TransactionFormState;
  formId: string;
  onDelete?: () => void;
}) {
  const { settings } = useAppData();
  const income = form.type === "income";
  // Le montant en cours de saisie reste visible même si les montants sont masqués ailleurs.
  const amount = form.amount ? formatMoney(form.amount, { currency: settings.currency, notation: "short" }) : null;

  return (
    <div className="flex gap-2.5">
      {onDelete && (
        <button type="button" onClick={onDelete} aria-label={income ? "Supprimer ce revenu" : "Supprimer cette dépense"} className={cn(side, "text-brand-text")}>
          <Trash2 className="size-5" aria-hidden />
        </button>
      )}
      <Button type="submit" variant={income ? "income" : "brand"} size="xl" form={formId} disabled={form.saving} className="min-w-0 flex-1 px-4">
        <span className="truncate">{amount && !form.isEditing ? `Enregistrer ${amount}` : "Enregistrer"}</span>
      </Button>
    </div>
  );
}
