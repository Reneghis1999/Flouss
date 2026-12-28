"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { NavIcon } from "@/components/layout/nav-icon";
import { ASSISTANT } from "@/components/layout/nav-items";
import { OverBudgetBadge } from "@/features/budgets/over-budget-badge";
import { MoveSheet } from "@/features/savings/move-sheet";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { AI_ENABLED } from "@/lib/app";

/** Pictogrammes de FLOUSS : trait charbon, une pièce ou un aplat rouge. Le vert ne sert qu'au revenu. */
function Pictogram({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className="size-7 fill-raised stroke-foreground" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const PICTOGRAMS = {
  income: (
    <Pictogram>
      <rect x="4.5" y="13" width="23" height="14.5" rx="3.5" />
      <circle cx="16" cy="20.25" r="3.4" className="fill-income" />
      <path d="M16 3.5v6m-3-3 3 3 3-3" className="fill-none" />
    </Pictogram>
  ),
  deposit: (
    <Pictogram>
      <circle cx="16" cy="7.5" r="4.5" className="fill-primary" />
      <path d="M5 17h22v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z" />
      <path d="M12.5 21.5h7" />
    </Pictogram>
  ),
  budgets: (
    <Pictogram>
      <circle cx="16" cy="16" r="11" />
      <path d="M16 16V5a11 11 0 0 1 9.53 16.5Z" className="fill-primary" />
    </Pictogram>
  ),
  backup: (
    <Pictogram>
      <path d="M9 4.5h9.5L25 11v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 25V7A2.5 2.5 0 0 1 9 4.5Z" />
      <path d="M18.5 4.5V11H25" />
      <circle cx="15.75" cy="19" r="5.5" className="fill-primary stroke-none" />
      <path d="M15.75 16v6m-2.4-2.4 2.4 2.4 2.4-2.4" className="fill-none stroke-white" />
    </Pictogram>
  ),
};

const item =
  "focus-ring group relative flex w-full flex-col items-center gap-1 rounded-2xl text-center text-[clamp(0.6875rem,3.3vw,0.8125rem)] leading-tight font-medium";

function Face({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="grid size-13 place-items-center rounded-full bg-tint transition-[scale] group-hover:scale-105 group-active:scale-95">{icon}</span>
      {children}
    </>
  );
}

/** Une seule ligne : ce que la barre du bas et les cartes du haut n'offrent pas. Calendrier et catégories s'ouvrent depuis l'historique et les paramètres. */
export function Shortcuts({ className }: { className?: string }) {
  const { openNew } = useTransactionSheet();
  const [sheet, setSheet] = useState({ key: 0, open: false });
  return (
    <nav aria-label="Raccourcis" className={className}>
      <ul className="grid grid-cols-4 gap-x-1 gap-y-3">
        <li>
          <button type="button" onClick={() => openNew({ type: "income" })} className={item}>
            <Face icon={PICTOGRAMS.income}>Ajouter un revenu</Face>
          </button>
        </li>
        <li>
          <button type="button" onClick={() => setSheet(({ key }) => ({ key: key + 1, open: true }))} className={item}>
            <Face icon={PICTOGRAMS.deposit}>Mettre de côté</Face>
          </button>
        </li>
        <li>
          <Link href="/budgets" className={item}>
            <Face icon={PICTOGRAMS.budgets}>Budgets</Face>
            <OverBudgetBadge className="absolute top-0 left-1/2 ml-3 ring-2 ring-background" />
          </Link>
        </li>
        <li>
          <Link href="/parametres#sauvegarde" className={item}>
            <Face icon={PICTOGRAMS.backup}>Sauvegarde</Face>
          </Link>
        </li>
        {AI_ENABLED && (
          <li>
            <Link href={ASSISTANT.href} className={item}>
              <Face icon={<NavIcon item={ASSISTANT} className="size-7" />}>{ASSISTANT.label}</Face>
            </Link>
          </li>
        )}
      </ul>
      {sheet.key > 0 && (
        <MoveSheet key={sheet.key} kind="deposit" goalId={null} open={sheet.open} onClose={() => setSheet(({ key }) => ({ key, open: false }))} />
      )}
    </nav>
  );
}
