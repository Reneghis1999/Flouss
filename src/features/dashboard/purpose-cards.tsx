"use client";

import { ChevronRight, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";

/** Deux fonds en alternance : d'une carte à l'autre, on voit que ça change. La pièce reste celle du logo, rouge sur l'encre, à l'encre sur le rouge. */
const TONES = {
  red: { card: "bg-primary-strong", coin: "fill-ink" },
  ink: { card: "bg-ink", coin: "fill-primary" },
};

/** Dessins de 64 sur 80, en blanc, avec toujours la pièce de la marque. */
const DRAWINGS = {
  /** Elle tombe dans une pile. */
  savings: (coin: string) => (
    <>
      <circle cx="32" cy="20" r="12" className={coin} />
      <rect x="8" y="42" width="48" height="9" rx="4.5" />
      <rect x="8" y="54" width="48" height="9" rx="4.5" />
      <rect x="8" y="66" width="48" height="9" rx="4.5" />
    </>
  ),
  /** Elle monte avec les barres. */
  analytics: (coin: string) => (
    <>
      <circle cx="15" cy="27" r="10" className={coin} />
      <rect x="6" y="54" width="14" height="19" rx="4.5" />
      <rect x="25" y="39" width="14" height="34" rx="4.5" />
      <rect x="44" y="12" width="14" height="61" rx="4.5" />
    </>
  ),
  /** Elle est au centre d'une jauge aux deux tiers. */
  budget: (coin: string) => (
    <>
      <circle cx="32" cy="40" r="26" className="fill-none stroke-white/30" strokeWidth="9" />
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
      <circle cx="32" cy="40" r="10" className={coin} />
    </>
  ),
  /** Elle est posée sur une note. */
  note: (coin: string) => (
    <>
      <rect x="7" y="7" width="50" height="66" rx="10" />
      <circle cx="32" cy="28" r="11" className={coin} />
      <g className="fill-ink">
        <rect x="16" y="48" width="32" height="5.5" rx="2.75" />
        <rect x="16" y="58" width="20" height="5.5" rx="2.75" />
      </g>
    </>
  ),
};

/** Un vrai bouton à l'œil, mais toute la carte se touche : sa zone la recouvre. */
const action =
  "mt-3.5 inline-flex h-9 items-center gap-0.5 rounded-full bg-white pr-2.5 pl-3.5 text-[0.8125rem] font-semibold whitespace-nowrap text-ink outline-none transition-colors group-hover:bg-white/90 group-active:bg-white/75 after:absolute after:inset-0 after:rounded-[1.75rem] focus-visible:after:outline-2 focus-visible:after:-outline-offset-6 focus-visible:after:outline-white min-[360px]:text-sm";

interface Purpose {
  tone: keyof typeof TONES;
  drawing: keyof typeof DRAWINGS;
  title: string;
  label: string;
  /** Une page à ouvrir, ou un geste à faire sur place. */
  to: string | (() => void);
}

function Card({ card, copy = false }: { card: Purpose; copy?: boolean }) {
  const tone = TONES[card.tone];
  const label = (
    <>
      {card.label}
      <ChevronRight className="size-4" aria-hidden />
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
      className={cn(
        "group relative isolate flex w-full shrink-0 snap-center items-center gap-3 overflow-hidden rounded-[1.75rem] p-5 text-white",
        tone.card,
      )}
    >
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-[clamp(1.1875rem,5.7vw,1.375rem)] leading-tight font-bold text-balance">{card.title}</h3>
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
      {/* Une grande pièce en filigrane, coupée par le bord. */}
      <span aria-hidden className="absolute top-1/2 -right-12 -z-10 size-52 -translate-y-1/2 rounded-full bg-white/8" />
      <svg viewBox="0 0 64 80" className="h-20 w-16 shrink-0 fill-white min-[360px]:mr-1 min-[360px]:h-25 min-[360px]:w-20" aria-hidden>
        {DRAWINGS[card.drawing](tone.coin)}
      </svg>
    </li>
  );
}

/** D'une carte à la suivante, espace compris. */
const stride = (list: HTMLElement) => (list.children[1] as HTMLElement).offsetLeft - (list.children[0] as HTMLElement).offsetLeft;

/** Le temps de lire une carte sans se presser. */
const DELAY = 5000;

/**
 * À quoi sert FLOUSS : une seule carte sur l'accueil, où quatre se succèdent toutes seules.
 * Le doigt peut aussi les faire glisser, et un bouton arrête le défilement. Rien n'avance hors de l'écran, sous un doigt,
 * une souris ou le clavier, ni si le téléphone demande moins d'animations.
 */
export function PurposeCards() {
  const { savingsGoals, budgets } = useAppData();
  const { openNew } = useTransactionSheet();
  const cards: Purpose[] = [
    {
      tone: "red",
      drawing: "savings",
      title: "Et si tu mettais un peu de côté ?",
      label: savingsGoals.length ? "Voir mon épargne" : "Créer mon épargne",
      to: "/epargne",
    },
    { tone: "ink", drawing: "analytics", title: "Vois où part ton argent", label: "Voir mes analyses", to: "/analyses" },
    {
      tone: "red",
      drawing: "budget",
      title: "Fixe un budget à ne pas dépasser",
      label: budgets.length ? "Voir mes budgets" : "Créer un budget",
      to: "/budgets",
    },
    { tone: "ink", drawing: "note", title: "Note tout, même sans connexion", label: "Ajouter une dépense", to: () => openNew() },
  ];
  const count = cards.length;

  const frame = useRef<HTMLElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const touched = useRef(false);
  const settling = useRef<number>(undefined);
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState(false);

  const show = (card: number) => track.current?.scrollTo({ left: card * stride(track.current) });

  /** Après la quatrième vient une copie de la première : une fois posée, on reprend au début sans que rien ne bouge. */
  const settle = () => {
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => {
      const list = track.current;
      if (list && !touched.current && Math.round(list.scrollLeft / stride(list)) === count) list.scrollTo({ left: 0, behavior: "instant" });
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
      // Tant qu'on ne voit pas la carte, elle attend : la première est toujours celle qu'on découvre.
      const { top, bottom } = list.getBoundingClientRect();
      if (bottom < 0 || top > window.innerHeight) return;
      list.scrollTo({ left: (index + 1) * stride(list) });
    }, DELAY);
    return () => window.clearInterval(timer);
  }, [index, stopped]);

  const release = () => {
    touched.current = false;
    settle();
  };

  return (
    <section ref={frame} aria-labelledby="utilite">
      <h2 id="utilite" className="sr-only">
        À quoi sert FLOUSS
      </h2>
      <ul
        ref={track}
        onScroll={(event) => {
          const step = stride(event.currentTarget);
          if (step) setIndex(Math.round(event.currentTarget.scrollLeft / step) % count);
          settle();
        }}
        onTouchStart={() => {
          touched.current = true;
        }}
        onTouchEnd={release}
        onTouchCancel={release}
        // Les cartes entrent et sortent par le bord de l'écran, une seule à la fois une fois posées.
        className="scrollbar-none relative -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scroll-smooth px-4 motion-reduce:scroll-auto sm:-mx-6 sm:gap-6 sm:px-6 lg:mx-0 lg:rounded-[1.75rem] lg:px-0"
      >
        {cards.map((card) => (
          <Card key={card.title} card={card} />
        ))}
        <Card card={cards[0]} copy />
      </ul>
      <div className="relative mt-1.5 flex h-8 justify-center">
        {/* Pour l'œil et la souris : au clavier, chaque carte s'atteint directement. */}
        <div aria-hidden className="flex">
          {cards.map((card, position) => (
            <button key={card.title} type="button" tabIndex={-1} onClick={() => show(position)} className="grid w-8 place-items-center">
              <span className={cn("h-2 rounded-full transition-[width,background-color]", position === index ? "w-5 bg-foreground" : "w-2 bg-input")} />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setStopped(!stopped)}
          aria-label={stopped ? "Reprendre le défilement" : "Arrêter le défilement"}
          className="focus-ring absolute -top-1.5 -right-2 grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground motion-reduce:hidden"
        >
          {stopped ? <Play className="size-3.5 fill-current" aria-hidden /> : <Pause className="size-3.5 fill-current" aria-hidden />}
        </button>
      </div>
    </section>
  );
}
