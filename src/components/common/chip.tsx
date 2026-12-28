import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Bouton-pastille à deux états. 44 px de haut : une cible confortable au pouce. */
export function Chip({ selected, className, ...props }: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "focus-ring inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[0.9375rem] font-medium whitespace-nowrap transition-colors active:scale-[0.97]",
        selected ? "bg-foreground text-background" : "bg-secondary text-foreground hover:bg-accent",
        className,
      )}
      {...props}
    />
  );
}
