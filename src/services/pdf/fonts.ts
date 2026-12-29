import metrics from "./font-metrics.json";

/*
 * Texte d'un PDF. La police embarquée (Geist, réduite par `scripts/generate-pdf-fonts.py`) couvre
 * le français : chaque caractère y tient sur un octet. Le reste d'une description — emoji,
 * lettres éwé, arabe… — est mis à part pour être dessiné par l'appareil, jamais remplacé.
 */

export type FontName = "regular" | "bold";

export const FONT_NAMES: readonly FontName[] = ["regular", "bold"];
export const FONT_METRICS = metrics;

/** Codes 0x80 à 0x9F de Windows-1252. Une espace marque un code inutilisé, sauf 0x81 : le signe moins. */
const HIGH_CODES = "€−‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ";
export const MINUS_CODE = 0x81;

const CODES = new Map<string, number>([
  ...Array.from({ length: 0x5f }, (_, i) => [String.fromCharCode(0x20 + i), 0x20 + i] as const),
  ...Array.from({ length: 0x60 }, (_, i) => [String.fromCharCode(0xa0 + i), 0xa0 + i] as const),
  ...Array.from(HIGH_CODES, (char, i) => [char, 0x80 + i] as const).filter(([char]) => char !== " "),
  // Même dessin : espace fine et trait d'union insécables.
  ["\u202f", 0xa0],
  ["\u2011", 0x2d],
]);

export type TextRun =
  | { text: string; codes: number[] }
  /** Absent de la police : à dessiner autrement. */
  | { text: string; codes: null };

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("fr", { granularity: "grapheme" }) : null;

/** Caractères tels qu'on les voit : un emoji composé n'en fait qu'un. */
export const graphemes = (text: string): string[] =>
  segmenter ? Array.from(segmenter.segment(text), ({ segment }) => segment) : Array.from(text);

/** `null` dès qu'un caractère manque à la police. */
function encode(text: string): number[] | null {
  const codes: number[] = [];
  for (const char of text) {
    const code = CODES.get(char);
    if (code === undefined) return null;
    codes.push(code);
  }
  return codes;
}

/** Découpe un texte selon ce que la police sait écrire. */
export function splitRuns(value: string): TextRun[] {
  const text = value
    .normalize("NFC")
    .replace(/[\t\r\n\u2000-\u200a]/g, " ")
    .replace(/[\u00ad\u200b\ufeff]/g, "");
  const codes = encode(text);
  // Le cas de presque tous les textes : une seule passe.
  if (codes) return text ? [{ text, codes }] : [];

  const runs: TextRun[] = [];
  for (const char of graphemes(text)) {
    const known = encode(char);
    const [before, last] = [runs.at(-2), runs.at(-1)];
    if (last?.codes && known) {
      last.text += char;
      last.codes.push(...known);
    } else if (last && !last.codes && !known) last.text += char;
    else if (!known && last?.text === " " && before && !before.codes) {
      // Une espace entre deux passages inconnus reste avec eux : une phrase en arabe garde son sens de lecture.
      before.text += ` ${char}`;
      runs.pop();
    } else runs.push({ text: char, codes: known });
  }
  return runs;
}

/** Largeur de caractères connus, en points. */
export function codesWidth(codes: readonly number[], font: FontName, size: number): number {
  const { widths } = metrics[font];
  return (codes.reduce((sum, code) => sum + widths[code - 0x20], 0) * size) / 1000;
}
