"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand/logo";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { InstallSteps } from "@/features/settings/install-help";
import { useAppDataState, type AppData } from "@/hooks/use-app-data";
import { isPhone, promptInstall, shouldInvite, useInstallState } from "@/pwa/install";
import { saveSettings } from "@/services/settings";
import { plural } from "@/utils/text";

const TITLE = "Installe FLOUSS sur ton téléphone";

/** Le temps de reconnaître l'application avant que la fenêtre n'arrive. */
const PAUSE = 700;

/** Une chose à la fois : la fenêtre laisse finir une saisie, une autre fenêtre ou une notification. */
const BUSY = "[role=dialog], [role=alertdialog], main form, [data-sonner-toast]";

function Invite({ data }: { data: AppData }) {
  const { settings, transactions, savingsMoves, today } = data;
  const install = useInstallState();
  const [open, setOpen] = useState(false);
  const [phone] = useState(isPhone);
  const invited = shouldInvite({
    state: install,
    phone,
    dismissedAt: settings.installDismissedAt,
    installedAt: settings.installedAt,
    today,
  });

  // Sur Android, l'application installée et le navigateur partagent les mêmes données : ce dernier saura qu'elle est là.
  const unknown = settings.installedAt === null;
  useEffect(() => {
    const remember = () => void saveSettings({ installedAt: Date.now() }).catch(console.error);
    if (install === "installed" && unknown) remember();
    const onInstalled = () => {
      setOpen(false);
      remember();
    };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, [install, unknown]);

  // Attend la fin de l'écran de lancement et que rien d'autre n'occupe l'utilisateur.
  useEffect(() => {
    if (!invited || open) return;
    const timer = window.setInterval(() => {
      if (document.hidden || document.documentElement.dataset.splash !== "done") return;
      if (document.querySelector(BUSY)) return;
      setOpen(true);
    }, PAUSE);
    return () => window.clearInterval(timer);
  }, [invited, open]);

  function close() {
    setOpen(false);
    void attempt(() => saveSettings({ installDismissedAt: Date.now() }));
  }

  // Sur iPhone, l'application installée repart vide : ce qui est noté ici doit d'abord être mis à l'abri.
  const atRisk = install === "ios" && transactions.length + savingsMoves.length > 0;

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && close()}
      title={TITLE}
      heading={
        <div className="flex items-center gap-3.5 pt-1">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-white">
            <LogoMark className="h-8" coinClassName="fill-ink" />
          </span>
          <p aria-hidden className="text-[1.375rem] leading-tight font-semibold tracking-tight text-balance">
            {TITLE}
          </p>
        </div>
      }
      onOpenAutoFocus={(event) => {
        // La fenêtre s'ouvre seule : le focus va sur elle, pas sur la croix.
        event.preventDefault();
        (event.currentTarget as HTMLElement).focus();
      }}
      footer={
        install === "available" ? (
          <div className="grid gap-2">
            <Button size="xl" className="w-full" onClick={() => void promptInstall().then(close)}>
              Installer
            </Button>
            <Button variant="ghost" size="lg" className="w-full" onClick={close}>
              Plus tard
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="lg" className="w-full" onClick={close}>
            J&apos;ai compris
          </Button>
        )
      }
    >
      <p className="pt-1 text-muted-foreground">
        {install === "ios"
          ? "Elle s'ouvre d'un geste et garde mieux tes dépenses : dans le navigateur, l'iPhone peut les effacer après 7 jours sans visite."
          : "Une icône sur ton écran d'accueil, l'application en plein écran, et tout marche même sans connexion."}
      </p>
      {atRisk && (
        <div className="mt-4 rounded-2xl border p-4">
          <p className="font-semibold">Sauvegarde d&apos;abord ce que tu as noté</p>
          <p className="mt-1 text-[0.9375rem] leading-snug text-muted-foreground">
            Sur iPhone, l&apos;application installée démarre vide.{" "}
            {transactions.length > 0 && `Tu as ${plural(transactions.length, "transaction")} ici : `}
            exporte une sauvegarde, puis importe-la dans l&apos;application.
          </p>
          <Button asChild variant="secondary" className="mt-3">
            <Link href="/parametres#sauvegarde" onClick={close}>
              Sauvegarder
            </Link>
          </Button>
        </div>
      )}
      {install !== "available" && (
        <div className="mt-5">
          <InstallSteps state={install} />
          {install !== "embedded" && (
            <p className="mt-4 text-sm text-muted-foreground">Déjà installée ? Ouvre-la depuis ton écran d&apos;accueil.</p>
          )}
        </div>
      )}
    </SheetPanel>
  );
}

/** Sur téléphone, dans un navigateur : invite à installer l'application, une fois par jour, à l'ouverture. */
export function InstallInvite() {
  const state = useAppDataState();
  return state.status === "ready" ? <Invite data={state.data} /> : null;
}
