/*
 * Dernier filet contre les montants inventés. Tout montant cité dans une réponse doit
 * provenir d'un calcul local, de la question ou d'un message précédent. Les autres sont
 * signalés à l'utilisateur au lieu d'être présentés comme des faits.
 */

const AMOUNT = /(\d{1,3}(?:[\s\u00a0\u202f.]\d{3})+|\d+)[\s\u00a0\u202f*]*(?:F\s?CFA|FCFA|XOF|XAF|GNF|FG|francs?|F)(?![\p{L}\d])/giu;

export function extractAmounts(text: string): number[] {
  return Array.from(text.matchAll(AMOUNT), ([, digits]) => Number(digits.replace(/\D/g, "")));
}

function collectNumbers(value: unknown, into: Set<number>): void {
  if (typeof value === "number") into.add(Math.abs(value));
  else if (Array.isArray(value)) value.forEach((v) => collectNumbers(v, into));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectNumbers(v, into));
}

export function findUnverifiedAmounts(answer: string, sources: { data: unknown[]; texts: string[] }): number[] {
  const known = new Set<number>([0]);
  sources.data.forEach((d) => collectNumbers(d, known));
  sources.texts.flatMap(extractAmounts).forEach((n) => known.add(n));
  return [...new Set(extractAmounts(answer))].filter((amount) => !known.has(amount));
}
