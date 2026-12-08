/**
 * Iconos del juego junto al nombre de una moneda, una runa, una esencia…
 * (8-12-2026).
 *
 * La web no guarda imágenes: guarda la ruta de cada icono en el servidor de
 * imágenes de Grinding Gear Games y el navegador la pide allí. La lista la
 * escribe `npm run data:icons` (`scripts/build-item-icons.ts`).
 *
 * Aquí está lo que comparten servidor y web: la forma de la lista y la función
 * que, dado un texto, dice dónde va cada icono. No toca el texto: lo trocea.
 */
import { z } from "zod";

/** El único sitio del que la web carga iconos. La política de seguridad del servidor solo abre este. */
export const GAME_IMAGE_HOST = "https://web.poecdn.com";

/** Solo rutas del generador de imágenes de GGG: nada de direcciones completas ni de otra forma. */
export const GAME_IMAGE_PATH = /^\/gen\/image\/[A-Za-z0-9_-]+\/[a-f0-9]+\/[A-Za-z0-9_.-]+\.png$/;

/** Lo que el servidor manda a la web: [nombre en inglés, nombre en español o null, ruta de la imagen]. */
export const GameIconsResponseSchema = z.object({
  icons: z.array(z.tuple([z.string().min(1), z.string().min(1).nullable(), z.string().regex(GAME_IMAGE_PATH)])),
});
export type GameIconsResponse = z.infer<typeof GameIconsResponseSchema>;

/** Un trozo de texto que lleva icono delante. */
export interface IconPiece {
  /** Dirección completa de la imagen. */
  icon: string;
  /** El nombre tal como estaba escrito en el texto. */
  text: string;
}
export type TextPiece = string | IconPiece;
export type IconMatcher = (text: string) => TextPiece[];

const escapeForPattern = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Comillas rectas o tipográficas, lo mismo da. */
const plainQuotes = (value: string): string => value.replace(/’/g, "'");

const keyOf = (value: string): string => plainQuotes(value).replace(/\u00a0/g, " ").toLowerCase();

const PLURAL = "(?:e?s)?";

/**
 * El nombre como patrón: admite el plural en la primera y en la última palabra
 * («Orbes exaltados», «Exalted Orbs», «Orbes de alquimia»).
 */
function patternOf(name: string): string {
  const words = name.split(" ");
  return words
    .map((word, index) => {
      const core = escapeForPattern(word).replace(/'/g, "['’]");
      const edge = index === 0 || index === words.length - 1;
      return edge && /\p{L}$/u.test(word) ? `${core}${PLURAL}` : core;
    })
    .join("[ \\u00a0]");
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

/**
 * Prepara el buscador de nombres. Devuelve una función que trocea un texto:
 * cada nombre conocido sale como pieza con su icono, y solo la primera vez que
 * aparece (un texto que nombra cinco veces el Orbe exaltado lleva un icono, no
 * cinco).
 *
 * Los nombres más largos van primero: «Orbe exaltado perfecto» no se queda en
 * «Orbe exaltado».
 */
export function buildIconMatcher(list: GameIconsResponse["icons"]): IconMatcher {
  const imageOf = new Map<string, string>();
  for (const [en, es, image] of list) {
    if (!imageOf.has(keyOf(en))) imageOf.set(keyOf(en), image);
    if (es !== null && !imageOf.has(keyOf(es))) imageOf.set(keyOf(es), image);
  }
  if (imageOf.size === 0) return (text) => [text];

  const names = [...imageOf.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.map(patternOf).join("|")})(?![\\p{L}\\p{N}])`, "giu");

  return (text) => {
    const pieces: TextPiece[] = [];
    const shown = new Set<string>();
    let from = 0;
    for (const match of text.matchAll(pattern)) {
      const found = match[0];
      const image = singularForms(keyOf(found))
        .map((form) => imageOf.get(form))
        .find((value) => value !== undefined);
      if (image === undefined || shown.has(image)) continue;
      shown.add(image);
      const at = match.index ?? 0;
      if (at > from) pieces.push(text.slice(from, at));
      pieces.push({ icon: `${GAME_IMAGE_HOST}${image}`, text: found });
      from = at + found.length;
    }
    if (from < text.length) pieces.push(text.slice(from));
    return pieces.length === 0 ? [text] : pieces;
  };
}
