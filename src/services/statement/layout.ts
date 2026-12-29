import { APP_NAME, APP_SLOGAN, BRAND } from "@/lib/app";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { countLabel } from "@/lib/transaction-types";
import { PAGE_HEIGHT, PAGE_WIDTH, type PdfDocument, type TextStyle } from "@/services/pdf/document";
import type { Category, ISODate, Transaction } from "@/types";
import { formatDayFull, formatMonth, formatWeekday } from "@/utils/dates";
import { formatMoney, formatShare, formatSigned, type MoneyFormat } from "@/utils/money";
import { formatInteger } from "@/utils/text";
import type { Statement, StatementBudget, StatementGoal, StatementShare } from "./content";

/** Mise en page du bilan : une feuille A4 blanche, à la charte de l'application. */

const MARGIN = 48;
const RIGHT = PAGE_WIDTH - MARGIN;
const WIDTH = RIGHT - MARGIN;
/** Le contenu s'arrête ici : le pied de page a sa place. */
const BOTTOM = PAGE_HEIGHT - 64;

const INK = BRAND.charcoal;
const MUTED = "#5c6370";
const LINE = "#e4e7ec";
const TRACK = "#eef0f3";
const RED = BRAND.red;
const RED_TEXT = "#c81e30";
const GREEN = BRAND.green;
const GREEN_TEXT = "#08784e";

// Le « F » de `components/brand/logo.tsx`, ses arcs écrits en courbes de Bézier.
const LOGO =
  "M 22 12 L 44 12 C 46.761 12 49 14.239 49 17 C 49 19.761 46.761 22 44 22 L 28 22 L 28 47 C 28 49.761 25.761 52 23 52 C 20.239 52 18 49.761 18 47 L 18 16 C 18 13.791 19.791 12 22 12 Z";

export interface LayoutOptions {
  money: MoneyFormat;
  categoryMap: ReadonlyMap<string, Category>;
  today: ISODate;
  /** Ajoute la liste des transactions, avec leurs descriptions. */
  details: boolean;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export function drawStatement(pdf: PdfDocument, statement: Statement, { money, categoryMap, today, details }: LayoutOptions): void {
  const amount = (value: number) => formatMoney(value, money);
  const signed = (value: number) => formatSigned(value, money);
  /** « 18 200 sur 30 000 FCFA » */
  const outOf = (value: number, target: number) => `${formatInteger(value)} sur ${amount(target)}`;
  let y = 0;

  const newPage = () => {
    pdf.addPage();
    y = MARGIN + 8;
  };
  /** Passe à la page suivante si la place manque. Renvoie `true` dans ce cas. */
  const ensure = (height: number) => {
    if (y + height <= BOTTOM) return false;
    newPage();
    return true;
  };
  /** Réduit un montant trop long pour sa colonne. */
  const fit = (text: string, width: number, style: TextStyle): TextStyle => ({
    ...style,
    size: Math.min(style.size, (style.size * width) / pdf.textWidth(text, style)),
  });
  const right = (x: number, baseline: number, text: string, style: TextStyle, width = WIDTH) =>
    pdf.text(x, baseline, text, { ...fit(text, width, style), align: "right" });
  const rule = (at: number) => pdf.rect(MARGIN, at, WIDTH, 0.75, LINE);
  const bar = (x: number, center: number, width: number, ratio: number, color: string) => {
    pdf.rect(x, center - 2.5, width, 5, TRACK, 2.5);
    pdf.rect(x, center - 2.5, Math.max(5, Math.min(1, ratio) * width), 5, color, 2.5);
  };

  /** Titre d'une section dont on connaît la hauteur : courte, elle n'est pas coupée ; longue, elle garde ses premières lignes. */
  const heading = (title: string, hint: string | null, content: number) => {
    const height = hint ? 40 : 24;
    if (!ensure(30 + height + (content <= 280 ? content : 66))) y += 30;
    pdf.text(MARGIN, y + 13, title, { size: 14, font: "bold" });
    if (hint) pdf.text(MARGIN, y + 29, hint, { size: 9.5, color: MUTED });
    y += height;
  };

  /** Pastille et nom, sur autant de lignes qu'il faut. Renvoie la hauteur prise. */
  const label = ({ name, color }: { name: string; color: string }, width: number) => {
    const style = { size: 10.5 };
    const lines = pdf.wrap(name, width - 14, style);
    pdf.rect(MARGIN, y + 7.5, 7, 7, color, 3.5);
    lines.forEach((line, i) => pdf.text(MARGIN + 14, y + 14.5 + i * 13, line, style));
    return 22 + (lines.length - 1) * 13;
  };
  const labelHeight = (name: string, width: number) => 22 + (pdf.wrap(name, width - 14, { size: 10.5 }).length - 1) * 13;

  function header() {
    pdf.fill(LOGO, INK, { x: MARGIN - 18 * 0.62, y: y - 12 * 0.62 }, 0.62);
    pdf.rect(MARGIN + (32.5 - 18) * 0.62, y + (28 - 12) * 0.62, 13 * 0.62, 13 * 0.62, RED, 6.5 * 0.62);
    pdf.text(MARGIN + 28, y + 18, APP_NAME, { size: 15, font: "bold" });
    right(RIGHT, y + 17, `Créé le ${formatDayFull(today)}`, { size: 9.5, color: MUTED });
    y += 72;
    const title: TextStyle = { size: 25, font: "bold" };
    pdf.text(MARGIN, y, statement.title, fit(statement.title, WIDTH, title));
    if (statement.dates) {
      y += 20;
      pdf.text(MARGIN, y, statement.dates, { size: 11, color: MUTED });
    }
    y += 26;
  }

  function summary() {
    const { income, expense, balance, incomes, expenses } = statement.flows;
    const height = 84;
    const third = WIDTH / 3;
    // Un filet, dessiné comme un cadre gris recouvert de blanc.
    pdf.rect(MARGIN, y, WIDTH, height, LINE, 14);
    pdf.rect(MARGIN + 0.75, y + 0.75, WIDTH - 1.5, height - 1.5, BRAND.white, 13.25);
    const cells = [
      { name: "Solde théorique", value: signed(balance), color: INK, note: "Revenus moins dépenses" },
      { name: "Revenus", value: amount(income), color: GREEN_TEXT, note: countLabel(incomes.count, "income") },
      { name: "Dépenses", value: amount(expense), color: RED_TEXT, note: countLabel(expenses.count, "expense") },
    ];
    cells.forEach(({ name, value, color, note }, i) => {
      const x = MARGIN + i * third + 18;
      if (i) pdf.rect(MARGIN + i * third, y + 18, 0.75, height - 36, LINE);
      pdf.text(x, y + 26, name, { size: 9.5, color: MUTED });
      pdf.text(x, y + 48, value, fit(value, third - 32, { size: 17, font: "bold", color }));
      pdf.text(x, y + 65, note, { size: 9, color: MUTED });
    });
    y += height + 17;
    pdf.text(MARGIN, y, `Calculé d'après les transactions notées dans ${APP_NAME}. Ce n'est pas le solde d'un compte bancaire.`, {
      size: 9,
      color: MUTED,
    });
    y += 4;
  }

  function months() {
    if (!statement.months.length) return;
    heading("Mois par mois", null, 17 + statement.months.length * 21);
    const columns = [MARGIN + 260, MARGIN + 380, RIGHT];
    ["Revenus", "Dépenses", "Solde théorique"].forEach((title, i) => right(columns[i], y + 10, title, { size: 9, color: MUTED }));
    y += 17;
    for (const month of statement.months) {
      if (!ensure(21)) rule(y);
      pdf.text(MARGIN, y + 14.5, formatMonth(month.start), { size: 10.5 });
      right(columns[0], y + 14.5, amount(month.income), { size: 10.5, color: GREEN_TEXT }, 114);
      right(columns[1], y + 14.5, amount(month.expense), { size: 10.5, color: RED_TEXT }, 114);
      right(columns[2], y + 14.5, signed(month.balance), { size: 10.5, font: "bold" }, 118);
      y += 21;
    }
  }

  function shares(title: string, rows: readonly StatementShare[], color: string) {
    if (!rows.length) return;
    heading(title, null, sum(rows.map((row) => labelHeight(row.name, 190))));
    for (const row of rows) {
      ensure(labelHeight(row.name, 190));
      bar(MARGIN + 200, y + 11, 140, row.total / rows[0].total, color);
      right(MARGIN + 384, y + 14.5, formatShare(row.share), { size: 9.5, color: MUTED });
      right(RIGHT, y + 14.5, amount(row.total), { size: 10.5, font: "bold" }, 115);
      y += label(row, 190);
    }
  }

  function budgets(rows: readonly StatementBudget[]) {
    if (!rows.length) return;
    heading("Budgets", statement.flows.partial ? null : "D'après les budgets fixés aujourd'hui.", sum(rows.map((row) => labelHeight(row.name, 190) + 14)));
    for (const row of rows) {
      const height = labelHeight(row.name, 190) + 14;
      ensure(height);
      const over = row.remaining < 0;
      bar(MARGIN + 200, y + 11, 120, row.ratio, over ? RED : INK);
      right(RIGHT, y + 14.5, outOf(row.spent, row.planned), { size: 10.5 }, 175);
      const left = over ? `Dépassé de ${amount(-row.remaining)}` : row.remaining ? `Reste ${amount(row.remaining)}` : "Budget atteint";
      right(RIGHT, y + 28, left, { size: 9.5, color: over ? RED_TEXT : MUTED });
      label(row, 190);
      y += height;
    }
  }

  function savings() {
    if (!statement.savings) return;
    const { moved, total, until, goals } = statement.savings;
    heading("Épargne", "L'argent mis de côté n'est compté ni dans les revenus, ni dans les dépenses.", 44 + sum(goals.map((goal) => labelHeight(goal.name, 190))));
    const lines = [
      [moved < 0 ? "Retiré sur la période" : "Mis de côté sur la période", amount(Math.abs(moved))],
      [`Total de côté au ${formatDayFull(until)}`, amount(total)],
    ];
    for (const [name, value] of lines) {
      ensure(22);
      pdf.text(MARGIN, y + 14.5, name, { size: 10.5 });
      right(RIGHT, y + 14.5, value, { size: 10.5, font: "bold" });
      y += 22;
    }
    goals.forEach((goal) => goalRow(goal));
  }

  function goalRow(goal: StatementGoal) {
    ensure(labelHeight(goal.name, 190));
    if (goal.target) bar(MARGIN + 200, y + 11, 120, goal.saved / goal.target, GREEN);
    right(RIGHT, y + 14.5, goal.target ? outOf(goal.saved, goal.target) : amount(goal.saved), { size: 10.5 }, 175);
    y += label(goal, 190);
  }

  function transactions() {
    const { days, flows } = statement;
    if (!details || !days.length) return;
    heading(flows.count > 1 ? `Les ${flows.count} transactions` : "La transaction", null, Infinity);
    for (const day of days) {
      const title = (suffix = "") => {
        pdf.text(MARGIN, y + 13, `${formatWeekday(day.date)}${suffix}`, { size: 10, font: "bold" });
        y += 19;
        rule(y);
      };
      if (!ensure(48)) y += 6;
      title();
      for (const item of day.items) row(item, () => title(" (suite)"));
      y += 4;
    }
  }

  function row(transaction: Transaction, onNewPage: () => void) {
    const { type, description, paymentMethod } = transaction;
    const category = categoryMap.get(transaction.categoryId)?.name ?? "Catégorie supprimée";
    const main = pdf.wrap(description || category, 192, { size: 10.5 });
    const side = pdf.wrap([description && category, paymentMethod && PAYMENT_LABELS[paymentMethod]].filter(Boolean).join(" · "), 178, { size: 9.5 });
    const height = 20 + (Math.max(main.length, side.length) - 1) * 13;
    if (ensure(height)) onNewPage();
    main.forEach((line, i) => pdf.text(MARGIN, y + 14.5 + i * 13, line, { size: 10.5 }));
    side.forEach((line, i) => pdf.text(MARGIN + 204, y + 14.5 + i * 13, line, { size: 9.5, color: MUTED }));
    const value = signed(type === "income" ? transaction.amount : -transaction.amount);
    right(RIGHT, y + 14.5, value, { size: 10.5, font: "bold", color: type === "income" ? GREEN_TEXT : RED_TEXT }, 118);
    y += height;
  }

  newPage();
  header();
  summary();
  months();
  shares("Dépenses par catégorie", statement.expenses, RED);
  shares("Revenus par source", statement.incomes, GREEN);
  budgets(statement.budgets);
  savings();
  transactions();

  pdf.eachPage((number) => {
    const style = { size: 9, color: MUTED };
    pdf.text(MARGIN, PAGE_HEIGHT - 34, `${APP_NAME} · ${number === 1 ? APP_SLOGAN : statement.title}`, style);
    right(RIGHT, PAGE_HEIGHT - 34, `Page ${number} sur ${pdf.pageCount}`, style);
  });
}
