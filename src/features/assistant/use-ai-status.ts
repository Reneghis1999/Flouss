"use client";

import { useCallback, useEffect, useState } from "react";
import type { AIStatus } from "@/ai/types";
import { useOnline } from "@/hooks/use-online";

export type Availability =
  | { state: "checking" }
  | { state: "offline" }
  | { state: "not-configured" }
  | { state: "ready"; provider: string; reusesData: boolean };

/** Demande au serveur si un fournisseur d'IA est configuré. La clé, elle, ne quitte jamais le serveur. */
export function useAIAvailability(): Availability & { retry: () => void } {
  const online = useOnline();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; status: AIStatus | null } | null>(null);

  useEffect(() => {
    if (!online) return;
    const controller = new AbortController();
    fetch("/api/ai", { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<AIStatus>) : null))
      .catch(() => null)
      .then((status) => {
        if (!controller.signal.aborted) setResult({ attempt, status });
      });
    return () => controller.abort();
  }, [online, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (!online) return { state: "offline", retry };
  if (!result || result.attempt !== attempt) return { state: "checking", retry };
  // En ligne d'après le navigateur, mais le serveur ne répond pas : réseau sans accès réel.
  if (!result.status) return { state: "offline", retry };
  if (!result.status.configured) return { state: "not-configured", retry };
  return { state: "ready", provider: result.status.provider ?? "le fournisseur d'IA", reusesData: result.status.reusesData, retry };
}
