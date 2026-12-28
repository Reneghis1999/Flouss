import { z } from "zod";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import {
  buildSeries,
  compareCategories,
  dailyAverage,
  filterRange,
  highestDay,
  matchesQuery,
  smallExpenses,
  sortTransactions,
  summarize,
  topExpenses,
  totalsByCategory,
  unusualExpenses,
  variation,
  weekdayStats,
  type DateRange,
} from "@/services/finance";
import type { Category, Expense, ISODate } from "@/types";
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
  .describe("Nom exact d'une catégorie de l'utilisateur. Omettre pour toutes les catégories.");

const MAX_LISTED = 10;
const MAX_POINTS = 62;

function toRange(start: ISODate, end: ISODate): DateRange {
  if (start > end) throw new ToolInputError("La date de début doit précéder la date de fin.");
  return { start, end };
}

function resolveCategory(name: string | undefined, { categories }: ToolContext): Category | null {
  if (!name) return null;
  const key = normalizeText(name);
  const all = [...categories.values()];
  const exact = all.find((c) => normalizeText(c.name) === key || c.id === name);
  if (exact) return exact;
  const partial = all.filter((c) => normalizeText(c.name).includes(key));
  if (partial.length === 1) return partial[0];
  throw new ToolInputError(
    `Catégorie « ${name} » introuvable. Catégories existantes : ${all.map((c) => c.name).join(", ")}.`,
  );
}

const select = (ctx: ToolContext, range: DateRange, category: Category | null) =>
  filterRange(ctx.expenses, range).filter((e) => !category || e.categoryId === category.id);

const nameOf = (ctx: ToolContext, id: string) => ctx.categories.get(id)?.name ?? "Catégorie supprimée";

/** « Décembre 2026 » pour un mois complet, sinon « 1er – 15 décembre 2026 ». */
export function rangeLabel({ start, end }: DateRange): string {
  return start === startOfMonth(start) && end === endOfMonth(start) ? formatMonth(start) : formatRange(start, end);
}

const title = (range: DateRange, category: Category | null) =>
  category ? `${category.name}\u00a0· ${rangeLabel(range)}` : rangeLabel(range);

const cardCategories = (ctx: ToolContext, expenses: Expense[]): CardCategory[] =>
  totalsByCategory(expenses).map(({ categoryId, total, share }) => ({
    categoryId,
    name: nameOf(ctx, categoryId),
    total,
    share,
  }));

const percent = (ratio: number | null) => (ratio === null ? null : Math.round(ratio * 100));

const describeExpense = (ctx: ToolContext, e: Expense) => ({
  montant: e.amount,
  date: e.date,
  categorie: nameOf(ctx, e.categoryId),
  ...(e.description && { description: e.description }),
  ...(e.paymentMethod && { mode_de_paiement: PAYMENT_LABELS[e.paymentMethod] }),
});

/** Prévient le modèle quand la plage dépasse ce qui a été enregistré, pour qu'il ne l'interprète pas comme « 0 dépensé ». */
function coverage(ctx: ToolContext, range: DateRange) {
  const first = ctx.expenses.reduce<ISODate | null>((min, e) => (!min || e.date < min ? e.date : min), null);
  if (!first) return { avertissement: "Aucune dépense n'est enregistrée dans l'application." };
  if (range.end < first) return { avertissement: `Aucune donnée pour cette période : la première dépense enregistrée date du ${first}.` };
  if (range.start < first) return { avertissement: `Les données ne commencent que le ${first} : la période est incomplète.` };
  return {};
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
      "Bilan d'une période : total dépensé, nombre de transactions, moyenne, plus grosse dépense, journée la plus dépensière et répartition par catégorie. À utiliser pour « combien ai-je dépensé… », « fais-moi le bilan… », « où est passé mon argent ? », et pour toute question sur une seule catégorie.",
    schema: z.object({ debut, fin, categorie }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const category = resolveCategory(input.categorie, ctx);
      const expenses = select(ctx, range, category);
      const { total, count, average, largest } = summarize(expenses);
      const categories = cardCategories(ctx, expenses);
      const day = highestDay(expenses);
      return {
        data: {
          periode: rangeLabel(range),
          ...(category && { categorie: category.name }),
          total,
          nombre_transactions: count,
          moyenne_par_transaction: average,
          moyenne_par_jour: dailyAverage(total, range),
          plus_grosse_depense: largest && describeExpense(ctx, largest),
          journee_la_plus_depensiere: day && { date: day.date, total: day.total },
          ...(!category && {
            repartition: categories.map((c) => ({
              categorie: c.name,
              total: c.total,
              part_en_pourcentage: Math.round(c.share * 100),
            })),
          }),
          ...coverage(ctx, range),
        },
        card: count
          ? {
              type: "summary",
              title: title(range, category),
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
      "Compare deux périodes : totaux, écart, évolution en pourcentage et évolution de chaque catégorie. La période A est la plus ancienne (référence), la période B la plus récente. À utiliser pour « compare novembre et décembre » ou « quelles catégories ont le plus augmenté ? ». Pour un mois en cours, comparer le même nombre de jours.",
    schema: z.object({
      debut_a: debut,
      fin_a: fin,
      debut_b: debut,
      fin_b: fin,
      categorie,
    }),
    run: (input, ctx) => {
      const a = toRange(input.debut_a, input.fin_a);
      const b = toRange(input.debut_b, input.fin_b);
      const category = resolveCategory(input.categorie, ctx);
      const before = select(ctx, a, category);
      const after = select(ctx, b, category);
      const result = variation(summarize(after).total, summarize(before).total);
      return {
        data: {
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
          ...coverage(ctx, { start: a.start < b.start ? a.start : b.start, end: a.end > b.end ? a.end : b.end }),
        },
        card:
          before.length || after.length
            ? {
                type: "comparison",
                title: category ? category.name : "Comparaison",
                a: { label: rangeLabel(a), total: result.previous },
                b: { label: rangeLabel(b), total: result.current },
                ratio: result.ratio,
              }
            : undefined,
      };
    },
  }),

  plus_grosses_depenses: define({
    description: "Liste les dépenses les plus élevées d'une période, de la plus grande à la plus petite.",
    schema: z.object({
      debut,
      fin,
      categorie,
      limite: z.number().int().min(1).max(MAX_LISTED).optional().describe("Nombre de dépenses, 5 par défaut."),
    }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const category = resolveCategory(input.categorie, ctx);
      const items = topExpenses(select(ctx, range, category), input.limite ?? 5);
      return {
        data: { periode: rangeLabel(range), depenses: items.map((e) => describeExpense(ctx, e)), ...coverage(ctx, range) },
        card: items.length
          ? {
              type: "expenses",
              title: `Plus grosses dépenses\u00a0· ${title(range, category)}`,
              items: items.map(({ id, amount, date, description, categoryId }) => ({
                id,
                amount,
                date,
                description,
                categoryId,
              })),
            }
          : undefined,
      };
    },
  }),

  evolution_depenses: define({
    description:
      "Série des dépenses dans le temps, par jour, semaine ou mois. À utiliser pour montrer une évolution sur plusieurs mois ou comparer plus de deux périodes (par exemple les trois derniers mois).",
    schema: z.object({
      debut,
      fin,
      granularite: z.enum(["jour", "semaine", "mois"]),
      categorie,
    }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const category = resolveCategory(input.categorie, ctx);
      const granularity = ({ jour: "day", semaine: "week", mois: "month" } as const)[input.granularite];
      const steps = (diffDays(range.start, range.end) + 1) / { day: 1, week: 7, month: 30 }[granularity];
      if (steps > MAX_POINTS) {
        throw new ToolInputError("Trop de points : choisis une granularité plus large ou une période plus courte.");
      }
      const points = buildSeries(select(ctx, range, category), range, granularity);
      return {
        data: {
          periode: rangeLabel(range),
          ...(category && { categorie: category.name }),
          points: points.map((p) => ({ debut: p.start, fin: p.end, total: p.total, nombre_transactions: p.count })),
          ...coverage(ctx, range),
        },
        card: points.some((p) => p.total > 0)
          ? { type: "series", title: `Évolution\u00a0· ${title(range, category)}`, granularity, points }
          : undefined,
      };
    },
  }),

  analyser_habitudes: define({
    description:
      "Habitudes sur une période : moyenne par jour de la semaine, petites dépenses, dépenses inhabituelles et catégories les plus fréquentes. À utiliser pour « analyse mes habitudes » ou « quelles habitudes remarques-tu ? ». Préférer une période d'au moins un mois.",
    schema: z.object({ debut, fin }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const expenses = select(ctx, range, null);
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
            .map((u) => ({ ...describeExpense(ctx, u.expense), moyenne_habituelle: u.average })),
          categories_les_plus_frequentes: totalsByCategory(expenses)
            .sort((a, b) => b.count - a.count)
            .slice(0, 5)
            .map((c) => ({ categorie: nameOf(ctx, c.categoryId), nombre_transactions: c.count, total: c.total })),
          ...coverage(ctx, range),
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

  rechercher_depenses: define({
    description:
      "Cherche des dépenses par mot-clé dans leur description, leur catégorie ou leur mode de paiement, et donne leur total. À utiliser quand la question porte sur un objet qui n'est pas une catégorie (« taxi », « pain », « Flooz »).",
    schema: z.object({ texte: z.string().min(1).max(100), debut, fin }),
    run: (input, ctx) => {
      const range = toRange(input.debut, input.fin);
      const found = filterRange(ctx.expenses, range).filter((e) =>
        matchesQuery(e, ctx.categories.get(e.categoryId), input.texte),
      );
      const { total, count, average } = summarize(found);
      const latest = sortTransactions(found).slice(0, MAX_LISTED);
      return {
        data: {
          recherche: input.texte,
          periode: rangeLabel(range),
          total,
          nombre_transactions: count,
          moyenne_par_transaction: average,
          plus_recentes: latest.slice(0, 5).map((e) => describeExpense(ctx, e)),
          ...coverage(ctx, range),
        },
        card: count
          ? { type: "summary", title: `« ${input.texte} »\u00a0· ${rangeLabel(range)}`, total, count, average, categories: [] }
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
