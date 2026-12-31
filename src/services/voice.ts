import { PAYMENT_METHODS, type Category, type ISODate, type PaymentMethod, type TransactionType } from "@/types";
import { addDays, addMonths, isISODate, weekdayIndex, WEEKDAYS_LONG } from "@/utils/dates";
import { MAX_AMOUNT } from "@/utils/money";
import { capitalize, normalizeText } from "@/utils/text";

/*
 * Comprend une phrase dictée : « j'ai payé 500 francs de taxi hier ».
 *
 * Tout se passe sur l'appareil, avec des règles : gratuit, sans clé et sans réseau. Le résultat
 * préremplit le formulaire, que l'utilisateur vérifie avant d'enregistrer. Dans le doute, on ne
 * devine pas : `type` vaut `null` et l'écran pose la question.
 */

export interface VoiceEntry {
  amount: number;
  /** `null` : rien ne dit si l'argent est entré ou sorti, comme dans « j'ai 20 mille francs ». */
  type: TransactionType | null;
  categoryId?: string;
  description?: string;
  date?: ISODate;
  paymentMethod?: PaymentMethod;
  /** Autres montants entendus : une saisie n'en contient qu'un. */
  others: number[];
}

interface Token {
  raw: string;
  /** Sans accent ni majuscule. */
  word: string;
}

// ─── Mots ────────────────────────────────────────────────────────────────────

function tokenize(text: string): Token[] {
  return text
    .replace(/(\d)[\s.,\u00a0\u202f](?=\d{3}(?!\d))/g, "$1") // 20 000 · 20.000
    .replace(/(\d),(\d)/g, "$1.$2") // 1,5 million
    .replace(/(\d)\s?k\b/gi, "$1 mille")
    .replace(/(\d)(?=[a-z])/gi, "$1 ") // 500f
    .replace(/(\D)\.|\.(?=\D|$)/g, "$1 , ")
    .replace(/([,;!?])(?!\d)/g, " , ")
    .split(/[\s'’\-]+/)
    .filter(Boolean)
    .map((raw) => ({ raw, word: normalizeText(raw) }));
}

const singular = (word: string) => (word.length > 3 ? word.replace(/[sx]$/, "") : word);

/** Position d'une expression dans la phrase, au singulier comme au pluriel. −1 si absente. */
function indexOfPhrase(tokens: readonly Token[], phrase: string): number {
  const words = phrase.split(" ").map(singular);
  return tokens.findIndex((_, i) => words.every((word, j) => tokens[i + j] && singular(tokens[i + j].word) === word));
}

const has = (tokens: readonly Token[], phrases: readonly string[]) => phrases.some((p) => indexOfPhrase(tokens, p) >= 0);

// ─── Montants ────────────────────────────────────────────────────────────────

const UNITS: Record<string, number> = {
  un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, septante: 70, nonante: 90,
};
const CURRENCY_WORDS = new Set(["f", "fr", "franc", "francs", "fcfa", "cfa", "xof", "xaf", "gnf", "balles"]);
const NUMBER = /^\d+(\.\d+)?$/;
const scaleOf = (word: string) => (/^mill?es?$|^mil$/.test(word) ? 1e3 : /^millions?$/.test(word) ? 1e6 : /^milliards?$/.test(word) ? 1e9 : 0);

/** Un mot comme « sept » peut-il compléter ce qui est déjà lu ? « vingt » + « sept », mais pas « cinq » + « sept ». */
function completes(current: number, value: number): boolean {
  if (value < 10) return current % 10 === 0;
  if (value < 20) return current % 100 === 0 || current % 100 === 60 || current % 100 === 80;
  return current % 100 === 0;
}

function readNumber(tokens: readonly Token[], start: number): { value: number; end: number } | null {
  let total = 0;
  let current = 0;
  let digits = false; // `current` vient de chiffres : seul un multiplicateur peut le suivre.
  let lastScale = Infinity;
  let i = start;
  for (; i < tokens.length; i++) {
    const { word } = tokens[i];
    const next = tokens[i + 1]?.word;
    const scale = scaleOf(word);
    if (NUMBER.test(word)) {
      if (current || (total && Number(word) >= lastScale)) break;
      current = Number(word);
      digits = true;
    } else if (scale) {
      if (scale >= lastScale || current >= 1000) break;
      total += (current || 1) * scale;
      current = 0;
      digits = false;
      lastScale = scale;
    } else if (/^cents?$/.test(word)) {
      if (current >= 10) break;
      current = (current || 1) * 100;
      digits = false;
    } else if (word === "et" && i > start && next === "demi" && lastScale >= 1e6 && total) {
      total += lastScale / 2;
      i += 2;
      break;
    } else if (word === "et" && current && !digits && (next === "un" || next === "une" || next === "onze") && current % 100 >= 20) {
      continue;
    } else if (word in UNITS && !digits) {
      const value = UNITS[word];
      if (value === 20 && current % 100 === 4) current += 76;
      else if (completes(current, value)) current += value;
      else break;
    } else break;
  }
  return i === start ? null : { value: spokenHundreds(Math.round(total + current)), end: i };
}

/** À l'oral, « deux mille cinq » veut dire 2 500, et « un million deux » 1 200 000 : personne ne paie 2 005 francs. */
function spokenHundreds(value: number): number {
  for (const scale of [1e6, 1e3]) {
    const rest = value % scale;
    if (value >= scale && rest >= 1 && rest <= 9) return value - rest + (rest * scale) / 10;
  }
  return value;
}

interface Amount {
  value: number;
  start: number;
  end: number;
  currency: boolean;
}

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
/** En dessous et sans « francs », un nombre compte plutôt des objets : « 2 pains ». */
const MIN_BARE_AMOUNT = 25;
const NOT_MONEY = new Set([...MONTHS, "heure", "heures", "h", "jour", "jours", "kilo", "kilos", "kg", "litre", "litres", "ans", "minutes", "personnes"]);

function findAmounts(tokens: readonly Token[]): Amount[] {
  const found: Amount[] = [];
  for (let i = 0; i < tokens.length; ) {
    const number = readNumber(tokens, i);
    if (!number) {
      i++;
      continue;
    }
    const after = tokens[number.end]?.word ?? "";
    const currency = CURRENCY_WORDS.has(after);
    const plausible = currency || (number.value >= MIN_BARE_AMOUNT && !NOT_MONEY.has(after));
    if (plausible && number.value > 0 && number.value <= MAX_AMOUNT) {
      found.push({ value: number.value, start: i, end: number.end + (currency ? 1 : 0), currency });
    }
    i = number.end;
  }
  const explicit = found.filter((a) => a.currency);
  return explicit.length ? explicit : found;
}

/** Ce qui se rapporte au premier montant : la suite de la phrase s'arrête là où commence l'opération suivante. */
function firstSegment(tokens: readonly Token[], [first, second]: readonly Amount[]): readonly Token[] {
  if (!second) return tokens;
  const breaks = new Set([",", "et", "puis", "ensuite", "plus"]);
  for (let i = first.end; i < second.start; i++) if (breaks.has(tokens[i].word)) return tokens.slice(0, i);
  return tokens.slice(0, second.start);
}

// ─── Entrée ou sortie ────────────────────────────────────────────────────────

const GIVEN_TO_ME = /\bm (?:a|ont|avait|avaient) (?:\w+ )?(?:donne|envoye|paye|verse|rembourse|offert|remis|transfere|vire|depose|file)/;
const INCOME_VERBS = /\b(?:recu|recois|gagne|touche|encaisse|percu|recupere|vendu|empoche)(?:e|s|es)?\b/;
const EXPENSE_VERBS =
  /\b(?:depense|paye|paie|achete|donne|envoye|sorti|perdu|coute|regle|offert|debourse|rembourse|mange|bu|pris|prete|verse|utilise|charge|recharge)(?:e|s|es|r)?\b/;

function detectType(tokens: readonly Token[]): TransactionType | null {
  const text = tokens.map((t) => t.word).join(" ");
  if (GIVEN_TO_ME.test(text)) return "income";
  const income = text.search(INCOME_VERBS);
  const expense = text.search(EXPENSE_VERBS);
  if (income >= 0 && (expense < 0 || income < expense)) return "income";
  return expense >= 0 ? "expense" : null;
}

// ─── Catégorie ───────────────────────────────────────────────────────────────

/** Mots courants au Togo, rattachés aux catégories d'origine. */
const KEYWORDS: Record<string, readonly string[]> = {
  "cat-alimentation": ["pain", "repas", "déjeuner", "dîner", "petit déjeuner", "nourriture", "riz", "fufu", "foufou", "pâte", "akoumé", "attiéké", "haricot", "poisson", "viande", "poulet", "légume", "fruit", "tomate", "huile", "eau", "café", "marché", "supermarché", "restaurant", "resto", "sandwich", "beignet"],
  "cat-transport": ["taxi", "zem", "zémidjan", "moto", "bus", "essence", "carburant", "gasoil", "transport", "gozem", "yango", "péage", "voiture"],
  "cat-logement": ["loyer", "électricité", "courant", "cash power", "ceet", "gaz", "facture d eau", "maison"],
  "cat-sante": ["pharmacie", "médicament", "hôpital", "clinique", "docteur", "médecin", "consultation", "dentiste"],
  "cat-coiffure": ["coiffeur", "coiffeuse", "coiffure", "tresse", "barbier", "savon", "crème", "parfum", "manucure"],
  "cat-shopping": ["habit", "vêtement", "chaussure", "pantalon", "chemise", "robe", "pagne", "t shirt", "montre", "téléphone"],
  "cat-loisirs": ["cinéma", "bière", "boisson", "sortie", "bar", "fête", "concert", "match", "jeu"],
  "cat-internet": ["forfait", "méga", "giga", "recharge", "crédit", "connexion", "data", "wifi", "internet", "abonnement", "netflix", "canal"],
  "cat-famille": ["maman", "mère", "papa", "père", "frère", "soeur", "sœur", "enfant", "famille", "tante", "oncle", "femme", "mari"],
  "cat-education": ["école", "scolarité", "livre", "cahier", "université", "formation", "cours", "photocopie"],
  "rev-salaire": ["salaire", "paie"],
  "rev-freelance": ["freelance", "mission"],
  "rev-client": ["client", "cliente"],
  "rev-business": ["vente", "vendu", "commerce"],
  "rev-commission": ["commission"],
  "rev-aide": ["maman", "mère", "papa", "père", "frère", "soeur", "sœur", "famille", "tante", "oncle"],
  "rev-transfert": ["transfert"],
  "rev-cadeau": ["cadeau"],
};
/** Mots des noms de catégories trop vagues pour en désigner une. */
const VAGUE = new Set(["autres", "revenus", "recu", "paiement", "personnels", "soins"]);

interface Match {
  category: Category;
  index: number;
  /** Mot du quotidien, bon à garder en description. Absent quand c'est le nom même de la catégorie. */
  words?: string;
}

function findCategory(tokens: readonly Token[], categories: readonly Category[]): Match | null {
  let best: Match | null = null;
  const consider = (match: Match) => {
    if (match.index >= 0 && (!best || match.index < best.index)) best = match;
  };
  for (const category of categories) {
    const name = normalizeText(category.name);
    const names = [name, ...name.split(/[\s'’\-]+/).filter((w) => w.length >= 5)].filter((w) => !VAGUE.has(w));
    for (const phrase of names) consider({ category, index: indexOfPhrase(tokens, phrase) });
  }
  for (const category of categories) {
    for (const keyword of KEYWORDS[category.id] ?? []) {
      const phrase = normalizeText(keyword).replace("œ", "oe");
      const index = indexOfPhrase(tokens, phrase);
      if (index < 0) continue;
      const words = tokens.slice(index, index + phrase.split(" ").length).map((t) => t.raw).join(" ");
      consider({ category, index, words: phrase === "vendu" ? undefined : capitalize(words.toLowerCase()) });
    }
  }
  return best;
}

// ─── Date et mode de paiement ────────────────────────────────────────────────

function findDate(tokens: readonly Token[], today: ISODate): ISODate | undefined {
  if (has(tokens, ["avant hier"])) return addDays(today, -2);
  if (has(tokens, ["hier"])) return addDays(today, -1);
  if (has(tokens, ["aujourd hui", "ce matin", "ce soir"])) return today;

  for (let i = 0; i < tokens.length; i++) {
    const { word } = tokens[i];
    const weekday = (WEEKDAYS_LONG as readonly string[]).indexOf(word);
    const dayIndex = weekday >= 0 ? i + 1 : tokens[i - 1]?.word === "le" ? i : -1;
    // « le 12 décembre », « le premier janvier », « lundi 12 » : la date passée la plus proche.
    const read = dayIndex >= 0 ? dayNumber(tokens, dayIndex) : null;
    if (read) {
      const month = MONTHS.indexOf(tokens[read.end]?.word ?? "");
      if (month >= 0 || !CURRENCY_WORDS.has(tokens[read.end]?.word ?? "")) {
        const date = latestPast(read.day, month, today);
        if (date) return date;
      }
    }
    if (weekday >= 0) {
      const back = (weekdayIndex(today) - weekday + 7) % 7;
      return addDays(today, -(back || (tokens[i + 1]?.word === "dernier" ? 7 : 0)));
    }
  }
}

function dayNumber(tokens: readonly Token[], index: number): { day: number; end: number } | null {
  const word = tokens[index]?.word;
  if (word === "premier" || (word === "1" && tokens[index + 1]?.word === "er")) {
    return { day: 1, end: index + (word === "1" ? 2 : 1) };
  }
  const number = tokens[index] ? readNumber(tokens, index) : null;
  return number && number.value >= 1 && number.value <= 31 ? { day: number.value, end: number.end } : null;
}

function latestPast(day: number, month: number, today: ISODate): ISODate | undefined {
  const pad = (n: number) => String(n).padStart(2, "0");
  // Le 29 février peut remonter à plusieurs années : au-delà d'un an, on laisse l'utilisateur choisir.
  for (let back = 0; back <= 12; back++) {
    const ym = addMonths(`${today.slice(0, 7)}-01`, -back).slice(0, 7);
    if (month >= 0 && Number(ym.slice(5)) !== month + 1) continue;
    const date = `${ym}-${pad(day)}`;
    if (isISODate(date) && date <= today) return date;
  }
}

const METHODS: Record<PaymentMethod, readonly string[]> = {
  tmoney: ["tmoney", "t money", "mixx"],
  flooz: ["flooz", "flouz"],
  cash: ["espèces", "cash", "liquide"],
  card: ["carte", "carte bancaire"],
  transfer: ["virement"],
  other: [],
};

function findMethod(tokens: readonly Token[]): PaymentMethod | undefined {
  const prepaid = indexOfPhrase(tokens, "cash power");
  const rest = prepaid < 0 ? tokens : tokens.toSpliced(prepaid, 2);
  return PAYMENT_METHODS.find((method) => has(rest, METHODS[method].map(normalizeText)));
}

// ─── Phrase entière ──────────────────────────────────────────────────────────

/**
 * `null` si aucun montant n'est entendu.
 * `forcedType` : réponse de l'utilisateur quand la phrase ne disait pas si l'argent entrait ou sortait.
 */
export function understand(
  text: string,
  { categories, today }: { categories: readonly Category[]; today: ISODate },
  forcedType?: TransactionType,
): VoiceEntry | null {
  const tokens = tokenize(text);
  const amounts = findAmounts(tokens);
  if (!amounts.length) return null;
  const segment = firstSegment(tokens, amounts);

  const matchFor = (type: TransactionType) => findCategory(segment, categories.filter((c) => c.type === type));
  let type = forcedType ?? detectType(segment);
  if (!type) {
    // « Taxi 500 » ne peut être qu'une dépense, « salaire 90 000 » qu'un revenu. « Maman 5 000 » peut être les deux.
    const expense = matchFor("expense");
    const income = matchFor("income");
    if (Boolean(expense) !== Boolean(income)) type = expense ? "expense" : "income";
  }
  const match = type && matchFor(type);
  return {
    amount: amounts[0].value,
    type,
    categoryId: match?.category.id,
    description: match?.words,
    // La date vaut pour toute la phrase : « 500 de taxi et 200 de pain hier ».
    date: findDate(tokens, today),
    paymentMethod: findMethod(segment),
    others: amounts.slice(1).map((a) => a.value),
  };
}
