"use client";

import { EllipsisVertical, ExternalLink, Share, SquarePlus, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { SheetPanel } from "@/components/common/sheet-panel";
import { useInstallState, type InstallState } from "@/pwa/install";

function Step({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="min-w-0">{children}</p>
    </li>
  );
}

const Key = ({ children }: { children: ReactNode }) => <strong className="font-semibold">{children}</strong>;

/** Le chemin à suivre quand le navigateur n'a pas de bouton d'installation. */
export function InstallSteps({ state }: { state: InstallState }) {
  return (
    <ol className="space-y-4">
      {state === "embedded" ? (
        <>
          <Step icon={EllipsisVertical}>
            Tu es dans le navigateur d&apos;une autre application. Ouvre son <Key>menu</Key>.
          </Step>
          <Step icon={ExternalLink}>
            Choisis <Key>Ouvrir dans le navigateur</Key> : c&apos;est de là que FLOUSS s&apos;installe.
          </Step>
        </>
      ) : state === "ios" ? (
        <>
          <Step icon={Share}>
            Touche le bouton <Key>Partager</Key> du navigateur. S&apos;il n&apos;est pas visible, il est dans le menu « … ».
          </Step>
          <Step icon={SquarePlus}>
            Choisis <Key>Sur l&apos;écran d&apos;accueil</Key>, puis <Key>Ajouter</Key>.
          </Step>
        </>
      ) : (
        <>
          <Step icon={EllipsisVertical}>
            Ouvre le <Key>menu</Key> du navigateur, près de l&apos;adresse ou en bas de l&apos;écran.
          </Step>
          <Step icon={SquarePlus}>
            Choisis <Key>Installer l&apos;application</Key> ou <Key>Ajouter à l&apos;écran d&apos;accueil</Key>. Si tu ne
            vois ni l&apos;un ni l&apos;autre, choisis d&apos;abord <Key>Ouvrir dans Chrome</Key>.
          </Step>
        </>
      )}
    </ol>
  );
}

export function InstallHelp({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const state = useInstallState();
  return (
    <SheetPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Installer FLOUSS"
      onOpenAutoFocus={(event) => event.preventDefault()}
    >
      <div className="pb-2">
        <InstallSteps state={state} />
        {state === "ios" && (
          <p className="mt-5 text-sm text-muted-foreground">
            Installe FLOUSS avant d&apos;y noter tes dépenses : sur iPhone, l&apos;application installée et l&apos;onglet
            du navigateur gardent des données séparées. Si tu en as déjà noté, exporte une sauvegarde ici puis importe-la
            dans l&apos;application.
          </p>
        )}
      </div>
    </SheetPanel>
  );
}
