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
import { OverBudgetBadge } from "@/features/budgets/over-budget-badge";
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
import { AssistantCard } from "./assistant-card";
import { Notices } from "./notices";
import { PurposeCards } from "./purpose-cards";
import { Shortcuts } from "./shortcuts";

/** Sur téléphone, l'accueil reste court. La barre latérale laisse plus de place à l'ordinateur. */
const LATEST_ON_MOBILE = 3;

/** Grandes courbes claires derrière le solde, fondues dans le blanc. */
function Backdrop() {
  return (
    <svg
      viewBox="0 0 390 340"
      preserveAspectRatio="xMidYMin slice"
      className="absolute inset-x-0 top-0 -z-10 h-85 w-full fill-tint [mask-image:linear-gradient(#000_35%,transparent)] lg:hidden"
      aria-hidden
    >
      <circle cx="60" cy="-70" r="250" opacity="0.55" />
      <circle cx="350" cy="-30" r="210" opacity="0.6" />
      <circle cx="210" cy="-190" r="300" opacity="0.7" />
    </svg>
  );
}

function Header() {
  const today = useToday();
  const state = useAppDataState();
  const greeting = state.status === "ready" ? (state.data.transactions.length ? "Bon retour !" : "Bienvenue !") : "";
  return (
    <header className="mb-5 flex min-h-11 items-center justify-between gap-3 lg:mb-7">
      <div className="flex items-center gap-3">
        <LogoMark className="lg:hidden" />
        <div>
          <h1 className="text-xl leading-tight font-bold tracking-tight lg:text-3xl">
            <span className="lg:hidden">{APP_NAME}</span>
            <span className="hidden lg:inline">Accueil</span>
          </h1>
          <p className="min-h-5 text-sm text-muted-foreground lg:min-h-6 lg:text-base">
            <span className="lg:hidden">{greeting}</span>
            <span className="hidden lg:inline">{today && formatWeekday(today)}</span>
          </p>
        </div>
      </div>
      <div className="-mr-2 flex items-center lg:hidden">
        <Link href="/historique#recherche" aria-label="Rechercher une transaction" className={cn(headerButton, "text-foreground")}>
          <Search className="size-5" aria-hidden />
        </Link>
        <Link href="/parametres" className={cn(headerButton, "relative text-foreground")}>
          <Settings className="size-5" aria-hidden />
          <span className="sr-only">Paramètres</span>
          {/* Les budgets s'ouvrent depuis les paramètres : un dépassement se voit toujours d'ici. */}
          {state.status === "ready" && <OverBudgetBadge className="absolute top-0 right-0 ring-2 ring-background" />}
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
      <div className="space-y-8">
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
        <AssistantCard />
        <Notices />
        <PurposeCards />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start lg:gap-10">
      <div className="space-y-7">
        <Accounts flows={flows} kind={kind} onKindChange={setKind} />
        <Shortcuts className="lg:hidden" />
        <AssistantCard />
      </div>
      <div className="space-y-8">
        <section aria-labelledby="dernieres">
          <header className="mb-2 flex items-center justify-between">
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
        <PurposeCards />
      </div>
    </div>
  );
}

export function DashboardPage() {
  return (
    <div className="relative isolate">
      <Backdrop />
      <div className="mx-auto w-full max-w-6xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10">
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
    </div>
  );
}
