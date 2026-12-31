"use client";

import { useEffect, useId } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { DataReady } from "@/components/common/data-ready";
import { Page } from "@/components/layout/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { filterRange, getPeriod, sumAmounts } from "@/services/finance";
import type { TransactionType } from "@/types";
import { plural } from "@/utils/text";
import { TransactionActions } from "./transaction-actions";
import { TransactionFields } from "./transaction-fields";
import { TypeSwitch } from "./type-switch";
import { useTransactionForm } from "./use-transaction-form";

/** Ce qui est déjà noté, pour éviter les doublons : aujourd'hui pour une dépense, ce mois pour un revenu. */
function Already({ type }: { type: TransactionType }) {
  const { expenses, incomes, today } = useAppData();
  const income = type === "income";
  const noted = income
    ? filterRange(incomes, getPeriod("month", today))
    : filterRange(expenses, { start: today, end: today });
  return (
    <p className="my-5 text-muted-foreground">
      {income ? "Reçu ce mois-ci" : "Aujourd'hui"} :{" "}
      <AnimatedAmount key={type} value={sumAmounts(noted)} className="font-semibold text-foreground" />
      {noted.length > 0 && `, ${plural(noted.length, income ? "revenu" : "dépense")}`}
    </p>
  );
}

function AddForm({ type }: { type: TransactionType }) {
  const formId = useId();
  const form = useTransactionForm({ defaults: { type } });
  const { amountId } = form;

  // Ouverte depuis le raccourci de l'icône : on peut taper tout de suite.
  useEffect(() => document.getElementById(amountId)?.focus(), [amountId]);

  return (
    <div className="mx-auto max-w-lg">
      <TypeSwitch value={form.type} onChange={form.setType} />
      <Already type={form.type} />
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.submit("another");
        }}
      >
        <TransactionFields form={form} />
      </form>
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 mt-6 bg-background/95 px-4 py-3 backdrop-blur-sm lg:bottom-0 lg:mx-0 lg:px-0">
        <TransactionActions form={form} formId={formId} />
      </div>
    </div>
  );
}

export function AddPage({ type }: { type: TransactionType }) {
  return (
    <Page assistant={false} title="Ajouter" className="max-w-xl">
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-12 rounded-full" />
            <Skeleton className="h-16" />
            <Skeleton className="h-24" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <AddForm type={type} />
      </DataReady>
    </Page>
  );
}
