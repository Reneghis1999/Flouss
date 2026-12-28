"use client";

import { ArrowUp, Square } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

const MAX_LENGTH = 1_000;

export function Composer({
  disabled,
  busy,
  placeholder,
  onSend,
  onStop,
}: {
  disabled: boolean;
  busy: boolean;
  placeholder: string;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const canSend = Boolean(text.trim()) && !disabled && !busy;

  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText("");
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className={cn(
        "flex items-end gap-2 rounded-[1.75rem] bg-secondary p-1.5 pl-5 transition-shadow focus-within:ring-2 focus-within:ring-ring",
        disabled && "opacity-60",
      )}
    >
      <label htmlFor="question" className="sr-only">
        Ta question
      </label>
      <textarea
        ref={field}
        id="question"
        rows={1}
        value={text}
        maxLength={MAX_LENGTH}
        disabled={disabled}
        placeholder={placeholder}
        enterKeyHint="send"
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          // Pendant la composition d'un accent, Entrée valide le caractère, pas la question.
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          event.preventDefault();
          submit();
        }}
        className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none bg-transparent py-2.5 leading-6 outline-none placeholder:text-muted-foreground"
      />
      {busy ? (
        <button
          type="button"
          onClick={onStop}
          aria-label="Arrêter la réponse"
          className="focus-ring grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background"
        >
          <Square className="size-4 fill-current" aria-hidden />
        </button>
      ) : (
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Envoyer la question"
          className="focus-ring grid size-11 shrink-0 place-items-center rounded-full bg-primary text-white transition-[background-color,scale] hover:bg-primary-strong active:scale-90 disabled:bg-input disabled:text-muted-foreground"
        >
          <ArrowUp className="size-5" strokeWidth={2.6} aria-hidden />
        </button>
      )}
    </form>
  );
}
