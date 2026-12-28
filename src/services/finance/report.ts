import type { Category } from "@/types";
import { formatDayMonth } from "@/utils/dates";
import { formatShare } from "@/utils/money";
import { formatInteger, plural } from "@/utils/text";
import type { PeriodOverview } from "./overview";

export interface ReportLine {
  id: string;
  /** Chiffre mis en avant. */
  value: string;
  text: string;
}

/**
 * Constats du bilan mensuel, calculés sans IA. Ils complètent le total et son évolution,
 * affichés au-dessus. Les lignes qui n'apporteraient rien sont omises.
 */
export function buildMonthlyReport(
  overview: PeriodOverview,
  categories: ReadonlyMap<string, Category>,
  money: (amount: number) => string,
): ReportLine[] {
  const { summary, categories: totals, highestDay, quietDays, small } = overview;
  // Avec une seule dépense, il n'y a rien à résumer.
  if (summary.count < 2) return [];
  const name = (id: string) => categories.get(id)?.name ?? "Catégorie supprimée";
  const lines: ReportLine[] = [];

  const [first, second, third] = totals;
  if (first) {
    const others = [second, third].filter((c) => c !== undefined).map((c) => `${name(c.categoryId)} (${formatShare(c.share)})`);
    lines.push({
      id: "categories",
      value: formatShare(first.share),
      text: `pour ${name(first.categoryId)}, ta première catégorie.${others.length ? ` Viennent ensuite ${others.join(" et ")}.` : ""}`,
    });
  }

  if (summary.largest) {
    const { amount, description, categoryId, date } = summary.largest;
    lines.push({
      id: "largest",
      value: money(amount),
      text: `pour ta plus grosse dépense : ${description || name(categoryId)}, le ${formatDayMonth(date)}.`,
    });
  }

  if (highestDay && highestDay.total > (summary.largest?.amount ?? 0)) {
    lines.push({
      id: "highest-day",
      value: money(highestDay.total),
      text: `le ${formatDayMonth(highestDay.date)}, ta journée la plus dépensière.`,
    });
  }

  if (small.count >= 3) {
    lines.push({
      id: "small",
      value: formatInteger(small.count),
      text: `petites dépenses de ${money(small.limit)} ou moins, qui totalisent ${money(small.total)}.`,
    });
  }

  if (quietDays > 0) {
    lines.push({ id: "quiet", value: plural(quietDays, "jour"), text: "sans aucune dépense notée." });
  }
  return lines;
}
