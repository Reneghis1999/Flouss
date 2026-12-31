"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/*
 * Reconnaissance vocale du navigateur : gratuite et sans clé. La voix est transcrite par le service
 * du téléphone (Google ou Apple), jamais par le serveur de FLOUSS.
 *
 * Elle n'est pas garantie partout, surtout dans une application installée sur iPhone, où elle peut
 * démarrer puis rester muette. Des délais évitent donc d'attendre sans fin.
 */

interface Recognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  start(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecognitionConstructor = new () => Recognition;

export type DictationProblem = "unsupported" | "blocked" | "network" | "silence";

/** Dit à l'utilisateur pourquoi l'écoute a échoué. */
export const DICTATION_PROBLEMS: Record<DictationProblem, string> = {
  unsupported: "L'écoute directe n'est pas disponible ici.",
  blocked: "Le micro est bloqué. Tu peux l'autoriser dans les réglages du téléphone.",
  network: "L'écoute directe a besoin d'Internet.",
  silence: "Je n'ai rien entendu.",
};

/** Laisse le temps de répondre à la demande d'accès au micro. */
const START_TIMEOUT = 20_000;
const FIRST_WORD_TIMEOUT = 9_000;
/** iOS ne signale pas toujours la fin de la phrase. */
const END_OF_SPEECH = 2_500;

const PROBLEMS: Record<string, DictationProblem> = {
  "not-allowed": "blocked",
  "audio-capture": "blocked",
  "service-not-allowed": "unsupported",
  "language-not-supported": "unsupported",
  network: "network",
};

/** Certains téléphones Android redonnent toute la phrase à chaque résultat : on ne la garde qu'une fois. */
export function joinResults(parts: readonly string[]): string {
  return parts.reduce((text, part) => {
    const next = part.trim();
    if (next.toLowerCase().startsWith(text.toLowerCase())) return next;
    return next ? `${text} ${next}` : text;
  }, "");
}

export function useDictation(onDone: (result: { text: string } | { problem: DictationProblem }) => void) {
  const [listening, setListening] = useState(false);
  const [text, setText] = useState("");
  const stopRef = useRef<((silent?: boolean) => void) | null>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  // Fermer le formulaire coupe le micro.
  useEffect(() => () => stopRef.current?.(true), []);

  const start = useCallback(() => {
    if (stopRef.current) return;
    const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
    const Constructor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Constructor) {
      done.current({ problem: "unsupported" });
      return;
    }

    const recognition = new Constructor();
    recognition.lang = "fr-FR";
    recognition.interimResults = true;
    let heard = "";
    let problem: DictationProblem = "silence";
    let timer = 0;

    const finish = (silent = false) => {
      if (stopRef.current !== finish) return;
      stopRef.current = null;
      window.clearTimeout(timer);
      recognition.onstart = recognition.onresult = recognition.onerror = recognition.onend = null;
      recognition.abort();
      setListening(false);
      if (silent) return;
      done.current(heard ? { text: heard } : { problem });
    };
    const finishIn = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(finish, delay);
    };

    recognition.onstart = () => finishIn(FIRST_WORD_TIMEOUT);
    recognition.onresult = ({ results }) => {
      heard = joinResults(Array.from(results, (r) => r[0].transcript));
      setText(heard);
      finishIn(END_OF_SPEECH);
    };
    recognition.onerror = ({ error }) => {
      problem = PROBLEMS[error] ?? "silence";
      finish();
    };
    recognition.onend = () => finish();

    stopRef.current = finish;
    setText("");
    setListening(true);
    finishIn(START_TIMEOUT);
    try {
      recognition.start();
    } catch {
      problem = "unsupported";
      finish();
    }
  }, []);

  return { listening, text, start, stop: useCallback(() => stopRef.current?.(), []), cancel: useCallback(() => stopRef.current?.(true), []) };
}
