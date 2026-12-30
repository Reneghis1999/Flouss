import { cn } from "@/lib/utils";

const COUNT = 10;
const SIZE = 20;
const STEP = 24;
const WIDTH = COUNT * STEP - (STEP - SIZE);
/** Une part minuscule se voit quand même. */
const SMALLEST = 0.25;

function Row({ className }: { className: string }) {
  return (
    <svg viewBox={`0 0 ${WIDTH} ${SIZE}`} className={cn("block w-full", className)}>
      {Array.from({ length: COUNT }, (_, i) => (
        <circle key={i} cx={i * STEP + SIZE / 2} cy={SIZE / 2} r={SIZE / 2} />
      ))}
    </svg>
  );
}

/** Largeur à découvrir : les pièces entières, puis une fraction de la suivante, sans compter les espaces. */
function reach(ratio: number): number {
  if (ratio <= 0) return 0;
  const coins = Math.min(COUNT, Math.max(SMALLEST, ratio * COUNT));
  const whole = Math.floor(coins);
  return whole === COUNT ? WIDTH : whole * STEP + (coins - whole) * SIZE;
}

/**
 * Une part en dix pièces, le motif de FLOUSS : chacune vaut un dixième du tout.
 * Purement visuel : le pourcentage s'écrit toujours à côté.
 */
export function Coins({
  ratio,
  filled = "fill-primary",
  rest = "fill-white",
  color,
  className,
}: {
  /** 0,58 pour 58 %. Au-delà de 1, les dix pièces sont pleines. */
  ratio: number;
  filled?: string;
  rest?: string;
  /** Couleur libre, pour un objectif d'épargne. Remplace `filled`. */
  color?: string;
  className?: string;
}) {
  const edge = (reach(ratio) / WIDTH) * 100;
  const reveal = "transition-[clip-path] duration-500 ease-out";
  return (
    <div aria-hidden className={cn("relative max-w-sm", className)}>
      {/* Chaque rangée s'arrête où l'autre commence : superposées, l'une déborderait en liseré autour de l'autre. */}
      <div className={reveal} style={{ clipPath: `inset(0 0 0 ${edge.toFixed(2)}%)` }}>
        <Row className={rest} />
      </div>
      <div className={cn("absolute inset-0", reveal)} style={{ clipPath: `inset(0 ${(100 - edge).toFixed(2)}% 0 0)`, fill: color }}>
        <Row className={color ? "" : filled} />
      </div>
    </div>
  );
}
