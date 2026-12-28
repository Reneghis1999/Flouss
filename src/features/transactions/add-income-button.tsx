"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTransactionSheet } from "./transaction-sheet";

/** L'entrée d'argent, partout où elle compte. */
export function AddIncomeButton({ className }: { className?: string }) {
  const { openNew } = useTransactionSheet();
  return (
    <Button variant="income" size="lg" onClick={() => openNew({ type: "income" })} className={cn("font-semibold", className)}>
      <Plus aria-hidden strokeWidth={2.6} />
      Ajouter un revenu
    </Button>
  );
}
