import { afterEach, describe, expect, it, vi } from "vitest";
import { AssistantError, ask, buildContext, recentHistory } from "@/ai/client";
import { readAIConfig, getAIStatus } from "@/ai/server/config";
import { createRateLimiter } from "@/ai/server/rate-limit";
import { getToolSpecs, runTool, type ToolContext } from "@/ai/tools";
import { chatRequestSchema, type ChatEvent, type ChatRequest } from "@/ai/types";
import { extractAmounts, findUnverifiedAmounts } from "@/ai/verify";
import { categories, expense } from "./fixtures";

const expenses = [
  expense("2026-10-15", 4_000, { categoryId: "cat-transport", description: "Taxi aéroport" }),
  expense("2026-11-10", 10_000, { categoryId: "cat-coiffure" }),
  expense("2026-11-20", 6_000, { categoryId: "cat-transport", description: "Taxi" }),
  expense("2026-12-05", 2_000, { categoryId: "cat-coiffure", description: "Secret bien gardé" }),
  expense("2026-12-28", 500),
];
const ctx: ToolContext = { expenses, categories, today: "2026-12-28" };
const december = { debut: "2026-12-01", fin: "2026-12-31" };

afterEach(() => vi.unstubAllGlobals());

describe("outils de l'assistant", () => {
  it("décrit chaque outil par un schéma d'objet", () => {
    const specs = getToolSpecs();
    expect(specs).toHaveLength(6);
    for (const spec of specs) expect(spec.parameters).toMatchObject({ type: "object", additionalProperties: false });
  });

  it("résume une période et une catégorie", () => {
    expect(runTool("resume_periode", december, ctx).data).toMatchObject({
      periode: "Décembre 2026",
      total: 2_500,
      nombre_transactions: 2,
      repartition: [
        { categorie: "Coiffure et soins personnels", total: 2_000, part_en_pourcentage: 80 },
        { categorie: "Alimentation", total: 500, part_en_pourcentage: 20 },
      ],
    });
    const hair = runTool("resume_periode", { debut: "2026-10-01", fin: "2026-12-31", categorie: "coiffure" }, ctx);
    expect(hair.data).toMatchObject({ total: 12_000, nombre_transactions: 2 });
    expect(hair.card).toMatchObject({ type: "summary", total: 12_000 });
  });

  it("compare novembre et décembre", () => {
    const { data } = runTool(
      "comparer_periodes",
      { debut_a: "2026-11-01", fin_a: "2026-11-30", debut_b: "2026-12-01", fin_b: "2026-12-31" },
      ctx,
    );
    expect(data).toMatchObject({
      periode_a: { total: 16_000 },
      periode_b: { total: 2_500 },
      ecart: -13_500,
      ecart_absolu: 13_500,
      evolution_en_pourcentage: -84,
    });
  });

  it("cherche par mot-clé", () => {
    expect(runTool("rechercher_depenses", { texte: "taxi", debut: "2026-10-01", fin: "2026-12-31" }, ctx).data).toMatchObject({
      total: 10_000,
      nombre_transactions: 2,
    });
  });

  it("prévient quand la période n'est pas couverte", () => {
    const { data, card } = runTool("resume_periode", { debut: "2025-01-01", fin: "2025-01-31" }, ctx);
    expect(data?.avertissement).toContain("première dépense enregistrée date du 2026-10-15");
    expect(card).toBeUndefined();
  });

  it("renvoie une erreur exploitable pour un appel incorrect", () => {
    for (const [name, input, message] of [
      ["resume_periode", { debut: "hier", fin: "2026-12-31" }, "AAAA-MM-JJ"],
      ["resume_periode", { debut: "2026-12-31", fin: "2026-12-01" }, "précéder"],
      ["resume_periode", { ...december, categorie: "Voyages" }, "Alimentation"],
      ["evolution_depenses", { debut: "2020-01-01", fin: "2026-12-31", granularite: "jour" }, "Trop de points"],
      ["constructor", {}, "Outil inconnu"],
    ] as const) {
      const run = runTool(name, input, ctx);
      expect(run.isError).toBe(true);
      expect(run.content).toContain(message);
    }
  });
});

describe("vérification des montants", () => {
  it("repère les montants écrits en français", () => {
    expect(extractAmounts("**15 000 FCFA** puis 2\u202f000 F, 500 francs, 12 transactions et 3 fois")).toEqual([15_000, 2_000, 500]);
  });

  it("signale ce qui ne vient d'aucun calcul", () => {
    const sources = { data: [{ total: 2_500, repartition: [{ total: 2_000 }], ecart: -300 }], texts: ["et mes 700 F ?"] };
    expect(findUnverifiedAmounts("2 500 FCFA dont 2 000 FCFA, soit 300 FCFA de moins que 700 F", sources)).toEqual([]);
    expect(findUnverifiedAmounts("Environ 9 999 FCFA", sources)).toEqual([9_999]);
  });
});

describe("échange avec le serveur", () => {
  const options = (question: string) => ({
    question,
    history: [],
    expenses,
    categories,
    settings: { currency: "XOF", currencyNotation: "long" } as const,
    today: "2026-12-28",
    signal: new AbortController().signal,
    onText: vi.fn(),
    onAnalyzing: vi.fn(),
  });

  function mockServer(rounds: ChatEvent[][]) {
    const requests: ChatRequest[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      requests.push(chatRequestSchema.parse(JSON.parse(init.body as string)));
      return new Response(rounds[requests.length - 1].map((e) => `${JSON.stringify(e)}\n`).join(""));
    });
    return requests;
  }

  const call = (name: string, input: unknown): ChatEvent => ({
    type: "tool_calls",
    calls: [{ id: "t1", name, input }],
    providerState: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "tool_use", id: "t1", name, input: input as object }],
  });

  it("calcule sur l'appareil et n'envoie que l'agrégat demandé", async () => {
    const requests = mockServer([
      [call("resume_periode", { ...december, categorie: "Alimentation" })],
      [{ type: "text", delta: "Tu as dépensé " }, { type: "text", delta: "500 FCFA." }, { type: "done" }],
    ]);
    const answer = await ask(options("Combien en alimentation ce mois-ci ?"));
    expect(answer).toMatchObject({ text: "Tu as dépensé 500 FCFA.", unverifiedAmounts: [], cards: [{ type: "summary", total: 500 }] });

    // Le premier appel ne contient aucune dépense, le second uniquement le résultat demandé.
    const everything = JSON.stringify(requests);
    expect(everything).not.toContain("Secret bien gardé");
    expect(everything).not.toContain("Taxi");
    expect(JSON.stringify(requests[0])).not.toMatch(/amount|montant/);
    // Le contenu brut du fournisseur est renvoyé intact.
    expect(requests[1].messages[1]).toMatchObject({ role: "assistant", providerState: [{ signature: "sig" }, { name: "resume_periode" }] });
  });

  it("signale un montant inventé", async () => {
    mockServer([[{ type: "text", delta: "Tu as dépensé 123 456 FCFA." }, { type: "done" }]]);
    expect((await ask(options("Combien ?"))).unverifiedAmounts).toEqual([123_456]);
  });

  it("traite un flux coupé comme une perte de connexion", async () => {
    mockServer([[{ type: "text", delta: "Tu as dép" }]]);
    await expect(ask(options("Combien ?"))).rejects.toMatchObject({ code: "offline" });
    vi.stubGlobal("fetch", async () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(ask(options("Combien ?"))).rejects.toBeInstanceOf(AssistantError);
  });

  it("commence toujours l'historique par une question", () => {
    const history = Array.from({ length: 11 }, (_, i) => ({ role: i % 2 ? ("assistant" as const) : ("user" as const), text: `m${i}` }));
    const recent = recentHistory(history);
    expect(recent[0].role).toBe("user");
    expect(recent.length).toBeLessThanOrEqual(8);
  });

  it("ne donne au contexte que les noms de catégories et des dates", () => {
    expect(buildContext(options(""))).toEqual({
      today: "2026-12-28",
      weekday: "lundi",
      firstExpenseDate: "2026-10-15",
      currency: "FCFA",
      categories: [...categories.values()].map((c) => c.name),
    });
  });
});

describe("configuration serveur", () => {
  it("exige fournisseur, clé et modèle", () => {
    expect(readAIConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "k", AI_MODEL: "m" })).toEqual({
      provider: "anthropic", apiKey: "k", model: "m", baseURL: undefined,
    });
    expect(readAIConfig({ AI_PROVIDER: "anthropic", AI_API_KEY: "", AI_MODEL: "m" })).toBeNull();
    // Une clé seule suffit : Gemini, gratuit, est le choix par défaut.
    expect(readAIConfig({ AI_API_KEY: "k" })).toMatchObject({ provider: "gemini", model: "gemini-3.5-flash-lite" });
    expect(readAIConfig({ AI_PROVIDER: "openai", AI_API_KEY: "k" })).toBeNull();
    expect(readAIConfig({})).toBeNull();
    expect(readAIConfig({ AI_PROVIDER: "autre", AI_API_KEY: "k", AI_MODEL: "m" })).toBeNull();
    expect(JSON.stringify(getAIStatus({ provider: "openai", apiKey: "secret", model: "m" }))).not.toContain("secret");
  });

  it("limite le débit par adresse", () => {
    const allow = createRateLimiter(2, 1_000);
    expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2), allow("a", 1_001)]).toEqual([true, true, false, true, true]);
  });
});
