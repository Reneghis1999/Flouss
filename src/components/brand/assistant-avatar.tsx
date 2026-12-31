import { cn } from "@/lib/utils";

/**
 * Le bonhomme de FLOUSS AI : une pièce rouge pour tête, un écran pour visage, une étincelle au bout de l'antenne.
 * Tête seule dans les menus et la conversation, en entier là où il invite à lui parler.
 */
function Head({ thinking }: { thinking: boolean }) {
  return (
    <>
      <path d="M48 26V17" className="stroke-foreground" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M48 1c1.3 5.2 2.8 6.7 8 8-5.2 1.3-6.7 2.8-8 8-1.3-5.2-2.8-6.7-8-8 5.2-1.3 6.7-2.8 8-8Z"
        className={cn("avatar-spark fill-primary", thinking && "avatar-thinking")}
      />
      <rect x="11" y="42" width="10" height="17" rx="5" className="fill-foreground" />
      <rect x="75" y="42" width="10" height="17" rx="5" className="fill-foreground" />
      <circle cx="48" cy="51" r="30" className="fill-primary" />
      <circle cx="48" cy="51" r="26" className="fill-none stroke-white/45" strokeWidth="1.8" />
      <rect x="26" y="37" width="44" height="29" rx="13" className="fill-ink" />
      <g className={cn("avatar-eyes fill-white", thinking && "avatar-thinking")}>
        <rect x="35.5" y="43.5" width="6.5" height="10" rx="3.25" />
        <rect x="54" y="43.5" width="6.5" height="10" rx="3.25" />
      </g>
      <path d="M43.5 58.2c2.6 2.4 6.4 2.4 9 0" className="fill-none stroke-white" strokeWidth="2.6" strokeLinecap="round" />
    </>
  );
}

export function AssistantHead({ className, thinking = false }: { className?: string; thinking?: boolean }) {
  return (
    <svg viewBox="7 0 82 82" aria-hidden className={cn("size-9 shrink-0", className)}>
      <Head thinking={thinking} />
    </svg>
  );
}

export function AssistantFigure({ className }: { className?: string }) {
  return (
    <svg viewBox="4 0 92 126" aria-hidden className={cn("h-24 w-auto shrink-0", className)}>
      <g className="fill-none stroke-foreground" strokeWidth="8" strokeLinecap="round">
        <path d="M40 108v12M56 108v12" />
        <path d="M31 90c-7 2-11 7-12 14" />
        <path d="M65 91c9 0 17-5 20-15" className="avatar-wave" />
      </g>
      <rect x="28" y="78" width="40" height="36" rx="14" className="fill-foreground" />
      <g transform="translate(37.2 86) scale(.5)">
        <path d="M8 2h22a5 5 0 0 1 0 10H14v25a5 5 0 0 1-10 0V6a4 4 0 0 1 4-4Z" className="fill-background" />
        <circle cx="25" cy="24.5" r="6.5" className="fill-primary" />
      </g>
      <Head thinking={false} />
    </svg>
  );
}
