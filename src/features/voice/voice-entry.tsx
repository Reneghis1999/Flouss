"use client";

import { Square } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { understandWithAI } from "@/ai/voice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { TransactionFormState } from "@/features/transactions/use-transaction-form";
import { useAppData } from "@/hooks/use-app-data";
import { cn } from "@/lib/utils";
import { AI_ENABLED } from "@/lib/app";
import { hasAIConsent } from "@/services/settings";
import { understand, type VoiceEntry as Entry } from "@/services/voice";
import type { TransactionType } from "@/types";
import { useDictation, type DictationProblem } from "./use-dictation";
import { VoiceMic } from "./voice-mic";

const KEYBOARD_HINT = "Touche le micro de ton clavier et parle, ou écris ta phrase.";

const PROBLEMS: Record<DictationProblem, string> = {
  unsupported: "L'écoute directe n'est pas disponible ici.",
  blocked: "Le micro est bloqué. Tu peux l'autoriser dans les réglages du téléphone.",
  network: "L'écoute directe a besoin d'Internet.",
  silence: "Je n'ai rien entendu.",
};

const WAVE = [6, 12, 20, 10, 16, 24, 14, 8, 18, 12, 6];

/** Onde sonore d'une note vocale. Elle bouge pendant l'écoute. */
function Waveform({ moving }: { moving: boolean }) {
  return (
    <span className="flex h-6 shrink-0 items-center gap-[3px] text-primary" aria-hidden>
      {WAVE.map((height, i) => (
        <span
          key={i}
          className={cn("w-[3px] rounded-full bg-current", moving && "motion-safe:animate-pulse")}
          style={{ height, animationDelay: `${(i % 4) * 160}ms`, animationDuration: "700ms" }}
        />
      ))}
    </span>
  );
}

/** Une phrase dictée remplit le formulaire. Rien n'est enregistré tant que l'utilisateur n'a pas validé. */
export function VoiceEntry({ form, autoStart = false }: { form: TransactionFormState; autoStart?: boolean }) {
  const { categoryMap, today, money, settings } = useAppData();
  const id = useId();
  const [heard, setHeard] = useState("");
  /** Saisie de secours. `null` : fermée. */
  const [typed, setTyped] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  /** Opération entendue sans savoir si l'argent est entré ou sorti. */
  const [asking, setAsking] = useState<Entry | null>(null);

  const [thinking, setThinking] = useState(false);
  /** Numéro de la phrase en cours : une réponse de l'IA arrivée trop tard est ignorée. */
  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);

  const options = { categories: [...categoryMap.values()], today };

  async function read(text: string) {
    const current = ++turn.current;
    setThinking(true);
    const entry = await understandWithAI(text, options, AI_ENABLED && navigator.onLine && hasAIConsent(settings));
    if (turn.current !== current) return;
    setThinking(false);
    apply(text, entry);
  }

  function apply(text: string, entry: Entry | null) {
    if (!entry) {
      setHeard("");
      setTyped(text);
      setAsking(null);
      setMessage("Je n'ai pas trouvé de montant dans ta phrase. Corrige-la ou recommence.");
      return;
    }
    const { others, type: found, ...values } = entry;
    // Sans réponse, le montant n'entre pas dans le formulaire : il pourrait être enregistré à l'envers.
    form.fill(found ? { ...values, type: found } : { amount: null });
    setHeard(text);
    setTyped(null);
    setAsking(found ? null : entry);
    setMessage(others.length ? `J'ai aussi entendu ${others.map(money.format).join(", ")} : note-le à part, une opération à la fois.` : "");
  }

  /** Garde ce que l'IA a trouvé, montant compris, même quand les règles de l'appareil ne le voient pas. */
  function answer(type: TransactionType) {
    if (!asking) return;
    const own = understand(heard, options, type);
    apply(heard, { ...asking, type, categoryId: own?.categoryId, description: own?.description ?? asking.description });
  }

  const dictation = useDictation((result) => {
    if ("text" in result) void read(result.text);
    else {
      setTyped("");
      setMessage(`${PROBLEMS[result.problem]} ${KEYBOARD_HINT}`);
    }
  });

  const { listening, start, cancel } = dictation;
  const box = useRef<HTMLDivElement>(null);

  // Ouvert par le micro de la barre du bas : on peut parler tout de suite.
  useEffect(() => {
    if (!autoStart) return;
    // Tout de suite, dans le même geste : un navigateur peut refuser un micro ouvert plus tard.
    start();
  }, [autoStart, start]);

  // Toucher le formulaire, c'est choisir la saisie à la main : la dictée ne doit plus rien y changer.
  useEffect(() => {
    if (!listening && !thinking) return;
    const onPointerDown = (event: PointerEvent) => {
      if (box.current?.contains(event.target as Node)) return;
      cancel();
      turn.current++;
      setThinking(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [listening, thinking, cancel]);

  function listen() {
    turn.current++;
    setThinking(false);
    form.blurAmount();
    setHeard("");
    setTyped(null);
    setMessage("");
    setAsking(null);
    dictation.start();
  }

  return (
    <div ref={box} className="space-y-3">
      <button
        type="button"
        onClick={dictation.listening ? dictation.stop : listen}
        className={cn(
          "focus-ring flex min-h-16 w-full items-center gap-3 rounded-2xl p-2.5 pr-4 text-left transition-colors",
          dictation.listening ? "bg-foreground text-background" : "bg-secondary hover:bg-accent",
        )}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-white">
          {dictation.listening ? <Square className="size-5 fill-current" aria-hidden /> : <VoiceMic />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{dictation.listening ? "J'écoute…" : "Note vocale"}</span>
          <span className={cn("block text-sm", !dictation.listening && "text-muted-foreground")}>
            {dictation.listening ? "Touche pour arrêter" : "« 500 francs de taxi »"}
          </span>
        </span>
        <Waveform moving={dictation.listening} />
      </button>

      <div role="status" className="space-y-3 empty:hidden">
        {dictation.listening && (
          <>
            {dictation.text && <p className="font-medium">« {dictation.text} »</p>}
            <p className="text-sm text-muted-foreground">
              Ta voix est transcrite par le service vocal de ton téléphone ou de ton navigateur. FLOUSS ne l&apos;enregistre pas.
            </p>
          </>
        )}
        {thinking && <p className="text-sm text-muted-foreground">Je lis ta phrase…</p>}
        {heard && !dictation.listening && (
          <p className="text-sm text-muted-foreground">
            Entendu : « {heard} ». {asking === null && "Vérifie, puis enregistre."}
          </p>
        )}
        {message && !dictation.listening && <p className="text-sm font-medium">{message}</p>}
      </div>

      {asking !== null && (
        <div role="group" aria-labelledby={`${id}-question`}>
          <p id={`${id}-question`} className="font-medium">
            {money.format(asking.amount)} : argent reçu ou dépensé ?
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => answer("income")}>
              Reçu
            </Button>
            <Button type="button" variant="secondary" onClick={() => answer("expense")}>
              Dépensé
            </Button>
          </div>
        </div>
      )}

      {typed !== null && (
        <div className="flex gap-2">
          <label htmlFor={`${id}-phrase`} className="sr-only">
            Ta phrase
          </label>
          <Input
            id={`${id}-phrase`}
            autoFocus
            value={typed}
            maxLength={300}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="500 francs de taxi"
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              // Entrée comprend la phrase ; elle n'enregistre pas le formulaire.
              event.preventDefault();
              if (typed.trim()) void read(typed.trim());
            }}
          />
          <Button type="button" variant="secondary" disabled={!typed.trim() || thinking} onClick={() => void read(typed.trim())} className="h-auto">
            Remplir
          </Button>
        </div>
      )}
    </div>
  );
}
