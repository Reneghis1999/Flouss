"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/utils/money";
import type { ExpenseFormState } from "./use-expense-form";

const side =
  "focus-ring grid h-14 shrink-0 place-items-center rounded-xl bg-card px-4 text-foreground transition-colors hover:bg-accent active:scale-[0.97] disabled:opacity-60";

/** Boutons d'enregistrement. `formId` relie le bouton principal à son formulaire. */
export function ExpenseActions({
  form,
  formId,
  onDelete,
  single = false,
}: {
  form: ExpenseFormState;
  formId: string;
  onDelete?: () => void;
  /** Un seul bouton : la page « Ajouter » enchaîne déjà les dépenses. */
  single?: boolean;
}) {
  const { settings } = useAppData();
  // Le montant en cours de saisie reste visible même si les montants sont masqués ailleurs.
  const amount = form.amount ? formatMoney(form.amount, { currency: settings.currency, notation: "short" }) : null;

  return (
    <div className="flex gap-2.5">
      {onDelete && (
        <button type="button" onClick={onDelete} aria-label="Supprimer cette dépense" className={cn(side, "text-brand-text")}>
          <Trash2 className="size-5" aria-hidden />
        </button>
      )}
      <Button type="submit" variant="brand" size="xl" form={formId} disabled={form.saving} className="min-w-0 flex-1 px-4">
        <span className="truncate">{amount && !form.isEditing ? `Enregistrer ${amount}` : "Enregistrer"}</span>
      </Button>
      {!form.isEditing && !single && (
        <button
          type="button"
          disabled={form.saving}
          onClick={() => void form.submit("another")}
          aria-label="Enregistrer et ajouter une autre dépense"
          title="Enregistrer et ajouter une autre dépense"
          className={side}
        >
          <span className="flex items-center gap-1 text-[0.9375rem] font-medium">
            <Plus className="size-4" aria-hidden />
            Autre
          </span>
        </button>
      )}
    </div>
  );
}
