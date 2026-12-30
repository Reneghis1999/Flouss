"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTransactionSheet } from "@/features/transactions/transaction-sheet";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { ANALYTICS, HISTORY, HOME, INCOME, type NavItem } from "./nav-items";

function Tab({ item }: { item: NavItem }) {
  const active = usePathname() === item.href;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring relative flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-xs transition-colors",
        active ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
      )}
    >
      {/* La pièce de la marque se pose sur l'onglet ouvert. */}
      <span
        aria-hidden
        className={cn("absolute top-1 size-1.5 rounded-full bg-primary transition-[scale] duration-200", active ? "scale-100" : "scale-0")}
      />
      <NavIcon item={item} className="size-[1.4rem]" />
      {item.label}
    </Link>
  );
}

export function BottomNav() {
  const { openNew } = useTransactionSheet();
  // Sur la page « Ajouter », le bouton rouge est celui du formulaire : un seul appel à l'action par écran.
  const adding = usePathname().startsWith("/ajouter");
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-center px-2">
        <li><Tab item={HOME} /></li>
        <li><Tab item={HISTORY} /></li>
        <li className="flex justify-center">
          <button
            type="button"
            onClick={() => openNew()}
            aria-label="Ajouter une dépense ou un revenu"
            className={cn(
              "focus-ring grid size-13 place-items-center rounded-full transition-[scale] active:scale-90",
              adding ? "bg-secondary text-foreground" : "bg-primary text-white",
            )}
          >
            <Plus className="size-6.5" strokeWidth={2.6} aria-hidden />
          </button>
        </li>
        <li><Tab item={INCOME} /></li>
        <li><Tab item={ANALYTICS} /></li>
      </ul>
    </nav>
  );
}
