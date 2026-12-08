/**
 * Iconos del juego junto al nombre de una moneda, una runa, una gema, un
 * único… (8-12-2026).
 *
 * La web no guarda imágenes. Guarda dónde está cada una y el navegador la pide
 * allí:
 *  - monedas, runas, esencias…: el servidor de imágenes de Grinding Gear Games
 *    (`web.poecdn.com`), con la ruta que da poe.ninja;
 *  - gemas, únicos y equipo: `image.ggpk.exposed`, el servicio de la comunidad
 *    que RePoE recomienda a quien hace herramientas, con la ruta del dibujo
 *    dentro del juego.
 * La lista la escribe `npm run data:icons` (`scripts/build-item-icons.ts`).
 *
 * Aquí está lo que comparten servidor y web: la forma de la lista y el
 * buscador que, dado un texto, dice dónde va cada icono. No toca el texto: lo
 * trocea.
 */
import { z } from "zod";

/** Servidor de imágenes de GGG. La política de seguridad del servidor solo abre este y el de abajo. */
export const GAME_IMAGE_HOST = "https://web.poecdn.com";

/** Solo rutas del generador de imágenes de GGG: nada de direcciones completas ni de otra forma. */
export const GAME_IMAGE_PATH = /^\/gen\/image\/[A-Za-z0-9_-]+\/[a-f0-9]+\/[A-Za-z0-9_.-]+\.png$/;

/** Servicio de la comunidad que sirve los dibujos del juego por su ruta. */
export const GAME_ART_HOST = "https://image.ggpk.exposed";

/** La ruta de un dibujo dentro del juego, tal como la da `ItemVisualIdentity.DDSFile`. */
export const GAME_ART_PATH = /^Art\/2DItems\/[A-Za-z0-9_/' -]+\.dds$/;

const ART_PREFIX = "Art/2DItems/";
const ART_SUFFIX = ".dds";

/** La misma ruta sin el principio ni el final, que son siempre iguales: así viaja a la web. */
export const shortArtPath = (path: string): string => path.slice(ART_PREFIX.length, -ART_SUFFIX.length);

const SHORT_ART_PATH = /^[A-Za-z0-9_/' -]+$/;

export const GameArtKindSchema = z.enum(["gem", "unique", "base"]);
export type GameArtKind = z.infer<typeof GameArtKindSchema>;

/**
 * Lo que el servidor manda a la web.
 *  - `icons`: [nombre en inglés, nombre en español o null, ruta en el servidor de GGG];
 *  - `art`: [nombre en inglés, nombre en español o null, ruta corta del dibujo, qué es].
 */
export const GameIconsResponseSchema = z.object({
  icons: z.array(z.tuple([z.string().min(1), z.string().min(1).nullable(), z.string().regex(GAME_IMAGE_PATH)])),
  art: z
    .array(z.tuple([z.string().min(1), z.string().min(1).nullable(), z.string().regex(SHORT_ART_PATH), GameArtKindSchema]))
    .default([]),
});
export type GameIconsResponse = z.infer<typeof GameIconsResponseSchema>;
export type GameIconsInput = z.input<typeof GameIconsResponseSchema>;

/** La dirección completa de un dibujo del juego a partir de su ruta corta. */
export function artUrl(short: string): string {
  const encoded = short.split("/").map(encodeURIComponent).join("/");
  return `${GAME_ART_HOST}/poe2/${ART_PREFIX}${encoded}${ART_SUFFIX}?format=webp`;
}

/** Un trozo de texto que lleva icono delante. */
export interface IconPiece {
  /** Dirección completa de la imagen. */
  icon: string;
  /** El nombre tal como estaba escrito en el texto. */
  text: string;
}
export type TextPiece = string | IconPiece;
export type IconMatcher = (text: string) => TextPiece[];

export interface IconFinder {
  /** Trocea un texto: cada nombre conocido sale como pieza con su icono. */
  split: IconMatcher;
  /** El icono de un nombre exacto (para una lista o un botón), o null. */
  of: (name: string) => string | null;
  /**
   * El dibujo de una pieza de equipo: el del único si lo es; si no, el de su
   * base. Un objeto mágico pegado del juego trae la base dentro del nombre
   * («Arco de guerra del lobo»): se busca la base más larga que contenga.
   */
  item: (piece: GearPiece) => string | null;
  /**
   * Los dos nombres de algo que tiene precio (moneda, runa, esencia, único…),
   * lo escriba el jugador en español o en inglés, con o sin tilde, en singular
   * o en plural. Mercado lo usa para preguntar en inglés y contestar en el
   * idioma de la página.
   */
  names: (name: string) => ItemNames | null;
}

export interface ItemNames {
  en: string;
  es: string | null;
}

export interface GearPiece {
  name: string;
  baseType: string;
  unique: boolean;
}

const NBSP = String.fromCharCode(160);
const SPACE = `[ ${NBSP}]`;

const escapeForPattern = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Comillas rectas o tipográficas, lo mismo da. */
const plainQuotes = (value: string): string => value.replace(/’/g, "'");

const plainSpaces = (value: string): string => value.split(NBSP).join(" ");

const keyOf = (value: string): string => plainSpaces(plainQuotes(value)).toLowerCase();

/** Como lo teclea alguien con prisa: sin tildes, sin espacios de más. */
const typedKey = (value: string): string =>
  keyOf(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();

const PLURAL = "(?:e?s)?";
const NOT_AFTER_WORD = "(?<![\\p{L}\\p{N}])";
const NOT_BEFORE_WORD = "(?![\\p{L}\\p{N}])";

const wordPattern = (word: string): string => escapeForPattern(word).replace(/'/g, "['’]");

/**
 * Una moneda como patrón: admite el plural en la primera y en la última
 * palabra («Orbes exaltados», «Exalted Orbs», «Orbes de alquimia»).
 */
function loosePattern(name: string): string {
  const words = name.split(" ");
  return words
    .map((word, index) => {
      const edge = index === 0 || index === words.length - 1;
      return edge && /\p{L}$/u.test(word) ? `${wordPattern(word)}${PLURAL}` : wordPattern(word);
    })
    .join(SPACE);
}

/**
 * Una gema, un único o una base como patrón: tal como lo escribe el juego, con
 * su mayúscula. Los nombres de una sola palabra («Brutalidad», «Ira»,
 * «Precisión») son también palabras corrientes: solo cuentan entre comillas.
 */
function strictPattern(name: string, quotedOnly: boolean): string {
  const words = name.split(" ");
  const body = words.map(wordPattern).join(SPACE);
  if (words.length === 1 || quotedOnly) return `(?<=[«"“])${body}(?=[»"”])`;
  // Con varias palabras vale el plural de la última («Lesser Desert Runes»):
  // si no, el icono caía en mitad, en el nombre corto que lleva dentro.
  const plural = /\p{L}$/u.test(name) ? PLURAL : "";
  return `${NOT_AFTER_WORD}${body}${plural}${NOT_BEFORE_WORD}`;
}

const withoutPlural = (word: string): string[] => {
  const options = [word];
  if (word.endsWith("es")) options.push(word.slice(0, -2));
  if (word.endsWith("s")) options.push(word.slice(0, -1));
  return options;
};

/** Las formas en singular que puede tener lo encontrado: se prueba cada una contra la lista. */
function singularForms(found: string): string[] {
  const words = found.split(" ");
  if (words.length === 1) return withoutPlural(words[0]!);
  const first = withoutPlural(words[0]!);
  const last = withoutPlural(words[words.length - 1]!);
  const middle = words.slice(1, -1);
  const forms: string[] = [];
  for (const head of first) for (const tail of last) forms.push([head, ...middle, tail].join(" "));
  return forms;
}

const longestFirst = (names: Iterable<string>): string[] => [...names].sort((a, b) => b.length - a.length);

interface Found {
  at: number;
  text: string;
  image: string;
}

/**
 * Prepara el buscador de nombres.
 *
 * Al trocear un texto, cada objeto lleva icono solo la primera vez que aparece
 * (un texto que nombra cinco veces el Orbe exaltado lleva un icono, no cinco).
 * Los nombres más largos van primero: «Orbe exaltado perfecto» no se queda en
 * «Orbe exaltado».
 */
export function buildIconFinder(input: GameIconsInput): IconFinder {
  /** Monedas y demás: se reconocen sin mirar mayúsculas y en plural. Clave en minúsculas. */
  const loose = new Map<string, string>();
  for (const [en, es, image] of input.icons) {
    const url = `${GAME_IMAGE_HOST}${image}`;
    if (!loose.has(keyOf(en))) loose.set(keyOf(en), url);
    if (es !== null && !loose.has(keyOf(es))) loose.set(keyOf(es), url);
  }

  /** Gemas, únicos y equipo: solo tal como los escribe el juego. Clave con sus mayúsculas. */
  const strict = new Map<string, string>();
  /**
   * Un único en español suele ser una frase corriente («De la nada», «El
   * pacto», «Golpe mortal»): en un texto solo cuenta entre comillas, que es
   * como lo escribe la web cuando nombra un objeto.
   */
  const quotedOnly = new Set<string>();
  for (const [en, es, short, kind] of input.art ?? []) {
    const url = artUrl(short);
    for (const name of [en, es]) {
      if (name === null) continue;
      const key = plainSpaces(plainQuotes(name));
      if (loose.has(key.toLowerCase()) || strict.has(key)) continue;
      strict.set(key, url);
      if (kind === "unique" && name === es && es !== en) quotedOnly.add(key);
    }
  }

  /** Para pedir el icono de un nombre exacto, sin mirar mayúsculas. */
  const exact = new Map<string, string>(loose);
  for (const [name, url] of strict) if (!exact.has(name.toLowerCase())) exact.set(name.toLowerCase(), url);

  const of = (name: string): string | null => exact.get(keyOf(name.trim())) ?? null;

  /** Únicos y bases por separado: una pieza rara puede llamarse como una gema. Clave en minúsculas. */
  const uniques = new Map<string, string>();
  const bases = new Map<string, string>();
  for (const [en, es, short, kind] of input.art ?? []) {
    const into = kind === "unique" ? uniques : kind === "base" ? bases : null;
    if (into === null) continue;
    const url = artUrl(short);
    for (const name of [en, es]) if (name !== null && !into.has(keyOf(name))) into.set(keyOf(name), url);
  }
  const basesLongestFirst = longestFirst(bases.keys());
  const isWordEdge = (text: string, at: number): boolean => at < 0 || at >= text.length || !/[\p{L}\p{N}]/u.test(text[at]!);
  const baseInside = (text: string): string | null => {
    for (const base of basesLongestFirst) {
      const at = text.indexOf(base);
      if (at >= 0 && isWordEdge(text, at - 1) && isWordEdge(text, at + base.length)) return bases.get(base) ?? null;
    }
    return null;
  };
  const item = (piece: GearPiece): string | null => {
    const fromUnique = piece.unique ? uniques.get(keyOf(piece.name.trim())) : undefined;
    if (fromUnique !== undefined) return fromUnique;
    const base = keyOf(piece.baseType.trim());
    return bases.get(base) ?? baseInside(base);
  };

  /** Lo que tiene precio, por cualquiera de sus dos nombres. Primero todos los ingleses: son los que entiende poe.ninja. */
  const priced = new Map<string, ItemNames>();
  const pricedRows: ItemNames[] = [
    ...input.icons.map(([en, es]) => ({ en, es })),
    ...(input.art ?? []).filter(([, , , kind]) => kind === "unique").map(([en, es]) => ({ en, es })),
  ];
  for (const row of pricedRows) if (!priced.has(typedKey(row.en))) priced.set(typedKey(row.en), row);
  for (const row of pricedRows) if (row.es !== null && !priced.has(typedKey(row.es))) priced.set(typedKey(row.es), row);
  const names = (name: string): ItemNames | null =>
    singularForms(typedKey(name))
      .map((form) => priced.get(form))
      .find((value) => value !== undefined) ?? null;

  if (exact.size === 0) return { split: (text) => [text], of, item, names };

  const loosePatternAll =
    loose.size === 0
      ? null
      : new RegExp(`${NOT_AFTER_WORD}(?:${longestFirst(loose.keys()).map(loosePattern).join("|")})${NOT_BEFORE_WORD}`, "giu");
  const strictPatternAll = strict.size === 0 ? null : new RegExp(
          longestFirst(strict.keys())
            .map((name) => strictPattern(name, quotedOnly.has(name)))
            .join("|"),
          "gu",
        );

  const split: IconMatcher = (text) => {
    const found: Found[] = [];
    if (loosePatternAll !== null) {
      for (const match of text.matchAll(loosePatternAll)) {
        const image = singularForms(keyOf(match[0]))
          .map((form) => loose.get(form))
          .find((value) => value !== undefined);
        if (image !== undefined) found.push({ at: match.index ?? 0, text: match[0], image });
      }
    }
    if (strictPatternAll !== null) {
      for (const match of text.matchAll(strictPatternAll)) {
        const written = plainSpaces(plainQuotes(match[0]));
        const image = strict.get(written) ?? strict.get(written.replace(/s$/, "")) ?? strict.get(written.replace(/es$/, ""));
        if (image !== undefined) found.push({ at: match.index ?? 0, text: match[0], image });
      }
    }
    // De izquierda a derecha; si dos empiezan en el mismo sitio, el más largo.
    found.sort((a, b) => a.at - b.at || b.text.length - a.text.length);

    const pieces: TextPiece[] = [];
    const shown = new Set<string>();
    let from = 0;
    for (const item of found) {
      if (item.at < from || shown.has(item.image)) continue;
      shown.add(item.image);
      if (item.at > from) pieces.push(text.slice(from, item.at));
      pieces.push({ icon: item.image, text: item.text });
      from = item.at + item.text.length;
    }
    if (from < text.length) pieces.push(text.slice(from));
    return pieces.length === 0 ? [text] : pieces;
  };

  return { split, of, item, names };
}
