import { describe, expect, it } from "vitest";
import { createDefaultCategories } from "@/database/default-categories";
import { joinResults } from "@/features/voice/use-dictation";
import { understand } from "@/services/voice";
import type { TransactionType } from "@/types";

const today = "2026-12-31"; // jeudi
const categories = createDefaultCategories(0);
const hear = (text: string, type?: TransactionType) => understand(text, { categories, today }, type);

describe("montants dictés", () => {
  it.each([
    ["j'ai 20 mille francs aujourd'hui", 20_000],
    ["ah j'ai 20 milles francs", 20_000],
    ["j'ai dépensé 20 000 francs", 20_000],
    ["j'ai dépensé 20\u202f000 F CFA", 20_000],
    ["j'ai dépensé 20.000 francs.", 20_000],
    ["payé 500f", 500],
    ["payé 20k", 20_000],
    ["vingt mille francs", 20_000],
    ["deux mille cinq cents", 2_500],
    ["2 mille 500 francs", 2_500],
    ["mille cinq cents francs", 1_500],
    ["quatre-vingt-dix-sept mille", 97_000],
    ["soixante et onze mille deux cent vingt et un francs", 71_221],
    ["1,5 million", 1_500_000],
    ["un million et demi", 1_500_000],
    ["un million deux cent mille francs", 1_200_000],
    ["cent francs", 100],
    ["deux mille cinq", 2_500],
    ["2 mille 5 francs", 2_500],
    ["mille cinq francs", 1_500],
    ["2005 francs", 2_500],
    ["vingt-deux mille cinq", 22_500],
    ["un million deux", 1_200_000],
    ["deux mille dix francs", 2_010],
    ["j'ai acheté 2 pains à 500", 500],
    ["j'ai acheté un pain à deux cents francs", 200],
    ["le 12 décembre j'ai payé 3000", 3_000],
  ])("%s", (text, amount) => {
    const entry = hear(text);
    expect(entry?.amount).toBe(amount);
    expect(entry?.others).toEqual([]);
  });

  it.each(["bonjour", "", "j'ai acheté 2 pains", "j'ai pris un taxi"])("aucun montant : « %s »", (text) => {
    expect(hear(text)).toBeNull();
  });
});

describe("transcription", () => {
  it.each([
    [["j'ai payé", "J'ai payé 500", "j'ai payé 500 francs"], "j'ai payé 500 francs"],
    [["j'ai payé ", " 500 francs"], "j'ai payé 500 francs"],
    [["", "taxi 500", ""], "taxi 500"],
  ])("%j", (parts, text) => expect(joinResults(parts)).toBe(text));
});

describe("entrée ou sortie", () => {
  it.each([
    ["j'ai reçu 20 mille francs", "income"],
    ["mon client m'a payé 50 000", "income"],
    ["on m'a envoyé 10 000 francs", "income"],
    ["maman m'a donné 5000", "income"],
    ["salaire 90 000", "income"],
    ["j'ai donné 5000 à maman", "expense"],
    ["ça m'a coûté 3000 francs", "expense"],
    ["taxi 500", "expense"],
    ["j'ai 20 mille francs aujourd'hui", null],
    ["il me reste 5000 francs", null],
    ["maman 5000", null],
  ] as const)("%s → %s", (text, type) => expect(hear(text)?.type).toBe(type));

  it("suit la réponse de l'utilisateur quand la phrase est ambiguë", () => {
    expect(hear("maman 5000", "income")).toMatchObject({ type: "income", categoryId: "rev-aide" });
    expect(hear("maman 5000", "expense")).toMatchObject({ type: "expense", categoryId: "cat-famille" });
  });
});

describe("détails", () => {
  it("reconnaît catégorie, description, date et mode de paiement", () => {
    expect(hear("J'ai payé 500 francs de taxi hier avec Flooz")).toEqual({
      amount: 500,
      type: "expense",
      categoryId: "cat-transport",
      description: "Taxi",
      date: "2026-12-30",
      paymentMethod: "flooz",
      others: [],
    });
    expect(hear("2000 de médicaments")).toMatchObject({ categoryId: "cat-sante", description: "Médicaments" });
    expect(hear("5000 de cash power")).toMatchObject({ categoryId: "cat-logement", paymentMethod: undefined });
  });

  it("reconnaît une catégorie créée par l'utilisateur", () => {
    const own = { ...categories[0], id: "perso", name: "Tontine" };
    expect(understand("5000 pour la tontine", { categories: [...categories, own], today })).toMatchObject({ type: "expense", categoryId: "perso" });
  });

  it.each([
    ["avant-hier 500 de pain", "2026-12-29"],
    ["500 de pain lundi", "2026-12-28"],
    ["500 de pain jeudi dernier", "2026-12-24"],
    ["500 de pain le 12 décembre", "2026-12-12"],
    ["500 de pain le 1er janvier", "2026-01-01"],
    ["500 de pain le premier décembre", "2026-12-01"],
    ["500 de pain", undefined],
  ])("%s → %s", (text, date) => {
    expect(hear(text)).toMatchObject({ amount: 500, date });
  });

  it("signale les autres montants au lieu de les oublier", () => {
    expect(hear("j'ai dépensé 2000 de taxi et 500 de pain")).toMatchObject({ amount: 2_000, categoryId: "cat-transport", others: [500] });
    expect(hear("j'ai reçu 20 000 francs et j'ai payé 5 000 francs de loyer")).toMatchObject({ amount: 20_000, type: "income", others: [5_000] });
  });
});
