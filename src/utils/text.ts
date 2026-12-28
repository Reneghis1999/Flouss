/** Minuscule, sans accents ni espaces superflus : « Café  Crème » → « cafe creme ». */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${formatInteger(count)} ${Math.abs(count) < 2 ? singular : pluralForm}`;
}

const integerFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

export function formatInteger(value: number): string {
  // Espace insécable classique : l'espace fine (U+202F) manque dans certaines polices Android.
  // Vrai signe moins : il a la largeur d'un chiffre et ne se coupe pas en fin de ligne.
  return integerFormat.format(value).replace(/\u202f/g, "\u00a0").replace("-", "−");
}
