"use client";

import { TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import type { ChatErrorCode, StoredMessage } from "@/ai/types";
import { AssistantHead } from "@/components/brand/assistant-avatar";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { AnswerCard } from "./answer-card";
import { RichText } from "./rich-text";
import type { ChatFailure, PendingPhase } from "./use-chat";

const enter = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.25 } };

export function UserBubble({ text }: { text: string }) {
  return (
    <motion.li {...enter} className="flex justify-end">
      <span className="sr-only">Toi :</span>
      <p className="max-w-[85%] rounded-[1.25rem] rounded-br-md bg-ink px-4 py-2.5 leading-relaxed whitespace-pre-line text-ink-foreground [overflow-wrap:anywhere]">
        {text}
      </p>
    </motion.li>
  );
}

export function AssistantBubble({ message }: { message: StoredMessage }) {
  const { money } = useAppData();
  const { text, cards, unverifiedAmounts } = message;
  return (
    <motion.li {...enter} className="flex gap-3">
      <AssistantHead className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-3 pt-1.5">
        <span className="sr-only">FLOUSS AI :</span>
        <RichText text={text} />
        {cards.map((card, i) => (
          <AnswerCard key={i} card={card} />
        ))}
        {unverifiedAmounts.length > 0 && (
          <p className="flex gap-2 text-sm text-muted-foreground">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-brand-text" aria-hidden />
            <span>
              {unverifiedAmounts.map(money.format).join(", ")} : {unverifiedAmounts.length > 1 ? "ces montants ne viennent" : "ce montant ne vient"} pas
              directement de tes dépenses. Vérifie {unverifiedAmounts.length > 1 ? "les" : "le"} avant de t&apos;y fier.
            </span>
          </p>
        )}
      </div>
    </motion.li>
  );
}

const PHASES: Record<Exclude<PendingPhase, "writing">, string> = {
  thinking: "FLOUSS AI réfléchit…",
  analyzing: "Calcul sur tes dépenses…",
};

export function PendingBubble({ phase, text }: { phase: PendingPhase; text: string }) {
  return (
    <motion.li {...enter} className="flex gap-3">
      <AssistantHead thinking className="mt-0.5" />
      <div className="min-w-0 flex-1 pt-1.5">
        {phase === "writing" ? <RichText text={text} /> : <p className="text-muted-foreground">{PHASES[phase]}</p>}
      </div>
    </motion.li>
  );
}

const ERRORS: Record<ChatErrorCode | "offline", string> = {
  offline: "La connexion s'est interrompue. Tes dépenses sont intactes ; réessaie quand le réseau revient.",
  not_configured: "FLOUSS AI n'est pas encore activé sur ce serveur.",
  bad_request: "Cette question n'a pas pu être traitée. Reformule-la ou commence une nouvelle conversation.",
  rate_limited: "La limite de questions est atteinte. Réessaie dans une minute, ou demain si le message revient.",
  auth: "La clé du fournisseur d'IA est refusée. Elle doit être corrigée dans la configuration du serveur.",
  billing: "Le compte du fournisseur d'IA n'a plus de crédit.",
  overloaded: "Le service d'IA est saturé en ce moment. Réessaie dans un instant.",
  refused: "FLOUSS AI ne peut pas répondre à cette question. Essaie une question sur tes dépenses.",
  truncated: "La réponse était trop longue et a été coupée. Pose une question plus précise.",
  unknown: "FLOUSS AI n'a pas pu répondre. Réessaie dans un instant.",
};

const RETRYABLE = new Set<ChatFailure["code"]>(["offline", "rate_limited", "overloaded", "unknown", "truncated"]);

export function FailureBubble({ failure, onRetry }: { failure: ChatFailure; onRetry: () => void }) {
  return (
    <li role="alert" className="flex gap-3">
      <AssistantHead className="mt-0.5" />
      <div className="min-w-0 flex-1 pt-1.5">
        <p>{ERRORS[failure.code]}</p>
        {RETRYABLE.has(failure.code) && (
          <Button variant="secondary" className="mt-3" onClick={onRetry}>
            Réessayer
          </Button>
        )}
      </div>
    </li>
  );
}
