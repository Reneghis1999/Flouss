"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { MoveSheet } from "@/features/savings/move-sheet";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";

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
};

const item =
  "focus-ring group relative flex w-full flex-col items-center gap-2 rounded-2xl text-center text-[clamp(0.6875rem,3.3vw,0.8125rem)] leading-tight font-medium";

function Face({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <>
      <span className="grid size-14 place-items-center rounded-full bg-tint transition-[scale] group-hover:scale-105 group-active:scale-95">{icon}</span>
      {children}
    </>
  );
}

/** Toujours quatre raccourcis, sur une seule ligne. Budgets, calendrier, catégories et sauvegarde s'ouvrent depuis les paramètres. */
export function Shortcuts({ className }: { className?: string }) {
  const { openNew } = useTransactionSheet();
  const [sheet, setSheet] = useState({ key: 0, open: false });
  return (
    <nav aria-label="Raccourcis" className={className}>
      <ul className="grid grid-cols-4 gap-x-2">
        <li>
          <button type="button" aria-label="Dépense : ajouter une dépense" onClick={() => openNew()} className={item}>
            <Face icon={PICTOGRAMS.expense}>Dépense</Face>
          </button>
        </li>
        <li>
          <button type="button" aria-label="Revenu : ajouter un revenu" onClick={() => openNew({ type: "income" })} className={item}>
            <Face icon={PICTOGRAMS.income}>Revenu</Face>
          </button>
        </li>
        <li>
          <button type="button" aria-label="Épargner : mettre de côté" onClick={() => setSheet(({ key }) => ({ key: key + 1, open: true }))} className={item}>
            <Face icon={PICTOGRAMS.deposit}>Épargner</Face>
          </button>
        </li>
        <li>
          <Link href="/epargne" className={item}>
            <Face icon={PICTOGRAMS.savings}>Mon épargne</Face>
          </Link>
        </li>
      </ul>
      {sheet.key > 0 && (
        <MoveSheet key={sheet.key} kind="deposit" goalId={null} open={sheet.open} onClose={() => setSheet(({ key }) => ({ key, open: false }))} />
      )}
    </nav>
  );
}
