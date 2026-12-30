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
  expense: (
    <Pictogram>
      <rect x="4.5" y="13" width="23" height="14.5" rx="3.5" />
      <circle cx="16" cy="20.25" r="3.4" className="fill-primary" />
      <path d="M16 9.5v-6m-3 3 3-3 3 3" className="fill-none" />
    </Pictogram>
  ),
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
  savings: (
    <Pictogram>
      <path d="M13.5 9H18c1-1.7 2.8-3 5-3v4.6c1.3 1 2.1 2.3 2.5 3.9h1.3a1.2 1.2 0 0 1 1.2 1.2v3.1a1.2 1.2 0 0 1-1.2 1.2h-1.5a7 7 0 0 1-2.3 2.7v2.6A1.7 1.7 0 0 1 21.3 27h-1.6a1.7 1.7 0 0 1-1.7-1.7V24h-4v1.3a1.7 1.7 0 0 1-1.7 1.7h-1.6A1.7 1.7 0 0 1 9 25.3v-2.9A7.7 7.7 0 0 1 13.5 9Z" />
      <circle cx="14.5" cy="15.7" r="2.9" className="fill-primary stroke-none" />
      <path d="M21.5 14h.01" strokeWidth={2.6} />
      <path d="M6 15.5c-1.3-.2-2-1-2-2.3" className="fill-none" />
    </Pictogram>
  ),
  budgets: (
    <Pictogram>
      <circle cx="16" cy="16" r="11" />
      <path d="M16 16V5a11 11 0 0 1 9.53 16.5Z" className="fill-primary" />
    </Pictogram>
  ),
  calendar: (
    <Pictogram>
      <rect x="5" y="7" width="22" height="20" rx="4" />
      <path d="M5 13.5V11a4 4 0 0 1 4-4h14a4 4 0 0 1 4 4v2.5Z" className="fill-primary" />
      <path d="M11 4.5v5M21 4.5v5" />
      <path d="M11 18.5h.01M16 18.5h.01M21 18.5h.01M11 22.5h.01M16 22.5h.01" strokeWidth={2.6} />
    </Pictogram>
  ),
  categories: (
    <Pictogram>
      <circle cx="10.5" cy="10.5" r="5.5" className="fill-primary" />
      <rect x="19" y="5" width="8.5" height="10.5" rx="2.5" />
      <path d="M10.5 19.5 16 27H5Z" />
      <circle cx="23.2" cy="23" r="4.2" className="fill-input" />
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
  "focus-ring group relative flex w-full flex-col items-center gap-1.5 rounded-2xl text-center text-[clamp(0.75rem,3.3vw,0.8125rem)] leading-tight font-medium";

function Face({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="grid size-13 place-items-center rounded-[1.125rem] bg-secondary transition-[scale] group-hover:scale-105 group-active:scale-95">{icon}</span>
      {children}
    </>
  );
}

/** Quatre gestes, puis les pages absentes de la barre du bas. */
export function Shortcuts({ className }: { className?: string }) {
  const { openNew } = useTransactionSheet();
  const [sheet, setSheet] = useState({ key: 0, open: false });
  return (
    <nav aria-label="Raccourcis" className={className}>
      <ul className="grid grid-cols-4 gap-x-1 gap-y-3">
        <li>
          <button type="button" onClick={() => openNew()} className={item}>
            <Face icon={PICTOGRAMS.expense}>Ajouter une dépense</Face>
          </button>
        </li>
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
          <Link href="/epargne" className={item}>
            <Face icon={PICTOGRAMS.savings}>Mon épargne</Face>
          </Link>
        </li>
        <li>
          <Link href="/budgets" className={item}>
            <Face icon={PICTOGRAMS.budgets}>Budgets</Face>
            <OverBudgetBadge className="absolute -top-1 left-1/2 ml-3.5 ring-2 ring-background" />
          </Link>
        </li>
        <li>
          <Link href="/calendrier" className={item}>
            <Face icon={PICTOGRAMS.calendar}>Calendrier</Face>
          </Link>
        </li>
        <li>
          <Link href="/categories" className={item}>
            <Face icon={PICTOGRAMS.categories}>Catégories</Face>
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
