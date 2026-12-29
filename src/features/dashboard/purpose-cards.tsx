"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";

/** Le fond change d'une carte à l'autre, et avec lui la seconde couleur du dessin. */
const TONES = {
  red: { card: "bg-primary-strong", accent: "fill-ink stroke-ink" },
  ink: { card: "bg-ink", accent: "fill-primary stroke-primary" },
} as const;
type Tone = keyof typeof TONES;

/** Dessins de 64 sur 80, avec toujours la pièce de la marque. */
const DRAWINGS = {
  /** Elle tombe dans une pile. */
  savings: (accent: string) => (
    <>
      <circle cx="32" cy="20" r="12" className="fill-white" />
      <rect x="8" y="42" width="48" height="9" rx="4.5" className="fill-white" />
      <g className={accent} strokeWidth={0}>
        <rect x="8" y="54" width="48" height="9" rx="4.5" />
        <rect x="8" y="66" width="48" height="9" rx="4.5" />
      </g>
    </>
  ),
  /** Elle monte avec les barres. */
  analytics: (accent: string) => (
    <>
      <circle cx="15" cy="27" r="10" className="fill-white" />
      <g className={accent} strokeWidth={0}>
        <rect x="6" y="54" width="14" height="19" rx="4.5" />
        <rect x="25" y="39" width="14" height="34" rx="4.5" />
      </g>
      <rect x="44" y="12" width="14" height="61" rx="4.5" className="fill-white" />
    </>
  ),
  /** Elle est au centre d'une jauge aux deux tiers. */
  budget: (accent: string) => (
    <>
      <circle cx="32" cy="40" r="26" className={cn(accent, "fill-none")} strokeWidth="9" />
      <circle
        cx="32"
        cy="40"
        r="26"
        className="fill-none stroke-white"
        strokeWidth="9"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="66 100"
        transform="rotate(-90 32 40)"
      />
      <circle cx="32" cy="40" r="10" className="fill-white" />
    </>
  ),
  /** Elle est posée sur une note. */
  note: (accent: string) => (
    <>
      <rect x="7" y="7" width="50" height="66" rx="10" className="fill-white" />
      <g className={accent} strokeWidth={0}>
        <circle cx="32" cy="28" r="11" />
        <rect x="16" y="48" width="32" height="5.5" rx="2.75" />
        <rect x="16" y="58" width="20" height="5.5" rx="2.75" />
      </g>
    </>
  ),
};

/** Toute la carte se touche : la zone de l'action la recouvre. */
const action =
  "mt-1 block text-left text-[clamp(0.875rem,3.9vw,0.9375rem)] font-medium outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-white";

function Card({ tone, drawing, title, children }: { tone: Tone; drawing: keyof typeof DRAWINGS; title: string; children: ReactNode }) {
  return (
    <li
      // Au clavier, la carte atteinte vient au centre : sinon seul son bord se verrait.
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) event.currentTarget.scrollIntoView({ inline: "center", block: "nearest" });
      }}
      className={cn(
        "relative isolate flex w-[88%] shrink-0 snap-center items-center gap-3 overflow-hidden rounded-2xl p-4 text-white max-[359px]:w-[94%] sm:w-auto sm:pr-6",
        TONES[tone].card,
      )}
    >
      <svg viewBox="0 0 358 112" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 -z-10 size-full" aria-hidden>
        <circle cx="330" cy="10" r="96" className="fill-white/10" />
        <circle cx="300" cy="120" r="64" className="fill-white/10" />
      </svg>
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.0625rem] leading-snug font-bold">{title}</h3>
        {children}
      </div>
      <svg viewBox="0 0 64 80" className="h-20 w-16 shrink-0" aria-hidden>
        {DRAWINGS[drawing](TONES[tone].accent)}
      </svg>
    </li>
  );
}

function Arrow() {
  return <ChevronRight className="mb-0.5 ml-0.5 inline size-4" aria-hidden />;
}

/**
 * À quoi sert FLOUSS, en quatre cartes toujours présentes sur l'accueil.
 * À faire glisser sur téléphone, où le bord de la suivante dépasse ; toutes visibles sur un écran plus large.
 */
export function PurposeCards({ className }: { className?: string }) {
  const { savingsGoals, budgets } = useAppData();
  const { openNew } = useTransactionSheet();
  return (
    <section aria-labelledby="utilite" className={className}>
      <h2 id="utilite" className="sr-only">
        À quoi sert FLOUSS
      </h2>
      <ul className="scrollbar-none relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
        <Card tone="red" drawing="savings" title="Et si tu mettais un peu de côté ?">
          <Link href="/epargne" className={action}>
            {savingsGoals.length ? "Voir mon épargne" : "Créer mon épargne"}
            <Arrow />
          </Link>
        </Card>
        <Card tone="ink" drawing="analytics" title="Vois où part ton argent">
          <Link href="/analyses" className={action}>
            Voir mes analyses
            <Arrow />
          </Link>
        </Card>
        <Card tone="red" drawing="budget" title="Fixe un budget à ne pas dépasser">
          <Link href="/budgets" className={action}>
            {budgets.length ? "Voir mes budgets" : "Créer un budget"}
            <Arrow />
          </Link>
        </Card>
        <Card tone="ink" drawing="note" title="Note tout, même sans connexion">
          <button type="button" onClick={() => openNew()} className={action}>
            Ajouter une dépense
            <Arrow />
          </button>
        </Card>
      </ul>
    </section>
  );
}
