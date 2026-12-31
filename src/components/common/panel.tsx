import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Surface de base des écrans : blanche, détachée du fond par un filet. Ni aplat, ni ombre. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("rounded-2xl border bg-card px-5 py-6 text-card-foreground sm:p-7", className)} {...props} />;
}

export function PanelHeader({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[1.0625rem] font-bold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {action}
    </header>
  );
}

/** « Tout voir » : le lien d'un titre de section vers sa page. */
export function SeeAll({ href, children = "Tout voir" }: { href: string; children?: ReactNode }) {
  return (
    <Link
      href={href}
      className="focus-ring -my-2 inline-flex h-11 shrink-0 items-center rounded-lg px-1 text-sm font-semibold text-brand-text hover:underline"
    >
      {children}
    </Link>
  );
}
