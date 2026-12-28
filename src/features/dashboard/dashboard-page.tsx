"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { DataReady } from "@/components/common/data-ready";
import { EmptyState } from "@/components/common/empty-state";
import { SeeAll } from "@/components/common/panel";
import { SettingsLink } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-today";
import { APP_NAME } from "@/lib/app";
import { cn } from "@/lib/utils";
import { buildDashboard, getPeriod } from "@/services/finance";
import { formatWeekday } from "@/utils/dates";
import { BalanceCard, type HomePeriod } from "./balance-card";
import { Notices } from "./notices";
import { Shortcuts } from "./shortcuts";

/** Sur téléphone, l'accueil tient sur un écran. La barre latérale laisse plus de place à l'ordinateur. */
const LATEST_ON_MOBILE = 3;

function Header() {
  const today = useToday();
  return (
    <header className="mb-3 flex min-h-11 items-center justify-between gap-3 lg:mb-7">
      <div className="flex items-center gap-3">
        <LogoMark className="lg:hidden" />
        <div>
          <h1 className="text-xl font-bold tracking-tight lg:text-3xl">
            <span className="lg:hidden">{APP_NAME}</span>
            <span className="hidden lg:inline">Accueil</span>
          </h1>
          <p className="min-h-5 text-sm text-muted-foreground lg:min-h-6 lg:text-base">{today && formatWeekday(today)}</p>
        </div>
      </div>
      <SettingsLink />
    </header>
  );
}

function Dashboard() {
  const { transactions, incomes, expenses, today } = useAppData();
  const { openNew } = useTransactionSheet();
  const [kind, setKind] = useState<HomePeriod>("month");
  const { flows, latest } = useMemo(
    () => buildDashboard({ incomes, expenses }, getPeriod(kind, today), today),
    [incomes, expenses, kind, today],
  );

  if (!transactions.length) {
    return (
      <div className="space-y-6">
        <EmptyState
          title="Note ta première dépense"
          action={
            <div className="flex flex-col gap-2.5">
              <Button variant="brand" size="xl" onClick={() => openNew()}>
                <Plus aria-hidden strokeWidth={2.6} />
                Ajouter une dépense
              </Button>
              <AddIncomeButton className="h-14" />
            </div>
          }
        >
          Un café, un zem, une recharge : même 100 francs comptent. Il suffit d&apos;un montant.
        </EmptyState>
        <Notices />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start lg:gap-10">
      <div className="space-y-5">
        <BalanceCard flows={flows} kind={kind} onKindChange={setKind} />
        <Shortcuts className="lg:hidden" />
      </div>
      <div className="space-y-5">
        <section aria-labelledby="dernieres">
          <header className="flex items-center justify-between">
            <h2 id="dernieres" className="text-[1.0625rem] font-bold tracking-tight">
              Dernières transactions
            </h2>
            <SeeAll href="/historique" />
          </header>
          <ul className="-mx-2">
            {latest.map((transaction, index) => (
              <li key={transaction.id} className={cn(index >= LATEST_ON_MOBILE && "max-lg:hidden")}>
                <TransactionRow transaction={transaction} compact />
              </li>
            ))}
          </ul>
        </section>
        <Notices />
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10">
      <Header />
      <DataReady
        fallback={
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-10">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-64 rounded-2xl" />
          </div>
        }
      >
        <Dashboard />
      </DataReady>
    </div>
  );
}
