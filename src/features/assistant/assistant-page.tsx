"use client";

import { ArrowUpRight, History, PlugZap, ShieldCheck, SquarePen, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AssistantFigure, AssistantHead } from "@/components/brand/assistant-avatar";
import { DataReady } from "@/components/common/data-ready";
import { attempt } from "@/components/common/notify";
import { headerButton } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { AI_NAME, AI_SIGNATURE } from "@/lib/app";
import { aiConsent, hasAIConsent, saveSettings } from "@/services/settings";
import { Composer } from "./composer";
import { ConversationsSheet } from "./conversations-sheet";
import { AssistantBubble, FailureBubble, PendingBubble, UserBubble } from "./messages";
import { useAIAvailability } from "./use-ai-status";
import { useChat } from "./use-chat";

const SUGGESTIONS = [
  "Fais-moi le bilan de ce mois.",
  "Quel est mon solde ce mois-ci ?",
  "Où est passé mon argent ?",
  "D'où viennent mes revenus ?",
  "Où en sont mes budgets et mon épargne ?",
  "Analyse mes habitudes.",
];

function Suggestions({ onPick, disabled }: { onPick: (text: string) => void; disabled: boolean }) {
  return (
    <ul className="divide-y">
      {SUGGESTIONS.map((text) => (
        <li key={text}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(text)}
            className="focus-ring group flex min-h-13 w-full items-center justify-between gap-3 rounded-lg px-1 py-3 text-left font-medium transition-colors hover:text-brand-text disabled:pointer-events-none disabled:opacity-45"
          >
            {text}
            <ArrowUpRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Demandé une fois, avant la première question : rien ne part vers l'IA sans cet accord. */
function Consent({ provider, reusesData }: { provider: string; reusesData: boolean }) {
  return (
    <section className="rounded-2xl border border-input p-5" aria-labelledby="accord">
      <h2 id="accord" className="flex items-center gap-2.5 font-semibold">
        <ShieldCheck className="size-6 text-primary" aria-hidden />
        Avant ta première question
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted-foreground marker:text-primary">
        <li>
          Ta question, les derniers messages, les noms de tes catégories et les chiffres nécessaires pour répondre sont
          envoyés à {provider}, qui fournit l&apos;IA. Selon la question : totaux, solde, budgets, objectifs
          d&apos;épargne, et quelques revenus ou dépenses avec leur description.
        </li>
        <li>
          Quand l&apos;appareil ne comprend pas seul une note vocale, sa phrase écrite et les noms de tes catégories sont aussi
          envoyés. Le son, jamais.
        </li>
        {reusesData && (
          <li className="font-medium text-foreground">
            {provider} peut réutiliser ces textes pour améliorer ses produits, et des personnes peuvent les lire. N&apos;y mets
            rien de confidentiel. Réservé aux 18 ans et plus.
          </li>
        )}
        <li>Les calculs sont faits sur ton appareil. Ton historique complet n&apos;est jamais transmis.</li>
        <li>Tes conversations sont enregistrées sur cet appareil, pas sur nos serveurs.</li>
      </ul>
      <Button size="lg" className="mt-5 w-full sm:w-auto" onClick={() => void attempt(() => saveSettings(aiConsent(true)))}>
        J&apos;ai compris, commencer
      </Button>
    </section>
  );
}

function Unavailable({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const Icon = offline ? WifiOff : PlugZap;
  return (
    <section role="status" className="flex gap-4 rounded-2xl border bg-card p-5">
      <Icon className="mt-0.5 size-6 shrink-0 text-muted-foreground" aria-hidden />
      <div>
        <h2 className="font-semibold">{offline ? "FLOUSS AI est temporairement indisponible" : "FLOUSS AI n'est pas encore activé"}</h2>
        <p className="mt-1 text-muted-foreground">
          {offline
            ? "L'assistant a besoin d'Internet. Tout le reste fonctionne : tes transactions, ton historique et tes analyses."
            : "Aucune clé d'IA n'est configurée sur le serveur. Tes analyses calculées sur l'appareil restent disponibles."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link href="/analyses">Voir mes analyses</Link>
          </Button>
          <Button variant="ghost" onClick={onRetry}>
            Réessayer
          </Button>
        </div>
      </div>
    </section>
  );
}

/** Tout en bas de la page : la zone de saisie, collée à l'écran, ne recouvre alors plus rien. */
const scrollToEnd = () => window.scrollTo({ top: document.documentElement.scrollHeight });

function Assistant() {
  const { transactions, budgets, savingsGoals, settings } = useAppData();
  const { retry: checkAgain, ...availability } = useAIAvailability();
  const chat = useChat();
  const [listOpen, setListOpen] = useState(false);
  const keyboard = useKeyboardInset(true);

  const empty = !transactions.length && !budgets.length && !savingsGoals.length;
  const consented = hasAIConsent(settings);
  const usable = availability.state === "ready" && consented;
  const unavailable = availability.state === "offline" || availability.state === "not-configured";
  const notice = unavailable && <Unavailable offline={availability.state === "offline"} onRetry={checkAgain} />;
  const started = chat.messages.length > 0 || chat.pending !== null;
  const { messages, pending, failure } = chat;

  // Suit la conversation, sans arracher la lecture de quelqu'un remonté plus haut.
  const count = messages.length;
  useEffect(() => {
    if (count) scrollToEnd();
  }, [count, failure]);
  const length = pending?.text.length ?? 0;
  useEffect(() => {
    const page = document.documentElement;
    if (length && page.scrollHeight - window.scrollY - window.innerHeight < 220) scrollToEnd();
  }, [length]);

  return (
    <>
      <header className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-background/95 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:pt-8">
        <AssistantHead className="size-11" thinking={pending !== null} />
        <div className="min-w-0 flex-1">
          <h1 className="text-lg leading-tight font-bold tracking-tight">{AI_NAME}</h1>
          <p className="text-[0.8125rem] leading-tight text-muted-foreground sm:text-sm">{AI_SIGNATURE}</p>
        </div>
        <button type="button" onClick={() => setListOpen(true)} aria-label="Conversations précédentes" className={headerButton}>
          <History className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={() => chat.open(null)} disabled={!started} aria-label="Nouvelle conversation" className={`${headerButton} disabled:opacity-35`}>
          <SquarePen className="size-5" aria-hidden />
        </button>
      </header>

      <div className="flex-1 pt-4 pb-6">
        {started ? (
          <ol className="space-y-6" aria-live="polite" aria-busy={pending !== null}>
            {messages.map((message) =>
              message.role === "user" ? (
                <UserBubble key={message.id} text={message.text} />
              ) : (
                <AssistantBubble key={message.id} message={message} />
              ),
            )}
            {pending && <PendingBubble phase={pending.phase} text={pending.text} />}
            {failure && !pending && <FailureBubble failure={failure} onRetry={chat.retry} />}
            {notice && <li>{notice}</li>}
          </ol>
        ) : (
          <div className="space-y-6">
            <AssistantFigure className="mx-auto mb-2 h-36" />
            <h2 className="text-2xl leading-snug font-bold tracking-tight">
              Pose une question sur ton argent, FLOUSS AI répond avec tes vrais chiffres.
            </h2>
            {notice}
            {availability.state === "ready" && !consented && <Consent provider={availability.provider} reusesData={availability.reusesData} />}
            {empty && (
              <p className="rounded-2xl border bg-card p-5 text-muted-foreground">
                Tu n&apos;as encore rien noté : il n&apos;y a rien à analyser pour l&apos;instant.
              </p>
            )}
            <Suggestions onPick={(text) => void chat.send(text)} disabled={!usable || empty} />
          </div>
        )}
      </div>

      <div
        className="sticky z-20 -mx-4 bg-background/95 px-4 pt-2 pb-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:pb-6"
        style={{ bottom: keyboard || "var(--composer-bottom)" }}
      >
        <Composer
          disabled={!usable || empty}
          busy={pending !== null}
          placeholder={
            unavailable
              ? "Indisponible pour le moment"
              : consented
                ? "Combien j'ai dépensé en transport ?"
                : "Lis d'abord l'information"
          }
          onSend={(text) => void chat.send(text)}
          onStop={chat.stop}
        />
        <p className="mt-2 text-center text-xs text-muted-foreground">Des constats calculés, pas des conseils financiers.</p>
      </div>

      <ConversationsSheet open={listOpen} onOpenChange={setListOpen} currentId={chat.conversationId} onSelect={chat.open} />
    </>
  );
}

export function AssistantPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6.5rem-env(safe-area-inset-bottom))] w-full max-w-3xl flex-col px-4 [--composer-bottom:calc(4.75rem+env(safe-area-inset-bottom))] sm:px-6 lg:min-h-[calc(100dvh-4rem)] lg:[--composer-bottom:0px]">
      <DataReady
        fallback={
          <div className="space-y-4 pt-6">
            <Skeleton className="h-12 w-52" />
            <Skeleton className="h-24" />
            <Skeleton className="h-64" />
          </div>
        }
      >
        <Assistant />
      </DataReady>
    </div>
  );
}
