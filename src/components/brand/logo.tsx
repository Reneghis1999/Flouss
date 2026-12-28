import { APP_NAME } from "@/lib/app";
import { cn } from "@/lib/utils";
import paths from "./logo-paths.json";

/**
 * Le logo : un bloc massif, puis un coup de pinceau.
 * Les tracés sont partagés avec `scripts/generate-icons.mjs` ; le bloc prend la couleur du texte.
 */
export function Logo({ className }: { className?: string }) {
  const { viewBox, block, brush } = paths.wordmark;
  return (
    <svg viewBox={viewBox} role="img" aria-label={APP_NAME} strokeLinejoin="round" className={cn("block h-10 w-auto", className)}>
      <path d={block} className="fill-current stroke-current" strokeWidth="3" />
      <path d={brush} className="fill-primary stroke-primary" strokeWidth="1.5" />
    </svg>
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
