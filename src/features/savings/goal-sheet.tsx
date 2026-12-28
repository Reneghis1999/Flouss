"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { CategoryIcon } from "@/components/common/category-icon";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { goalMoves, type GoalProgress } from "@/services/finance";
import { deleteMove, restoreMove } from "@/services/savings";
import type { SavingsKind, SavingsMove } from "@/types";
import { formatRelativeDay } from "@/utils/dates";
import { GoalBar, GoalShare, GoalStatus } from "./goal-progress";
import { MoveRow } from "./move-row";

/** Un objectif : où il en est, et tout ce qui y est entré ou sorti. */
export function GoalSheet({
  progress,
  open,
  onClose,
  onMove,
  onEdit,
}: {
  progress: GoalProgress;
  open: boolean;
  onClose: () => void;
  onMove: (kind: SavingsKind) => void;
  onEdit: () => void;
}) {
  const { savingsMoves, money } = useAppData();
  const { goal, saved } = progress;
  const moves = goalMoves(savingsMoves, goal.id);

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={goal.name}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        (event.currentTarget as HTMLElement | null)?.focus();
      }}
      footer={
        <div className="grid grid-cols-[auto_1fr] gap-2.5">
          <Button variant="secondary" size="xl" disabled={saved <= 0} onClick={() => onMove("withdrawal")} className="px-4 text-base font-semibold sm:px-6">
            Retirer
          </Button>
          <Button variant="brand" size="xl" onClick={() => onMove("deposit")}>
            Mettre de côté
          </Button>
        </div>
      }
    >
      <div className="flex items-center gap-4">
        <CategoryIcon category={goal} className="size-14" />
        <div className="min-w-0 flex-1">
          <AnimatedAmount value={saved} fit="1.75rem" className="leading-tight font-bold tracking-tight" />
          <p className="text-muted-foreground">{goal.target ? `sur ${money.format(goal.target)}` : "Mis de côté, sans somme visée"}</p>
        </div>
        <Button variant="link" onClick={onEdit} className="-mr-3 px-3 font-semibold">
          Modifier
        </Button>
      </div>
      {goal.target !== null && (
        <div className="mt-4">
          <GoalBar progress={progress} />
          <p className="mt-2 flex justify-between gap-4 text-sm text-muted-foreground">
            <GoalShare progress={progress} />
            <GoalStatus progress={progress} />
          </p>
        </div>
      )}
      <h3 className="mt-6 mb-1 font-bold tracking-tight">Mouvements</h3>
      {moves.length ? (
        <MoveList moves={moves} />
      ) : (
        <p className="text-muted-foreground">Rien pour le moment. Même 500 francs font avancer.</p>
      )}
    </SheetPanel>
  );
}

/** Mouvements avec leur suppression, confirmée puis annulable. */
function MoveList({ moves }: { moves: readonly SavingsMove[] }) {
  const { money, today } = useAppData();
  const [target, setTarget] = useState<SavingsMove | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function remove(move: SavingsMove) {
    if (!(await attempt(() => deleteMove(move.id)))) return;
    toast("Mouvement supprimé.", { action: { label: "Annuler", onClick: () => void attempt(() => restoreMove(move)) } });
  }

  return (
    <>
      <ul>
        {moves.map((move) => (
          <li key={move.id}>
            <MoveRow
              move={move}
              onDelete={() => {
                setTarget(move);
                setConfirming(true);
              }}
            />
          </li>
        ))}
      </ul>
      {target && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Supprimer ce mouvement ?"
          description={`${money.format(target.amount)} ${target.kind === "deposit" ? "mis de côté" : "retirés"} · ${formatRelativeDay(target.date, today)}`}
          confirmLabel="Supprimer"
          onConfirm={() => void remove(target)}
        />
      )}
    </>
  );
}
