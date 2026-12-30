"use client";

import { AnimatedAmount } from "@/components/common/animated-amount";
import { Coins } from "@/components/common/coins";
import { FitAmount } from "@/components/common/fit-amount";
import { Hero, HeroFigures } from "@/components/common/hero";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import type { FlowOverview } from "@/services/finance";
import { formatShare } from "@/utils/money";
import { formatInteger } from "@/utils/text";
import { PREVIOUS } from "./variation-text";

const Dot = ({ className }: { className: string }) => <span aria-hidden className={cn("size-2 shrink-0 rounded-full", className)} />;

/** Les neuf chiffres d'une période : le solde et ses deux totaux à l'encre, puis revenus et dépenses face à face. */
export function FlowSummary({ flows }: { flows: FlowOverview }) {
  const { money, incomes } = useAppData();
  const { income, expense, balance, comparison, partial, period } = flows;
  const share = income ? expense / income : null;
  const hasPrevious = comparison.income.previous > 0 || comparison.expense.previous > 0;
  const rows = [
    ["Nombre", formatInteger(flows.incomes.count), formatInteger(flows.expenses.count)],
    [
      "Moyenne",
      flows.incomes.count ? money.format(flows.incomes.average) : "Aucune",
      flows.expenses.count ? money.format(flows.expenses.average) : "Aucune",
    ],
    [
      "Plus gros montant",
      flows.incomes.largest ? money.format(flows.incomes.largest.amount) : "Aucun",
      flows.expenses.largest ? money.format(flows.expenses.largest.amount) : "Aucun",
    ],
  ];

  return (
    <div className="space-y-4">
      <Hero aria-labelledby="solde-net">
        <div className="flex items-center text-[0.9375rem] text-muted-foreground">
          <h2 id="solde-net" className="font-medium">
            Solde net (théorique)
          </h2>
          <HideAmountsButton />
        </div>
        <AnimatedAmount value={balance} signed fit="3.25rem" className="mt-1 leading-none font-bold tracking-tight" />
        <p className="mt-2 text-sm text-muted-foreground">
          {incomes.length === 0
            ? "Sans revenu noté, ce solde ne compte que tes dépenses."
            : hasPrevious
              ? `${PREVIOUS[period.kind].name}${partial ? ", au même stade" : ""}\u00a0: ${money.signed(comparison.balance.previous)}`
              : "Revenus notés moins dépenses notées sur la période."}
        </p>
        {share !== null && (
          <>
            <Coins ratio={share} className="mt-5" />
            <p className="mt-2 text-[0.8125rem] text-muted-foreground">
              {share >= 10 ? "Plus de 999\u00a0%" : formatShare(share)} de tes revenus dépensés
            </p>
          </>
        )}
        {incomes.length === 0 && <AddIncomeButton className="mt-4 w-full sm:w-auto" />}
        <HeroFigures>
          {[
            { label: "Total revenus", value: income, dot: "bg-chart-income" },
            { label: "Total dépenses", value: -expense, dot: "bg-primary" },
          ].map(({ label, value, dot }) => (
            <div key={label} className="min-w-0">
              <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Dot className={dot} />
                {label}
              </dt>
              <dd className="mt-0.5 font-bold">
                <AnimatedAmount value={value} signed fit="1.25rem" />
              </dd>
            </div>
          ))}
        </HeroFigures>
      </Hero>

      <table className="w-full table-fixed text-left">
        <caption className="sr-only">Revenus et dépenses de la période, face à face</caption>
        <thead>
          <tr className="text-sm text-muted-foreground">
            <th scope="col" className="w-[30%] pb-2">
              <span className="sr-only">Mesure</span>
            </th>
            {[
              ["Revenus", "bg-income"],
              ["Dépenses", "bg-primary"],
            ].map(([label, dot]) => (
              <th key={label} scope="col" className="pb-2 pl-3 font-medium">
                <span className="flex items-center gap-1.5">
                  <Dot className={dot} />
                  {label}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, ...values]) => (
            <tr key={label} className="border-t">
              <th scope="row" className="py-3 text-sm leading-tight font-normal text-muted-foreground">
                {label}
              </th>
              {values.map((value, column) => (
                <td key={column} className="py-3 pl-3 font-semibold">
                  <FitAmount text={value} max="1.0625rem" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
