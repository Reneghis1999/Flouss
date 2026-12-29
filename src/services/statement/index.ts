import { PdfDocument } from "@/services/pdf/document";
import { FONT_NAMES, type FontName } from "@/services/pdf/fonts";
import { paintInk } from "@/services/pdf/ink";
import type { Period } from "@/services/finance";
import type { ISODate } from "@/types";
import type { MoneyFormat } from "@/utils/money";
import { buildStatement, statementFileName, type StatementData } from "./content";
import { drawStatement } from "./layout";

let fonts: Promise<Record<FontName, Uint8Array<ArrayBuffer>>> | null = null;

/** Polices servies par l'application, gardées hors connexion comme le reste. */
function loadFonts() {
  fonts ??= Promise.all(
    FONT_NAMES.map(async (name) => {
      const response = await fetch(`/fonts/bilan-${name}.ttf`);
      if (!response.ok) throw new Error(`Police ${name} indisponible (${response.status})`);
      return [name, new Uint8Array(await response.arrayBuffer())] as const;
    }),
  ).then((entries) => Object.fromEntries(entries) as Record<FontName, Uint8Array<ArrayBuffer>>);
  // Un échec ne condamne pas le prochain essai.
  fonts.catch(() => (fonts = null));
  return fonts;
}

export interface StatementFile {
  file: File;
  pages: number;
}

/** Crée le bilan d'une période, entièrement sur l'appareil : rien n'est envoyé nulle part. */
export async function createStatement(
  data: StatementData,
  { period, today, money, details }: { period: Period; today: ISODate; money: MoneyFormat; details: boolean },
): Promise<StatementFile> {
  const statement = buildStatement(data, period, today);
  const pdf = new PdfDocument({ title: `${statement.title} – FLOUSS`, fonts: await loadFonts(), createdAt: new Date(), paint: paintInk });
  drawStatement(pdf, statement, { money, categoryMap: data.categoryMap, today, details });
  const bytes = await pdf.save();
  return { file: new File([bytes], statementFileName(period), { type: "application/pdf" }), pages: pdf.pageCount };
}
