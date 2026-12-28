"use client";

import { useEffect, useId } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { DataReady } from "@/components/common/data-ready";
import { Page } from "@/components/layout/page";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { filterRange, sumAmounts } from "@/services/finance";
import { plural } from "@/utils/text";
import { ExpenseActions } from "./expense-actions";
import { ExpenseFields } from "./expense-fields";
import { useExpenseForm } from "./use-expense-form";

function AddForm() {
  const { expenses, today } = useAppData();
  const formId = useId();
  const form = useExpenseForm({});
  const { amountId } = form;
  const todayExpenses = filterRange(expenses, { start: today, end: today });

  // Ouverte depuis le raccourci de l'icône : on peut taper tout de suite.
  useEffect(() => document.getElementById(amountId)?.focus(), [amountId]);

  return (
    <div className="mx-auto max-w-lg">
      <p className="mb-5 text-muted-foreground">
        Aujourd&apos;hui :{" "}
        <AnimatedAmount value={sumAmounts(todayExpenses)} className="font-semibold text-foreground" />
        {todayExpenses.length > 0 && `, ${plural(todayExpenses.length, "dépense")}`}
      </p>
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.submit("another");
        }}
      >
        <ExpenseFields form={form} />
      </form>
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 mt-6 bg-background/95 px-4 py-3 backdrop-blur-sm lg:bottom-0 lg:mx-0 lg:px-0">
        <ExpenseActions form={form} formId={formId} single />
      </div>
    </div>
  );
}

export function AddPage() {
  return (
    <Page title="Ajouter une dépense" className="max-w-xl">
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-16" />
            <Skeleton className="h-24" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <AddForm />
      </DataReady>
    </Page>
  );
}
