"use client";

import { CalendarDays, ChevronRight, Gauge, Shapes, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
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
import { OverBudgetBadge } from "@/features/budgets/over-budget-badge";
import { useAppData } from "@/hooks/use-app-data";
import { useThemePreference } from "@/hooks/use-theme";
import { AI_ENABLED, APP_SLOGAN, APP_VERSION } from "@/lib/app";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { setThemePreference } from "@/lib/theme";
import { promptInstall, useInstallState } from "@/pwa/install";
import { resetAllData } from "@/services/backup";
import { deleteAllConversations } from "@/services/conversations";
import { aiConsent, hasAIConsent, saveSettings } from "@/services/settings";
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
          label="Thème"
          value={theme}
          onChange={setThemePreference}
          options={[
            { value: "light", label: "Clair" },
            { value: "dark", label: "Sombre" },
            { value: "system", label: "Auto" },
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

function SectionLink({ href, icon: Icon, label, count }: { href: string; icon: LucideIcon; label: string; count?: ReactNode }) {
  return (
    <Link href={href} className="focus-ring -mx-2 flex min-h-14 items-center gap-3 rounded-xl border-t px-2 hover:bg-accent">
      <Icon className="size-5 text-muted-foreground" aria-hidden />
      <span className="flex-1 font-medium">{label}</span>
      <span className="flex items-center gap-2 text-muted-foreground">{count}</span>
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </Link>
  );
}

function MoneySection() {
  const { settings, categoryMap, budgets } = useAppData();
  const id = useId();
  return (
    <Section title="Revenus et dépenses">
      <Row label="Mode de paiement par défaut" hint="Pour les nouvelles dépenses." htmlFor={id} stacked>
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
      <div className="mt-1">
        <SectionLink href="/categories" icon={Shapes} label="Gérer les catégories" count={categoryMap.size} />
        <SectionLink href="/budgets" icon={Gauge} label="Gérer les budgets" count={<><OverBudgetBadge />{budgets.length}</>} />
        <SectionLink href="/calendrier" icon={CalendarDays} label="Voir le calendrier" />
      </div>
    </Section>
  );
}

/** Réglages de FLOUSS AI, affichés seulement quand il est ouvert. */
function AISettings() {
  const { settings } = useAppData();
  const [confirming, setConfirming] = useState(false);
  const id = useId();
  return (
    <>
      <div className="mt-4 border-t pt-3">
        <Row label="Autoriser FLOUSS AI" hint="Sans cet accord, aucune donnée ne quitte l'appareil." htmlFor={id}>
          <Switch
            id={id}
            checked={hasAIConsent(settings)}
            onCheckedChange={(allowed) => save(aiConsent(allowed))}
          />
        </Row>
        <Row label="Conversations avec FLOUSS AI">
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Tout effacer
          </Button>
        </Row>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Effacer toutes les conversations ?"
        description="Tes échanges avec FLOUSS AI seront effacés de cet appareil. Tes transactions ne changent pas."
        confirmLabel="Effacer"
        onConfirm={() =>
          void attempt(async () => {
            await deleteAllConversations();
            toast.success("Conversations effacées.");
          })
        }
      />
    </>
  );
}

function PrivacySection() {
  return (
    <Section title="Confidentialité">
      <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground marker:text-primary">
        <li>Tes revenus, dépenses, budgets, épargne et catégories sont stockés dans ce navigateur, nulle part ailleurs.</li>
        <li>Pas de compte, pas de publicité, pas de mesure d&apos;audience.</li>
        <li>FLOUSS n&apos;est relié à aucune banque : le solde affiché ne vient que de ce que tu notes.</li>
        {AI_ENABLED && (
          <li>
            Seul FLOUSS AI utilise Internet : ta question, les derniers messages, les noms de tes catégories et les chiffres
            nécessaires pour répondre (revenus, dépenses, solde, budgets, épargne) partent chez un fournisseur d&apos;IA. La phrase d&apos;une note vocale et les noms de tes catégories aussi, quand
            l&apos;appareil ne la comprend pas seul. Avec l&apos;offre gratuite de Gemini, Google peut réutiliser ces textes et
            les faire lire par des personnes. L&apos;historique complet n&apos;est jamais envoyé.
          </li>
        )}
      </ul>
      {AI_ENABLED && <AISettings />}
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
          <Logo />
          <p className="mt-1 text-muted-foreground">{APP_SLOGAN}</p>
        </div>
        <p className="text-muted-foreground">Version {APP_VERSION}</p>
      </div>
      <div className="mt-4 border-t pt-4">
        {install === "installed" && <p className="text-muted-foreground">FLOUSS est installée sur cet appareil.</p>}
        {install !== "installed" && install !== "unsupported" && (
          <Button
            variant="secondary"
            size="lg"
            onClick={() => (install === "available" ? void promptInstall() : setHelpOpen(true))}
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
  const { transactions } = useAppData();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const id = useId();
  return (
    <Section title="Repartir de zéro" description="Efface définitivement tout ce que FLOUSS a enregistré sur cet appareil : revenus, dépenses, budgets, épargne, catégories ajoutées et réglages.">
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
        description={`${plural(transactions.length, "transaction")} ${transactions.length < 2 ? "disparaîtra" : "disparaîtront"} de cet appareil. Seule une sauvegarde exportée permettra de revenir en arrière.`}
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
    <Page back title="Paramètres" className="max-w-3xl">
      <DataReady
        fallback={
          <div className="space-y-5">
            <Skeleton className="h-72" />
            <Skeleton className="h-36" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <div className="space-y-7">
          <DisplaySection />
          <MoneySection />
          <BackupSection />
          <PrivacySection />
          <AppSection />
          <ResetSection />
        </div>
      </DataReady>
    </Page>
  );
}
