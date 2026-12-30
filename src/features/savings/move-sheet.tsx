"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { AmountInput } from "@/components/common/amount-input";
import { Chip } from "@/components/common/chip";
import { DateChoice } from "@/components/common/date-choice";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { buildSavingsReport } from "@/services/finance";
import { FIRST_GOAL, addMove, deleteMove } from "@/services/savings";
import type { SavingsKind, SavingsMove } from "@/types";
import { currencyLabel } from "@/utils/money";
import { formatInteger } from "@/utils/text";

const QUICK_AMOUNTS = [1_000, 2_000, 5_000, 10_000, 25_000, 50_000];
const legend = "mb-2.5 text-sm font-medium text-muted-foreground";

/** Mettre de côté ou retirer : un montant suffit, le reste est déjà choisi. */
export function MoveSheet({
  kind,
  goalId: initialGoal,
  open,
  onClose,
}: {
  kind: SavingsKind;
  goalId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const { savingsGoals, savingsMoves, settings, today, money } = useAppData();
  const id = useId();
  const deposit = kind === "deposit";
  // On ne retire que d'un objectif qui contient quelque chose.
  const goals = buildSavingsReport(savingsGoals, savingsMoves).goals.filter(({ saved }) => deposit || saved > 0);
  const [goalId, setGoalId] = useState(initialGoal ?? goals[0]?.goal.id ?? null);
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string>();
  const current = goals.find(({ goal }) => goal.id === goalId);
  const goalName = current?.goal.name ?? FIRST_GOAL.name;

  function change(value: number | null) {
    setAmount(value);
    if (value) setError(undefined);
  }

  async function save() {
    if (!amount) {
      setError("Saisis un montant supérieur à zéro.");
      document.getElementById(id)?.focus();
      return;
    }
    if (!deposit && current && amount > current.saved) {
      setError(`Tu n'as pas mis autant de côté pour « ${goalName} ».`);
      return;
    }
    let move: SavingsMove | undefined;
    const saved = await attempt(async () => {
      move = await addMove({ goalId, kind, amount, date });
    });
    if (!saved || !move) return;
    const { id: moveId } = move;
    onClose();
    toast.success(`${money.format(amount)} ${deposit ? "mis de côté" : "retirés"} : ${goalName}.`, {
      action: { label: "Annuler", onClick: () => void attempt(() => deleteMove(moveId)) },
    });
  }

  /** Fermer sans enregistrer ne doit jamais faire disparaître une saisie en silence. */
  function dismiss() {
    onClose();
    if (!amount || error) return;
    toast.warning(`Pas encore enregistré : ${money.format(amount)}`, {
      duration: 10_000,
      action: { label: "Enregistrer", onClick: () => void save() },
    });
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && dismiss()}
      title={deposit ? "Mettre de côté" : "Retirer de mon épargne"}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        document.getElementById(id)?.focus();
      }}
      footer={
        <Button type="submit" form={`${id}-form`} variant="brand" size="xl" className="w-full">
          {deposit ? "Mettre de côté" : "Retirer"}
        </Button>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div>
          <label htmlFor={id} className="sr-only">
            {deposit ? "Montant à mettre de côté" : "Montant à retirer"}
          </label>
          <div className="flex items-baseline gap-2 border-b-2 border-input pb-1 transition-colors focus-within:border-primary">
            <AmountInput
              id={id}
              value={amount}
              onValueChange={change}
              enterKeyHint="done"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
              className="w-full min-w-0 bg-transparent font-display text-[3.25rem] leading-tight font-bold tracking-tight outline-none placeholder:text-input"
            />
            <span className="text-xl font-semibold text-muted-foreground">
              {currencyLabel({ currency: settings.currency, notation: "short" })}
            </span>
          </div>
          {error && (
            <p id={`${id}-error`} role="alert" className="mt-2 text-sm font-medium text-brand-text">
              {error}
            </p>
          )}
          {deposit ? (
            <div role="group" aria-label="Montants rapides" className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {QUICK_AMOUNTS.map((value) => (
                <Chip key={value} selected={amount === value} className="px-2 tabular-nums" onClick={() => change(value)}>
                  {formatInteger(value)}
                </Chip>
              ))}
            </div>
          ) : (
            current && (
              <Chip selected={amount === current.saved} className="mt-3" onClick={() => change(current.saved)}>
                Tout retirer : {money.format(current.saved)}
              </Chip>
            )
          )}
        </div>

        {goals.length > 1 ? (
          <div role="group" aria-label="Objectif">
            <p className={legend}>{deposit ? "Pour" : "Depuis"}</p>
            <div className="flex flex-wrap gap-2">
              {goals.map(({ goal }) => (
                <Chip
                  key={goal.id}
                  selected={goal.id === goalId}
                  className="max-w-full min-w-0"
                  onClick={() => {
                    setGoalId(goal.id);
                    setError(undefined);
                  }}
                >
                  <span className="truncate">{goal.name}</span>
                </Chip>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground">
            {deposit ? "Pour" : "Depuis"} <span className="font-medium text-foreground">{goalName}</span>
          </p>
        )}

        <div role="group" aria-label="Date">
          <p className={legend}>Date</p>
          <DateChoice value={date} onChange={setDate} />
        </div>
      </form>
    </SheetPanel>
  );
}
