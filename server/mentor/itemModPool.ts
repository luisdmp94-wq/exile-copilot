/**
 * Qué líneas puede traer cada tipo de pieza al salir rara (4-12-2026).
 *
 * Sale de `server/data/itemModPool.json`, que escribe `npm run data:item-mods`
 * leyendo los archivos del propio juego (tabla `Mods` y sus pesos por
 * etiqueta). Aquí solo se lee y se busca: nada se añade a lo que dice el juego.
 *
 * Con esto el Mentor contesta «¿qué arco busco?» con la lista de verdad, y una
 * prueba comprueba que todo lo que pide a un hueco existe en esa tabla.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { Item } from "../../shared/domain.js";
import { itemTemplate, normaliseGameLine } from "../../shared/itemTranslation.js";

const PoolModSchema = z.object({
  gen: z.enum(["prefix", "suffix"]),
  /** Plantilla en inglés, en minúsculas y con «#» por número. */
  key: z.string().min(1),
  /** La misma con la frase en español. */
  keyEs: z.string().min(1),
  /** El mejor tramo, con su rango, en los dos idiomas. */
  en: z.string().min(1),
  es: z.string().min(1),
  lowEn: z.string(),
  tiers: z.number().int().positive(),
  /** Nivel de objeto que pide el mejor tramo. */
  level: z.number().int().nonnegative(),
  /** false: solo sale en algunas bases de la clase. */
  all: z.boolean(),
});
export type PoolMod = z.infer<typeof PoolModSchema>;

const ItemModPoolSchema = z.object({
  source: z.string(),
  patch: z.string(),
  generatedAt: z.string(),
  classes: z.record(z.string(), z.object({ tags: z.array(z.string()), bases: z.array(z.string()), mods: z.array(PoolModSchema) })),
});
export type ItemModPool = z.infer<typeof ItemModPoolSchema>;

let cache: ItemModPool | null | undefined;

/** La tabla, o null si el archivo falta o está roto: entonces el Mentor dice que no tiene la lista. */
export function loadItemModPool(): ItemModPool | null {
  if (cache !== undefined) return cache;
  try {
    const raw = readFileSync(fileURLToPath(new URL("../data/itemModPool.json", import.meta.url)), "utf8");
    cache = ItemModPoolSchema.parse(JSON.parse(raw) as unknown);
  } catch {
    cache = null;
  }
  return cache;
}

/** La clase de un arma o de una mano secundaria, por el nombre de su base (en inglés o en español). */
export function poolClassByBase(pool: ItemModPool | null, item: Pick<Item, "baseType" | "name"> | null): string | null {
  if (!pool || !item) return null;
  const names = [item.baseType, item.name].map((name) => (name ?? "").trim().toLowerCase()).filter(Boolean);
  for (const [className, entry] of Object.entries(pool.classes)) {
    if (names.some((name) => entry.bases.includes(name))) return className;
  }
  return null;
}

/** La línea de esa clase con esa plantilla, o null si el juego no se la da. */
export function poolMod(pool: ItemModPool | null, className: string, key: string): PoolMod | null {
  return pool?.classes[className]?.mods.find((mod) => mod.key === key) ?? null;
}

/** La plantilla de una línea de una pieza, como las guarda la tabla. */
const lineKey = (line: string): string | null => itemTemplate(normaliseGameLine(line))?.key ?? null;

/** De las líneas de una pieza, la que es esta línea de la tabla (esté en inglés o en español). */
export function wornLineOf(lines: readonly string[], mod: PoolMod): string | null {
  return lines.find((line) => {
    const key = lineKey(line);
    return key !== null && (key === mod.key || key === mod.keyEs);
  }) ?? null;
}

/** El mejor tramo de una línea, como lo escribe el juego: «Daño físico aumentado un (170—179)%». */
export function topTierText(mod: PoolMod, lang: "es" | "en"): string {
  return lang === "en" ? mod.en : mod.es;
}
