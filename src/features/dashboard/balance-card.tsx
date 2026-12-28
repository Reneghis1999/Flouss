"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { openHistoryWith } from "@/features/history/history-filters";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { formatPeriod, type DatePreset, type FlowOverview } from "@/services/finance";
import type { TransactionType } from "@/types";
import { formatWeekday } from "@/utils/dates";
import { plural } from "@/utils/text";
import { SpentRing } from "./spent-ring";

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
      className="focus-ring min-w-0 rounded-2xl border bg-card p-3 text-left transition-colors hover:bg-accent sm:p-4"
    >
      <span className="flex items-center gap-1.5 text-[clamp(0.75rem,3.6vw,0.875rem)] whitespace-nowrap text-muted-foreground">
        <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full text-white", income ? "bg-income" : "bg-primary")}>
          <Icon className="size-3.5" strokeWidth={3} />
        </span>
        {income ? "Total revenus" : "Total dépenses"}
      </span>
      <AnimatedAmount value={value} signed fit="1.25rem" className="mt-1 font-bold tracking-tight" />
      <span className="sr-only">Voir dans l&apos;historique</span>
    </button>
  );
}

/** Les quatre indicateurs de la période : solde théorique, nombre de transactions, revenus, dépenses. */
export function BalanceCard({ flows, preset }: { flows: FlowOverview; preset: DatePreset }) {
  const { incomes } = useAppData();
  const { period, balance, income, expense, count } = flows;

  return (
    <section aria-labelledby="solde" className="space-y-2.5">
      <div className="@container rounded-2xl border bg-card p-4 sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
          <div className="min-w-0">
            <div className="flex items-center text-sm text-muted-foreground">
              <h2 id="solde" className="font-medium whitespace-nowrap">
                Solde théorique
              </h2>
              <HideAmountsButton />
            </div>
            <AnimatedAmount value={balance} signed fit="2.75rem" className="leading-tight font-bold tracking-tight" />
            <p className="text-sm text-muted-foreground">
              {period.kind === "day" ? formatWeekday(period.start) : formatPeriod(period)} ·{" "}
              <span className="whitespace-nowrap">{plural(count, "transaction")}</span>
            </p>
          </div>
          <div className="@[19rem]:row-span-2">
            <SpentRing income={income} expense={expense} />
          </div>
          <AddIncomeButton className="col-span-2 mt-3 h-11 px-4 text-[0.9375rem] @[19rem]:col-span-1 @[19rem]:justify-self-start" />
        </div>
        <p className="mt-3 text-[0.8125rem] leading-snug text-muted-foreground">
          {incomes.length
            ? "Calculé d'après tes notes, pas ton solde bancaire."
            : "Tu n'as pas encore noté de revenu : ce solde ne compte que tes dépenses."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Flow type="income" value={income} preset={preset} />
        <Flow type="expense" value={-expense} preset={preset} />
      </div>
    </section>
  );
}
