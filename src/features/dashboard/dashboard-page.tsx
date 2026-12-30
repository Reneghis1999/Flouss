"use client";

import { Plus, Search, Settings } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { DataReady } from "@/components/common/data-ready";
import { EmptyState } from "@/components/common/empty-state";
import { SeeAll } from "@/components/common/panel";
import { headerButton } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddIncomeButton } from "@/features/transactions/add-income-button";
import { TransactionRow } from "@/features/transactions/transaction-row";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppData, useAppDataState } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-today";
import { APP_NAME } from "@/lib/app";
import { cn } from "@/lib/utils";
import { buildDashboard, getPeriod } from "@/services/finance";
import { formatWeekday } from "@/utils/dates";
import { Accounts, type HomePeriod } from "./accounts";
import { Notices } from "./notices";
import { PurposeCards } from "./purpose-cards";
import { Shortcuts } from "./shortcuts";

/** Sur téléphone, l'accueil tient sur un écran. La barre latérale laisse plus de place à l'ordinateur. */
const LATEST_ON_MOBILE = 3;

function Header() {
  const today = useToday();
  const state = useAppDataState();
  const greeting = state.status === "ready" ? (state.data.transactions.length ? "Bon retour !" : "Bienvenue !") : "";
  return (
    <header className="mb-2 flex min-h-11 items-center justify-between gap-3 lg:mb-7">
      <div className="flex items-center gap-3">
        <LogoMark className="lg:hidden" />
        <div>
          <h1 className="font-display text-2xl leading-none font-bold lg:text-[2.5rem] lg:tracking-tight">
            <span className="lg:hidden">{APP_NAME}</span>
            <span className="hidden lg:inline">Accueil</span>
          </h1>
          <p className="mt-0.5 min-h-5 text-sm text-muted-foreground lg:mt-1.5 lg:min-h-6 lg:text-base">
            <span className="lg:hidden">{greeting}</span>
            <span className="hidden lg:inline">{today && formatWeekday(today)}</span>
          </p>
        </div>
      </div>
      <div className="-mr-2 flex items-center lg:hidden">
        <Link href="/historique#recherche" aria-label="Rechercher une transaction" className={cn(headerButton, "text-foreground")}>
          <Search className="size-5" aria-hidden />
        </Link>
        <Link href="/parametres" aria-label="Paramètres" className={cn(headerButton, "text-foreground")}>
          <Settings className="size-5" aria-hidden />
        </Link>
      </div>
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
        <PurposeCards />
      </div>
    );
  }

  return (
    <div className="space-y-5 lg:space-y-10">
      <div className="space-y-2">
        <Accounts flows={flows} kind={kind} onKindChange={setKind} />
        <Shortcuts className="lg:hidden" />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
        <section aria-labelledby="dernieres" className="lg:pr-4">
          <header className="flex items-center justify-between">
            <h2 id="dernieres" className="section-title">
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
        <div className="space-y-5">
          <Notices />
          <PurposeCards />
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10">
      <Header />
      <DataReady
        fallback={
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-6">
            <Skeleton className="h-64 rounded-[1.75rem]" />
            <Skeleton className="h-64 rounded-[1.75rem]" />
          </div>
        }
      >
        <Dashboard />
      </DataReady>
    </div>
  );
}
