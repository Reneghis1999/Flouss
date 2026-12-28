import { cn } from "@/lib/utils";
import type { BudgetUsage } from "@/services/finance";

/** Part du budget consommée. Le rouge n'arrive qu'à l'approche de la limite. */
export function BudgetBar({ usage, className }: { usage: BudgetUsage; className?: string }) {
  return (
    <span aria-hidden className={cn("block h-2 overflow-hidden rounded-full bg-muted", className)}>
      <span
        className={cn("block h-full rounded-full transition-[width] duration-500 ease-out", usage.state === "ok" ? "bg-foreground/75" : "bg-primary")}
        style={{ width: `${usage.spent ? Math.min(100, Math.max(2, usage.ratio * 100)) : 0}%` }}
      />
    </span>
  );
}
