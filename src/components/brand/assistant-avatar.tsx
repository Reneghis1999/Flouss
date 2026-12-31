import { BRAND } from "@/lib/app";
import { cn } from "@/lib/utils";

const RED = BRAND.red;
const INK = BRAND.charcoal;
const SKIN = "#9C6240";
const SHADE = "#7A4A2F";

/** L'étincelle signale l'IA à côté d'un visage humain. */
const SPARK = "M12 0c1.8 7.6 4.4 10.2 12 12-7.6 1.8-10.2 4.4-12 12-1.8-7.6-4.4-10.2-12-12 7.6-1.8 10.2-4.4 12-12Z";

/**
 * Le personnage de FLOUSS AI : un jeune à l'écoute, casque rouge sur les oreilles et « F » sur le pull.
 * En médaillon dans les menus et la conversation, en entier là où il invite à lui parler.
 */
function Head({ thinking = false }: { thinking?: boolean }) {
  return (
    <>
      <path d="M52 66h16v16a8 8 0 0 1-16 0Z" fill={SHADE} />
      <path d="M34 46C31 20 45 9 61 9s29 12 25 37Z" fill={INK} />
      <circle cx="36.5" cy="50" r="6" fill={SHADE} />
      <circle cx="83.5" cy="50" r="6" fill={SHADE} />
      <path d="M38 40c0-9 8-14 22-14s22 5 22 14v11c0 14-10 23-22 23S38 65 38 51Z" fill={SKIN} />
      <path d="M37 46c-1-12 2-22 12-26h22c10 4 13 14 12 26-2-6-4-10-6-12-10 2.5-24 2.5-32-.5-4 3-6 6.5-8 12.5Z" fill={INK} />
      <path d="M45.5 42.5c2-2 5-2.2 7.5-.8M67 41.7c2.5-1.4 5.5-1.2 7.5.8" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <g className={cn("avatar-eyes", thinking && "avatar-thinking")}>
      <ellipse cx="50" cy="49.5" rx="3.1" ry="3.9" fill={INK} />
      <ellipse cx="70" cy="49.5" rx="3.1" ry="3.9" fill={INK} />
      <circle cx="51.2" cy="48" r="1.1" fill="#fff" />
      <circle cx="71.2" cy="48" r="1.1" fill="#fff" />
      </g>
      <path d="M58.5 55.5c.8 1.2 2.2 1.2 3 0" fill="none" stroke={SHADE} strokeWidth="2" strokeLinecap="round" />
      <circle cx="45.5" cy="57" r="3.6" fill={RED} opacity=".28" />
      <circle cx="74.5" cy="57" r="3.6" fill={RED} opacity=".28" />
      <path d="M51.5 60.5c4 1.3 13 1.3 17 0-.6 5-4 8-8.5 8s-7.9-3-8.5-8Z" fill="#fff" />
      <path d="M33 48C30 19 44 7.5 60 7.5S90 19 87 48" fill="none" stroke={RED} strokeWidth="4.5" strokeLinecap="round" />
      <rect x="28" y="42" width="10" height="17" rx="5" fill={RED} />
      <rect x="82" y="42" width="10" height="17" rx="5" fill={RED} />
      <path d="M87 57c0 9-5 14-12 15.5" fill="none" stroke={RED} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="74" cy="72.6" r="2.8" fill={RED} />
    < />
  );
}

export function AssistantHead({ className, thinking = false }: { className?: string; thinking?: boolean }) {
  return (
    <span aria-hidden className={cn("relative inline-block size-9 shrink-0", className)}>
      <svg viewBox="0 0 120 120" className="size-full rounded-full bg-tint-line">
        <g transform="translate(-21 9) scale(1.35)">
          <path d="M22 120c0-26 13-38 30-40h16c17 2 30 14 30 40Z" className="fill-foreground" />
          <Head thinking={thinking} />
        </g>
      </svg>
      <svg viewBox="0 0 24 24" className="absolute -top-[6%] -right-[8%] size-[36%] overflow-visible">
        <path
          d={SPARK}
          strokeWidth="5"
          strokeLinejoin="round"
          className={cn("avatar-spark fill-primary stroke-background [paint-order:stroke]", thinking && "avatar-thinking")}
        />
      </svg>
    </span>
  );
}

export function AssistantFigure({ className }: { className?: string }) {
  return (
    <svg viewBox="16 2 100 158" aria-hidden className={cn("h-24 w-auto shrink-0", className)}>
      <path d="M52 122v26M68 122v26" stroke="#5C6370" strokeWidth="12" strokeLinecap="round" />
      <path d="M41 158c0-6 4-9 9-9h8v9ZM79 158c0-6-4-9-9-9h-8v9Z" fill={RED} />
      <path d="M43 91c-9 4-13 12-14 23" strokeWidth="11" strokeLinecap="round" className="fill-none stroke-foreground" />
      <circle cx="29" cy="119" r="5.5" fill={SKIN} />
      <g className="avatar-wave">
        <path d="M77 91c11 1 18-5 22-14" strokeWidth="11" strokeLinecap="round" className="fill-none stroke-foreground" />
        <path d="M102 70l1-8M98 69l-3-8M106 71l5-5" stroke={SKIN} strokeWidth="4" strokeLinecap="round" />
        <circle cx="102" cy="70" r="6.5" fill={SKIN} />
      </g>
      <path d="M38 96c0-10 7-15 14-16h16c7 1 14 6 14 16v26a8 8 0 0 1-8 8H46a8 8 0 0 1-8-8Z" className="fill-foreground" />
      <g transform="translate(51.5 96) scale(.56)">
        <path d="M8 2h22a5 5 0 0 1 0 10H14v25a5 5 0 0 1-10 0V6a4 4 0 0 1 4-4Z" className="fill-background" />
        <circle cx="25" cy="24.5" r="6.5" fill={RED} />
      </g>
      <Head />
      <path d={SPARK} transform="translate(95 14) scale(.75)" fill={RED} />
    </svg>
  );
}
