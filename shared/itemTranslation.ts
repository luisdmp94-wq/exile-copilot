/**
 * Objetos copiados de un cliente en español → el inglés que lee Path of
 * Building 2. Las tablas salen de los archivos del juego (`npm run
 * data:items-en`; hasta el 3-12-2026, de poe2db); aquí solo se aplican. Sin
 * DOM ni Node.
 */
import type { Item } from "./domain.js";

export interface ItemTranslations {
  /** Plantilla en español (minúsculas, números como #) → plantilla en inglés. */
  mods: Record<string, string>;
  bases: Record<string, string>;
  uniques: Record<string, string>;
  /**
   * Las dos palabras del nombre de un objeto raro («Phoenix Core»), en inglés:
   *  - `prefixes`: la primera → su forma en español, o una por género y
   *    número (`MS`, `FS`, `MP`, `FP`) si cambia;
   *  - `suffixes`: la segunda → [palabra en español, género y número].
   */
  rareNames?: {
    prefixes: Record<string, string | Record<string, string>>;
    suffixes: Record<string, string[]>;
  };
}

/** Un rango «(5—8)», como los escribe el script de datos, o un número suelto «25», «1.5», «0,5». */
const NUMBER = /\((-?\d+(?:[.,]\d+)?)\s*[—–-]\s*(-?\d+(?:[.,]\d+)?)\)|(\d+(?:[.,]\d+)?)/g;

/**
 * Línea → plantilla: números como «#» (un rango cuenta como uno) y,
 * para comparar, en minúsculas y sin espacios dobles.
 */
export function itemTemplate(line: string): { key: string; text: string; numbers: string[] } | null {
  const clean = line.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const numbers: string[] = [];
  const text = clean.replace(NUMBER, (_match, from: string | undefined, to: string | undefined, single: string | undefined) => {
    numbers.push((single ?? `${from}~${to}`).replace(/,/g, "."));
    return "#";
  });
  return { key: text.toLocaleLowerCase("es"), text, numbers };
}

function fill(template: string, values: string[]): string {
  let index = 0;
  return template.replace(/#/g, () => values[index++] ?? "#");
}

/**
 * Lo que el juego añade a una línea y no es parte del modificador: el rango de
 * la tirada con Ctrl+Alt+C («+233(168-236)»), marcas como «(implícito)» o
 * «— Valor fijo». Y dos palabras que a veces se escriben de otra forma.
 */
export function normaliseGameLine(line: string): string {
  return line
    .replace(/(\d+(?:[.,]\d+)?)\(\s*-?\d+(?:[.,]\d+)?\s*[-–—]\s*-?\d+(?:[.,]\d+)?\s*\)/g, "$1")
    .replace(/\s*\((?:implícito|implicit|encantado|enchanted|runa|rune|creado|crafted|fracturado|fractured|desecrado|desecrated)\)\s*$/i, "")
    .replace(/\s+(?:—|–|-)\s*(?:valor fijo|fixed)\s*$/i, "")
    .replace(/^Añade de /i, "Agrega de ")
    .replace(/\bfrío\b/gi, "hielo")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * La habilidad que da un objeto, se escriba como se escriba:
 *  - copiado del juego en español: «Otorga la habilidad: Descarga de caos de
 *    nivel 12 (nivel máx. 16)» (así llegan los objetos pegados);
 *  - la ficha del juego en español: «Otorga la habilidad: Descarga de caos nivel 12»;
 *  - como lo escribía poe2db y lo escribe esta web al leer un código de PoB2:
 *    «Otorga la habilidad: Nivel 12 Descarga de caos»;
 *  - en inglés: «Grants Skill: Level 12 Chaos Bolt»;
 *  - sin nivel: «Otorga la habilidad: Descomposición».
 */
export function parseGrantedSkill(line: string): { name: string; level: number | null } | null {
  const body = /^(?:Otorga la habilidad|Grants Skill)\s*:\s*(.+)$/i.exec(line.trim())?.[1]?.replace(/\s*\((?:nivel máx\.|max\.? level)[^)]*\)\s*$/i, "").trim();
  if (!body) return null;
  const leading = /^(?:Nivel|Level)\s+(\d+)\s+(.+)$/i.exec(body);
  if (leading) return { name: leading[2]!.trim(), level: Number(leading[1]) };
  const trailing = /^(.+?)\s+(?:de\s+)?(?:nivel|level)\s+(\d+)$/i.exec(body);
  if (trailing) return { name: trailing[1]!.trim(), level: Number(trailing[2]) };
  return { name: body, level: null };
}

/** Una línea de modificador en español → inglés, o null si no hay plantilla. */
export function translateModLine(line: string, translations: ItemTranslations): string | null {
  const clean = normaliseGameLine(line);
  const values: string[] = [];
  const key = clean
    .replace(NUMBER, (_match, from: string | undefined, to: string | undefined, single: string | undefined) => {
      values.push((single ?? from ?? "").replace(",", "."));
      void to;
      return "#";
    })
    .toLocaleLowerCase("es");
  const english = translations.mods[key];
  return english === undefined ? null : fill(english, values);
}

const RARITY_EN: Record<Item["rarity"], string> = {
  normal: "NORMAL",
  magic: "MAGIC",
  rare: "RARE",
  unique: "UNIQUE",
  currency: "NORMAL",
  gem: "NORMAL",
  other: "RARE",
};

export interface TranslatedItem {
  text: string;
  /** Líneas que se quedaron en español (PoB2 no las leerá). */
  untranslated: number;
  /** La base no se pudo traducir: PoB2 no sabrá qué objeto es. */
  unknownBase: boolean;
}

/**
 * La base en inglés. Un objeto mágico lleva los afijos en el nombre («Maza de
 * procesión de victoria»): se busca la base más larga que aparezca dentro.
 */
export function englishBase(item: Pick<Item, "baseType" | "name">, translations: ItemTranslations): string | null {
  const exact = translations.bases[item.baseType] ?? translations.bases[item.name];
  if (exact) return exact;
  const haystack = `${item.baseType} ${item.name}`.toLocaleLowerCase("es");
  let best: string | null = null;
  for (const spanish of Object.keys(translations.bases)) {
    if (spanish.length > (best?.length ?? 0) && haystack.includes(spanish.toLocaleLowerCase("es"))) best = spanish;
  }
  return best ? translations.bases[best] : null;
}

function plainName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
}

/** Objeto leído de un texto en español → texto en inglés para PoB2. */
export function itemToEnglish(
  item: Item,
  translations: ItemTranslations,
  /** Gemas en español (sin tildes, minúsculas) → inglés, para «Otorga la habilidad». */
  gems: Record<string, string> = {},
): TranslatedItem {
  let untranslated = 0;
  const base = englishBase(item, translations);
  const grantedSkill = (line: string): string | null => {
    const granted = parseGrantedSkill(line);
    if (!granted) return null;
    const english = gems[plainName(granted.name)];
    if (!english) return null;
    return granted.level === null ? `Grants Skill: ${english}` : `Grants Skill: Level ${granted.level} ${english}`;
  };
  const lines = [`Rarity: ${RARITY_EN[item.rarity]}`];
  if (item.rarity === "unique") lines.push(translations.uniques[item.name] ?? item.name);
  else if (item.rarity === "rare") lines.push(item.name);
  lines.push(base ?? item.baseType);
  if (item.quality) lines.push(`Quality: +${item.quality}%`);
  const translate = (text: string) =>
    text
      .split("\n")
      .map((line) => {
        const english = grantedSkill(line) ?? translateModLine(line, translations);
        if (english === null) untranslated++;
        return english ?? line;
      })
      .join("\n");
  // Runas y encantamientos van con los implícitos, con su marca, como en PoB2.
  const prefix: Partial<Record<string, string>> = { enchant: "{enchant}", rune: "{rune}" };
  const implicit = item.modifiers.filter((modifier) => modifier.kind === "implicit" || modifier.kind === "enchant" || modifier.kind === "rune");
  const explicit = item.modifiers.filter((modifier) => !implicit.includes(modifier) && modifier.kind !== "quality");
  const implicitLines = implicit
    .flatMap((modifier) => translate(modifier.text).split("\n").map((line) => `${prefix[modifier.kind] ?? ""}${line}`))
    .filter((line) => line.replace(/^\{\w+\}/, "").trim().length > 0);
  lines.push(`Implicits: ${implicitLines.length}`, ...implicitLines);
  lines.push(...explicit.map((modifier) => translate(modifier.text)).join("\n").split("\n").filter(Boolean));
  if (item.craftingState?.corrupted) lines.push("Corrupted");
  return { text: lines.join("\n"), untranslated, unknownBase: base === null };
}

// ---------------------------------------------------------------------------
// Inglés → español: lo que trae un código de Path of Building 2
// ---------------------------------------------------------------------------

interface ReverseTables {
  mods: Map<string, string>;
  bases: Map<string, string>;
  uniques: Map<string, string>;
}

const REVERSE = new WeakMap<ItemTranslations, ReverseTables>();

/** Las mismas tablas, al revés. Si dos textos en español dan el mismo inglés, vale el primero. */
function reverseOf(translations: ItemTranslations): ReverseTables {
  const cached = REVERSE.get(translations);
  if (cached) return cached;
  const flip = (table: Record<string, string>, key: (english: string) => string) => {
    const map = new Map<string, string>();
    for (const [spanish, english] of Object.entries(table)) {
      if (!map.has(key(english))) map.set(key(english), spanish);
    }
    return map;
  };
  const tables: ReverseTables = {
    mods: flip(translations.mods, (english) => english.toLowerCase()),
    bases: flip(translations.bases, (english) => english.toLowerCase()),
    uniques: flip(translations.uniques, (english) => english.toLowerCase()),
  };
  REVERSE.set(translations, tables);
  return tables;
}

/** Solo si la línea empieza por letra: «+25% a la resistencia…» va en minúscula, como en el juego. */
const capitalised = (text: string) => text.replace(/^\p{L}/u, (letter) => letter.toLocaleUpperCase("es"));

/** Una línea de modificador en inglés → español, o null si no hay plantilla. */
export function spanishModLine(line: string, translations: ItemTranslations): string | null {
  const values: string[] = [];
  const key = line
    .replace(/\s+/g, " ")
    .trim()
    .replace(NUMBER, (match) => {
      values.push(match);
      return "#";
    })
    .toLowerCase();
  const spanish = reverseOf(translations).mods.get(key);
  // Las plantillas se guardan en minúsculas: la frase empieza con mayúscula.
  return spanish === undefined ? null : capitalised(fill(spanish, values));
}

/**
 * El nombre de un objeto raro en español, como lo escribe el juego: «Phoenix
 * Core» → «Núcleo de fénix», «Chimeric Clasp» → «Broche quimérico». Primero va
 * la segunda palabra; la primera concuerda con ella. null si alguna de las dos
 * no está en las listas del juego, o si no se sabe qué forma toca.
 */
export function spanishRareName(name: string, translations: ItemTranslations): string | null {
  const tables = translations.rareNames;
  const words = name.trim().split(/\s+/);
  if (tables === undefined || words.length !== 2) return null;
  const forms = tables.prefixes[words[0]!];
  const noun = tables.suffixes[words[1]!];
  if (forms === undefined || noun === undefined) return null;
  const [word, inflection] = noun;
  if (word === undefined || inflection === undefined) return null;
  let complement: string | undefined;
  if (typeof forms === "string") complement = forms;
  else if (forms[inflection] !== undefined) complement = forms[inflection];
  else {
    // «fulgente» vale para los dos géneros: el juego solo da la forma de cada número.
    const sameNumber = [...new Set(Object.entries(forms).filter(([key]) => key[1] === inflection[1]).map(([, value]) => value))];
    if (sameNumber.length === 1) complement = sameNumber[0];
  }
  return complement === undefined ? null : `${word} ${complement}`;
}

/**
 * Los personajes importados de PoB2 antes del 8-12-2026 se guardaron con la
 * base en español y el nombre de los objetos raros en inglés («Rune Volley ·
 * Arco de palo»). Aquí se pone ese nombre en español. Solo toca una pieza rara
 * cuya base ya está en español: una pieza en inglés entera es de alguien que
 * usa la web en inglés, y se deja. Devuelve la misma lista si no cambia nada.
 */
export function withSpanishRareNames(items: Item[], translations: ItemTranslations): Item[] {
  let changed = false;
  const next = items.map((item) => {
    if (item.rarity !== "rare") return item;
    const english = translations.bases[item.baseType];
    if (english === undefined || english === item.baseType) return item;
    const name = spanishRareName(item.name, translations);
    if (name === null || name === item.name) return item;
    changed = true;
    return { ...item, name };
  });
  return changed ? next : items;
}

/**
 * Un objeto leído de un código de PoB2 (siempre en inglés) con la base, el
 * nombre y los modificadores en español, como los enseña el cliente en
 * español. Lo que no está en las tablas se queda como venía. `rawText` no se
 * toca: es lo que PoB2 vuelve a leer para calcular.
 */
export function itemToSpanish(
  item: Item,
  translations: ItemTranslations,
  /** Gemas en inglés (minúsculas) → español, para «Grants Skill». */
  gems: Record<string, string> = {},
): Item {
  const tables = reverseOf(translations);
  const base = tables.bases.get(item.baseType.trim().toLowerCase()) ?? null;
  const name =
    item.rarity === "unique"
      ? (tables.uniques.get(item.name.trim().toLowerCase()) ?? item.name)
      : base !== null && item.name.trim().toLowerCase() === item.baseType.trim().toLowerCase()
        ? base
        : item.rarity === "rare"
          ? (spanishRareName(item.name, translations) ?? item.name)
          : item.name;
  const line = (text: string): string => {
    const granted = /^Grants Skill\s*:\s*Level\s+(\d+)\s+(.+)$/i.exec(text.trim());
    if (granted) {
      const spanish = gems[granted[2]!.trim().toLowerCase()];
      return spanish ? `Otorga la habilidad: Nivel ${granted[1]} ${spanish}` : text;
    }
    return spanishModLine(text, translations) ?? text;
  };
  return {
    ...item,
    name,
    baseType: base ?? item.baseType,
    modifiers: item.modifiers.map((modifier) => ({
      ...modifier,
      text: modifier.text.split("\n").map(line).join("\n"),
    })),
  };
}
