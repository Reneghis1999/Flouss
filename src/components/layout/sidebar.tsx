"use client";

import { Plus, Smartphone, WifiOff } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { OverBudgetBadge } from "@/features/budgets/over-budget-badge";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { useAppDataState } from "@/hooks/use-app-data";
import { useOnline } from "@/hooks/use-online";
import { APP_SLOGAN } from "@/lib/app";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { BUDGETS, SIDEBAR_ITEMS } from "./nav-items";

export function Sidebar() {
  const pathname = usePathname();
  const { openNew } = useTransactionSheet();
  const online = useOnline();
  const ready = useAppDataState().status === "ready";

  return (
    <aside aria-label="FLOUSS" className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-background px-4 py-6 lg:flex">
      <Link href="/" className="focus-ring rounded-lg px-2">
        <Logo />
        <span className="mt-1.5 block text-sm text-muted-foreground">{APP_SLOGAN}</span>
      </Link>

      <button
        type="button"
        onClick={() => openNew()}
        className="focus-ring mt-7 flex h-13 items-center gap-2.5 rounded-full bg-primary px-5 font-display text-xl font-bold text-white transition-colors hover:bg-primary-strong active:scale-[0.98]"
      >
        <Plus className="size-5" aria-hidden strokeWidth={2.6} />
        Dépense
        <kbd className="ml-auto rounded-md bg-black/20 px-1.5 py-0.5 font-sans text-xs font-medium">N</kbd>
      </button>
      <button
        type="button"
        onClick={() => openNew({ type: "income" })}
        className="focus-ring mt-2 flex h-11 items-center gap-2.5 rounded-full border border-input px-5 font-semibold transition-colors hover:bg-accent active:scale-[0.98]"
      >
        <Plus className="size-5 text-income-text" aria-hidden strokeWidth={2.6} />
        Revenu
        <kbd className="ml-auto rounded-md bg-muted px-1.5 py-0.5 font-sans text-xs font-medium">R</kbd>
      </button>

      <nav aria-label="Navigation principale" className="mt-6">
        <ul className="space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "focus-ring flex h-11 items-center gap-3 rounded-lg px-3 text-[0.9375rem] font-medium transition-colors",
                    active ? "bg-secondary font-semibold text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <NavIcon item={item} className="size-5" />
                  {item.label}
                  <span className="ml-auto flex items-center gap-2">
                    {item === BUDGETS && ready && <OverBudgetBadge />}
                    {active && <span aria-hidden className="size-2 rounded-full bg-primary" />}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <p className="mt-auto flex items-start gap-2.5 border-t px-2 pt-4 text-sm text-muted-foreground">
        {online ? (
          <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        ) : (
          <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />
        )}
        {online
          ? "Tes données restent sur cet appareil. Pas de synchronisation."
          : "Hors connexion. Tu peux continuer à noter tes revenus et tes dépenses."}
      </p>
    </aside>
  );
}
