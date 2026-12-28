"use client";

import { ChevronRight, X } from "lucide-react";
import Link from "next/link";
import { attempt } from "@/components/common/notify";
import { saveSettings } from "@/services/settings";

/** Bandeau rouge de l'accueil : invite à épargner tant qu'aucun objectif n'existe. */
export function SavingsBanner() {
  return (
    <aside className="relative isolate overflow-hidden rounded-2xl bg-primary-strong text-white">
      <svg viewBox="0 0 358 112" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 -z-10 size-full" aria-hidden>
        <circle cx="330" cy="10" r="96" className="fill-white/10" />
        <circle cx="300" cy="120" r="64" className="fill-white/10" />
        {/* La pièce de la marque qui tombe dans une pile. */}
        <g className="fill-ink">
          <rect x="266" y="84" width="48" height="9" rx="4.5" />
          <rect x="266" y="72" width="48" height="9" rx="4.5" />
        </g>
        <rect x="266" y="60" width="48" height="9" rx="4.5" className="fill-white" />
        <circle cx="290" cy="38" r="12" className="fill-white" />
      </svg>
      <Link href="/epargne" className="focus-ring block rounded-2xl p-4 pr-32 focus-visible:-outline-offset-4! focus-visible:outline-white!">
        <h2 className="text-[1.0625rem] leading-snug font-bold">Et si tu mettais un peu de côté ?</h2>
        <p className="mt-1 inline-flex items-center gap-0.5 text-[0.9375rem] font-medium">
          Créer mon épargne
          <ChevronRight className="size-4" aria-hidden />
        </p>
      </Link>
      <button
        type="button"
        aria-label="Masquer ce message"
        onClick={() => void attempt(() => saveSettings({ savingsHintDismissedAt: Date.now() }))}
        className="focus-ring absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full focus-visible:outline-white!"
      >
        <X className="size-5" aria-hidden />
      </button>
    </aside>
  );
}
