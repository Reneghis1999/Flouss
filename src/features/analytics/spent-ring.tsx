import { formatShare } from "@/utils/money";

const RADIUS = 41;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 3;

/** La part des revenus déjà dépensée. Sans revenu, cette part n'existe pas : rien ne s'affiche. */
export function SpentRing({ income, expense }: { income: number; expense: number }) {
  if (!income) return null;
  const share = expense / income;
  const spent = Math.min(1, share) * LENGTH;
  // Un filet sépare les deux arcs, sauf quand l'un d'eux fait le tour complet.
  const gap = spent > 0 && spent < LENGTH ? GAP : 0;
  const arc = (length: number, start: number) => ({
    strokeDasharray: `${Math.max(0, length - gap)} ${LENGTH}`,
    strokeDashoffset: -(start + gap / 2),
  });
  return (
    <div className="relative grid size-24 shrink-0 place-items-center sm:size-28">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90 fill-none" strokeWidth={12} aria-hidden>
        <circle cx={50} cy={50} r={RADIUS} className="stroke-chart-income transition-[stroke-dasharray,stroke-dashoffset] duration-500" style={arc(LENGTH - spent, spent)} />
        <circle cx={50} cy={50} r={RADIUS} className="stroke-primary transition-[stroke-dasharray,stroke-dashoffset] duration-500" style={arc(spent, 0)} />
      </svg>
      <p className="text-center leading-none">
        <span className="block text-[1.0625rem] font-bold tabular-nums">{share >= 10 ? ">\u00a0999\u00a0%" : formatShare(share)}</span>
        <span className="mt-1 block text-[0.6875rem] text-muted-foreground">
          dépensé<span className="sr-only"> par rapport aux revenus</span>
        </span>
      </p>
    </div>
  );
}
