import { cn } from "@/lib/utils";

/**
 * Revenus et dépenses à la même échelle, l'un sous l'autre : la plus longue des deux barres
 * remplit la largeur. Les montants exacts sont écrits juste en dessous.
 */
export function FlowBar({ income, expense, className }: { income: number; expense: number; className?: string }) {
  const max = Math.max(income, expense);
  if (!max) return null;
  const width = (value: number) => (value ? `${Math.max(1.5, (value / max) * 100)}%` : "0%");
  return (
    <div aria-hidden className={cn("space-y-1.5", className)}>
      {[
        { key: "income", value: income, fill: "bg-ink-income" },
        { key: "expense", value: expense, fill: "bg-primary" },
      ].map(({ key, value, fill }) => (
        <div key={key} className="h-2 rounded-full bg-white/10">
          <div className={cn("h-full rounded-full transition-[width] duration-500 ease-out", fill)} style={{ width: width(value) }} />
        </div>
      ))}
    </div>
  );
}
