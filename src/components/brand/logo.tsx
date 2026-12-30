import { APP_NAME } from "@/lib/app";
import { cn } from "@/lib/utils";

/** Le « F » dont la barre centrale est une pièce. Même tracé que `scripts/generate-icons.mjs`. */
export function LogoMark({ className, coinClassName = "fill-primary" }: { className?: string; coinClassName?: string }) {
  return (
    <svg viewBox="14 10 38 44" aria-hidden className={cn("h-7 w-auto fill-current", className)}>
      <path d="M22 12h22a5 5 0 0 1 0 10H28v25a5 5 0 0 1-10 0V16a4 4 0 0 1 4-4Z" />
      <circle cx="39" cy="34.5" r="6.5" className={coinClassName} />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="font-display text-2xl leading-none font-bold">{APP_NAME}</span>
    </span>
  );
}

/** Avatar de FLOUSS AI : la pièce de la marque, entourée de ses orbites d'analyse. */
export function AssistantMark({ className, thinking = false }: { className?: string; thinking?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-ink text-white", className)}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[62%]">
        <circle cx="12" cy="12" r="3.6" className="fill-primary" />
        <g className={cn("origin-center", thinking && "animate-spin [animation-duration:1.6s]")}>
          <path
            d="M12 3.2a8.8 8.8 0 0 1 8.8 8.8M12 20.8A8.8 8.8 0 0 1 3.2 12"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </span>
  );
}
