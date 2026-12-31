"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AssistantError, ask } from "@/ai/client";
import type { ChatErrorCode, StoredMessage } from "@/ai/types";
import { attempt } from "@/components/common/notify";
import { useAppData } from "@/hooks/use-app-data";
import { useLiveQuery } from "@/hooks/use-live-query";
import { addMessage, readMessages, startConversation } from "@/services/conversations";

export type PendingPhase = "thinking" | "analyzing" | "writing";

interface Pending {
  conversationId: string;
  phase: PendingPhase;
  text: string;
}

export interface ChatFailure {
  conversationId: string;
  code: ChatErrorCode | "offline";
  question: string;
}

const EMPTY: StoredMessage[] = [];

export function useChat() {
  const { expenses, incomes, budgets, savingsGoals, savingsMoves, categoryMap, settings, today } = useAppData();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [failure, setFailure] = useState<ChatFailure | null>(null);
  const controller = useRef<AbortController | null>(null);

  const query = useCallback(async () => (conversationId ? readMessages(conversationId) : EMPTY), [conversationId]);
  const stored = useLiveQuery(query);
  const messages = stored.data ?? EMPTY;

  // Quitter la page interrompt la réponse en cours.
  useEffect(() => () => controller.current?.abort(), []);

  async function answer(id: string, question: string, history: readonly StoredMessage[]) {
    const abort = new AbortController();
    controller.current = abort;
    setFailure(null);
    setPending({ conversationId: id, phase: "thinking", text: "" });
    try {
      const result = await ask({
        question,
        history,
        expenses,
        incomes,
        budgets,
        savingsGoals,
        savingsMoves,
        categories: categoryMap,
        settings,
        today,
        signal: abort.signal,
        onText: (text) => setPending({ conversationId: id, phase: "writing", text }),
        onAnalyzing: () => setPending({ conversationId: id, phase: "analyzing", text: "" }),
      });
      await attempt(() => addMessage({ conversationId: id, role: "assistant", ...result }));
    } catch (error) {
      if (!abort.signal.aborted) {
        if (!(error instanceof AssistantError)) console.error(error);
        setFailure({ conversationId: id, question, code: error instanceof AssistantError ? error.code : "unknown" });
      }
    } finally {
      if (controller.current === abort) {
        controller.current = null;
        setPending(null);
      }
    }
  }

  async function send(question: string) {
    const text = question.trim();
    if (!text || controller.current) return;
    let id = conversationId;
    const ok = await attempt(async () => {
      id ??= (await startConversation(text)).id;
      await addMessage({ conversationId: id, role: "user", text, cards: [], unverifiedAmounts: [] });
    });
    if (!ok || !id) return;
    setConversationId(id);
    await answer(id, text, messages);
  }

  function retry() {
    if (!failure || controller.current) return;
    // La question est déjà enregistrée : on ne la répète pas dans l'historique envoyé.
    const index = messages.findLastIndex((m) => m.role === "user" && m.text === failure.question);
    void answer(failure.conversationId, failure.question, index < 0 ? messages : messages.slice(0, index));
  }

  function stop() {
    controller.current?.abort();
  }

  function open(id: string | null) {
    stop();
    setFailure(null);
    setConversationId(id);
  }

  return {
    conversationId,
    messages,
    pending: pending?.conversationId === conversationId ? pending : null,
    failure: failure?.conversationId === conversationId ? failure : null,
    send,
    retry,
    stop,
    open,
  };
}
