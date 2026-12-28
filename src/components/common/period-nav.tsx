"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

const arrow =
  "focus-ring grid size-11 place-items-center rounded-full transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-30";

export function PeriodNav({
  label,
  onPrevious,
  onNext,
  nextDisabled,
}: {
  label: string;
  onPrevious: () => void;
  onNext: () => void;
  nextDisabled: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" onClick={onPrevious} aria-label="Période précédente" className={arrow}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <h2 aria-live="polite" className="text-center text-lg font-semibold tracking-tight">
        {label}
      </h2>
      <button type="button" onClick={onNext} disabled={nextDisabled} aria-label="Période suivante" className={arrow}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
