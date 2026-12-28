import type { SeriesPoint } from "@/services/finance";
import type { ISODate } from "@/types";

const STEP = 10;
const MAX_RADIUS = 4.7;
const MIN_RADIUS = 1.7;

/** Rayon d'un point : son aire est proportionnelle au montant. */
export const dotRadius = (total: number, max: number, maxRadius: number, minRadius: number) =>
  total > 0 && max > 0 ? Math.max(minRadius, Math.sqrt(total / max) * maxRadius) : 0;

/** Le mois d'un coup d'œil : une pièce par jour, d'autant plus grosse que la journée a coûté. */
export function MonthDots({ days, today }: { days: SeriesPoint[]; today: ISODate }) {
  const max = Math.max(...days.map((d) => d.total));
  return (
    <svg viewBox={`0 0 ${days.length * STEP} 12`} className="w-full overflow-visible" aria-hidden>
      {days.map((day, i) => {
        const x = i * STEP + STEP / 2;
        const radius = dotRadius(day.total, max, MAX_RADIUS, MIN_RADIUS);
        return (
          <g key={day.start}>
            {radius ? (
              <circle cx={x} cy={6} r={radius} className="fill-primary" />
            ) : (
              <circle cx={x} cy={6} r={1} className={day.start <= today ? "fill-foreground/55" : "fill-foreground/20"} />
            )}
            {day.start === today && <rect x={x - 2.5} y={13} width={5} height={1.4} rx={0.7} className="fill-foreground" />}
          </g>
        );
      })}
    </svg>
  );
}
