"use client";

import { AnimatedAmount } from "@/components/common/animated-amount";
import { FitAmount } from "@/components/common/fit-amount";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import type { FlowOverview } from "@/services/finance";
import { formatInteger } from "@/utils/text";
import { SpentRing } from "./spent-ring";
import { PREVIOUS } from "./variation-text";

/** Les neuf chiffres d'une période : le solde, puis revenus et dépenses face à face. */
export function FlowSummary({ flows }: { flows: FlowOverview }) {
  const { money, incomes } = useAppData();
  const { income, expense, balance, comparison, partial, period } = flows;
  const rows = [
    ["Total revenus", money.signed(income), "Total dépenses", money.signed(-expense)],
    ["Nombre de revenus", formatInteger(flows.incomes.count), "Nombre de dépenses", formatInteger(flows.expenses.count)],
    [
      "Revenu moyen",
      flows.incomes.count ? money.format(flows.incomes.average) : "Aucun",
      "Dépense moyenne",
      flows.expenses.count ? money.format(flows.expenses.average) : "Aucune",
    ],
    [
      "Plus gros revenu",
      flows.incomes.largest ? money.format(flows.incomes.largest.amount) : "Aucun",
      "Plus grosse dépense",
      flows.expenses.largest ? money.format(flows.expenses.largest.amount) : "Aucune",
    ],
  ];
  const hasPrevious = comparison.income.previous > 0 || comparison.expense.previous > 0;

  return (
    <section aria-labelledby="solde-net" className="rounded-2xl border bg-card px-5 py-6 sm:p-7">
      <div className="@container flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center text-sm text-muted-foreground">
            <h2 id="solde-net" className="font-medium">
              Solde net (théorique)
            </h2>
            <HideAmountsButton />
          </div>
          <AnimatedAmount value={balance} signed fit="2.75rem" className="leading-tight font-bold tracking-tight" />
          <p className="mt-1 text-sm text-muted-foreground">
            {incomes.length === 0
              ? "Sans revenu noté, ce solde ne compte que tes dépenses."
              : hasPrevious
                ? `${PREVIOUS[period.kind].name}${partial ? ", au même stade" : ""}\u00a0: ${money.signed(comparison.balance.previous)}`
                : "Revenus notés moins dépenses notées sur la période."}
          </p>
        </div>
        <SpentRing income={income} expense={expense} />
      </div>
      {incomes.length === 0 && <AddIncomeButton className="mt-4 w-full sm:w-auto" />}

      <dl className="mt-6 grid grid-cols-2 gap-x-4">
        {rows.flatMap(([incomeLabel, incomeValue, expenseLabel, expenseValue], row) =>
          [
            { label: incomeLabel, value: incomeValue, dot: "bg-income" },
            { label: expenseLabel, value: expenseValue, dot: "bg-primary" },
          ].map(({ label, value, dot }) => (
            <div key={label} className="flex min-w-0 flex-col justify-between border-t py-4">
              <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                {row === 0 && <span aria-hidden className={cn("size-2 shrink-0 rounded-full", dot)} />}
                {label}
              </dt>
              <dd className={cn("mt-0.5", row === 0 ? "font-bold" : "font-semibold")}>
                <FitAmount text={value} max={row === 0 ? "1.25rem" : "1.0625rem"} />
              </dd>
            </div>
          )),
        )}
      </dl>
    </section>
  );
}
