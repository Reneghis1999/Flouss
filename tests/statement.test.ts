import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getPeriod } from "@/services/finance";
import { PdfDocument } from "@/services/pdf/document";
import { splitRuns } from "@/services/pdf/fonts";
import type { InkPainter } from "@/services/pdf/ink";
import { buildStatement, statementFileName, statementTitle, type StatementData } from "@/services/statement/content";
import { drawStatement } from "@/services/statement/layout";
import type { SavingsGoal, SavingsMove } from "@/types";
import { categories, expense, income } from "./fixtures";

const TODAY = "2026-12-29";
const december = getPeriod("month", TODAY);
const stamp = { createdAt: 0, updatedAt: 0 };

const goal = (id: string, target: number | null): SavingsGoal => ({ id, name: `Objectif ${id}`, icon: "bike", color: "#E8702A", target, ...stamp });
const move = (goalId: string, kind: SavingsMove["kind"], amount: number, date: string): SavingsMove => ({ id: `${goalId}-${date}`, goalId, kind, amount, date, ...stamp });

const data: StatementData = {
  categoryMap: categories,
  incomes: [income("2026-12-01", 150_000, { description: "Salaire de décembre" }), income("2026-11-01", 140_000)],
  expenses: [
    expense("2026-12-02", 45_000, { categoryId: "cat-logement", description: "Loyer" }),
    expense("2026-12-03", 2_500, { description: "Marché d'Adawlato – œufs", paymentMethod: "cash" }),
    expense("2026-12-29", 1_500, { categoryId: "disparue" }),
    expense("2026-11-15", 9_000),
  ],
  budgets: [{ categoryId: "cat-alimentation", amount: 2_000, ...stamp }],
  savingsGoals: [goal("moto", 100_000), goal("libre", null)],
  savingsMoves: [
    move("moto", "deposit", 20_000, "2026-11-10"),
    move("moto", "deposit", 10_000, "2026-12-05"),
    move("libre", "withdrawal", 1_000, "2026-12-20"),
    move("libre", "deposit", 4_000, "2026-12-10"),
  ],
};

const read = (name: string) => new Uint8Array(readFileSync(`public/fonts/bilan-${name}.ttf`));
const fonts = { regular: read("regular"), bold: read("bold") };
const noInk: InkPainter = () => null;

async function render(statementData: StatementData, details: boolean, period = december, paint = noInk) {
  const pdf = new PdfDocument({ title: statementTitle(period), fonts, createdAt: new Date(0), paint });
  const statement = buildStatement(statementData, period, TODAY);
  drawStatement(pdf, statement, { money: { currency: "XOF", notation: "long" }, categoryMap: statementData.categoryMap, today: TODAY, details });
  return { pages: pdf.pageCount, bytes: Buffer.from(await pdf.save()) };
}

/** Texte de chaque page, relu dans le fichier comme le ferait un lecteur de PDF. */
function readPages(bytes: Buffer): string[] {
  const source = bytes.toString("latin1");
  return Array.from(source.matchAll(/<<\/Filter \/FlateDecode \/Length (\d+)>>\nstream\n/g), ({ 0: head, 1: length, index }) => {
    const content = inflateSync(bytes.subarray(index + head.length, index + head.length + Number(length))).toString("latin1");
    const decoder = new TextDecoder("windows-1252");
    return Array.from(content.matchAll(/<([0-9a-f]+)> Tj/g), ([, hex]) => decoder.decode(Buffer.from(hex.replace(/81/g, "2d"), "hex")))
      .join("|")
      .replace(/\u00a0/g, " ");
  });
}

describe("contenu du bilan", () => {
  it("reprend les chiffres de la période, et d'elle seule", () => {
    const statement = buildStatement(data, december, TODAY);
    expect(statement.flows).toMatchObject({ income: 150_000, expense: 49_000, balance: 101_000, count: 4 });
    expect(statement.expenses.map(({ name, total }) => [name, total])).toEqual([
      ["Logement", 45_000],
      ["Alimentation", 2_500],
      ["Catégorie supprimée", 1_500],
    ]);
    expect(statement.incomes).toMatchObject([{ name: "Salaire", total: 150_000, share: 1 }]);
    expect(statement.days.map((day) => day.date)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-29"]);
    expect(statement.dates).toBe("Du 1er au 31 décembre 2026, chiffres au 29 décembre 2026");
  });

  it("ne compare aux budgets qu'un mois entier", () => {
    expect(buildStatement(data, december, TODAY).budgets).toMatchObject([{ name: "Alimentation", planned: 2_000, spent: 2_500, state: "over" }]);
    for (const kind of ["day", "week", "quarter", "year"] as const) {
      expect(buildStatement(data, getPeriod(kind, TODAY), TODAY).budgets).toEqual([]);
    }
  });

  it("arrête l'épargne à la fin de la période", () => {
    expect(buildStatement(data, december, TODAY).savings).toMatchObject({ moved: 13_000, total: 33_000, until: TODAY });
    expect(buildStatement(data, getPeriod("month", "2026-11-01"), TODAY).savings).toEqual({
      moved: 20_000,
      total: 20_000,
      until: "2026-11-30",
      goals: [{ name: "Objectif moto", color: "#E8702A", saved: 20_000, target: 100_000 }],
    });
    expect(buildStatement(data, getPeriod("month", "2026-10-01"), TODAY).savings).toBeNull();
  });

  it("commence le « mois par mois » à la première note", () => {
    const months = (kind: "month" | "quarter" | "year") => buildStatement(data, getPeriod(kind, TODAY), TODAY).months.map((m) => m.start);
    expect(months("year")).toEqual(["2026-11-01", "2026-12-01"]);
    expect(months("quarter")).toEqual(["2026-11-01", "2026-12-01"]);
    expect(months("month")).toEqual([]);
  });

  it("nomme la période en français, sans accent dans le fichier", () => {
    expect(statementTitle(getPeriod("month", "2026-08-10"))).toBe("Bilan d'août 2026");
    expect(statementTitle(december)).toBe("Bilan de décembre 2026");
    expect(statementTitle(getPeriod("year", TODAY))).toBe("Bilan de l'année 2026");
    expect(statementTitle(getPeriod("quarter", "2026-02-01"))).toBe("Bilan du 1er trimestre 2026");
    expect(statementTitle(getPeriod("week", "2026-12-24"))).toBe("Bilan du 21 au 27 décembre 2026");
    expect(statementTitle(getPeriod("day", "2026-12-01"))).toBe("Bilan du 1er décembre 2026");
    expect(statementFileName(december)).toBe("flouss-bilan-decembre-2026.pdf");
    expect(statementFileName(getPeriod("week", "2026-12-24"))).toBe("flouss-bilan-21-27-decembre-2026.pdf");
  });
});

describe("fichier PDF", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reste complet sur un navigateur qui ne sait pas compresser", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    const source = (await render(data, true)).bytes.toString("latin1");
    expect(source).not.toContain("FlateDecode");
    expect(source).toContain(Buffer.from("Loyer", "latin1").toString("hex"));
  });

  it("écrit les montants et les descriptions, avec leurs accents", async () => {
    const { bytes } = await render(data, true);
    const [first] = readPages(bytes);
    for (const text of ["Bilan de décembre 2026", "+101 000 FCFA", "150 000 FCFA", "49 000 FCFA", "Dépassé de 500 FCFA", "Marché d'Adawlato – œufs"]) {
      expect(readPages(bytes).join("|")).toContain(text);
    }
    expect(first).toContain("Ce n'est pas le solde d'un compte bancaire.");
  });

  it("ne laisse aucune description quand la liste est retirée", async () => {
    const text = readPages((await render(data, false)).bytes).join("|");
    expect(text).toContain("Logement");
    for (const secret of ["Loyer", "Adawlato", "Salaire de décembre", "transactions|"]) expect(text).not.toContain(secret);
  });

  it("répartit une longue liste sur plusieurs pages sans rien perdre", async () => {
    const expenses = Array.from({ length: 300 }, (_, i) => expense(`2026-12-${String(1 + (i % 28)).padStart(2, "0")}`, 100 + i, { description: `Achat n°${i}.` }));
    const { bytes, pages } = await render({ ...data, expenses }, true);
    const texts = readPages(bytes);
    expect(texts).toHaveLength(pages);
    expect(pages).toBeGreaterThan(6);
    for (let i = 0; i < 300; i++) expect(texts.filter((text) => text.includes(`Achat n°${i}.`))).toHaveLength(1);
    texts.forEach((text, i) => expect(text).toContain(`Page ${i + 1} sur ${pages}`));
    // Une journée coupée rappelle sa date en haut de la page suivante.
    expect(texts.some((text) => text.includes("(suite)"))).toBe(true);
  });

  it("annonce la bonne position de chaque objet", async () => {
    const { bytes } = await render(data, true);
    const source = bytes.toString("latin1");
    const xref = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(source)?.[1]);
    expect(source.slice(xref, xref + 5)).toBe("xref\n");
    const offsets = Array.from(source.slice(xref).matchAll(/(\d{10}) 00000 n /g), ([, offset]) => Number(offset));
    expect(offsets.length).toBeGreaterThan(10);
    offsets.forEach((offset, i) => expect(source.slice(offset).startsWith(`${i + 1} 0 obj\n`)).toBe(true));
  });

  it("dessine à part ce que la police ne sait pas écrire, une seule fois", async () => {
    const drawn: string[] = [];
    const paint: InkPainter = (text) => {
      drawn.push(text);
      return { jpeg: new Uint8Array([0xff, 0xd8]), pixelWidth: 64, pixelHeight: 90, width: 1, height: 1.4, ascent: 1.05 };
    };
    const expenses = [1, 2].map(() => expense("2026-12-03", 500, { description: "Anniv 🎂 de Kɔmla" }));
    const { bytes } = await render({ ...data, expenses }, true, december, paint);
    expect(drawn.sort()).toEqual(["ɔ", "🎂"]);
    expect(bytes.toString("latin1").match(/\/Subtype \/Image/g)).toHaveLength(2);
    expect(readPages(bytes).join("|")).toContain("Anniv | de K|mla");
  });
});

describe("texte d'un PDF", () => {
  it("garde le français d'un seul tenant et isole le reste", () => {
    expect(splitRuns("Crème brûlée à 1\u202f500 €, −20 %")).toMatchObject([{ codes: expect.any(Array) }]);
    // Une lettre et son accent séparés, comme les envoient certains claviers.
    expect(splitRuns("e\u0301")).toEqual([{ text: "é", codes: [0xe9] }]);
    expect(splitRuns("Bon 👨‍👩‍👧 !").map((run) => [run.text, run.codes === null])).toEqual([
      ["Bon ", false],
      ["👨‍👩‍👧", true],
      [" !", false],
    ]);
    expect(splitRuns("شراء الخبز")).toEqual([{ text: "شراء الخبز", codes: null }]);
    expect(splitRuns("")).toEqual([]);
  });

  it("va à la ligne sans rien retirer", () => {
    const pdf = new PdfDocument({ title: "", fonts, createdAt: new Date(0), paint: noInk });
    const style = { size: 10 };
    const text = `Un ${"très".repeat(30)} long mot, puis la suite`;
    const lines = pdf.wrap(text, 120, style);
    expect(lines.length).toBeGreaterThan(4);
    expect(lines.join("").replace(/ /g, "")).toBe(text.replace(/ /g, ""));
    for (const line of lines) expect(pdf.textWidth(line, style)).toBeLessThanOrEqual(120);
  });
});
