import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { AssistantFigure } from "@/components/brand/assistant-avatar";
import { AI_ENABLED, AI_NAME } from "@/lib/app";
import { cn } from "@/lib/utils";

/** Le personnage de FLOUSS AI et sa bulle : on le touche pour lui parler. */
export function AssistantCard({ className }: { className?: string }) {
  if (!AI_ENABLED) return null;
  return (
    <Link href="/assistant" className={cn("focus-ring group flex items-center gap-4 rounded-2xl pl-2", className)}>
      <AssistantFigure className="h-22 transition-transform group-active:scale-95" />
      <span className="relative flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-tint px-4 py-3">
        <span aria-hidden className="absolute top-1/2 -left-1.5 size-4 -translate-y-1/2 rotate-45 rounded-[3px] bg-tint" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold tracking-tight">{AI_NAME}</span>
          <span className="block text-sm leading-snug text-muted-foreground">Touche-moi et pose ta question sur ton argent.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-brand-text" aria-hidden />
      </span>
    </Link>
  );
}
