"use client";

import { useEffect, useRef } from "react";
import { DATE_PRESETS, DATE_PRESET_LABELS, type DatePreset, type DateRange } from "@/services/finance";
import { formatRange } from "@/utils/dates";
import { Chip } from "./chip";

/** Périodes rapides, à faire défiler du pouce sur téléphone. */
export function DatePresets({
  value,
  custom,
  onSelect,
}: {
  value: DatePreset;
  custom: DateRange | null;
  onSelect: (preset: DatePreset) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // La période en cours doit se voir dès l'ouverture, même placée au bout de la rangée.
  useEffect(() => {
    const row = ref.current;
    const chip = row?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!row || !chip || row.scrollWidth <= row.clientWidth) return;
    row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  }, []);

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Période"
      className="scrollbar-none relative -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0"
    >
      {DATE_PRESETS.map((preset) => (
        <Chip key={preset} selected={value === preset} onClick={() => onSelect(preset)}>
          {preset === "custom" && value === "custom" && custom ? formatRange(custom.start, custom.end) : DATE_PRESET_LABELS[preset]}
        </Chip>
      ))}
    </div>
  );
}
