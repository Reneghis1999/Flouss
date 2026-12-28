import { describe, expect, it } from "vitest";
import {
  NO_FILTERS,
  buildInsights,
  buildSeries,
  compareCategories,
  filterTransactions,
  getComparison,
  getPeriod,
  groupByDay,
  highestDay,
  lastMonths,
  presetRange,
  shiftPeriod,
  formatPeriod,
  smallExpenses,
  summarize,
  topExpenses,
  totalsByCategory,
  unusualExpenses,
  variation,
  weekdayStats,
} from "@/services/finance";
import { formatMoney } from "@/utils/money";
import { categories, expense } from "./fixtures";

const today = "2026-12-28";
const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("statistiques", () => {
  const list = [
    expense("2026-12-28", 500),
    expense("2026-12-28", 2_000, { categoryId: "cat-coiffure" }),
    expense("2026-12-27", 5_000, { categoryId: "cat-internet" }),
    expense("2026-11-10", 1_000),
  ];

  it("résume une liste, vide comprise", () => {
    expect(summarize(list)).toMatchObject({ total: 8_500, count: 4, average: 2_125, largest: { amount: 5_000 } });
    expect(summarize([])).toEqual({ total: 0, count: 0, average: 0, largest: null });
  });

  it("répartit par catégorie ; les parts totalisent 1", () => {
    const totals = totalsByCategory(list);
    expect(totals.map((t) => [t.categoryId, t.total, t.count])).toEqual([
      ["cat-internet", 5_000, 1],
      ["cat-coiffure", 2_000, 1],
      ["cat-alimentation", 1_500, 2],
    ]);
    expect(totals.reduce((s, t) => s + t.share, 0)).toBeCloseTo(1);
  });

  it("trouve la journée la plus dépensière", () => {
    expect(highestDay(list)).toEqual({ date: "2026-12-27", total: 5_000 });
    expect(highestDay([])).toBeNull();
  });

  it("garde les jours sans dépense dans une série", () => {
    const series = buildSeries(list, { start: "2026-12-22", end: today }, "day");
    expect(series.map((p) => p.total)).toEqual([0, 0, 0, 0, 0, 5_000, 2_500]);
  });

  it("borne les semaines et les mois à la plage demandée", () => {
    const weeks = buildSeries(list, { start: "2026-12-01", end: "2026-12-31" }, "week");
    expect(weeks[0]).toMatchObject({ start: "2026-12-01", end: "2026-12-06" });
    expect(weeks.at(-1)).toMatchObject({ start: "2026-12-28", end: "2026-12-31", total: 2_500 });
    expect(lastMonths(list, today, 3).map((p) => [p.start, p.total])).toEqual([
      ["2026-10-01", 0],
      ["2026-11-01", 1_000],
      ["2026-12-01", 7_500],
    ]);
  });

  it("ne donne pas de pourcentage sans base de comparaison", () => {
    expect(variation(1_000, 0)).toEqual({ current: 1_000, previous: 0, delta: 1_000, ratio: null });
    expect(variation(1_500, 1_000).ratio).toBe(0.5);
  });

  it("compare les catégories, disparues comprises", () => {
    const [first, last] = compareCategories(
      [expense(today, 3_000)],
      [expense(today, 1_000), expense(today, 4_000, { categoryId: "cat-shopping" })],
    );
    expect(first).toMatchObject({ categoryId: "cat-alimentation", delta: 2_000, ratio: 2 });
    expect(last).toMatchObject({ categoryId: "cat-shopping", current: 0, delta: -4_000, ratio: -1 });
  });

  it("classe les plus grosses dépenses sans modifier la liste", () => {
    const before = list.map((e) => e.id);
    expect(topExpenses(list, 2).map((e) => e.amount)).toEqual([5_000, 2_000]);
    expect(list.map((e) => e.id)).toEqual(before);
  });

  it("moyenne les jours de la semaine sur toutes leurs occurrences", () => {
    const stats = weekdayStats([expense("2026-12-07", 4_000)], { start: "2026-12-01", end: "2026-12-28" });
    expect(stats[0]).toMatchObject({ weekday: 0, total: 4_000, averagePerDay: 1_000 });
  });

  it("compte les petites dépenses, seuil inclus", () => {
    expect(smallExpenses(list)).toEqual({ count: 2, total: 1_500, limit: 1_000 });
  });

  it("ne signale une dépense inhabituelle qu'avec assez d'historique", () => {
    const routine = Array.from({ length: 12 }, (_, i) => expense("2026-12-10", 1_000 + i * 10));
    const big = expense("2026-12-11", 40_000);
    expect(unusualExpenses([...routine, big])).toMatchObject([{ expense: { id: big.id }, average: 1_055 }]);
    expect(unusualExpenses([...routine.slice(0, 5), big])).toEqual([]);
    expect(unusualExpenses(routine)).toEqual([]);
  });
});

describe("périodes", () => {
  it("calcule les périodes calendaires et leurs voisines", () => {
    expect(getPeriod("week", "2027-01-01")).toMatchObject({ start: "2026-12-28", end: "2027-01-03" });
    expect(getPeriod("quarter", today)).toMatchObject({ start: "2026-10-01", end: "2026-12-31" });
    expect(shiftPeriod(getPeriod("month", "2026-03-31"), -1)).toMatchObject({ start: "2026-02-01", end: "2026-02-28" });
    expect(formatPeriod(getPeriod("quarter", today))).toBe("4e trimestre 2026");
  });

  it("compare une période en cours à la même durée écoulée", () => {
    expect(getComparison(getPeriod("month", today), "2026-12-10")).toEqual({
      current: { start: "2026-12-01", end: "2026-12-10" },
      previous: { start: "2026-11-01", end: "2026-11-10" },
      partial: true,
    });
    // 30 mars → février n'a que 28 jours : on ne déborde pas sur mars.
    expect(getComparison(getPeriod("month", "2026-03-30"), "2026-03-30").previous).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
    expect(getComparison(getPeriod("month", "2026-11-05"), today)).toMatchObject({
      partial: false,
      previous: { start: "2026-10-01", end: "2026-10-31" },
    });
  });

  it("définit les filtres rapides", () => {
    expect(presetRange("yesterday", "2027-01-01")).toEqual({ start: "2026-12-31", end: "2026-12-31" });
    expect(presetRange("quarter", today)).toEqual({ start: "2026-09-29", end: today });
    expect(presetRange("year", today)).toEqual({ start: "2026-01-01", end: "2026-12-31" });
  });
});

describe("filtres et recherche", () => {
  const cafe = expense("2026-12-28", 500, { description: "Café glacé", paymentMethod: "cash" });
  const taxi = expense("2026-12-27", 2_000, { categoryId: "cat-transport", description: "Zem", paymentMethod: "flooz" });
  const old = expense("2026-10-01", 20_000, { categoryId: "cat-shopping" });
  const all = [old, taxi, cafe];
  const search = (query: string) => filterTransactions(all, categories, { ...NO_FILTERS, query }).map((e) => e.id);

  it("cherche sans tenir compte des accents ni de la casse", () => {
    expect(search("CAFE")).toEqual([cafe.id]);
    expect(search("flooz transport")).toEqual([taxi.id]);
    expect(search("octobre")).toEqual([old.id]);
    expect(search("2 000")).toEqual([taxi.id, old.id]);
    expect(search("inconnu")).toEqual([]);
  });

  it("combine catégorie, dates et montants", () => {
    const run = (f: Partial<typeof NO_FILTERS>) => filterTransactions(all, categories, { ...NO_FILTERS, ...f }).map((e) => e.id);
    expect(run({ categoryIds: ["cat-transport", "cat-shopping"] })).toEqual([taxi.id, old.id]);
    expect(run({ range: { start: "2026-12-27", end: "2026-12-28" }, minAmount: 1_000 })).toEqual([taxi.id]);
    expect(run({ maxAmount: 500 })).toEqual([cafe.id]);
    expect(run({ order: "oldest" })).toEqual([old.id, taxi.id, cafe.id]);
  });

  it("regroupe par journée avec un sous-total", () => {
    const second = expense("2026-12-28", 700);
    const groups = groupByDay(filterTransactions([...all, second], categories, NO_FILTERS));
    expect(groups.map((g) => [g.date, g.expense, g.items.length])).toEqual([
      ["2026-12-28", 1_200, 2],
      ["2026-12-27", 2_000, 1],
      ["2026-10-01", 20_000, 1],
    ]);
  });
});

describe("observations locales", () => {
  const run = (expenses: ReturnType<typeof expense>[]) =>
    buildInsights({ expenses, categories, today, money: (n) => formatMoney(n) }).map((i) => ({ ...i, text: plain(i.text) }));

  it("ne dit rien sans données", () => {
    expect(run([])).toEqual([]);
  });

  it("n'énonce que des chiffres exacts", () => {
    const insights = run([
      expense(today, 10_000, { categoryId: "cat-transport" }),
      expense(today, 5_000),
      expense(today, 1_000),
      expense("2026-11-05", 5_000, { categoryId: "cat-transport" }),
    ]);
    const texts = insights.map((i) => i.text);
    expect(texts).toContain("Tu as déjà dépensé 16 000 FCFA aujourd'hui.");
    expect(texts).toContain("Transport : 63 % de tes dépenses cette semaine.");
    expect(texts).toContain("Tu as noté 3 dépenses ce mois-ci.");
    expect(texts).toContain("Transport : +100 % par rapport au mois dernier à la même date (5 000 FCFA → 10 000 FCFA).");
  });

  it("signale un oubli probable", () => {
    expect(run([expense("2026-12-24", 500)])[0]).toMatchObject({
      kind: "gap",
      text: "Ta dernière dépense notée date du 24 décembre, il y a 4 jours.",
    });
  });
});
