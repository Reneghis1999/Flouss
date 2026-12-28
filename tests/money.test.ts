import { describe, expect, it } from "vitest";
import { MAX_AMOUNT, formatCompact, formatMoney, formatShare, formatVariation, isValidAmount, parseAmount } from "@/utils/money";

const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("montants", () => {
  it("formate en francs entiers", () => {
    expect(plain(formatMoney(1_250_000))).toBe("1 250 000 FCFA");
    expect(plain(formatMoney(500, { currency: "XOF", notation: "short" }))).toBe("500 F");
  });

  it("lit une saisie libre", () => {
    expect(parseAmount("2 000 F")).toBe(2000);
    expect(parseAmount("00500")).toBe(500);
    expect(parseAmount("0")).toBe(0);
    expect(parseAmount("abc")).toBeNull();
    expect(parseAmount("99999999999999999")).toBe(MAX_AMOUNT);
  });

  it("refuse zéro, négatifs, décimales et valeurs non finies", () => {
    expect(isValidAmount(500)).toBe(true);
    for (const bad of [0, -5, 10.5, NaN, Infinity, "500", null, MAX_AMOUNT + 1]) expect(isValidAmount(bad)).toBe(false);
  });

  it("abrège pour les axes", () => {
    expect([950, 1_500, 15_000, 125_400, 999_960, 1_250_000].map((n) => plain(formatCompact(n)))).toEqual([
      "950", "1,5 k", "15 k", "125 k", "1 M", "1,3 M",
    ]);
  });

  it("n'affiche jamais 0 % pour une part réelle", () => {
    expect(plain(formatShare(0.001))).toBe("< 1 %");
    expect(plain(formatShare(0))).toBe("0 %");
    expect(plain(formatVariation(0.234))).toBe("+23 %");
    expect(plain(formatVariation(-0.5))).toBe("−50 %");
  });
});
