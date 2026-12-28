"use client";

import { Segmented } from "@/components/common/segmented";
import type { TransactionType } from "@/types";

const OPTIONS = [
  { value: "expense", label: "Dépense", dot: "bg-primary" },
  { value: "income", label: "Revenu", dot: "bg-income" },
] as const;

/** Dépense ou revenu : le seul choix qui change le sens de l'opération, donc toujours en haut. */
export function TypeSwitch({
  value,
  onChange,
  className,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
  className?: string;
}) {
  return <Segmented label="Type d'opération" value={value} options={OPTIONS} onChange={onChange} className={className} />;
}
