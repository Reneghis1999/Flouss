import { ArrowLeft, CalendarDays, Settings } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageProps {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Page ouverte depuis un raccourci, absente de la barre du bas : retour à l'accueil sur téléphone. */
  back?: boolean;
  children: ReactNode;
  className?: string;
}

/** Gabarit d'une page : titre, actions, contenu. */
export function Page({ title, subtitle, actions, back = false, children, className }: PageProps) {
  return (
    <div className={cn("mx-auto w-full max-w-5xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pt-10", className)}>
      <header className="mb-5 flex min-h-11 items-center justify-between gap-3 lg:mb-7">
        {back && (
          <Link href="/" aria-label="Retour à l'accueil" className={cn(headerButton, "-mr-1 -ml-2.5 shrink-0 self-start text-foreground lg:hidden", subtitle && "-mt-2")}>
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[2rem] leading-none font-bold tracking-tight lg:text-[2.5rem]">{title}</h1>
          {subtitle && <p className="mt-1.5 text-muted-foreground">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export const headerButton =
  "focus-ring grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground";

export function CalendarLink() {
  return (
    <Link href="/calendrier" aria-label="Calendrier" className={cn(headerButton, "lg:hidden")}>
      <CalendarDays className="size-5" aria-hidden />
    </Link>
  );
}

/** Sur téléphone, calendrier et paramètres ne sont pas dans la barre du bas : ils restent accessibles d'ici. */
export function SettingsLink() {
  return (
    <Link href="/parametres" aria-label="Paramètres" className={cn(headerButton, "lg:hidden")}>
      <Settings className="size-5" aria-hidden />
    </Link>
  );
}
