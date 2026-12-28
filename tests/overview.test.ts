import { describe, expect, it } from "vitest";
import { DEFAULT_HISTORY_FILTERS, resolveFilters } from "@/features/history/history-filters";
import { buildDashboard, buildMonthlyReport, buildOverview, buildTrend, foldCategories, getPeriod, type PeriodKind } from "@/services/finance";
import { sortCategoriesByUsage } from "@/services/usage";
import { formatChange, formatMoney } from "@/utils/money";
import { categories, expense, income } from "./fixtures";

const today = "2026-12-28"; // un lundi
const plain = (s: string) => s.replace(/\u00a0/g, " ");
const report = (list: ReturnType<typeof expense>[]) =>
  buildMonthlyReport(buildOverview(list, getPeriod("month", today), today), categories, (n) => plain(formatMoney(n)));

describe("vue d'ensemble d'une période", () => {
  it("compare un mois en cours au même nombre de jours du mois précédent", () => {
    const list = [
      expense("2026-12-10", 3_000),
      expense("2026-11-10", 2_000),
      expense("2026-11-30", 50_000), // après le 28 : hors comparaison
    ];
    const overview = buildOverview(list, getPeriod("month", today), today);
    expect(overview.comparison.partial).toBe(true);
    expect(overview.variation).toMatchObject({ previous: 2_000, ratio: 0.5 });
  });

  it("compare deux mois terminés en entier", () => {
    const list = [expense("2026-11-30", 3_000), expense("2026-10-31", 2_000)];
    const overview = buildOverview(list, getPeriod("month", "2026-11-15"), today);
    expect(overview.comparison.partial).toBe(false);
    expect(overview.variation.ratio).toBe(0.5);
  });

  it("n'invente pas de pourcentage quand il n'y a rien à comparer", () => {
    // Semaine en cours : lundi seulement. La dépense de mercredi dernier n'entre pas dans la comparaison.
    const list = [expense(today, 1_000), expense("2026-12-23", 9_000)];
    const overview = buildOverview(list, getPeriod("week", today), today);
    expect(overview.variation).toMatchObject({ previous: 0, ratio: null });
    expect(overview.comparison.partial).toBe(true);
  });

  it("calcule la moyenne et les jours sans dépense sur les seuls jours écoulés", () => {
    const overview = buildOverview([expense("2026-12-01", 14_000), expense("2026-12-28", 14_000)], getPeriod("month", today), today);
    expect(overview.perDay).toBe(1_000);
    expect(overview.quietDays).toBe(26);
  });
});

describe("tableau de bord", () => {
  const list = [
    expense(today, 500),
    expense("2026-12-27", 1_000), // dimanche : semaine précédente
    expense("2026-12-22", 2_000),
    expense("2026-12-21", 4_000), // hors des sept derniers jours
    expense("2026-11-05", 8_000),
  ];
  const incomes = [income("2026-12-26", 30_000), income("2026-02-01", 5_000)];
  const at = (kind: PeriodKind) => buildDashboard({ incomes, expenses: list }, getPeriod(kind, today), today);

  it("suit la période choisie", () => {
    const flows = (kind: PeriodKind) => {
      const { income: received, expense: spent, balance, count } = at(kind).flows;
      return [received, spent, balance, count];
    };
    expect(flows("day")).toEqual([0, 500, -500, 1]);
    expect(flows("week")).toEqual([0, 500, -500, 1]);
    expect(flows("month")).toEqual([30_000, 7_500, 22_500, 5]);
    expect(flows("year")).toEqual([35_000, 15_500, 19_500, 7]);
  });

  it("repart de zéro au 1er janvier, sans perdre l'année passée", () => {
    const newYear = "2027-01-01"; // un vendredi
    const flows = (kind: PeriodKind) => {
      const { income: received, expense: spent } = buildDashboard({ incomes, expenses: list }, getPeriod(kind, newYear), newYear).flows;
      return [received, spent];
    };
    expect(flows("day")).toEqual([0, 0]);
    expect(flows("month")).toEqual([0, 0]);
    expect(flows("year")).toEqual([0, 0]);
    // La semaine chevauche les deux années : lundi 28 décembre au dimanche 3 janvier.
    expect(flows("week")).toEqual([0, 500]);
    // Décembre reste consultable, et sert de comparaison à janvier.
    expect(buildOverview(list, getPeriod("month", "2026-12-15"), newYear).summary.total).toBe(7_500);
    expect(buildDashboard({ incomes, expenses: list }, getPeriod("month", newYear), newYear).latest).toHaveLength(5);
  });

  it("mêle les deux types dans les dernières transactions", () => {
    expect(at("day").latest.map((t) => t.amount)).toEqual([500, 1_000, 30_000, 2_000, 4_000]);
  });

  it("reste à zéro sans aucune transaction", () => {
    const { flows, latest } = buildDashboard({ incomes: [], expenses: [] }, getPeriod("month", today), today);
    expect(flows).toMatchObject({ income: 0, expense: 0, balance: 0, count: 0 });
    expect(latest).toEqual([]);
  });
});

describe("courbe d'évolution", () => {
  it("cumule jour après jour et s'arrête aujourd'hui", () => {
    const list = [expense("2026-12-01", 100), expense("2026-12-03", 200), expense("2026-11-02", 50)];
    const trend = buildTrend(list, getPeriod("month", today), getPeriod("month", "2026-11-01"), today);
    expect(trend).toHaveLength(31);
    expect(trend.slice(0, 3).map((p) => [p.currentTotal, p.previousTotal])).toEqual([[100, 0], [100, 50], [300, 50]]);
    expect(trend[27]?.currentTotal).toBe(300);
    expect(trend[28]?.currentTotal).toBeNull(); // 29 décembre : à venir
    expect(trend[30]?.previousTotal).toBeNull(); // novembre n'a que 30 jours
  });
});

describe("regroupement des petites catégories", () => {
  const totals = [40, 25, 15, 10, 6, 3, 1].map((n, i) => ({ categoryId: `c${i}`, total: n * 100, count: 1, share: n / 100 }));

  it("conserve le total", () => {
    const { shown, rest } = foldCategories(totals);
    expect(shown).toHaveLength(5);
    expect(rest).toMatchObject({ total: 400, count: 2 });
    expect([...shown, rest!].reduce((s, c) => s + c.total, 0)).toBe(10_000);
  });

  it("ne regroupe rien jusqu'à six", () => {
    expect(foldCategories(totals.slice(0, 6)).rest).toBeNull();
  });
});

describe("bilan mensuel", () => {
  it("n'écrit que des chiffres calculés", () => {
    const lines = report([
      expense("2026-12-02", 45_000, { categoryId: "cat-logement", description: "Loyer" }),
      expense("2026-12-02", 1_000),
      expense("2026-12-05", 500),
      expense("2026-12-06", 500),
    ]);
    const text = lines.map((l) => plain(`${l.value} ${l.text}`));
    expect(text).toEqual([
      "96 % pour Logement, ta première catégorie. Viennent ensuite Alimentation (4 %).",
      "45 000 FCFA pour ta plus grosse dépense : Loyer, le 2 décembre.",
      "46 000 FCFA le 2 décembre, ta journée la plus dépensière.",
      "3 petites dépenses de 1 000 FCFA ou moins, qui totalisent 2 000 FCFA.",
      "25 jours sans aucune dépense notée.",
    ]);
  });

  it("se tait quand il n'y a rien à résumer", () => {
    expect(report([])).toEqual([]);
    expect(report([expense("2026-12-02", 500)])).toEqual([]);
  });
});

describe("présentation", () => {
  it("dit « Stable » plutôt que « 0 % »", () => {
    expect(formatChange(0.004)).toBe("Stable");
    expect(plain(formatChange(0.234))).toBe("+23 %");
    expect(plain(formatChange(-0.5))).toBe("−50 %");
  });

  it("place les catégories les plus utilisées en premier", () => {
    const list = [
      expense("2026-12-20", 1, { categoryId: "cat-sante" }),
      expense("2026-12-21", 1, { categoryId: "cat-sante" }),
      expense("2026-12-22", 1, { categoryId: "cat-transport" }),
      ...Array.from({ length: 5 }, () => expense("2026-01-01", 1, { categoryId: "cat-famille" })), // trop ancien
    ];
    const order = sortCategoriesByUsage([...categories.values()], list, today).map((c) => c.id);
    expect(order.slice(0, 3)).toEqual(["cat-sante", "cat-transport", "cat-alimentation"]);
    expect(order).toHaveLength(categories.size);
  });
});

describe("filtres de l'historique", () => {
  it("traduit un raccourci en dates, le jour même", () => {
    expect(resolveFilters({ ...DEFAULT_HISTORY_FILTERS, preset: "yesterday" }, today).range).toEqual({ start: "2026-12-27", end: "2026-12-27" });
    expect(resolveFilters(DEFAULT_HISTORY_FILTERS, today).range).toBeNull();
  });

  it("n'applique la période personnalisée que si elle est choisie", () => {
    const custom = { start: "2026-01-01", end: "2026-01-31" };
    expect(resolveFilters({ ...DEFAULT_HISTORY_FILTERS, custom }, today).range).toBeNull();
    expect(resolveFilters({ ...DEFAULT_HISTORY_FILTERS, preset: "custom", custom }, today).range).toEqual(custom);
  });
});
