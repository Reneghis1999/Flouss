"use client";

import { Mic, Square } from "lucide-react";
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
import { useDictation, type DictationProblem } from "./use-dictation";

const KEYBOARD_HINT = "Touche le micro de ton clavier et parle, ou écris ta phrase.";

const PROBLEMS: Record<DictationProblem, string> = {
  unsupported: "L'écoute directe n'est pas disponible ici.",
  blocked: "Le micro est bloqué. Tu peux l'autoriser dans les réglages du téléphone.",
  network: "L'écoute directe a besoin d'Internet.",
  silence: "Je n'ai rien entendu.",
};

/** Une phrase dictée remplit le formulaire. Rien n'est enregistré tant que l'utilisateur n'a pas validé. */
export function VoiceEntry({ form }: { form: TransactionFormState }) {
  const { categoryMap, today, money, settings } = useAppData();
  const id = useId();
  const [heard, setHeard] = useState("");
  /** Saisie de secours. `null` : fermée. */
  const [typed, setTyped] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  /** Montant entendu sans savoir s'il est entré ou sorti. */
  const [asking, setAsking] = useState<number | null>(null);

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
    setAsking(found ? null : entry.amount);
    setMessage(others.length ? `J'ai aussi entendu ${others.map(money.format).join(", ")} : note-le à part, une opération à la fois.` : "");
  }

  const dictation = useDictation((result) => {
    if ("text" in result) void read(result.text);
    else {
      setTyped("");
      setMessage(`${PROBLEMS[result.problem]} ${KEYBOARD_HINT}`);
    }
  });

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
    <div className="space-y-3">
      <button
        type="button"
        onClick={dictation.listening ? dictation.stop : listen}
        className={cn(
          "focus-ring flex min-h-12 w-full items-center gap-3 rounded-xl px-4 py-2 text-left transition-colors",
          dictation.listening ? "bg-foreground text-background" : "bg-secondary hover:bg-accent",
        )}
      >
        {dictation.listening ? (
          <Square className="size-5 shrink-0 fill-current" aria-hidden />
        ) : (
          <Mic className="size-5 shrink-0 text-primary" aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{dictation.listening ? "J'écoute… Touche pour arrêter" : "Dicter"}</span>
          {!dictation.listening && !heard && (
            <span className="block text-sm text-muted-foreground">« J&apos;ai payé 500 francs de taxi »</span>
          )}
        </span>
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
            {money.format(asking)} : argent reçu ou dépensé ?
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Button type="button" variant="secondary" onClick={() => apply(heard, understand(heard, options, "income"))}>
              Reçu
            </Button>
            <Button type="button" variant="secondary" onClick={() => apply(heard, understand(heard, options, "expense"))}>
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
