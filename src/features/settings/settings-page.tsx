"use client";

import { ChevronRight, Shapes } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { DataReady } from "@/components/common/data-ready";
import { attempt } from "@/components/common/notify";
import { Segmented } from "@/components/common/segmented";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useAppData } from "@/hooks/use-app-data";
import { useThemePreference } from "@/hooks/use-theme";
import { APP_SLOGAN, APP_VERSION } from "@/lib/app";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { setThemePreference } from "@/lib/theme";
import { promptInstall, useInstallState } from "@/pwa/install";
import { resetAllData } from "@/services/backup";
import { deleteAllConversations } from "@/services/conversations";
import { saveSettings } from "@/services/settings";
import { CURRENCIES, PAYMENT_METHODS, type Currency, type PaymentMethod, type Settings } from "@/types";
import { formatMoney } from "@/utils/money";
import { plural } from "@/utils/text";
import { BackupSection } from "./backup-section";
import { InstallHelp } from "./install-help";
import { Row, Section } from "./section";

const CURRENCY_NAMES: Record<Currency, string> = {
  XOF: "Franc CFA, Afrique de l'Ouest (XOF)",
  XAF: "Franc CFA, Afrique centrale (XAF)",
  GNF: "Franc guinéen (GNF)",
};

const save = (patch: Partial<Settings>) => void attempt(() => saveSettings(patch));

function DisplaySection() {
  const { settings } = useAppData();
  const theme = useThemePreference();
  const id = useId();
  const sample = (notation: Settings["currencyNotation"]) => formatMoney(15_000, { currency: settings.currency, notation });
  return (
    <Section title="Affichage">
      <Row label="Thème" stacked>
        <Segmented
          on="card"
          label="Thème"
          value={theme}
          onChange={setThemePreference}
          options={[
            { value: "system", label: "Auto" },
            { value: "light", label: "Clair" },
            { value: "dark", label: "Sombre" },
          ]}
          className="w-full sm:w-72"
        />
      </Row>
      <Row label="Devise" hint="Change le libellé, sans convertir les montants." htmlFor={`${id}-currency`} stacked>
        <NativeSelect
          id={`${id}-currency`}
          value={settings.currency}
          onChange={(event) => save({ currency: event.target.value as Currency })}
        >
          {CURRENCIES.map((currency) => (
            <option key={currency} value={currency}>
              {CURRENCY_NAMES[currency]}
            </option>
          ))}
        </NativeSelect>
      </Row>
      <Row label="Écriture des montants" stacked>
        <Segmented
          on="card"
          label="Écriture des montants"
          value={settings.currencyNotation}
          onChange={(currencyNotation) => save({ currencyNotation })}
          options={[
            { value: "long", label: sample("long") },
            { value: "short", label: sample("short") },
          ]}
          className="w-full sm:w-72"
        />
      </Row>
      <Row label="Masquer les montants" hint="Pratique quand quelqu'un regarde ton écran." htmlFor={`${id}-hide`}>
        <Switch id={`${id}-hide`} checked={settings.hideAmounts} onCheckedChange={(hideAmounts) => save({ hideAmounts })} />
      </Row>
    </Section>
  );
}

function ExpensesSection() {
  const { settings, categories } = useAppData();
  const id = useId();
  return (
    <Section title="Dépenses">
      <Row label="Mode de paiement par défaut" htmlFor={id} stacked>
        <NativeSelect
          id={id}
          value={settings.defaultPaymentMethod ?? ""}
          onChange={(event) => save({ defaultPaymentMethod: (event.target.value || null) as PaymentMethod | null })}
        >
          <option value="">Aucun</option>
          {PAYMENT_METHODS.map((method) => (
            <option key={method} value={method}>
              {PAYMENT_LABELS[method]}
            </option>
          ))}
        </NativeSelect>
      </Row>
      <Link href="/categories" className="focus-ring -mx-2 mt-1 flex min-h-14 items-center gap-3 rounded-xl border-t px-2 hover:bg-accent">
        <Shapes className="size-5 text-muted-foreground" aria-hidden />
        <span className="flex-1 font-medium">Gérer les catégories</span>
        <span className="text-muted-foreground">{categories.length}</span>
        <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
      </Link>
    </Section>
  );
}

function PrivacySection() {
  const { settings } = useAppData();
  const [confirming, setConfirming] = useState(false);
  const id = useId();
  return (
    <Section title="Confidentialité">
      <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground marker:text-primary">
        <li>Tes dépenses, catégories et conversations sont stockées dans ce navigateur, nulle part ailleurs.</li>
        <li>Pas de compte, pas de publicité, pas de mesure d&apos;audience.</li>
        <li>
          Seul FLOUSS AI utilise Internet : ta question, les derniers messages et les chiffres nécessaires pour répondre partent
          chez un fournisseur d&apos;IA. L&apos;historique complet n&apos;est jamais envoyé.
        </li>
      </ul>
      <div className="mt-4 border-t pt-3">
        <Row label="Autoriser FLOUSS AI" hint="Sans cet accord, aucune donnée ne quitte l'appareil." htmlFor={id}>
          <Switch
            id={id}
            checked={settings.aiConsentAt !== null}
            onCheckedChange={(allowed) => save({ aiConsentAt: allowed ? Date.now() : null })}
          />
        </Row>
        <Row label="Conversations avec FLOUSS AI">
          <Button variant="secondary" className="bg-muted" onClick={() => setConfirming(true)}>
            Tout effacer
          </Button>
        </Row>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Effacer toutes les conversations ?"
        description="Tes échanges avec FLOUSS AI seront effacés de cet appareil. Tes dépenses ne changent pas."
        confirmLabel="Effacer"
        onConfirm={() =>
          void attempt(async () => {
            await deleteAllConversations();
            toast.success("Conversations effacées.");
          })
        }
      />
    </Section>
  );
}

function AppSection() {
  const install = useInstallState();
  const [helpOpen, setHelpOpen] = useState(false);
  return (
    <Section title="Application">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Logo className="h-12" />
          <p className="mt-2 text-muted-foreground">{APP_SLOGAN}</p>
        </div>
        <p className="text-muted-foreground">Version {APP_VERSION}</p>
      </div>
      <div className="mt-4 border-t pt-4">
        {install === "installed" && <p className="text-muted-foreground">FLOUSS est installée sur cet appareil.</p>}
        {(install === "available" || install === "ios") && (
          <Button
            variant="secondary"
            size="lg" className="bg-muted"
            onClick={() => (install === "ios" ? setHelpOpen(true) : void promptInstall())}
          >
            Installer sur cet appareil
          </Button>
        )}
        {install === "unsupported" && (
          <p className="text-muted-foreground">
            Pour l&apos;installer, ouvre le menu de ton navigateur et choisis « Installer l&apos;application » ou « Ajouter à
            l&apos;écran d&apos;accueil ».
          </p>
        )}
      </div>
      <InstallHelp open={helpOpen} onOpenChange={setHelpOpen} />
    </Section>
  );
}

const RESET_WORD = "EFFACER";

function ResetSection() {
  const { expenses } = useAppData();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const id = useId();
  return (
    <Section title="Repartir de zéro" description="Efface définitivement les dépenses, les catégories ajoutées, les conversations et les réglages de cet appareil.">
      <Button
        variant="outline"
        size="lg" className="text-brand-text"
        onClick={() => {
          setWord("");
          setOpen(true);
        }}
      >
        Tout effacer
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Effacer toutes tes données ?"
        description={`${plural(expenses.length, "dépense")} ${expenses.length < 2 ? "disparaîtra" : "disparaîtront"} de cet appareil. Seule une sauvegarde exportée permettra de revenir en arrière.`}
        confirmLabel="Tout effacer"
        confirmDisabled={word.trim().toUpperCase() !== RESET_WORD}
        onConfirm={() =>
          void attempt(async () => {
            await resetAllData();
            toast.success("Toutes les données ont été effacées.");
          })
        }
      >
        <div className="space-y-1.5">
          <Label htmlFor={id}>Écris {RESET_WORD} pour confirmer</Label>
          <Input id={id} value={word} onChange={(event) => setWord(event.target.value)} autoComplete="off" autoCapitalize="characters" />
        </div>
      </ConfirmDialog>
    </Section>
  );
}

export function SettingsPage() {
  return (
    <Page title="Paramètres" className="max-w-3xl">
      <DataReady
        fallback={
          <div className="space-y-5">
            <Skeleton className="h-72" />
            <Skeleton className="h-36" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <div className="space-y-5">
          <DisplaySection />
          <ExpensesSection />
          <BackupSection />
          <PrivacySection />
          <AppSection />
          <ResetSection />
        </div>
      </DataReady>
    </Page>
  );
}
