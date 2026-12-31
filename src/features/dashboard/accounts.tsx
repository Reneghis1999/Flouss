"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { openHistoryWith } from "@/features/history/history-filters";
import { GoalShare } from "@/features/savings/goal-progress";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { buildSavingsReport, getPeriod, netSavings, type DatePreset, type FlowOverview } from "@/services/finance";
import type { TransactionType } from "@/types";

const PERIODS = [
  { value: "day", label: "Aujourd'hui", preset: "today" },
  { value: "week", label: "Semaine", preset: "week" },
  { value: "month", label: "Mois", preset: "month" },
  { value: "year", label: "Année", preset: "year" },
] as const satisfies readonly { value: string; label: string; preset: DatePreset }[];
export type HomePeriod = (typeof PERIODS)[number]["value"];

const cell = "focus-ring min-w-0 rounded-xl px-2 py-1.5 text-center transition-colors hover:bg-foreground/5";
/** Nettement plus petits que le montant du haut : lui seul doit sauter aux yeux. */
const cellLabel = "text-xs text-muted-foreground lg:text-sm";
const cellValue = "mt-0.5 font-semibold tracking-tight";
const CELL_FIT = "0.9375rem";

/** Un montant au centre, son œil à droite, une ligne d'explication et deux chiffres. */
function Slide({
  id,
  title,
  control,
  value,
  signed = false,
  note,
  children,
}: {
  id: string;
  title: string;
  control: ReactNode;
  value: number;
  signed?: boolean;
  note: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="flex w-full shrink-0 snap-center flex-col px-4 text-center sm:px-6 lg:rounded-2xl lg:border lg:bg-card lg:py-5"
    >
      <div className="flex min-h-11 items-center justify-center gap-2">
        <h2 id={id} className="font-medium whitespace-nowrap text-muted-foreground">
          {title}
        </h2>
        {control}
      </div>
      <div className="grid min-h-14 grid-cols-[2.5rem_minmax(0,1fr)_2.5rem] items-center">
        <AnimatedAmount value={value} signed={signed} fit="2.75rem" className="col-start-2 leading-tight font-bold tracking-tight" />
        <HideAmountsButton />
      </div>
      <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">{note}</p>
      <div className="mx-auto mt-4 grid w-full max-w-72 grid-cols-2 gap-x-6 lg:max-w-sm">{children}</div>
    </section>
  );
}

/** Total reçu ou dépensé. Le toucher ouvre l'historique sur ce type et cette période. */
function Flow({ type, value, preset }: { type: TransactionType; value: number; preset: DatePreset }) {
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
      <span className={cn("flex items-center justify-center gap-1.5", cellLabel)}>
        <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-full text-white", income ? "bg-income" : "bg-primary")}>
          <Icon className="size-3" strokeWidth={3} />
        </span>
        {income ? "Revenus" : "Dépenses"}
      </span>
      <AnimatedAmount value={value} signed fit={CELL_FIT} className={cellValue} />
      <span className="sr-only">Voir dans l&apos;historique</span>
    </button>
  );
}

function BalanceSlide({ flows, kind, onKindChange }: { flows: FlowOverview; kind: HomePeriod; onKindChange: (kind: HomePeriod) => void }) {
  const { incomes } = useAppData();
  const { preset } = PERIODS.find((period) => period.value === kind)!;
  return (
    <Slide
      id="solde"
      title="Solde théorique"
      value={flows.balance}
      signed
      note={
        incomes.length
          ? "Calculé d'après tes notes, pas ton solde bancaire."
          : "Sans revenu noté, ce solde ne compte que tes dépenses."
      }
      control={
        <span className="relative">
          <select
            aria-label="Période affichée"
            value={kind}
            onChange={(event) => onKindChange(event.target.value as HomePeriod)}
            // 44 px à toucher, une pastille de 32 px à l'œil.
            className="focus-ring h-11 appearance-none rounded-full border-y-[6px] border-transparent bg-raised bg-clip-padding pr-7 pl-3 text-base font-semibold [field-sizing:content] sm:text-sm lg:bg-secondary"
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
      <Flow type="expense" value={-flows.expense} preset={preset} />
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
      control={
        <Link href="/epargne" className="focus-ring inline-flex h-11 items-center gap-0.5 rounded-full pl-1 font-semibold text-brand-text hover:underline">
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
        <span className={cn("block text-[0.9375rem]", cellValue)}>
          {next ? <GoalShare progress={next} /> : goals.length || "À créer"}
        </span>
      </Link>
    </Slide>
  );
}

const SLIDES = ["Voir le solde", "Voir l'épargne"];

/** Solde et épargne : à faire glisser sur téléphone, l'un sous l'autre sur grand écran. */
export function Accounts(props: { flows: FlowOverview; kind: HomePeriod; onKindChange: (kind: HomePeriod) => void }) {
  const { transactions, savingsMoves } = useAppData();
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const show = (slide: number) => track.current?.scrollTo({ left: slide * track.current.clientWidth });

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
          const { scrollLeft, clientWidth } = event.currentTarget;
          if (clientWidth) setIndex(Math.round(scrollLeft / clientWidth));
        }}
        // `relative` : les textes pour lecteurs d'écran du second volet restent dans la zone qui défile.
        className="scrollbar-none relative -mx-4 flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth motion-reduce:scroll-auto sm:-mx-6 lg:mx-0 lg:flex-col lg:gap-5 lg:overflow-visible"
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
            className="focus-ring grid size-8 place-items-center rounded-full"
          >
            <span aria-hidden className={cn("h-2 rounded-full transition-[width,background-color]", slide === index ? "w-5 bg-primary" : "w-2 bg-input")} />
          </button>
        ))}
      </div>
    </div>
  );
}
