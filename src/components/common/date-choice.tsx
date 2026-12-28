"use client";

import { CalendarDays } from "lucide-react";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import type { ISODate } from "@/types";
import { addDays, formatDayShort } from "@/utils/dates";
import { Chip } from "./chip";

/** Aujourd'hui, hier, ou une date passée choisie dans le calendrier du téléphone. */
export function DateChoice({ value, onChange }: { value: ISODate; onChange: (date: ISODate) => void }) {
  const { today } = useAppData();
  const yesterday = addDays(today, -1);
  const other = value !== today && value !== yesterday;
  return (
    <div className="flex gap-2">
      <Chip selected={value === today} onClick={() => onChange(today)}>
        Aujourd&apos;hui
      </Chip>
      <Chip selected={value === yesterday} onClick={() => onChange(yesterday)}>
        Hier
      </Chip>
      {/* Le champ natif couvre la pastille : chaque téléphone ouvre son propre calendrier. */}
      <span
        className={cn(
          "relative inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[0.9375rem] font-medium whitespace-nowrap focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
          other ? "bg-foreground text-background" : "bg-secondary",
        )}
      >
        <CalendarDays className="size-4" aria-hidden />
        {other && value ? formatDayShort(value) : "Autre"}
        <input
          type="date"
          aria-label="Choisir une autre date"
          value={value}
          max={today}
          onChange={(event) => event.target.value && onChange(event.target.value)}
          onClick={(event) => {
            try {
              event.currentTarget.showPicker?.();
            } catch {
              // Certains navigateurs l'ouvrent déjà d'eux-mêmes.
            }
          }}
          className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
        />
      </span>
    </div>
  );
}
