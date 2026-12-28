"use client";

import { Share, SquarePlus } from "lucide-react";
import { SheetPanel } from "@/components/common/sheet-panel";

/** Safari iOS n'a pas de bouton d'installation : on montre le chemin. */
export function InstallHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <SheetPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Installer FLOUSS sur iPhone ou iPad"
      onOpenAutoFocus={(event) => event.preventDefault()}
    >
      <ol className="space-y-5 pb-2">
        <li className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary">
            <Share className="size-6" aria-hidden />
          </span>
          <p>
            Dans Safari, touche le bouton <strong className="font-semibold">Partager</strong>.
          </p>
        </li>
        <li className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary">
            <SquarePlus className="size-6" aria-hidden />
          </span>
          <p>
            Choisis <strong className="font-semibold">Sur l&apos;écran d&apos;accueil</strong>, puis{" "}
            <strong className="font-semibold">Ajouter</strong>.
          </p>
        </li>
      </ol>
      <p className="mt-4 text-sm text-muted-foreground">
        Installe FLOUSS avant d&apos;y noter tes dépenses : sur iPhone, l&apos;application installée et l&apos;onglet Safari
        gardent des données séparées. Si tu en as déjà noté, exporte une sauvegarde ici puis importe-la dans
        l&apos;application.
      </p>
    </SheetPanel>
  );
}
