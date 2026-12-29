import { FONT_METRICS, FONT_NAMES, MINUS_CODE, codesWidth, graphemes, splitRuns, type FontName, type TextRun } from "./fonts";
import type { Ink, InkPainter } from "./ink";

/*
 * Écrit un PDF directement sur l'appareil : du texte sélectionnable, des formes pleines, des pages.
 * Rien de plus : une bibliothèque complète pèserait dix fois le reste de l'application, pour un
 * fichier que chaque téléphone doit pouvoir créer sans connexion.
 *
 * Les coordonnées partent du coin en haut à gauche, en points. Un texte se place par sa ligne de base.
 */

export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;

export interface TextStyle {
  size: number;
  font?: FontName;
  color?: string;
}

export interface PdfOptions {
  title: string;
  fonts: Record<FontName, Uint8Array<ArrayBuffer>>;
  createdAt: Date;
  paint: InkPainter;
}

interface Picture extends Ink {
  name: string;
}

const BLACK = "#20242c";

/** Un point au plus deux décimales, jamais « -0 » ni notation scientifique. */
const num = (value: number) => String(Number(value.toFixed(2)) || 0);

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => String(Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)))).join(" ");

const hex = (codes: readonly number[]) => `<${codes.map((code) => code.toString(16).padStart(2, "0")).join("")}>`;

/** Texte Unicode d'un champ PDF : titre du document, équivalent d'une image. */
const unicode = (text: string) =>
  `<feff${Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, "0")).join("")}>`;

const pdfDate = (date: Date) => `(D:${date.toISOString().replace(/\D/g, "").slice(0, 14)}Z)`;

/** `null` si le navigateur ne sait pas compresser : le fichier sera juste plus lourd. */
async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream === "undefined") return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export class PdfDocument {
  private readonly options: PdfOptions;
  private readonly pages: string[][] = [];
  private readonly pictures = new Map<string, Picture | null>();
  private page = -1;

  constructor(options: PdfOptions) {
    this.options = options;
  }

  get pageCount(): number {
    return this.pages.length;
  }

  addPage(): void {
    this.pages.push([]);
    this.page = this.pages.length - 1;
  }

  /** Revient sur chaque page déjà écrite, pour un pied de page. */
  eachPage(draw: (number: number) => void): void {
    const current = this.page;
    this.pages.forEach((_, index) => {
      this.page = index;
      draw(index + 1);
    });
    this.page = current;
  }

  private picture(text: string, font: FontName, color: string): Picture | null {
    const key = `${font}|${color}|${text}`;
    let picture = this.pictures.get(key);
    if (picture === undefined) {
      const ink = this.options.paint(text, font, color);
      picture = ink && { ...ink, name: `I${this.pictures.size}` };
      this.pictures.set(key, picture);
    }
    return picture;
  }

  private runWidth(run: TextRun, { size, font = "regular", color = BLACK }: TextStyle): number {
    if (run.codes) return codesWidth(run.codes, font, size);
    return (this.picture(run.text, font, color)?.width ?? 0) * size;
  }

  textWidth(text: string, style: TextStyle): number {
    return splitRuns(text).reduce((sum, run) => sum + this.runWidth(run, style), 0);
  }

  /** Coupe un texte en lignes. Un mot plus large que la colonne est coupé ; rien n'est jamais retiré. */
  wrap(text: string, width: number, style: TextStyle): string[] {
    const lines: string[] = [];
    let line = "";
    for (const word of text.split(/[ \t\r\n]+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (this.textWidth(candidate, style) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of graphemes(word)) {
        if (line && this.textWidth(line + char, style) > width) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    if (line || !lines.length) lines.push(line);
    return lines;
  }

  /** Écrit une ligne. `align: "right"` : `x` est alors le bord droit. */
  text(x: number, y: number, text: string, style: TextStyle & { align?: "left" | "right" }): void {
    const { size, font = "regular", color = BLACK, align = "left" } = style;
    let left = align === "right" ? x - this.textWidth(text, style) : x;
    for (const run of splitRuns(text)) {
      if (run.codes) {
        this.pages[this.page].push(
          `BT /${font} ${num(size)} Tf ${rgb(color)} rg ${num(left)} ${num(PAGE_HEIGHT - y)} Td ${hex(run.codes)} Tj ET`,
        );
      } else {
        const picture = this.picture(run.text, font, color);
        if (picture) {
          const bottom = PAGE_HEIGHT - y - (picture.height - picture.ascent) * size;
          // Le texte d'origine accompagne l'image, pour les lecteurs d'écran.
          this.pages[this.page].push(
            `/Span <</ActualText ${unicode(run.text)}>> BDC q ${num(picture.width * size)} 0 0 ${num(picture.height * size)} ${num(left)} ${num(bottom)} cm /${picture.name} Do Q EMC`,
          );
        }
      }
      left += this.runWidth(run, style);
    }
  }

  /**
   * Remplit un tracé écrit comme en SVG, limité aux commandes absolues M, L, C et Z.
   * `origin` et `scale` placent le repère du tracé dans la page.
   */
  fill(path: string, color: string, origin = { x: 0, y: 0 }, scale = 1): void {
    const operators: Record<string, string> = { M: "m", L: "l", C: "c", Z: "h" };
    const commands = Array.from(path.matchAll(/([MLCZ])([^MLCZ]*)/g), ([, command, values]) => {
      const numbers = (values.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
      const points = numbers.map((value, i) => num(i % 2 ? PAGE_HEIGHT - (origin.y + value * scale) : origin.x + value * scale));
      return [...points, operators[command]].join(" ");
    });
    this.pages[this.page].push(`${rgb(color)} rg ${commands.join(" ")} f`);
  }

  /** Rectangle plein, aux coins arrondis si `radius` est donné. Un disque est un carré tout rond. */
  rect(x: number, y: number, width: number, height: number, color: string, radius = 0): void {
    if (width <= 0 || height <= 0) return;
    const r = Math.min(radius, width / 2, height / 2);
    // Distance qui approche au mieux un quart de cercle par une courbe de Bézier.
    const k = r * 0.4477;
    const [right, bottom] = [x + width, y + height];
    this.fill(
      r
        ? `M ${x + r} ${y} L ${right - r} ${y} C ${right - k} ${y} ${right} ${y + k} ${right} ${y + r} ` +
            `L ${right} ${bottom - r} C ${right} ${bottom - k} ${right - k} ${bottom} ${right - r} ${bottom} ` +
            `L ${x + r} ${bottom} C ${x + k} ${bottom} ${x} ${bottom - k} ${x} ${bottom - r} ` +
            `L ${x} ${y + r} C ${x} ${y + k} ${x + k} ${y} ${x + r} ${y} Z`
        : `M ${x} ${y} L ${right} ${y} L ${right} ${bottom} L ${x} ${bottom} Z`,
      color,
    );
  }

  /** Assemble le fichier : les objets, puis la table qui dit où chacun commence. */
  async save(): Promise<Uint8Array<ArrayBuffer>> {
    const encoder = new TextEncoder();
    const objects: (string | [dictionary: string, stream: Uint8Array<ArrayBuffer>])[] = [];
    // Un numéro d'objet se réserve avant que son contenu ne soit connu.
    const reserve = () => objects.push("");
    const add = (object: (typeof objects)[number]) => objects.push(object);
    const stream = async (bytes: Uint8Array<ArrayBuffer>, entries = "") => {
      const packed = await deflate(bytes);
      return add([`${packed ? "/Filter /FlateDecode " : ""}${entries}`, packed ?? bytes]);
    };

    const catalog = reserve();
    const tree = reserve();
    const info = reserve();

    const fonts: string[] = [];
    for (const name of FONT_NAMES) {
      const { name: fontName, ascent, descent, capHeight, box, weight, widths } = FONT_METRICS[name];
      const bytes = this.options.fonts[name];
      const file = await stream(bytes, `/Length1 ${bytes.length} `);
      const baseFont = `/FLOUSS+${fontName}`;
      const descriptor = add(
        `<</Type /FontDescriptor /FontName ${baseFont} /Flags 32 /FontBBox [${box.join(" ")}] /ItalicAngle 0 /Ascent ${ascent} /Descent ${descent} /CapHeight ${capHeight} /StemV ${Math.round(weight / 5)} /FontFile2 ${file} 0 R>>`,
      );
      const font = add(
        `<</Type /Font /Subtype /TrueType /BaseFont ${baseFont} /FirstChar 32 /LastChar 255 /Widths [${widths.join(" ")}] /FontDescriptor ${descriptor} 0 R /Encoding <</Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [${MINUS_CODE} /minus]>>>>`,
      );
      fonts.push(`/${name} ${font} 0 R`);
    }

    const pictures: string[] = [];
    for (const picture of this.pictures.values()) {
      if (!picture) continue;
      const image = add([
        `/Type /XObject /Subtype /Image /Width ${picture.pixelWidth} /Height ${picture.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode `,
        picture.jpeg,
      ]);
      pictures.push(`/${picture.name} ${image} 0 R`);
    }

    const resources = add(`<</Font <<${fonts.join(" ")}>> /XObject <<${pictures.join(" ")}>>>>`);
    const kids: string[] = [];
    for (const page of this.pages) {
      const content = await stream(encoder.encode(page.join("\n")));
      kids.push(
        `${add(`<</Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources ${resources} 0 R /Contents ${content} 0 R>>`)} 0 R`,
      );
    }

    objects[catalog - 1] = `<</Type /Catalog /Pages ${tree} 0 R /Lang (fr-FR) /ViewerPreferences <</DisplayDocTitle true>>>>`;
    objects[tree - 1] = `<</Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length}>>`;
    objects[info - 1] = `<</Title ${unicode(this.options.title)} /Creator (FLOUSS) /CreationDate ${pdfDate(this.options.createdAt)}>>`;

    const parts: Uint8Array<ArrayBuffer>[] = [];
    let length = 0;
    const write = (part: string | Uint8Array<ArrayBuffer>) => {
      const bytes = typeof part === "string" ? encoder.encode(part) : part;
      parts.push(bytes);
      length += bytes.length;
    };
    // Les octets de la deuxième ligne préviennent que le fichier n'est pas du texte.
    write("%PDF-1.7\n");
    write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const offsets = objects.map((object, index) => {
      const offset = length;
      write(`${index + 1} 0 obj\n`);
      if (typeof object === "string") write(object);
      else {
        const [dictionary, bytes] = object;
        write(`<<${dictionary}/Length ${bytes.length}>>\nstream\n`);
        write(bytes);
        write("\nendstream");
      }
      write("\nendobj\n");
      return offset;
    });
    const xref = length;
    write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
    write(offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join(""));
    write(`trailer\n<</Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R>>\nstartxref\n${xref}\n%%EOF\n`);

    const file = new Uint8Array(length);
    let position = 0;
    for (const part of parts) {
      file.set(part, position);
      position += part.length;
    }
    return file;
  }
}
