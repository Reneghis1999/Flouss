"use client";

import { Download, ShieldCheck, Smartphone, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { attempt } from "@/components/common/notify";
import { Button } from "@/components/ui/button";
import { InstallHelp } from "@/features/settings/install-help";
import { useAppData } from "@/hooks/use-app-data";
import { promptInstall, useInstallState } from "@/pwa/install";
import { saveSettings } from "@/services/settings";
import type { Settings } from "@/types";

const DAY = 86_400_000;

function Notice({
  icon: Icon,
  title,
  children,
  action,
  dismissKey,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  dismissKey: keyof Settings;
}) {
  return (
    <aside className="relative flex gap-4 rounded-2xl border border-input p-5 pr-14">
      <Icon className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden />
      <div>
        <h2 className="font-semibold">{title}</h2>
        <p className="mt-1 text-muted-foreground">{children}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
      <button
        type="button"
        aria-label="Masquer ce message"
        onClick={() => void attempt(() => saveSettings({ [dismissKey]: Date.now() }))}
        className="focus-ring absolute top-2 right-2 grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-accent"
      >
        <X className="size-5" aria-hidden />
      </button>
    </aside>
  );
}

/** Un seul message à la fois, le plus utile d'abord. */
export function Notices() {
  const { settings, transactions } = useAppData();
  const install = useInstallState();
  const [helpOpen, setHelpOpen] = useState(false);
  // L'heure d'ouverture suffit : inutile de réévaluer un rappel à chaque affichage.
  const [now] = useState(() => Date.now());

  if (settings.welcomedAt === null) {
    return (
      <Notice icon={ShieldCheck} title="Tes données restent sur cet appareil" dismissKey="welcomedAt">
        FLOUSS fonctionne sans compte et sans connexion. Rien n&apos;est synchronisé avec un autre appareil : pense à
        exporter une sauvegarde de temps en temps depuis les{" "}
        <Link href="/parametres" className="font-medium text-foreground underline underline-offset-4">
          paramètres
        </Link>
        .
      </Notice>
    );
  }

  if (settings.installDismissedAt === null && transactions.length >= 3 && (install === "available" || install === "ios")) {
    return (
      <>
        <Notice
          icon={Smartphone}
          title="Installe FLOUSS sur ton écran d'accueil"
          dismissKey="installDismissedAt"
          action={
            <Button
              variant="secondary"
              className="h-11 rounded-xl px-5"
              onClick={() => (install === "ios" ? setHelpOpen(true) : void promptInstall())}
            >
              {install === "ios" ? "Voir comment faire" : "Installer"}
            </Button>
          }
        >
          Elle s&apos;ouvre d&apos;un geste, en plein écran, même hors connexion.
        </Notice>
        <InstallHelp open={helpOpen} onOpenChange={setHelpOpen} />
      </>
    );
  }

  const lastBackup = Math.max(settings.lastBackupAt ?? 0, settings.backupReminderDismissedAt ?? 0);
  if (transactions.length >= 20 && now - lastBackup > 30 * DAY) {
    return (
      <Notice
        icon={Download}
        title={settings.lastBackupAt ? "Ta dernière sauvegarde a plus de 30 jours" : "Tu n'as pas encore de sauvegarde"}
        dismissKey="backupReminderDismissedAt"
        action={
          <Button asChild variant="secondary">
            <Link href="/parametres#sauvegarde">Sauvegarder</Link>
          </Button>
        }
      >
        Si tu perds ce téléphone ou effaces les données du navigateur, un fichier de sauvegarde te permet de tout retrouver.
      </Notice>
    );
  }
  return null;
}
