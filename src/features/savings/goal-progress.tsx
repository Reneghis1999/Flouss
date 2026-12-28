import { useAppData } from "@/hooks/use-app-data";
import type { GoalProgress } from "@/services/finance";
import { formatShare } from "@/utils/money";

/** Chemin parcouru, dans la couleur de l'objectif. */
export function GoalBar({ progress: { goal, saved, ratio }, className }: { progress: GoalProgress; className?: string }) {
  return (
    <span aria-hidden className={`block h-2 overflow-hidden rounded-full bg-muted ${className ?? ""}`}>
      <span
        className="block h-full rounded-full transition-[width] duration-500 ease-out"
        style={{ width: `${saved ? Math.min(100, Math.max(3, (ratio ?? 0) * 100)) : 0}%`, backgroundColor: goal.color }}
      />
    </span>
  );
}

/** « Encore 40 000 FCFA » ou « Objectif atteint ». */
export function GoalStatus({ progress: { reached, remaining } }: { progress: GoalProgress }) {
  const { money } = useAppData();
  if (reached) return <span className="font-medium text-foreground">Objectif atteint</span>;
  return remaining === null ? null : <span className="tabular-nums">Encore {money.format(remaining)}</span>;
}

/** Part atteinte. « 100 % » n'apparaît qu'une fois l'objectif vraiment atteint. */
export function GoalShare({ progress: { ratio, reached } }: { progress: GoalProgress }) {
  return ratio === null ? null : <span className="tabular-nums">{formatShare(reached ? ratio : Math.min(ratio, 0.99))}</span>;
}
