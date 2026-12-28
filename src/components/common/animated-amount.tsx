"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { useAppData } from "@/hooks/use-app-data";
import { FitAmount } from "./fit-amount";

/** Montant qui défile jusqu'à sa nouvelle valeur quand une transaction s'ajoute. */
export function AnimatedAmount({
  value,
  className,
  fit,
  signed = false,
}: {
  value: number;
  className?: string;
  /** Taille maximale : le montant occupe alors sa propre ligne et rétrécit s'il est trop long. */
  fit?: string;
  /** Affiche le signe : pour un solde, qui peut être négatif. */
  signed?: boolean;
}) {
  const { money } = useAppData();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const format = signed ? money.signed : money.format;

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (reduced || shown.current === value) {
      shown.current = value;
      element.textContent = format(value);
      return;
    }
    const controls = animate(shown.current, value, {
      duration: 0.4,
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

  const content = (
    <>
      <span className="sr-only">{format(value)}</span>
      <span ref={ref} aria-hidden suppressHydrationWarning>
        {format(value)}
      </span>
    </>
  );
  return fit ? (
    <FitAmount text={format(value)} max={fit} className={className}>
      {content}
    </FitAmount>
  ) : (
    <span className={className}>{content}</span>
  );
}
