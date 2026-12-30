"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";

/** Dessins de 64 sur 80, à l'encre, avec toujours la pièce rouge de la marque. */
const DRAWINGS = {
  /** Elle tombe dans une pile. */
  savings: (
    <>
      <circle cx="32" cy="20" r="12" className="fill-primary" />
      <g className="fill-foreground">
        <rect x="8" y="42" width="48" height="9" rx="4.5" />
        <rect x="8" y="54" width="48" height="9" rx="4.5" />
        <rect x="8" y="66" width="48" height="9" rx="4.5" />
      </g>
    </>
  ),
  /** Elle monte avec les barres. */
  analytics: (
    <>
      <circle cx="15" cy="27" r="10" className="fill-primary" />
      <g className="fill-foreground">
        <rect x="6" y="54" width="14" height="19" rx="4.5" />
        <rect x="25" y="39" width="14" height="34" rx="4.5" />
        <rect x="44" y="12" width="14" height="61" rx="4.5" />
      </g>
    </>
  ),
  /** Elle est au centre d'une jauge aux deux tiers. */
  budget: (
    <>
      <circle cx="32" cy="40" r="26" className="fill-none stroke-foreground/15" strokeWidth="9" />
      <circle
        cx="32"
        cy="40"
        r="26"
        className="fill-none stroke-foreground"
        strokeWidth="9"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray="66 100"
        transform="rotate(-90 32 40)"
      />
      <circle cx="32" cy="40" r="10" className="fill-primary" />
    </>
  ),
  /** Elle est posée sur une note. */
  note: (
    <>
      <rect x="7" y="7" width="50" height="66" rx="10" className="fill-foreground" />
      <circle cx="32" cy="28" r="11" className="fill-primary" />
      <g className="fill-background">
        <rect x="16" y="48" width="32" height="5.5" rx="2.75" />
        <rect x="16" y="58" width="20" height="5.5" rx="2.75" />
      </g>
    </>
  ),
};

/** Toute la carte se touche : la zone de l'action la recouvre. */
const action =
  "mt-1 block text-left text-[clamp(0.875rem,3.9vw,0.9375rem)] font-medium text-muted-foreground outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-4 focus-visible:after:outline-ring";

interface Purpose {
  drawing: keyof typeof DRAWINGS;
  title: string;
  label: string;
  /** Une page à ouvrir, ou un geste à faire sur place. */
  to: string | (() => void);
}

function Card({ card, copy = false }: { card: Purpose; copy?: boolean }) {
  const label = (
    <>
      {card.label}
      <ChevronRight className="mb-0.5 ml-0.5 inline size-4" aria-hidden />
    </>
  );
  return (
    <li
      inert={copy}
      aria-hidden={copy || undefined}
      // Au clavier, la carte atteinte vient à l'écran.
      onFocus={(event) => {
        if (event.target.matches(":focus-visible")) event.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
      }}
      className="relative flex w-full shrink-0 snap-center items-center gap-3 px-5 pt-4 pb-8"
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-xl leading-tight font-bold text-balance">{card.title}</h3>
        {typeof card.to === "string" ? (
          <Link href={card.to} className={action}>
            {label}
          </Link>
        ) : (
          <button type="button" onClick={card.to} className={action}>
            {label}
          </button>
        )}
      </div>
      <svg viewBox="0 0 64 80" className="h-20 w-16 shrink-0" aria-hidden>
        {DRAWINGS[card.drawing]}
      </svg>
    </li>
  );
}

/** Le temps de lire une carte sans se presser. */
const DELAY = 5000;

/**
 * À quoi sert FLOUSS : une seule carte sur l'accueil, où quatre se succèdent toutes seules.
 * Le doigt peut aussi les faire glisser. Rien n'avance sous un doigt, une souris ou le clavier, ni si le
 * téléphone demande moins d'animations.
 */
export function PurposeCards() {
  const { savingsGoals, budgets } = useAppData();
  const { openNew } = useTransactionSheet();
  const cards: Purpose[] = [
    {
      drawing: "savings",
      title: "Et si tu mettais un peu de côté ?",
      label: savingsGoals.length ? "Voir mon épargne" : "Créer mon épargne",
      to: "/epargne",
    },
    { drawing: "analytics", title: "Vois où part ton argent", label: "Voir mes analyses", to: "/analyses" },
    {
      drawing: "budget",
      title: "Fixe un budget à ne pas dépasser",
      label: budgets.length ? "Voir mes budgets" : "Créer un budget",
      to: "/budgets",
    },
    { drawing: "note", title: "Note tout, même sans connexion", label: "Ajouter une dépense", to: () => openNew() },
  ];
  const count = cards.length;

  const frame = useRef<HTMLElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const touched = useRef(false);
  const settling = useRef<number>(undefined);
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false);

  const show = (card: number) => track.current?.scrollTo({ left: card * track.current.clientWidth });

  /** Après la quatrième vient une copie de la première : une fois posée, on reprend au début sans que rien ne bouge. */
  const settle = () => {
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => {
      const list = track.current;
      if (list && !touched.current && Math.round(list.scrollLeft / list.clientWidth) === count) list.scrollTo({ left: 0, behavior: "instant" });
    }, 120);
  };
  useEffect(() => () => window.clearTimeout(settling.current), []);

  // Repart de zéro à chaque carte : celle qu'on vient d'amener au doigt reste aussi longtemps que les autres.
  useEffect(() => {
    if (stopped) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mouse = window.matchMedia("(hover: hover)");
    const timer = window.setInterval(() => {
      const list = track.current;
      if (!list || calm.matches || document.hidden || touched.current) return;
      if (frame.current?.querySelector(":focus-visible") || (mouse.matches && frame.current?.matches(":hover"))) return;
      list.scrollTo({ left: (index + 1) * list.clientWidth });
    }, DELAY);
    return () => window.clearInterval(timer);
  }, [index, stopped]);

  const release = () => {
    touched.current = false;
    settle();
  };

  return (
    <section ref={frame} aria-labelledby="utilite" className="relative overflow-hidden rounded-[1.75rem] bg-secondary">
      <h2 id="utilite" className="sr-only">
        À quoi sert FLOUSS
      </h2>
      <ul
        ref={track}
        onScroll={(event) => {
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth) setIndex(Math.round(scrollLeft / clientWidth) % count);
          settle();
        }}
        onTouchStart={() => {
          touched.current = true;
        }}
        onTouchEnd={release}
        onTouchCancel={release}
        className="scrollbar-none relative flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth motion-reduce:scroll-auto"
      >
        {cards.map((card) => (
          <Card key={card.title} card={card} />
        ))}
        <Card card={cards[0]} copy />
      </ul>
      {/* Pour l'œil et la souris : au clavier, chaque carte s'atteint directement. */}
      <div aria-hidden className="absolute bottom-1.5 left-3 flex">
        {cards.map((card, position) => (
          <button key={card.title} type="button" tabIndex={-1} onClick={() => show(position)} className="grid h-6 min-w-6 place-items-center">
            <span className={cn("h-1.5 rounded-full bg-foreground transition-[width,opacity]", position === index ? "w-4" : "w-1.5 opacity-25")} />
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setStopped(!stopped)}
        className="sr-only rounded-full bg-foreground text-sm font-semibold text-background outline-none focus-visible:not-sr-only focus-visible:absolute focus-visible:right-2 focus-visible:bottom-2 focus-visible:px-3 focus-visible:py-1.5"
      >
        {stopped ? "Reprendre le défilement" : "Arrêter le défilement"}
      </button>
    </section>
  );
}
