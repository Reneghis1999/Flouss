"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useRef, type PointerEvent, type ReactNode } from "react";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { cn } from "@/lib/utils";

interface SheetPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Affiché à la place du titre, qui reste annoncé par les lecteurs d'écran. */
  heading?: ReactNode;
  description?: string;
  /** Zone toujours visible en bas, au-dessus du clavier. */
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
  onOpenAutoFocus?: (event: Event) => void;
}

/** Panneau du bas sur téléphone (à glisser pour fermer), fenêtre centrée sur grand écran. */
export function SheetPanel({
  open,
  onOpenChange,
  title,
  heading,
  description,
  footer,
  children,
  className,
  onOpenAutoFocus,
}: SheetPanelProps) {
  const inset = useKeyboardInset(open);
  const content = useRef<HTMLDivElement>(null);
  const dragStart = useRef<number | null>(null);

  const drag = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if ((event.target as Element).closest("button")) return;
      dragStart.current = event.clientY;
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      if (dragStart.current === null || !content.current || window.innerWidth >= 640) return;
      content.current.style.translate = `0 ${Math.max(0, event.clientY - dragStart.current)}px`;
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      if (dragStart.current === null || !content.current) return;
      const distance = event.clientY - dragStart.current;
      dragStart.current = null;
      if (distance > 110 && window.innerWidth < 640) onOpenChange(false);
      else content.current.style.translate = "";
    },
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content
          ref={content}
          onOpenAutoFocus={onOpenAutoFocus}
          {...(!description && { "aria-describedby": undefined })}
          style={{ bottom: inset || undefined }}
          className={cn(
            "sheet-motion fixed inset-x-0 bottom-0 z-50 flex max-h-[min(94dvh,49rem)] flex-col rounded-t-[1.75rem] bg-popover text-popover-foreground outline-none",
            "sm:inset-0 sm:m-auto sm:h-fit sm:w-full sm:max-w-lg sm:rounded-[1.75rem]",
            className,
          )}
        >
          <div className="touch-none select-none sm:touch-auto" {...drag}>
            <div aria-hidden className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-input sm:hidden" />
            <header className="flex items-center justify-between gap-4 px-5 pt-3 pb-3 sm:px-6 sm:pt-5">
              <div className={cn(heading && "min-w-0 flex-1")}>
                <Dialog.Title className={heading ? "sr-only" : "text-lg font-semibold tracking-tight"}>{title}</Dialog.Title>
                {heading}
                {description && (
                  <Dialog.Description className="mt-0.5 text-sm text-muted-foreground">{description}</Dialog.Description>
                )}
              </div>
              <Dialog.Close
                aria-label="Fermer"
                className="focus-ring -mr-1.5 grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="size-5" aria-hidden />
              </Dialog.Close>
            </header>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">{children}</div>
          {footer && (
            <div
              className="border-t px-5 pt-3 sm:px-6 sm:pb-6"
              style={{ paddingBottom: inset ? "0.75rem" : "max(1rem, env(safe-area-inset-bottom))" }}
            >
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
