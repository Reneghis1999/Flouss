"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { useAppData } from "@/hooks/use-app-data";

/** Montant qui défile jusqu'à sa nouvelle valeur quand une dépense s'ajoute. */
export function AnimatedAmount({ value, className }: { value: number; className?: string }) {
  const { money } = useAppData();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const { format } = money;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (reduced || shown.current === value) {
      shown.current = value;
      element.textContent = format(value);
      return;
    }
    const controls = animate(shown.current, value, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        shown.current = latest;
        element.textContent = format(Math.round(latest));
      },
      onComplete: () => {
        shown.current = value;
        element.textContent = format(value);
      },
    });
    return () => controls.stop();
  }, [value, format, reduced]);

  return (
    <span className={className}>
      <span className="sr-only">{format(value)}</span>
      <span ref={ref} aria-hidden suppressHydrationWarning>
        {format(value)}
      </span>
    </span>
  );
}
