import { z } from "zod";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import {
  buildBudgetReport,
  buildFlowSeries,
  buildSavingsReport,
  buildSeries,
  compareCategories,
  dailyAverage,
  filterRange,
  flowsIn,
  highestDay,
  matchesQuery,
  netSavings,
  smallExpenses,
  sortTransactions,
  summarize,
  totalsByCategory,
  unusualExpenses,
  variation,
  weekdayStats,
  type DateRange,
  type Granularity,
} from "@/services/finance";
import type { Budget, Category, Expense, Income, ISODate, SavingsGoal, SavingsMove, Transaction, TransactionType } from "@/types";
import {
  WEEKDAYS_LONG,
  diffDays,
  endOfMonth,
  formatMonth,
  formatRange,
  isISODate,
  startOfMonth,
} from "@/utils/dates";
import { normalizeText } from "@/utils/text";
import type { AnalysisCard, CardCategory } from "./types";

/*
 * Les outils de FLOUSS AI.
 *
 * Le serveur ne transmet au modèle que leurs descriptions. Leur exécution a lieu ici, sur
 * l'appareil, avec les fonctions déterministes de `services/finance`. Le modèle reçoit
 * uniquement le résultat agrégé de l'outil qu'il a choisi.
 */

export interface ToolContext {
  expenses: readonly Expense[];
  incomes: readonly Income[];
  budgets: readonly Budget[];
  savingsGoals: readonly SavingsGoal[];
  savingsMoves: readonly SavingsMove[];
  categories: ReadonlyMap<string, Category>;
  today: ISODate;
}

export interface ToolOutput {
  data: Record<string, unknown>;
  card?: AnalysisCard;
}

/** Erreur renvoyée au modèle pour qu'il corrige son appel. */
export class ToolInputError extends Error {}

const date = (description: string) =>
  z.string().refine(isISODate, "Date attendue au format AAAA-MM-JJ").describe(`${description}, au format AAAA-MM-JJ`);
const debut = date("Premier jour inclus");
const fin = date("Dernier jour inclus");
const categorie = z
  .string()
  .optional()
  .describe("Nom exact d'une catégorie de dépense, ou d'une source si `type` vaut revenus. Omettre pour tout prendre.");
const type = z.enum(["depenses", "revenus"]).optional().describe("Argent sorti ou argent reçu. « depenses » par défaut.");

const kindOf = (value: "depenses" | "revenus" | undefined): TransactionType => (value === "revenus" ? "income" : "expense");

const MAX_LISTED = 10;
const MAX_POINTS = 62;

function toRange(start: ISODate, end: ISODate): DateRange {
  if (start > end) throw new ToolInputError("La date de début doit précéder la date de fin.");
  return { start, end };
}

function resolveCategory(name: string | undefined, { categories }: ToolContext, kind: TransactionType): Category | null {
  if (!name) return null;
  const key = normalizeText(name);
  const all = [...categories.values()].filter((c) => c.type === kind);
  const exact = all.find((c) => normalizeText(c.name) === key || c.id === name);
  if (exact) return exact;
  const partial = all.filter((c) => normalizeText(c.name).includes(key));
  if (partial.length === 1) return partial[0];
  throw new ToolInputError(
    `Catégorie « ${name} » introuvable. Catégories existantes : ${all.map((c) => c.name).join(", ")}.`,
  );
}

/** Des dépenses seules ou des revenus seuls, jamais mélangés. */
function select(ctx: ToolContext, range: DateRange, category: Category | null, kind: TransactionType): Expense[] | Income[] {
  const own = <T extends Transaction>(items: readonly T[]) => filterRange(items, range).filter((t) => !category || t.categoryId === category.id);
  return kind === "income" ? own(ctx.incomes) : own(ctx.expenses);
}

const summary = (items: Expense[] | Income[]) => summarize(items as Expense[]) as { total: number; count: number; average: number; largest: Transaction | null };

const nameOf = (ctx: ToolContext, id: string) => ctx.categories.get(id)?.name ?? "Catégorie supprimée";

/** « Décembre 2026 » pour un mois complet, sinon « 1er – 15 décembre 2026 ». */
export function rangeLabel({ start, end }: DateRange): string {
  return start === startOfMonth(start) && end === endOfMonth(start) ? formatMonth(start) : formatRange(start, end);
}

const title = (range: DateRange, category: Category | null, kind: TransactionType) => {
  const subject = category?.name ?? (kind === "income" ? "Revenus" : null);
  return subject ? `${subject}\u00a0· ${rangeLabel(range)}` : rangeLabel(range);
};

const cardCategories = (ctx: ToolContext, items: Expense[] | Income[]): CardCategory[] =>
  totalsByCategory(items).map(({ categoryId, total, share }) => ({
    categoryId,
    name: nameOf(ctx, categoryId),
    total,
    share,
  }));

const topTransactions = (items: readonly Transaction[], limit: number) =>
  sortTransactions(items).sort((a, b) => b.amount - a.amount).slice(0, limit);

const percent = (ratio: number | null) => (ratio === null ? null : Math.round(ratio * 100));

const describe = (ctx: ToolContext, e: Transaction) => ({
  montant: e.amount,
  date: e.date,
  categorie: nameOf(ctx, e.categoryId),
  ...(e.description && { description: e.description }),
  ...(e.paymentMethod && { mode_de_paiement: PAYMENT_LABELS[e.paymentMethod] }),
});

const cardItems = (items: readonly Transaction[]) =>
  items.map(({ id, amount, date, description, categoryId }) => ({ id, amount, date, description, categoryId }));

/** Prévient le modèle quand la plage dépasse ce qui a été enregistré, pour qu'il ne l'interprète pas comme « 0 ». */
function coverage(items: readonly Transaction[], range: DateRange, noun: string) {
  const first = items.reduce<ISODate | null>((min, e) => (!min || e.date < min ? e.date : min), null);
  if (!first) return { avertissement: `Aucune ${noun} n'est enregistrée dans l'application.` };
  if (range.end < first) return { avertissement: `Aucune donnée pour cette période : la première ${noun} enregistrée date du ${first}.` };
  if (range.start < first) return { avertissement: `Les données ne commencent que le ${first} : la période est incomplète.` };
  return {};
}
const cover = (ctx: ToolContext, range: DateRange, kind: TransactionType) =>
  kind === "income" ? coverage(ctx.incomes, range, "entrée d'argent") : coverage(ctx.expenses, range, "dépense");

function toGranularity(value: "jour" | "semaine" | "mois", range: DateRange): Granularity {
  const granularity = ({ jour: "day", semaine: "week", mois: "month" } as const)[value];
  const steps = (diffDays(range.start, range.end) + 1) / { day: 1, week: 7, month: 30 }[granularity];
  if (steps > MAX_POINTS) throw new ToolInputError("Trop de points : choisis une granularité plus large ou une période plus courte.");
  return granularity;
}

interface ToolDefinition<S extends z.ZodType = z.ZodType> {
  description: string;
  schema: S;
  run: (input: z.infer<S>, ctx: ToolContext) => ToolOutput;
}

const define = <S extends z.ZodType>(definition: ToolDefinition<S>) => definition as unknown as ToolDefinition;

export const TOOLS: Record<string, ToolDefinition> = {
  resume_periode: define({
    description:
      "Bilan des dépenses ou des revenus d'une période : total, nombre de transactions, moyenne, plus grosse dépense, journée la plus dépensière et répartition par catégorie. À utiliser pour « combien ai-je dépensé… », « fais-moi le bilan… », « où est passé mon argent ? », « combien ai-je gagné ? », « d'où vient mon argent ? », et pour toute question sur une seule catégorie ou source.",
    schema: z.object({ debut, fin, type, categorie }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const kind = kindOf(input.type);
      const category = resolveCategory(input.categorie, ctx, kind);
      const items = select(ctx, range, category, kind);
      const { total, count, average, largest } = summary(items);
      const categories = cardCategories(ctx, items);
      const day = kind === "expense" ? highestDay(items as Expense[]) : null;
      return {
        data: {
          type: input.type ?? "depenses",
          periode: rangeLabel(range),
          ...(category && { categorie: category.name }),
          total,
          nombre_transactions: count,
          moyenne_par_transaction: average,
          moyenne_par_jour: dailyAverage(total, range),
          plus_gros_montant: largest && describe(ctx, largest),
          ...(day && { journee_la_plus_depensiere: { date: day.date, total: day.total } }),
          ...(!category && {
            repartition: categories.map((c) => ({
              categorie: c.name,
              total: c.total,
              part_en_pourcentage: Math.round(c.share * 100),
            })),
          }),
          ...cover(ctx, range, kind),
        },
        card: count
          ? {
              type: "summary",
              title: title(range, category, kind),
              total,
              count,
              average,
              categories: category ? [] : categories.slice(0, 5),
            }
          : undefined,
      };
    },
  }),

  comparer_periodes: define({
    description:
      "Compare les dépenses ou les revenus de deux périodes : totaux, écart, évolution en pourcentage et évolution de chaque catégorie. La période A est la plus ancienne (référence), la période B la plus récente. À utiliser pour « compare novembre et décembre » ou « quelles catégories ont le plus augmenté ? ». Pour un mois en cours, comparer le même nombre de jours.",
    schema: z.object({
      debut_a: debut,
      fin_a: fin,
      debut_b: debut,
      fin_b: fin,
      type,
      categorie,
    }),
    run: (input, ctx) => {
      const a = toRange(input.debut_a, input.fin_a);
      const b = toRange(input.debut_b, input.fin_b);
      const kind = kindOf(input.type);
      const category = resolveCategory(input.categorie, ctx, kind);
      const before = select(ctx, a, category, kind);
      const after = select(ctx, b, category, kind);
      const result = variation(summary(after).total, summary(before).total);
      return {
        data: {
          type: input.type ?? "depenses",
          ...(category && { categorie: category.name }),
          periode_a: { periode: rangeLabel(a), total: result.previous, nombre_transactions: before.length },
          periode_b: { periode: rangeLabel(b), total: result.current, nombre_transactions: after.length },
          ecart: result.delta,
          ecart_absolu: Math.abs(result.delta),
          evolution_en_pourcentage: percent(result.ratio),
          ...(!category && {
            evolution_par_categorie: compareCategories(after, before).map((c) => ({
              categorie: nameOf(ctx, c.categoryId),
              periode_a: c.previous,
              periode_b: c.current,
              ecart: c.delta,
              ecart_absolu: Math.abs(c.delta),
              evolution_en_pourcentage: percent(c.ratio),
            })),
          }),
          ...cover(ctx, { start: a.start < b.start ? a.start : b.start, end: a.end > b.end ? a.end : b.end }, kind),
        },
        card:
          before.length || after.length
            ? {
                type: "comparison",
                title: category?.name ?? (kind === "income" ? "Revenus" : "Dépenses"),
                a: { label: rangeLabel(a), total: result.previous },
                b: { label: rangeLabel(b), total: result.current },
                ratio: result.ratio,
              }
            : undefined,
      };
    },
  }),

  plus_gros_montants: define({
    description: "Liste les dépenses, ou les revenus, les plus élevés d'une période, de la plus grande à la plus petite.",
    schema: z.object({
      debut,
      fin,
      type,
      categorie,
      limite: z.number().int().min(1).max(MAX_LISTED).optional().describe("Nombre de lignes, 5 par défaut."),
    }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const kind = kindOf(input.type);
      const category = resolveCategory(input.categorie, ctx, kind);
      const items = topTransactions(select(ctx, range, category, kind), input.limite ?? 5);
      return {
        data: { periode: rangeLabel(range), type: input.type ?? "depenses", liste: items.map((e) => describe(ctx, e)), ...cover(ctx, range, kind) },
        card: items.length
          ? {
              type: "expenses",
              title: `${kind === "income" ? "Plus gros revenus" : "Plus grosses dépenses"}\u00a0· ${category ? title(range, category, kind) : rangeLabel(range)}`,
              items: cardItems(items),
            }
          : undefined,
      };
    },
  }),

  evolution: define({
    description:
      "Série des dépenses, ou des revenus, dans le temps, par jour, semaine ou mois. À utiliser pour montrer une évolution sur plusieurs mois ou comparer plus de deux périodes (par exemple les trois derniers mois).",
    schema: z.object({
      debut,
      fin,
      granularite: z.enum(["jour", "semaine", "mois"]),
      type,
      categorie,
    }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const kind = kindOf(input.type);
      const category = resolveCategory(input.categorie, ctx, kind);
      const granularity = toGranularity(input.granularite, range);
      const points = buildSeries(select(ctx, range, category, kind), range, granularity);
      return {
        data: {
          type: input.type ?? "depenses",
          periode: rangeLabel(range),
          ...(category && { categorie: category.name }),
          points: points.map((p) => ({ debut: p.start, fin: p.end, total: p.total, nombre_transactions: p.count })),
          ...cover(ctx, range, kind),
        },
        card: points.some((p) => p.total > 0)
          ? { type: "series", title: `Évolution\u00a0· ${title(range, category, kind)}`, granularity, points }
          : undefined,
      };
    },
  }),

  analyser_habitudes: define({
    description:
      "Habitudes de dépense sur une période : moyenne par jour de la semaine, petites dépenses, dépenses inhabituelles et catégories les plus fréquentes. À utiliser pour « analyse mes habitudes » ou « quelles habitudes remarques-tu ? ». Préférer une période d'au moins un mois.",
    schema: z.object({ debut, fin }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const expenses = filterRange(ctx.expenses, range);
      const days = weekdayStats(expenses, range);
      const small = smallExpenses(expenses);
      return {
        data: {
          periode: rangeLabel(range),
          nombre_transactions: expenses.length,
          jours_avec_depense: new Set(expenses.map((e) => e.date)).size,
          jours_dans_la_periode: diffDays(range.start, range.end) + 1,
          moyenne_par_jour_de_semaine: days.map((d) => ({
            jour: WEEKDAYS_LONG[d.weekday],
            moyenne: d.averagePerDay,
            nombre_transactions: d.count,
          })),
          petites_depenses: { seuil: small.limit, nombre: small.count, total: small.total },
          depenses_inhabituelles: unusualExpenses(expenses)
            .slice(0, 3)
            .map((u) => ({ ...describe(ctx, u.expense), moyenne_habituelle: u.average })),
          categories_les_plus_frequentes: totalsByCategory(expenses)
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .map((c) => ({ categorie: nameOf(ctx, c.categoryId), nombre_transactions: c.count, total: c.total })),
          ...cover(ctx, range, "expense"),
        },
        card: expenses.length
          ? {
              type: "weekdays",
              title: `Moyenne par jour de la semaine\u00a0· ${rangeLabel(range)}`,
              days: days.map(({ weekday, averagePerDay }) => ({ weekday, averagePerDay })),
            }
          : undefined,
      };
    },
  }),

  rechercher_transactions: define({
    description:
      "Cherche dans toutes les transactions, dépenses et revenus, par mot-clé (description, catégorie, mode de paiement), et donne les totaux séparés. À utiliser quand la question porte sur un objet ou une personne qui n'est pas une catégorie (« taxi », « pain », « Flooz », « maman »). Sans texte, donne les dernières transactions (« qu'est-ce que j'ai noté hier ? »).",
    schema: z.object({ texte: z.string().max(100).optional(), debut, fin }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const text = input.texte?.trim() ?? "";
      const search = <T extends Transaction>(items: readonly T[]) =>
        filterRange(items, range).filter((t) => matchesQuery(t, ctx.categories.get(t.categoryId), text));
      const expenses = search(ctx.expenses);
      const incomes = search(ctx.incomes);
      const spent = summarize(expenses);
      const received = summarize(incomes);
      const latest = sortTransactions<Transaction>([...expenses, ...incomes]).slice(0, MAX_LISTED);
      return {
        data: {
          ...(text && { recherche: text }),
          periode: rangeLabel(range),
          depenses: { total: spent.total, nombre: spent.count, moyenne: spent.average },
          revenus: { total: received.total, nombre: received.count, moyenne: received.average },
          plus_recentes: latest.map((t) => ({ type: t.type === "income" ? "revenu" : "depense", ...describe(ctx, t) })),
          ...coverage([...ctx.expenses, ...ctx.incomes], range, "transaction"),
        },
        card: latest.length
          ? {
              type: "expenses",
              title: `${text ? `« ${text} »` : "Transactions"}\u00a0· ${rangeLabel(range)}`,
              items: cardItems(latest.slice(0, 5)),
            }
          : undefined,
      };
    },
  }),

  solde: define({
    description:
      "Revenus, dépenses et solde (revenus moins dépenses) d'une période. À utiliser pour « quel est mon solde ? », « combien me reste-t-il ? », « est-ce que je dépense plus que je ne gagne ? ». Avec `granularite`, donne aussi le détail par jour, semaine ou mois.",
    schema: z.object({ debut, fin, granularite: z.enum(["jour", "semaine", "mois"]).optional() }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const { income, expense, balance } = flowsIn(ctx, range);
      const recorded = [...ctx.expenses, ...ctx.incomes];
      return {
        data: {
          periode: rangeLabel(range),
          revenus: income,
          depenses: expense,
          solde: balance,
          part_des_revenus_depensee_en_pourcentage: income ? Math.round((expense / income) * 100) : null,
          ...(input.granularite && {
            detail: buildFlowSeries(ctx, range, toGranularity(input.granularite, range)).map((p) => ({
              debut: p.start,
              fin: p.end,
              revenus: p.income,
              depenses: p.expense,
              solde: p.balance,
            })),
          }),
          ...coverage(recorded, range, "transaction"),
        },
        card: filterRange(recorded, range).length ? { type: "flows", title: `Solde\u00a0· ${rangeLabel(range)}`, income, expense, balance } : undefined,
      };
    },
  }),

  etat_budgets: define({
    description:
      "Budgets mensuels fixés par l'utilisateur : prévu, dépensé, restant et état, par catégorie et au total. À utiliser pour « où en sont mes budgets ? », « combien puis-je encore dépenser en transport ? ».",
    schema: z.object({ jour: date("Un jour du mois voulu") }),
    run: (input, ctx) => {
      const month = { start: startOfMonth(input.jour), end: endOfMonth(input.jour) };
      const report = buildBudgetReport(ctx.budgets, ctx.expenses, month);
      const describeUsage = (usage: (typeof report)["total"]) => ({
        prevu: usage.planned,
        depense: usage.spent,
        restant: Math.max(0, usage.remaining),
        depassement: Math.max(0, -usage.remaining),
        part_consommee_en_pourcentage: Math.round(usage.ratio * 100),
      });
      return {
        data: {
          mois: rangeLabel(month),
          ...(ctx.budgets.length
            ? {
                total: describeUsage(report.total),
                budgets: report.categories.map((b) => ({ categorie: nameOf(ctx, b.categoryId), ...describeUsage(b) })),
                note: "Les catégories sans budget ne sont pas comptées. Les limites sont celles fixées aujourd'hui.",
              }
            : { avertissement: "Aucun budget n'est fixé. On en crée dans la page Budgets." }),
        },
        card: report.categories.length
          ? {
              type: "progress",
              title: `Budgets\u00a0· ${rangeLabel(month)}`,
              items: report.categories.map((b) => ({ label: nameOf(ctx, b.categoryId), value: b.spent, target: b.planned, alert: b.state !== "ok" })),
            }
          : undefined,
      };
    },
  }),

  etat_epargne: define({
    description:
      "Épargne : total mis de côté et avancement de chaque objectif. À utiliser pour « combien ai-je mis de côté ? », « où en est mon objectif moto ? ». Avec `debut` et `fin`, donne aussi ce qui a été mis de côté et retiré sur la période.",
    schema: z.object({ debut: debut.optional(), fin: fin.optional() }),
    run: (input, ctx) => {
      const report = buildSavingsReport(ctx.savingsGoals, ctx.savingsMoves);
      const range = input.debut && input.fin ? toRange(input.debut, input.fin) : null;
      const moved = (kind: SavingsMove["kind"]) =>
        range ? Math.abs(netSavings(ctx.savingsMoves.filter((m) => m.kind === kind), range)) : 0;
      return {
        data: {
          ...(ctx.savingsGoals.length
            ? {
                total_mis_de_cote: report.total,
                objectifs: report.goals.map((g) => ({
                  nom: g.goal.name,
                  mis_de_cote: g.saved,
                  somme_visee: g.goal.target,
                  reste_a_epargner: g.remaining,
                  part_atteinte_en_pourcentage: g.ratio === null ? null : Math.floor(g.ratio * 100),
                })),
                ...(range && { periode: { periode: rangeLabel(range), depose: moved("deposit"), retire: moved("withdrawal"), net: netSavings(ctx.savingsMoves, range) } }),
              }
            : { avertissement: "Aucune épargne n'est enregistrée. On en crée dans la page Épargne." }),
        },
        card: report.goals.length
          ? {
              type: "progress",
              title: "Épargne",
              items: report.goals.map((g) => ({ label: g.goal.name, value: g.saved, target: g.goal.target, color: g.goal.color })),
            }
          : undefined,
      };
    },
  }),
};

export interface ToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/** Description des outils envoyée au modèle, dérivée des mêmes schémas que la validation locale. */
export function getToolSpecs(): ToolSpec[] {
  return Object.entries(TOOLS).map(([name, { description, schema }]) => {
    const parameters: Record<string, unknown> = { ...z.toJSONSchema(schema) };
    delete parameters.$schema;
    return { name, description, parameters };
  });
}

export interface ToolRun {
  content: string;
  isError: boolean;
  data?: Record<string, unknown>;
  card?: AnalysisCard;
}

/** Exécute un appel demandé par le modèle. Ses arguments sont vérifiés avant tout calcul. */
export function runTool(name: string, input: unknown, ctx: ToolContext): ToolRun {
  const fail = (message: string): ToolRun => ({ content: JSON.stringify({ erreur: message }), isError: true });
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined;
  if (!tool) return fail(`Outil inconnu : ${name}`);
  const parsed = tool.schema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues.map((i) => `${i.path.join(".") || "entrée"} : ${i.message}`).join(" ; "));
  }
  try {
    const { data, card } = tool.run(parsed.data, ctx);
    return { content: JSON.stringify(data), isError: false, data, card };
  } catch (error) {
    if (error instanceof ToolInputError) return fail(error.message);
    throw error;
  }
}
