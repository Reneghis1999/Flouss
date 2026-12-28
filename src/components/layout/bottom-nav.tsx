"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useExpenseSheet } from "@/features/expenses/expense-sheet";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";
import { ANALYTICS, ASSISTANT, HISTORY, HOME, type NavItem } from "./nav-items";

function Tab({ item }: { item: NavItem }) {
  const active = usePathname() === item.href;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-ring relative flex h-16 flex-col items-center justify-center gap-1 rounded-xl text-[0.6875rem] font-medium transition-colors",
        active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <NavIcon item={item} className="size-[1.4rem]" />
      {item === ASSISTANT ? "Assistant" : item.label}
      <span
        aria-hidden
        className={cn("absolute top-1.5 size-1.5 rounded-full bg-primary transition-transform", active ? "scale-100" : "scale-0")}
      />
    </Link>
  );
}

export function BottomNav() {
  const { openNew } = useExpenseSheet();
  // Sur la page « Ajouter », le bouton rouge est celui du formulaire : un seul appel à l'action par écran.
  const adding = usePathname() === "/ajouter";
  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-center px-2">
        <li><Tab item={HOME} /></li>
        <li><Tab item={HISTORY} /></li>
        <li className="flex justify-center">
          <button
            type="button"
            onClick={() => openNew()}
            aria-label="Ajouter une dépense"
            className={cn(
              "focus-ring grid place-items-center rounded-full transition-transform active:scale-90",
              adding
                ? "size-12 bg-foreground text-background"
                : "-mt-7 size-16 bg-primary text-white shadow-[0_8px_20px_-6px_rgb(230_57_70/0.6)] ring-4 ring-background",
            )}
          >
            <Plus className="size-7" strokeWidth={2.6} aria-hidden />
          </button>
        </li>
        <li><Tab item={ANALYTICS} /></li>
        <li><Tab item={ASSISTANT} /></li>
      </ul>
    </nav>
  );
}
