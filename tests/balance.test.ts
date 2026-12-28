import { describe, expect, it } from "vitest";
import {
  NO_FILTERS,
  buildBalanceSeries,
  buildBudgetReport,
  buildFlowOverview,
  buildFlowSeries,
  buildInsights,
  buildOverview,
  compareFlows,
  expenseTotal,
  filterTransactions,
  flowsIn,
  formatPeriod,
  getComparison,
  getPeriod,
  groupByDay,
  groupByMonth,
  incomeTotal,
  shiftPeriod,
  splitTransactions,
  theoreticalBalance,
  totalsByCategory,
} from "@/services/finance";
import type { Budget, Transaction } from "@/types";
import { moneyTicks } from "@/utils/money";
import { categories, expense, income } from "./fixtures";

const today = "2026-12-28";
const december = getPeriod("month", today);

const incomes = [
  income("2026-11-28", 200_000),
  income("2026-12-01", 250_000),
  income("2026-12-15", 60_000, { categoryId: "rev-freelance" }),
  income("2026-12-15", 15_000, { categoryId: "rev-cadeau" }),
];
const expenses = [
  expense("2026-11-10", 90_000, { categoryId: "cat-logement" }),
  expense("2026-12-02", 100_000, { categoryId: "cat-logement" }),
  expense("2026-12-15", 20_000),
  expense("2026-12-28", 5_000, { categoryId: "cat-transport" }),
];
const ledger = { incomes, expenses };
const all: Transaction[] = [...expenses, ...incomes];

describe("solde théorique", () => {
  it("vaut les revenus moins les dépenses", () => {
    expect(incomeTotal(incomes, december)).toBe(325_000);
    expect(expenseTotal(expenses, december)).toBe(125_000);
    expect(theoreticalBalance(325_000, 125_000)).toBe(200_000);
    expect(flowsIn(ledger, december)).toEqual({ income: 325_000, expense: 125_000, balance: 200_000 });
  });

  it("devient négatif sans revenu noté, et nul sans rien", () => {
    expect(flowsIn({ incomes: [], expenses }, december).balance).toBe(-125_000);
    expect(flowsIn({ incomes: [], expenses: [] }, december)).toEqual({ income: 0, expense: 0, balance: 0 });
  });

  it("reste exact sur de très gros montants entiers", () => {
    const big = Array.from({ length: 1_000 }, () => income(today, 999_999_999));
    expect(flowsIn({ incomes: big, expenses: [expense(today, 1)] }, december).balance).toBe(999_999_998_999);
  });

  it("sépare les deux listes sans rien perdre", () => {
    const split = splitTransactions(all);
    expect(split.incomes).toEqual(incomes);
    expect(split.expenses).toEqual(expenses);
  });

  it("compte une transaction à sa date réelle, pas à sa date de saisie", () => {
    const late = income("2026-11-30", 40_000, { createdAt: Date.UTC(2026, 11, 28), updatedAt: Date.UTC(2026, 11, 28) });
    const withLate = { incomes: [...incomes, late], expenses };
    expect(flowsIn(withLate, december).income).toBe(325_000);
    expect(flowsIn(withLate, getPeriod("month", "2026-11-15")).income).toBe(240_000);
  });

  it("sort d'une période quand sa date est corrigée", () => {
    const moved = { incomes: incomes.map((i) => (i.amount === 60_000 ? { ...i, date: "2026-11-15" } : i)), expenses };
    expect(flowsIn(moved, december).balance).toBe(140_000);
  });
});

describe("indicateurs d'une période", () => {
  it("donne totaux, nombres, moyennes et plus gros montants", () => {
    const overview = buildFlowOverview(ledger, december, today);
    expect(overview).toMatchObject({ income: 325_000, expense: 125_000, balance: 200_000, count: 6, partial: true });
    expect(overview.incomes).toMatchObject({ count: 3, average: 108_333, largest: { amount: 250_000 } });
    expect(overview.expenses).toMatchObject({ count: 3, average: 41_667, largest: { amount: 100_000 } });
  });

  it("compare au même nombre de jours écoulés", () => {
    const { comparison } = buildFlowOverview(ledger, december, "2026-12-15");
    // Du 1er au 15 : le salaire du 28 novembre ne compte pas encore.
    expect(comparison.income).toMatchObject({ current: 325_000, previous: 0, ratio: null });
    expect(comparison.expense).toMatchObject({ current: 120_000, previous: 90_000 });
    expect(comparison.balance).toEqual({ current: 205_000, previous: -90_000, delta: 295_000 });
  });

  it("compare deux périodes au choix", () => {
    const { income: i, expense: e, balance } = compareFlows(ledger, december, getPeriod("month", "2026-11-01"));
    expect(i.ratio).toBeCloseTo(0.625);
    expect(e.delta).toBe(35_000);
    expect(balance.delta).toBe(90_000);
  });

  it("gère l'année, bissextile comprise", () => {
    const year = getPeriod("year", today);
    expect(year).toEqual({ kind: "year", start: "2026-01-01", end: "2026-12-31" });
    expect(formatPeriod(year)).toBe("Année 2026");
    expect(shiftPeriod(year, -1)).toMatchObject({ start: "2025-01-01", end: "2025-12-31" });
    expect(getComparison(getPeriod("year", "2028-02-29"), "2028-02-29").previous).toEqual({ start: "2027-01-01", end: "2027-03-01" });
    expect(flowsIn(ledger, year).balance).toBe(310_000);
  });
});

describe("séries", () => {
  it("sépare entrées et sorties par jour, semaine ou mois", () => {
    const year = getPeriod("year", today);
    const months = buildFlowSeries(ledger, year, "month");
    expect(months).toHaveLength(12);
    expect(months[10]).toMatchObject({ start: "2026-11-01", income: 200_000, expense: 90_000, balance: 110_000, count: 2 });
    for (const step of ["day", "week", "month"] as const) {
      const points = buildFlowSeries(ledger, year, step);
      expect(points.reduce((s, p) => s + p.income, 0)).toBe(525_000);
      expect(points.reduce((s, p) => s + p.expense, 0)).toBe(215_000);
    }
  });

  it("cumule le solde depuis le début de la période et s'arrête aujourd'hui", () => {
    const series = buildBalanceSeries(ledger, december, today);
    const at = (date: string) => series.find((p) => p.date === date)?.balance;
    expect(at("2026-12-01")).toBe(250_000);
    expect(at("2026-12-02")).toBe(150_000);
    expect(at("2026-12-14")).toBe(150_000);
    expect(at("2026-12-15")).toBe(205_000);
    // Le dernier point est exactement le solde affiché.
    expect(at("2026-12-28")).toBe(flowsIn(ledger, december).balance);
    expect(at("2026-12-29")).toBeNull();
  });

  it("va jusqu'à une transaction datée de plus tard, pour finir sur le solde affiché", () => {
    const later = { incomes, expenses: [...expenses, expense("2026-12-30", 1_000)] };
    const series = buildBalanceSeries(later, december, today);
    expect(series.find((p) => p.date === "2026-12-30")?.balance).toBe(flowsIn(later, december).balance);
    expect(series.at(-1)?.balance).toBeNull();
  });
});

describe("regroupements", () => {
  it("répartit les revenus par source", () => {
    expect(totalsByCategory(incomes).map((c) => [c.categoryId, c.total])).toEqual([
      ["rev-salaire", 450_000],
      ["rev-freelance", 60_000],
      ["rev-cadeau", 15_000],
    ]);
  });

  it("regroupe par jour et par mois sans mélanger les deux sens", () => {
    const sorted = filterTransactions(all, categories, NO_FILTERS);
    expect(groupByDay(sorted).find((g) => g.date === "2026-12-15")).toMatchObject({ income: 75_000, expense: 20_000 });
    expect(groupByMonth(sorted).map((g) => [g.date, g.income, g.expense, g.items.length])).toEqual([
      ["2026-12-01", 325_000, 125_000, 6],
      ["2026-11-01", 200_000, 90_000, 2],
    ]);
  });

  it("filtre par type et retrouve un revenu par son type ou sa source", () => {
    const run = (filters: Partial<typeof NO_FILTERS>) => filterTransactions(all, categories, { ...NO_FILTERS, ...filters });
    expect(run({ type: "income" })).toHaveLength(4);
    expect(run({ type: "expense" })).toHaveLength(4);
    expect(run({ query: "revenu" }).every((t) => t.type === "income")).toBe(true);
    expect(run({ query: "freelance" })).toHaveLength(1);
    // « 20 000 » : ni le « 20 » de 2026, ni les « 000 » d'un autre montant.
    expect(filterTransactions([income("2026-12-20", 150_000), income("2026-12-20", 20_000)], new Map(), { ...NO_FILTERS, query: "20 000" })).toHaveLength(1);
    expect(run({ type: "expense", query: "salaire" })).toEqual([]);
  });
});

describe("les revenus ne changent rien aux calculs de dépenses", () => {
  it("bilan et observations ne voient que les dépenses", () => {
    const only = splitTransactions(all).expenses;
    const overview = buildOverview(only, december, today);
    expect(overview.summary).toMatchObject({ total: 125_000, count: 3 });
    expect(overview.categories.some((c) => c.categoryId.startsWith("rev-"))).toBe(false);
    const texts = buildInsights({ expenses: only, categories, today, money: String }).map((i) => i.text);
    expect(texts.join(" ")).not.toMatch(/250000|Salaire/);
  });
});

describe("budgets", () => {
  const budget = (categoryId: string, amount: number): Budget => ({ categoryId, amount, createdAt: 0, updatedAt: 0 });

  it("mesure prévu, dépensé, restant et part consommée", () => {
    const { categories: usage, total } = buildBudgetReport(
      [budget("cat-logement", 90_000), budget("cat-alimentation", 40_000), budget("cat-transport", 6_000), budget("cat-loisirs", 10_000)],
      expenses,
      december,
    );
    expect(usage.map((u) => [u.categoryId, u.planned, u.spent, u.remaining, u.state])).toEqual([
      ["cat-logement", 90_000, 100_000, -10_000, "over"],
      ["cat-transport", 6_000, 5_000, 1_000, "near"],
      ["cat-alimentation", 40_000, 20_000, 20_000, "ok"],
      ["cat-loisirs", 10_000, 0, 10_000, "ok"],
    ]);
    expect(usage[2].ratio).toBe(0.5);
    expect(total).toMatchObject({ planned: 146_000, spent: 125_000, remaining: 21_000 });
  });

  it("distingue atteint et dépassé, et repart de zéro chaque mois", () => {
    const list = [budget("cat-logement", 100_000)];
    expect(buildBudgetReport(list, expenses, december).categories[0].state).toBe("reached");
    expect(buildBudgetReport(list, expenses, getPeriod("month", "2027-01-05")).categories[0]).toMatchObject({ spent: 0, state: "ok" });
  });
});

describe("graduations des montants", () => {
  it("sont rondes, couvrent les valeurs et contiennent zéro", () => {
    expect(moneyTicks([150_000, 57_000])).toEqual([0, 50_000, 100_000, 150_000]);
    expect(moneyTicks([147_000, -190_600])).toEqual([-200_000, -100_000, 0, 100_000, 200_000]);
    expect(moneyTicks([-4_500])).toEqual([-6_000, -4_000, -2_000, 0]);
    expect(moneyTicks([3])).toEqual([0, 1, 2, 3]);
    expect(moneyTicks([])).toEqual([0, 1]);
  });
});
