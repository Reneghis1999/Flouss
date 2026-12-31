import { afterEach, describe, expect, it, vi } from "vitest";
import { streamOpenAI } from "@/ai/server/openai";
import { guessVoiceEntry } from "@/ai/server/voice";
import type { VoiceGuess } from "@/ai/types";
import { mergeGuess, understandWithAI } from "@/ai/voice";
import { createDefaultCategories } from "@/database/default-categories";

const options = { categories: createDefaultCategories(0), today: "2026-12-31" };
const empty: VoiceGuess = { montant: null, sens: "inconnu", categorie: null, description: null, date: null };
const gemini = { provider: "gemini", apiKey: "k", model: "gemini-3.5-flash-lite" } as const;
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

describe("Gemini", () => {
  it("attend une fois quand la limite par minute est courte", async () => {
    const fetch = stub(
      new Response('[{"error":{"details":[{"retryDelay":"0s"}]}}]', { status: 429 }),
      new Response('data: {"choices":[{"delta":{"content":"Bonjour"}}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n'),
    );
    const context = { today: "2026-12-31", weekday: "jeudi", firstExpenseDate: null, firstIncomeDate: null, currency: "FCFA", categories: [], incomeCategories: [] };
    const events = await Array.fromAsync(streamOpenAI(gemini, { context, messages: [{ role: "user", text: "Bilan ?" }] }, signal));
    expect(events).toEqual([{ type: "text", delta: "Bonjour" }, { type: "done" }]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0][0]).toBe("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions");
  });

  it("n'attend pas pour une note vocale ni quand le quota du jour est épuisé", async () => {
    const fetch = stub(new Response('[{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProject"},{"retryDelay":"0s"}]}}]', { status: 429 }));
    const request = { text: "20 mille", today: "2026-12-31", weekday: "jeudi", categories: [] };
    await expect(guessVoiceEntry(gemini, request, signal)).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("rend à Gemini la signature de chaque appel, même sans index", async () => {
    const part = (id: string, extra?: object) => ({ id, function: { name: "resume_periode", arguments: "{}" }, ...extra });
    const signature = { extra_content: { google: { thought_signature: "sig" } } };
    const fetch = stub(
      new Response(`data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [part("a", signature), part("b")] }, finish_reason: "stop" }] })}\n\n`),
      new Response('data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n'),
    );
    const context = { today: "2026-12-31", weekday: "jeudi", firstExpenseDate: null, firstIncomeDate: null, currency: "FCFA", categories: [], incomeCategories: [] };
    const user = { role: "user" as const, text: "Bilan ?" };
    const [event] = await Array.fromAsync(streamOpenAI(gemini, { context, messages: [user] }, signal));
    if (event.type !== "tool_calls") throw new Error(event.type);
    expect(event.calls.map((c) => c.id)).toEqual(["a", "b"]);
    const { calls: toolCalls, providerState } = event;
    await Array.fromAsync(streamOpenAI(gemini, { context, messages: [user, { role: "assistant", text: "", toolCalls, providerState }] }, signal));
    const sent = JSON.parse(fetch.mock.calls[1][1].body as string).messages[2].tool_calls;
    expect(sent[0]).toMatchObject(signature);
    expect(sent[1]).not.toHaveProperty("extra_content");
  });

  it("reconnaît une clé refusée", async () => {
    stub(new Response('[{"error":{"code":400,"message":"Please pass a valid API key"}}]', { status: 400 }));
    await expect(guessVoiceEntry(gemini, { text: "20 mille", today: "2026-12-31", weekday: "jeudi", categories: [] }, signal)).rejects.toMatchObject({ code: "auth" });
  });
});
