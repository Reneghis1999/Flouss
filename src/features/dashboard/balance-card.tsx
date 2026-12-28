"use client";

import { AnimatedAmount } from "@/components/common/animated-amount";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { formatPeriod, type FlowOverview } from "@/services/finance";
import { formatWeekday } from "@/utils/dates";
import { plural } from "@/utils/text";
import { FlowBar } from "./flow-bar";

function Flow({ label, dot, value, count }: { label: string; dot: string; value: number; count: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-sm whitespace-nowrap text-ink-muted">
        <span aria-hidden className={cn("size-2 rounded-full", dot)} />
        {label}
      </dt>
      <dd className="mt-0.5">
        <AnimatedAmount value={value} signed fit="1.375rem" className="font-semibold" />
        <span className="text-sm text-ink-muted">{count}</span>
      </dd>
    </div>
  );
}

/** Les quatre indicateurs de la période : solde théorique, revenus, dépenses, nombre de transactions. */
export function BalanceCard({ flows }: { flows: FlowOverview }) {
  const { incomes } = useAppData();
  const { period, balance, income, expense, count } = flows;

  return (
    <section className="rounded-[1.75rem] bg-ink p-5 text-ink-foreground min-[22.5rem]:p-6 sm:p-8" aria-labelledby="solde">
      <div className="flex items-baseline justify-between gap-4 text-ink-muted">
        <h2 id="solde" className="font-medium text-white">
          Solde théorique
        </h2>
        <p className="text-right text-sm">{period.kind === "day" ? formatWeekday(period.start) : formatPeriod(period)}</p>
      </div>
      <AnimatedAmount value={balance} signed fit="min(3.5rem, 14cqi)" className="mt-1 leading-tight font-bold tracking-tight" />
      <p className="mt-1 text-sm text-ink-muted">
        {incomes.length
          ? "Revenus notés moins dépenses notées. Ce n'est pas le solde de ton compte."
          : "Tu n'as pas encore noté de revenu : ce solde ne compte que tes dépenses."}
      </p>
      {!incomes.length && <AddIncomeButton className="mt-4 w-full sm:w-auto" />}

      <FlowBar income={income} expense={expense} className="mt-4" />
      <dl className="mt-3.5 grid grid-cols-2 gap-x-4">
        <Flow label="Total revenus" dot="bg-ink-income" value={income} count={plural(flows.incomes.count, "revenu")} />
        <Flow label="Total dépenses" dot="bg-primary" value={-expense} count={plural(flows.expenses.count, "dépense")} />
        <div className="col-span-2 mt-4 flex items-baseline justify-between gap-4 border-t border-ink-line pt-3">
          <dt className="text-ink-muted">Nombre de transactions</dt>
          <dd className="text-lg font-semibold tabular-nums">{count}</dd>
        </div>
      </dl>
    </section>
  );
}
