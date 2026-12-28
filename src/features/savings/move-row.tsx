import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useAppData } from "@/hooks/use-app-data";
import type { SavingsMove } from "@/types";
import { addDays, formatDayShort } from "@/utils/dates";

/** Somme mise de côté ou retirée. Ni vert ni rouge : ce n'est ni un revenu ni une dépense. */
export function MoveRow({ move, goalName, onDelete }: { move: SavingsMove; goalName?: string; onDelete?: () => void }) {
  const { money, today } = useAppData();
  const deposit = move.kind === "deposit";
  const Icon = deposit ? ArrowDown : ArrowUp;
  const day = move.date === today ? "Aujourd'hui" : move.date === addDays(today, -1) ? "Hier" : formatDayShort(move.date);
  return (
    <span className="flex items-center gap-3 py-2">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary">
        <Icon className="size-5" strokeWidth={2.2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{goalName ?? (deposit ? "Mis de côté" : "Retiré")}</span>
        <span className="block truncate text-sm text-muted-foreground">{goalName ? `${deposit ? "Mis de côté" : "Retiré"} · ${day}` : day}</span>
      </span>
      <span className="shrink-0 font-semibold tabular-nums">{money.signed(deposit ? move.amount : -move.amount)}</span>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Supprimer ce mouvement de ${money.format(move.amount)}`}
          className="focus-ring -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Trash2 className="size-[1.125rem]" aria-hidden />
        </button>
      )}
    </span>
  );
}
