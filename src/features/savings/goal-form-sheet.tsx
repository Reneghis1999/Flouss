"use client";

import { Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { AmountInput } from "@/components/common/amount-input";
import { AppearancePicker } from "@/components/common/appearance-picker";
import { CategoryIcon } from "@/components/common/category-icon";
import { Chip } from "@/components/common/chip";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppData } from "@/hooks/use-app-data";
import { FIRST_GOAL, MAX_GOAL_NAME_LENGTH, addGoal, deleteGoal, restoreGoal, updateGoal, type RemovedGoal } from "@/services/savings";
import { netSavings } from "@/services/finance";
import type { SavingsGoal } from "@/types";
import { currencyLabel } from "@/utils/money";
import { normalizeText } from "@/utils/text";

/** Un geste pour nommer l'objectif et lui donner son icône. */
const IDEAS = [
  { name: "Urgences", icon: "heart-pulse", color: "#E63946" },
  { name: "Téléphone", icon: "smartphone", color: "#2F74F0" },
  { name: "Moto", icon: "bike", color: "#E8702A" },
  { name: "Loyer", icon: "house", color: "#0B9E9A" },
  { name: "École", icon: "graduation-cap", color: "#5B6BDB" },
  { name: "Voyage", icon: "plane", color: "#1F93C4" },
  { name: "Fête", icon: "party-popper", color: "#C9478B" },
  { name: "Projet", icon: "briefcase", color: "#6C9A1F" },
];

/** Créer un objectif, ou modifier le sien. */
export function GoalFormSheet({ goal, open, onClose }: { goal: SavingsGoal | null; open: boolean; onClose: () => void }) {
  const { savingsGoals, savingsMoves, settings, money } = useAppData();
  const id = useId();
  const [name, setName] = useState(goal?.name ?? "");
  const [icon, setIcon] = useState(goal?.icon ?? FIRST_GOAL.icon);
  const [color, setColor] = useState(goal?.color ?? FIRST_GOAL.color);
  const [target, setTarget] = useState(goal?.target ?? null);
  const [confirming, setConfirming] = useState(false);
  const taken = new Set(savingsGoals.map((other) => normalizeText(other.name)));
  const ideas = goal ? [] : IDEAS.filter((idea) => !taken.has(normalizeText(idea.name)));
  const saved = goal ? netSavings(savingsMoves.filter((move) => move.goalId === goal.id)) : 0;

  async function save() {
    const input = { name, icon, color, target };
    if (!(await attempt(() => (goal ? updateGoal(goal.id, input) : addGoal(input))))) return;
    toast.success(goal ? "Objectif modifié." : `Objectif « ${name.trim()} » créé.`);
    onClose();
  }

  async function remove(target: SavingsGoal) {
    let removed: RemovedGoal | undefined;
    const done = await attempt(async () => {
      removed = await deleteGoal(target.id);
    });
    if (!done || !removed) return;
    const copy = removed;
    onClose();
    toast(`Objectif « ${target.name} » supprimé.`, {
      action: { label: "Annuler", onClick: () => void attempt(() => restoreGoal(copy)) },
    });
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={goal ? "Modifier l'objectif" : "Nouvel objectif"}
      // Le clavier cacherait les idées et l'objectif à modifier.
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        (event.currentTarget as HTMLElement | null)?.focus();
      }}
      footer={
        <div className="flex gap-2.5">
          {goal && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label="Supprimer cet objectif"
              className="focus-ring grid h-14 shrink-0 place-items-center rounded-full bg-secondary px-4 text-brand-text transition-colors hover:bg-accent"
            >
              <Trash2 className="size-5" aria-hidden />
            </button>
          )}
          <Button type="submit" variant="brand" size="xl" form={id} className="flex-1">
            {goal ? "Enregistrer" : "Créer l'objectif"}
          </Button>
        </div>
      }
    >
      <form
        id={id}
        noValidate
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {ideas.length > 0 && (
          <div role="group" aria-label="Idées d'objectifs" className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 py-1 sm:-mx-6 sm:flex-wrap sm:px-6">
            {ideas.map((idea) => (
              <Chip
                key={idea.name}
                selected={name === idea.name}
                onClick={() => {
                  setName(idea.name);
                  setIcon(idea.icon);
                  setColor(idea.color);
                }}
              >
                {idea.name}
              </Chip>
            ))}
          </div>
        )}

        <div className="flex items-end gap-3">
          <CategoryIcon category={{ icon, color }} className="size-14" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor={`${id}-name`}>Nom</Label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_GOAL_NAME_LENGTH}
              placeholder="Ex. Nouveau téléphone"
              autoComplete="off"
              enterKeyHint="next"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${id}-target`}>
            Somme visée <span className="font-normal text-muted-foreground">(facultatif)</span>
          </Label>
          <div className="flex h-12 items-center gap-2 rounded-xl border border-input bg-card px-3.5 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50">
            <AmountInput
              id={`${id}-target`}
              value={target}
              onValueChange={setTarget}
              enterKeyHint="done"
              placeholder="Ex. 100 000"
              className="w-full min-w-0 bg-transparent font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground"
            />
            <span className="font-semibold text-muted-foreground">{currencyLabel({ currency: settings.currency, notation: "short" })}</span>
          </div>
        </div>

        <AppearancePicker color={color} onColorChange={setColor} icon={icon} onIconChange={setIcon} />
      </form>
      {goal && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={`Supprimer « ${goal.name} » ?`}
          description={
            saved
              ? `Les ${money.format(saved)} notés dans cet objectif et son historique disparaîtront de FLOUSS. Ton argent, lui, ne bouge pas.`
              : "Cet objectif et son historique disparaîtront de FLOUSS."
          }
          confirmLabel="Supprimer"
          onConfirm={() => void remove(goal)}
        />
      )}
    </SheetPanel>
  );
}
