import type { ReactNode } from "react";

/** État vide : la pièce de la marque, en pointillés, en attente de la première dépense. */
export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-12 text-center">
      <svg viewBox="0 0 96 48" className="mb-6 h-12" aria-hidden>
        <circle cx="16" cy="24" r="9" className="fill-muted" />
        <circle cx="48" cy="24" r="15" className="fill-none stroke-primary" strokeWidth="2.5" strokeDasharray="4 5" strokeLinecap="round" />
        <circle cx="80" cy="24" r="9" className="fill-muted" />
      </svg>
      <h2 className="font-display text-2xl font-bold text-balance">{title}</h2>
      {children && <div className="mt-1.5 max-w-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
