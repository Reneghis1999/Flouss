"use client";

import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppData } from "@/hooks/use-app-data";
import type { DateRange } from "@/services/finance";

/** Période libre, « du … au … ». */
export function DateRangeFields({ value, onChange }: { value: DateRange | null; onChange: (range: DateRange) => void }) {
  const { today } = useAppData();
  const id = useId();
  const change = (key: "start" | "end", date: string) => {
    if (!date) return;
    const next = { start: value?.start ?? date, end: value?.end ?? today, [key]: date };
    // Une période saisie à l'envers est remise dans l'ordre plutôt que refusée.
    onChange(next.start <= next.end ? next : { start: next.end, end: next.start });
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      {(["start", "end"] as const).map((key) => (
        <div key={key} className="min-w-0 space-y-1.5">
          <Label htmlFor={`${id}-${key}`}>{key === "start" ? "Du" : "Au"}</Label>
          <Input id={`${id}-${key}`} type="date" value={value?.[key] ?? ""} onChange={(event) => change(key, event.target.value)} />
        </div>
      ))}
    </div>
  );
}
