import Link from "next/link";
import type { ReactNode } from "react";
import { NavIcon } from "@/components/layout/nav-icon";
import { ASSISTANT } from "@/components/layout/nav-items";
import { OverBudgetBadge } from "@/features/budgets/over-budget-badge";
import { AI_ENABLED } from "@/lib/app";

/** Pictogrammes de FLOUSS : trait charbon, une pièce ou un aplat rouge. */
function Pictogram({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className="size-7 fill-raised stroke-foreground" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const SHORTCUTS = [
  {
    href: "/budgets",
    label: "Budgets",
    icon: (
      <Pictogram>
        <circle cx="16" cy="16" r="11" />
        <path d="M16 16V5a11 11 0 0 1 9.53 16.5Z" className="fill-primary" />
      </Pictogram>
    ),
  },
  {
    href: "/calendrier",
    label: "Calendrier",
    icon: (
      <Pictogram>
        <rect x="5" y="7" width="22" height="20" rx="4" />
        <path d="M5 13.5V11a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v2.5Z" className="fill-primary" />
        <path d="M11 4.5v5M21 4.5v5" />
        <path d="M11 18.5h.01M16 18.5h.01M21 18.5h.01M11 22.5h.01M16 22.5h.01" strokeWidth={2.6} />
      </Pictogram>
    ),
  },
  {
    href: "/categories",
    label: "Catégories",
    icon: (
      <Pictogram>
        <circle cx="10.5" cy="10.5" r="5.5" className="fill-primary" />
        <rect x="19" y="5" width="8.5" height="10.5" rx="2.5" />
        <path d="M10.5 19.5 16 27H5Z" />
        <circle cx="23.2" cy="23" r="4.2" className="fill-input" />
      </Pictogram>
    ),
  },
  {
    href: "/parametres#sauvegarde",
    label: "Sauvegarde",
    icon: (
      <Pictogram>
        <path d="M9 4.5h9.5L25 11v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 25V7A2.5 2.5 0 0 1 9 4.5Z" />
        <path d="M18.5 4.5V11H25" />
        <circle cx="15.75" cy="19" r="5.5" className="fill-primary stroke-none" />
        <path d="M15.75 16v6m-2.4-2.4 2.4 2.4 2.4-2.4" className="fill-none stroke-white" />
      </Pictogram>
    ),
  },
  ...(AI_ENABLED ? [{ href: ASSISTANT.href, label: ASSISTANT.label, icon: <NavIcon item={ASSISTANT} className="size-7" /> }] : []),
];

/** Les pages absentes de la barre du bas, à un geste de l'accueil. */
export function Shortcuts({ className }: { className?: string }) {
  return (
    <nav aria-label="Raccourcis" className={className}>
      <ul className="grid grid-cols-4 gap-x-1 gap-y-4">
        {SHORTCUTS.map(({ href, label, icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="focus-ring group relative flex flex-col items-center gap-1.5 rounded-2xl text-[clamp(0.6875rem,3.4vw,0.8125rem)] font-medium"
            >
              <span className="grid size-14 place-items-center rounded-full bg-tint transition-[scale] group-hover:scale-105 group-active:scale-95">{icon}</span>
              {label}
              {href === "/budgets" && <OverBudgetBadge className="absolute top-0 left-1/2 ml-3 ring-2 ring-background" />}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
