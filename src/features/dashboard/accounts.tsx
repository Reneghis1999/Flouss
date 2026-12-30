"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { Coins } from "@/components/common/coins";
import { heroSurface } from "@/components/common/hero";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { openHistoryWith } from "@/features/history/history-filters";
import { GoalShare } from "@/features/savings/goal-progress";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { buildSavingsReport, getPeriod, netSavings, type DatePreset, type FlowOverview } from "@/services/finance";
import type { TransactionType } from "@/types";
import { formatShare } from "@/utils/money";

const PERIODS = [
  { value: "day", label: "Jour", preset: "today" },
  { value: "week", label: "Semaine", preset: "week" },
  { value: "month", label: "Mois", preset: "month" },
  { value: "year", label: "Année", preset: "year" },
] as const satisfies readonly { value: string; label: string; preset: DatePreset }[];
export type HomePeriod = (typeof PERIODS)[number]["value"];

const cell = "focus-ring -mx-2 min-w-0 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-foreground/5";
/** Nettement plus petits que le montant du haut : lui seul doit sauter aux yeux. */
const cellLabel = "text-[0.8125rem] text-muted-foreground lg:text-sm";
const cellValue = "mt-0.5 font-semibold";
const CELL_FIT = "1.0625rem";

/** Un montant, une ligne d'explication, dix pièces quand une part a un sens, et deux chiffres. */
function Slide({
  id,
  title,
  ink = false,
  control,
  value,
  signed = false,
  note,
  coins,
  children,
}: {
  id: string;
  /** Sur fond d'encre : réservé au solde, le chiffre principal de l'accueil. */
  ink?: boolean;
  title: string;
  control: ReactNode;
  value: number;
  signed?: boolean;
  note: ReactNode;
  coins?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      // Sur téléphone, le bord de la carte suivante dépasse : on voit qu'il y en a une autre.
      className={cn(
        "flex w-[calc(100%-1.75rem)] shrink-0 snap-start flex-col lg:w-auto lg:p-7",
        ink ? heroSurface : "rounded-[1.75rem] bg-secondary p-5",
        // Sur les très petits écrans, chaque pixel va au contenu.
        "max-[359px]:w-[calc(100%-1rem)] max-[359px]:p-4",
      )}
    >
      <div className="-mt-1.5 flex min-h-11 items-center gap-1.5 max-[359px]:gap-0">
        <h2 id={id} className="min-w-0 truncate text-[0.9375rem] font-medium text-muted-foreground max-[359px]:text-[0.8125rem]">
          {title}
        </h2>
        <HideAmountsButton />
        <div className="ml-auto shrink-0">{control}</div>
      </div>
      <AnimatedAmount value={value} signed={signed} fit="3.25rem" className="mt-1 leading-none font-bold tracking-tight" />
      <p className="mt-2 text-[0.8125rem] leading-snug text-muted-foreground">{note}</p>
      {coins && <div className="mt-4">{coins}</div>}
      <div className="mt-auto -mb-1.5 grid grid-cols-2 gap-x-6 pt-2.5 max-[359px]:gap-x-3">{children}</div>
    </section>
  );
}

/** Total reçu ou dépensé. Le toucher ouvre l'historique sur ce type et cette période. */
function Flow({ type, value, share, preset }: { type: TransactionType; value: number; share?: number; preset: DatePreset }) {
  const router = useRouter();
  const income = type === "income";
  const Icon = income ? ArrowDown : ArrowUp;
  return (
    <button
      type="button"
      onClick={() => {
        openHistoryWith({ type, preset });
        router.push("/historique");
      }}
      className={cell}
    >
      <span className={cn("flex items-center gap-1.5 whitespace-nowrap", cellLabel)}>
        <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full text-white max-[359px]:hidden", income ? "bg-income" : "bg-primary")}>
          <Icon className="size-3" strokeWidth={3} />
        </span>
        {income ? "Revenus" : "Dépenses"}
        {share !== undefined && (
          <span className="tabular-nums">
            <span aria-hidden>· </span>
            {formatShare(share)}
            <span className="sr-only"> des revenus</span>
          </span>
        )}
      </span>
      <AnimatedAmount value={value} signed fit={CELL_FIT} className={cellValue} />
      <span className="sr-only">Voir dans l&apos;historique</span>
    </button>
  );
}

function BalanceSlide({ flows, kind, onKindChange }: { flows: FlowOverview; kind: HomePeriod; onKindChange: (kind: HomePeriod) => void }) {
  const { incomes } = useAppData();
  const { preset } = PERIODS.find((period) => period.value === kind)!;
  // Sans revenu sur la période, il n'y a pas de part à montrer. Au-delà de dix fois, le chiffre ne dit plus rien.
  const share = flows.income ? flows.expense / flows.income : null;
  return (
    <Slide
      ink
      id="solde"
      title="Solde théorique"
      coins={share !== null && <Coins ratio={share} />}
      value={flows.balance}
      signed
      note={
        incomes.length
          ? "D'après tes notes, pas ton solde bancaire."
          : "Sans revenu noté, ce solde ne compte que tes dépenses."
      }
      control={
        <span className="relative">
          <select
            aria-label="Période affichée"
            value={kind}
            onChange={(event) => onKindChange(event.target.value as HomePeriod)}
            // 44 px à toucher, une pastille de 32 px à l'œil.
            className="focus-ring h-11 appearance-none rounded-full border-y-[6px] border-transparent bg-secondary bg-clip-padding pr-7 pl-3 text-base font-semibold [field-sizing:content] sm:text-sm"
          >
            {PERIODS.map(({ value, label }) => (
              <option key={value} value={value} className="bg-[Canvas] text-[CanvasText]">
                {label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        </span>
      }
    >
      <Flow type="income" value={flows.income} preset={preset} />
      <Flow type="expense" value={-flows.expense} share={share !== null && share < 10 ? share : undefined} preset={preset} />
    </Slide>
  );
}

function SavingsSlide() {
  const { savingsGoals, savingsMoves, today } = useAppData();
  const { goals, total } = useMemo(() => buildSavingsReport(savingsGoals, savingsMoves), [savingsGoals, savingsMoves]);
  const month = useMemo(() => netSavings(savingsMoves, getPeriod("month", today)), [savingsMoves, today]);
  // Le plus proche du but : c'est lui qui donne envie de continuer.
  const next = goals
    .filter((goal) => goal.ratio !== null && !goal.reached)
    .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0];
  return (
    <Slide
      id="epargne"
      title="Mon épargne"
      value={total}
      note="Mise de côté : ni une dépense, ni un revenu."
      coins={next && <Coins ratio={next.ratio ?? 0} color={next.goal.color} rest="fill-foreground/12" />}
      control={
        <Link href="/epargne" className="focus-ring -mr-1.5 inline-flex h-11 items-center gap-0.5 rounded-full pl-1 text-[0.9375rem] font-semibold underline-offset-4 hover:underline">
          Ouvrir
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      }
    >
      <Link href="/epargne" className={cell}>
        <span className={cn("block", cellLabel)}>Ce mois-ci</span>
        <AnimatedAmount value={month} signed fit={CELL_FIT} className={cellValue} />
      </Link>
      <Link href="/epargne" className={cell}>
        <span className={cn("block truncate", cellLabel)}>{next?.goal.name ?? "Objectifs"}</span>
        <span className={cn("block font-display text-[1.0625rem]", cellValue)}>
          {next ? <GoalShare progress={next} /> : goals.length || "À créer"}
        </span>
      </Link>
    </Slide>
  );
}

const SLIDES = ["Voir le solde", "Voir l'épargne"];

/** Solde et épargne : à faire glisser sur téléphone, côte à côte sur grand écran. */
export function Accounts(props: { flows: FlowOverview; kind: HomePeriod; onKindChange: (kind: HomePeriod) => void }) {
  const { transactions, savingsMoves } = useAppData();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // Le second volet s'arrête contre le bord droit : amener la rangée au bout suffit.
  const show = (slide: number) => track.current?.scrollTo({ left: slide * (track.current.scrollWidth - track.current.clientWidth) });

  // Ce qui vient d'être noté doit se voir : le volet concerné revient de lui-même.
  const counts = useRef({ transactions: transactions.length, moves: savingsMoves.length });
  useEffect(() => {
    const before = counts.current;
    counts.current = { transactions: transactions.length, moves: savingsMoves.length };
    if (savingsMoves.length > before.moves) show(1);
    else if (transactions.length > before.transactions) show(0);
  }, [transactions.length, savingsMoves.length]);

  return (
    <div>
      <div
        ref={track}
        onScroll={(event) => {
          const { scrollLeft, scrollWidth, clientWidth } = event.currentTarget;
          if (scrollWidth > clientWidth) setIndex(Math.round(scrollLeft / (scrollWidth - clientWidth)));
        }}
        // `relative` : les textes pour lecteurs d'écran du second volet restent dans la zone qui défile.
        className="scrollbar-none relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain scroll-smooth px-4 motion-reduce:scroll-auto sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6 lg:overflow-visible lg:px-0"
      >
        <BalanceSlide {...props} />
        <SavingsSlide />
      </div>
      <div role="group" aria-label="Montant affiché" className="flex justify-center lg:hidden">
        {SLIDES.map((label, slide) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-current={slide === index}
            onClick={() => show(slide)}
            className="focus-ring grid h-6 w-8 place-items-center rounded-full"
          >
            <span aria-hidden className={cn("h-2 rounded-full transition-[width,background-color]", slide === index ? "w-5 bg-foreground" : "w-2 bg-input")} />
          </button>
        ))}
      </div>
    </div>
  );
}
