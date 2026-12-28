"use client";

import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { openHistoryWith } from "@/features/history/history-filters";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import type { DatePreset, FlowOverview } from "@/services/finance";
import type { TransactionType } from "@/types";

const PERIODS = [
  { value: "day", label: "Aujourd'hui", preset: "today" },
  { value: "week", label: "Semaine", preset: "week" },
  { value: "month", label: "Mois", preset: "month" },
  { value: "year", label: "Année", preset: "year" },
] as const satisfies readonly { value: string; label: string; preset: DatePreset }[];
export type HomePeriod = (typeof PERIODS)[number]["value"];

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
      className="focus-ring min-w-0 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-accent"
    >
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full text-white", income ? "bg-income" : "bg-primary")}>
          <Icon className="size-3.5" strokeWidth={3} />
        </span>
        {income ? "Revenus" : "Dépenses"}
      </span>
      <AnimatedAmount value={value} signed fit="1.125rem" className="mt-0.5 font-bold tracking-tight" />
      <span className="sr-only">Voir dans l&apos;historique</span>
    </button>
  );
}

/** L'essentiel en une carte : ce qui reste, ce qui est entré, ce qui est sorti. Le détail est dans les analyses. */
export function BalanceCard({ flows, kind, onKindChange }: { flows: FlowOverview; kind: HomePeriod; onKindChange: (kind: HomePeriod) => void }) {
  const { incomes } = useAppData();
  const { preset } = PERIODS.find((period) => period.value === kind)!;

  return (
    <section aria-labelledby="solde" className="rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <div className="flex items-center text-sm text-muted-foreground">
          <h2 id="solde" className="font-medium whitespace-nowrap">
            Solde théorique
          </h2>
          <HideAmountsButton />
        </div>
        <div className="relative -my-1.5 -mr-1">
          <select
            aria-label="Période affichée"
            value={kind}
            onChange={(event) => onKindChange(event.target.value as HomePeriod)}
            className="focus-ring h-11 appearance-none rounded-full bg-secondary pr-8 pl-3.5 text-base font-medium [field-sizing:content] sm:text-sm"
          >
            {PERIODS.map(({ value, label }) => (
              <option key={value} value={value} className="bg-[Canvas] text-[CanvasText]">
                {label}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>
      <AnimatedAmount value={flows.balance} signed fit="2.75rem" className="mt-1.5 leading-tight font-bold tracking-tight" />
      <p className="text-[0.8125rem] leading-snug text-muted-foreground">
        {incomes.length
          ? "Calculé d'après tes notes, pas ton solde bancaire."
          : "Tu n'as pas encore noté de revenu : ce solde ne compte que tes dépenses."}
      </p>
      <div className="-mx-2 mt-2.5 grid grid-cols-2 gap-1">
        <Flow type="income" value={flows.income} preset={preset} />
        <Flow type="expense" value={-flows.expense} preset={preset} />
      </div>
      <AddIncomeButton className="mt-2.5 h-12 w-full" />
    </section>
  );
}
