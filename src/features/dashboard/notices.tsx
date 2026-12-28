"use client";

import { Download, ShieldCheck, Smartphone, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { attempt } from "@/components/common/notify";
import { Button } from "@/components/ui/button";
import { InstallHelp } from "@/features/settings/install-help";
import { useAppData } from "@/hooks/use-app-data";
import { promptInstall, useInstallState } from "@/pwa/install";
import { SavingsBanner } from "./savings-banner";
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
    <aside className="relative flex gap-3.5 rounded-2xl border border-tint-line bg-tint p-4 pr-13 sm:p-5 sm:pr-14">
      <Icon className="mt-0.5 size-5 shrink-0 text-brand-text" aria-hidden />
      <div>
        <h2 className="font-bold">{title}</h2>
        <p className="mt-1 text-[0.9375rem] leading-snug text-foreground/80">{children}</p>
        {action && <div className="mt-3">{action}</div>}
      </div>
      <button
        type="button"
        aria-label="Masquer ce message"
        onClick={() => void attempt(() => saveSettings({ [dismissKey]: Date.now() }))}
        className="focus-ring absolute top-2 right-2 grid size-11 place-items-center rounded-full text-foreground/70 hover:bg-foreground/5"
      >
        <X className="size-5" aria-hidden />
      </button>
    </aside>
  );
}

/** Un seul message à la fois, le plus utile d'abord. */
export function Notices() {
  const { settings, transactions, savingsGoals } = useAppData();
  const install = useInstallState();
  const [helpOpen, setHelpOpen] = useState(false);
  // L'heure d'ouverture suffit : inutile de réévaluer un rappel à chaque affichage.
  const [now] = useState(() => Date.now());

  // Sur iPhone, l'application installée repart de zéro : mieux vaut l'installer avant d'y noter quoi que ce soit.
  if (settings.installDismissedAt === null && install === "ios") {
    return (
      <>
        <Notice
          icon={Smartphone}
          title={transactions.length ? "Installe FLOUSS sur ton écran d'accueil" : "Installe FLOUSS avant de commencer"}
          dismissKey="installDismissedAt"
          action={
            <Button variant="secondary" className="bg-background" onClick={() => setHelpOpen(true)}>
              Voir comment faire
            </Button>
          }
        >
          Dans Safari, l&apos;iPhone peut effacer tes données après 7 jours sans visite. L&apos;application installée garde
          les siennes à part.
        </Notice>
        <InstallHelp open={helpOpen} onOpenChange={setHelpOpen} />
      </>
    );
  }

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

  if (settings.installDismissedAt === null && transactions.length >= 3 && install === "available") {
    return (
      <Notice
        icon={Smartphone}
        title="Installe FLOUSS sur ton écran d'accueil"
        dismissKey="installDismissedAt"
        action={
          <Button variant="secondary" className="bg-background" onClick={() => void promptInstall()}>
            Installer
          </Button>
        }
      >
        Elle s&apos;ouvre d&apos;un geste, en plein écran, même hors connexion.
      </Notice>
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
          <Button asChild variant="secondary" className="bg-background">
            <Link href="/parametres#sauvegarde">Sauvegarder</Link>
          </Button>
        }
      >
        Si tu perds ce téléphone ou effaces les données du navigateur, un fichier de sauvegarde te permet de tout retrouver.
      </Notice>
    );
  }
  if (!savingsGoals.length && settings.savingsHintDismissedAt === null) return <SavingsBanner />;
  return null;
}
