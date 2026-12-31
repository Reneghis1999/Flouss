"use client";

import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string> {
  value: T;
  /** `dot` : classe de couleur d'un point placé devant le libellé. */
  options: readonly { value: T; label: string; dot?: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}

/** Choix exclusif entre quelques options courtes. */
export function Segmented<T extends string>({ value, options, onChange, label, className }: SegmentedProps<T>) {
  const id = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("grid auto-cols-fr grid-flow-col rounded-full bg-secondary p-1", className)}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "focus-ring relative h-10 rounded-full px-0.5 font-medium whitespace-nowrap transition-colors",
              // Cinq choix sur une ligne : un peu plus petits, pour ne pas se toucher.
              options.length > 4 ? "text-[clamp(0.6875rem,3.3vw,0.9375rem)]" : "text-[clamp(0.75rem,3.85vw,0.9375rem)]",
              selected ? "text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {selected && (
              <motion.span
                layoutId={id}
                aria-hidden
                className="absolute inset-0 rounded-full bg-foreground"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative inline-flex items-center gap-1.5">
              {option.dot && <span aria-hidden className={cn("size-2 rounded-full", option.dot)} />}
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
