import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Surface de base des écrans : gris clair, sans bordure ni ombre. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-2xl bg-card p-5 text-card-foreground sm:p-6", className)} {...props} />;
}

export function PanelHeader({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[1.0625rem] font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </header>
  );
}
