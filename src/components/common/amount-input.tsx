"use client";

import { useLayoutEffect, useRef, type ComponentProps, type Ref } from "react";
import { cn } from "@/lib/utils";
import { parseAmount } from "@/utils/money";
import { formatInteger } from "@/utils/text";

type AmountInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "ref"> & {
  value: number | null;
  onValueChange: (value: number | null) => void;
  ref?: Ref<HTMLInputElement>;
};

/** Saisie d'un montant entier : clavier numérique, milliers séparés pendant la frappe. */
export function AmountInput({ value, onValueChange, className, ref, ...props }: AmountInputProps) {
  const input = useRef<HTMLInputElement | null>(null);
  /** Nombre de chiffres à droite du curseur, pour le replacer après la mise en forme. */
  const digitsAfterCaret = useRef<number | null>(null);
  const text = value === null ? "" : formatInteger(value);

  useLayoutEffect(() => {
    const element = input.current;
    const target = digitsAfterCaret.current;
    digitsAfterCaret.current = null;
    if (!element || target === null || document.activeElement !== element) return;
    let position = element.value.length;
    for (let seen = 0; position > 0 && seen < target; position--) {
      if (/\d/.test(element.value[position - 1])) seen++;
    }
    element.setSelectionRange(position, position);
  }, [text]);

  return (
    <input
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="0"
      {...props}
      ref={(element) => {
        input.current = element;
        if (typeof ref === "function") ref(element);
        else if (ref) ref.current = element;
      }}
      value={text}
      onChange={(event) => {
        const { value: raw, selectionStart } = event.target;
        digitsAfterCaret.current = raw.slice(selectionStart ?? raw.length).replace(/\D/g, "").length;
        onValueChange(parseAmount(raw));
      }}
      className={cn("tabular-nums", className)}
    />
  );
}
