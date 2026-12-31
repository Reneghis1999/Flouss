import type { Category, ISODate, Settings } from "@/types";
import { WEEKDAYS_LONG, weekdayIndex } from "@/utils/dates";
import { currencyLabel } from "@/utils/money";
import { readLines } from "./stream";
import { runTool, type ToolContext } from "./tools";
import type { AnalysisCard, ChatContext, ChatErrorCode, ChatEvent, ChatMessage, ChatRequest, ToolCall } from "./types";
import { findUnverifiedAmounts } from "./verify";

const MAX_ROUNDS = 5;
const MAX_CARDS = 3;
/** Messages précédents joints à une question, en texte seul, pour comprendre « et en novembre ? ». */
const HISTORY_LENGTH = 8;

export class AssistantError extends Error {
  constructor(readonly code: ChatErrorCode | "offline") {
    super(code);
  }
}

export interface AskOptions extends ToolContext {
  question: string;
  history: readonly { role: "user" | "assistant"; text: string }[];
  settings: Pick<Settings, "currency" | "currencyNotation">;
  signal: AbortSignal;
  onText: (text: string) => void;
  onAnalyzing: () => void;
}

export interface Answer {
  text: string;
  cards: AnalysisCard[];
  unverifiedAmounts: number[];
}

export function buildContext(options: Pick<AskOptions, "expenses" | "incomes" | "categories" | "settings" | "today">): ChatContext {
  const { expenses, incomes, categories, settings, today } = options;
  const first = (items: readonly { date: ISODate }[]) => items.reduce<ISODate | null>((min, e) => (!min || e.date < min ? e.date : min), null);
  const names = (type: Category["type"]) => [...categories.values()].filter((c) => c.type === type).map((c) => c.name);
  return {
    today,
    weekday: WEEKDAYS_LONG[weekdayIndex(today)],
    firstExpenseDate: first(expenses),
    firstIncomeDate: first(incomes),
    currency: currencyLabel({ currency: settings.currency, notation: settings.currencyNotation }),
    categories: names("expense"),
    incomeCategories: names("income"),
  };
}

/** Derniers messages, en commençant toujours par une question de l'utilisateur. */
export function recentHistory(history: AskOptions["history"]): ChatMessage[] {
  const recent = history.filter((m) => m.text).slice(-HISTORY_LENGTH);
  while (recent[0]?.role === "assistant") recent.shift();
  return recent.map(({ role, text }) =>
    role === "user" ? { role, text: text.slice(0, 4_000) } : { role, text: text.slice(0, 20_000) },
  );
}

async function post(request: ChatRequest, signal: AbortSignal): Promise<Response> {
  let response: Response;
  try {
    response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AssistantError("offline");
  }
  if (!response.ok) {
    const event = (await response.json().catch(() => null)) as ChatEvent | null;
    throw new AssistantError(event?.type === "error" ? event.code : "unknown");
  }
  return response;
}

/**
 * Pose une question à FLOUSS AI.
 *
 * Le modèle demande des analyses, l'appareil les calcule sur IndexedDB et ne renvoie que le
 * résultat. La liste des transactions n'est jamais transmise.
 */
export async function ask(options: AskOptions): Promise<Answer> {
  const { question, history, signal, onText, onAnalyzing } = options;
  const context = buildContext(options);
  const previous = recentHistory(history);
  const messages: ChatMessage[] = [...previous, { role: "user", text: question }];
  const cards: AnalysisCard[] = [];
  const data: unknown[] = [];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let text = "";
    let calls: ToolCall[] = [];
    let providerState: Record<string, unknown>[] | undefined;
    let finished = false;

    const response = await post({ context, messages }, signal);
    try {
      for await (const line of readLines(response.body!)) {
        const event = JSON.parse(line) as ChatEvent;
        if (event.type === "text") onText((text += event.delta));
        else if (event.type === "tool_calls") ({ calls, providerState } = event);
        else if (event.type === "error") throw new AssistantError(event.code);
        if (event.type === "tool_calls" || event.type === "done") finished = true;
      }
    } catch (error) {
      if (signal.aborted || error instanceof AssistantError) throw error;
      throw new AssistantError("offline");
    }
    // Un flux coupé net (réseau perdu) ne doit pas passer pour une réponse complète.
    if (!finished) throw new AssistantError("offline");

    if (!calls.length) {
      if (!text.trim()) throw new AssistantError("unknown");
      const texts = [question, ...previous.map((m) => ("text" in m ? m.text : ""))];
      return { text: text.trim(), cards: cards.slice(0, MAX_CARDS), unverifiedAmounts: findUnverifiedAmounts(text, { data, texts }) };
    }

    onAnalyzing();
    const results = calls.map((call) => {
      const run = runTool(call.name, call.input, options);
      if (run.data) data.push(run.data);
      if (run.card) cards.push(run.card);
      return { id: call.id, content: run.content, isError: run.isError };
    });
    messages.push({ role: "assistant", text, toolCalls: calls, providerState }, { role: "tool", results });
  }
  throw new AssistantError("unknown");
}
