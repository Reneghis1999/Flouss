import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Section({ id, title, description, children }: { id?: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 rounded-2xl border bg-card px-5 py-6 sm:p-7">
      <h2 className="text-[1.0625rem] font-bold tracking-tight">{title}</h2>
      {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Une ligne de réglage : libellé à gauche, contrôle à droite. */
export function Row({
  label,
  hint,
  htmlFor,
  stacked = false,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  /** Contrôle large : passe sous le libellé sur téléphone. */
  stacked?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-h-14 items-center justify-between gap-x-4 gap-y-2 border-t py-4 first:border-t-0 first:pt-0 last:pb-0",
        stacked && "flex-wrap",
      )}
    >
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="font-medium">
            {label}
          </label>
        ) : (
          <p className="font-medium">{label}</p>
        )}
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  );
}
