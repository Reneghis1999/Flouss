import { afterEach, describe, expect, it, vi } from "vitest";
import { streamOpenAI } from "@/ai/server/openai";
import { guessVoiceEntry } from "@/ai/server/voice";
import type { VoiceGuess } from "@/ai/types";
import { mergeGuess, understandWithAI } from "@/ai/voice";
import { createDefaultCategories } from "@/database/default-categories";

const options = { categories: createDefaultCategories(0), today: "2026-12-31" };
const empty: VoiceGuess = { montant: null, sens: null, categorie: null, description: null, date: null };
const groq = { provider: "groq", apiKey: "k", model: "openai/gpt-oss-120b" } as const;
const signal = new AbortController().signal;

afterEach(() => vi.unstubAllGlobals());

const stub = (...responses: Response[]) => {
  const fetch = vi.fn(async (...args: [string, RequestInit]) => (void args, responses.shift()!));
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

describe("note vocale avec l'IA", () => {
  it("comprend « j'ai 20 mille francs aujourd'hui » comme un revenu", async () => {
    const fetch = stub(Response.json({ ...empty, montant: 20_000, sens: "revenu", categorie: "Autres revenus" }));
    const entry = await understandWithAI("J'ai 20 mille francs aujourd'hui", options, true);
    expect(entry).toMatchObject({ amount: 20_000, type: "income", categoryId: "rev-autres", date: "2026-12-31" });
    // Des noms de catégories et la phrase, rien d'autre.
    expect(Object.keys(JSON.parse(fetch.mock.calls[0][1].body as string))).toEqual(["text", "today", "weekday", "categories"]);
  });

  it("n'appelle pas l'IA sans accord, ni quand l'appareil a tout compris", async () => {
    const fetch = stub();
    expect(await understandWithAI("J'ai 20 mille francs", options, false)).toMatchObject({ amount: 20_000, type: null });
    expect(await understandWithAI("J'ai payé 500 francs de taxi", options, true)).toMatchObject({ categoryId: "cat-transport" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("garde la lecture de l'appareil quand le quota est épuisé ou la réponse illisible", async () => {
    for (const response of [Response.json({ type: "error", code: "rate_limited" }, { status: 429 }), Response.json({ montant: "?" })]) {
      stub(response);
      expect(await understandWithAI("J'ai 20 mille francs", options, true)).toMatchObject({ amount: 20_000, type: null });
    }
  });

  it("ne laisse pas l'IA changer un montant entendu ni proposer n'importe quoi", () => {
    const heard = { amount: 500, type: "expense" as const, others: [] };
    expect(mergeGuess(heard, { ...empty, montant: 9_999, sens: "revenu", categorie: "Salaire", date: "2027-05-01" }, options)).toMatchObject({
      amount: 500, type: "expense", categoryId: undefined, date: undefined,
    });
    expect(mergeGuess(null, empty, options)).toBeNull();
  });
});

describe("Groq", () => {
  it("attend une fois quand la limite par minute est courte", async () => {
    const fetch = stub(
      new Response("", { status: 429, headers: { "retry-after": "0" } }),
      new Response('data: {"choices":[{"delta":{"content":"Bonjour"}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'),
    );
    const context = { today: "2026-12-31", weekday: "jeudi", firstExpenseDate: null, currency: "FCFA", categories: [] };
    const events = await Array.fromAsync(streamOpenAI(groq, { context, messages: [{ role: "user", text: "Bilan ?" }] }, signal));
    expect(events).toEqual([{ type: "text", delta: "Bonjour" }, { type: "done" }]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
  });

  it("n'attend pas pour une note vocale ni pour une longue limite", async () => {
    const fetch = stub(new Response("", { status: 429, headers: { "retry-after": "600" } }));
    const request = { text: "20 mille", today: "2026-12-31", weekday: "jeudi", categories: [] };
    await expect(guessVoiceEntry(groq, request, signal)).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
