/**
 * Textos del propio juego que cita el Mentor: qué hace cada moneda básica y
 * las definiciones de palabras clave (armadura, frascos, resistencias…).
 *
 * Salen de `server/data/gameTexts.json`, que escribe `npm run data:texts`
 * leyendo los archivos del juego en español y en inglés (desde el 3-12-2026;
 * antes, poe2db). Aquí solo se leen y se buscan frases dentro: nada se añade
 * a lo que dice el juego.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const CurrencyTextSchema = z.object({ name: z.string().min(1), effect: z.string(), use: z.string() });
const KeywordTextSchema = z.object({ title: z.string(), text: z.string().min(1) });
const GameTextsSchema = z.object({
  source: z.string(),
  /** Versión del juego de la que salen los textos. Falta en un archivo escrito con el script antiguo (poe2db). */
  patch: z.string().optional(),
  fetchedAt: z.string(),
  currencies: z.record(z.string(), z.object({ source: z.string(), es: CurrencyTextSchema, en: CurrencyTextSchema })),
  keywords: z.record(z.string(), z.object({ es: KeywordTextSchema, en: KeywordTextSchema })),
  /** Oro por devolver una pasiva a cada nivel del personaje (el primero es el nivel 1). Tabla `GoldRespecPrices` del juego. */
  goldRespec: z
    .object({ source: z.string(), byLevel: z.array(z.number().int().positive()).min(1), ascendancyTimes: z.number().positive() })
    .optional(),
});
export type GameTexts = z.infer<typeof GameTextsSchema>;

let cache: GameTexts | null | undefined;

/** Los textos del juego, o null si el archivo falta o está roto: entonces la regla calla y no inventa. */
export function loadGameTexts(): GameTexts | null {
  if (cache !== undefined) return cache;
  try {
    const raw = readFileSync(fileURLToPath(new URL("../data/gameTexts.json", import.meta.url)), "utf8");
    cache = GameTextsSchema.parse(JSON.parse(raw) as unknown);
  } catch {
    cache = null;
  }
  return cache;
}

/** La definición entera de una palabra clave, en el idioma pedido. */
export function keywordText(texts: GameTexts | null, id: string, lang: "es" | "en"): string | null {
  return texts?.keywords[id]?.[lang].text ?? null;
}

const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.length > 0);

/** La primera frase de la definición que casa con el patrón, tal cual la escribe el juego. */
export function keywordSentence(texts: GameTexts | null, id: string, lang: "es" | "en", pattern: RegExp): string | null {
  const text = keywordText(texts, id, lang);
  if (!text) return null;
  return sentencesOf(text).find((sentence) => pattern.test(sentence)) ?? null;
}

/** Las primeras `count` frases de la definición. */
export function keywordLead(texts: GameTexts | null, id: string, lang: "es" | "en", count: number): string | null {
  const text = keywordText(texts, id, lang);
  if (!text) return null;
  return sentencesOf(text).slice(0, count).join(" ");
}

/** Oro que cuesta devolver una pasiva a ese nivel, según la tabla del juego; null si la tabla no llega. */
export function goldRespecAt(texts: GameTexts | null, level: number): number | null {
  if (!Number.isInteger(level) || level < 1) return null;
  return texts?.goldRespec?.byLevel[level - 1] ?? null;
}
