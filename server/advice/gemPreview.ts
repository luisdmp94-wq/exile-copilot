import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { GemAttributeSchema, type GemData, type GemSkill, type GemSupport } from "../../shared/supportGemAdvice.js";

/**
 * Avance de las gemas de la 1.0 (8-12-2026).
 *
 * Las gemas de la web salen de los archivos del juego, y esos no traen las del
 * Duelista ni las de la Sombra hasta que el parche esté en los servidores de
 * Grinding Gear Games. Mientras, `server/data/gemsPreview.json` guarda las que
 * poe2db ha recogido de lo que GGG ha enseñado
 * (`npm run data:gems:avance`). Aquí se añaden a las del juego.
 *
 * Reglas:
 *  - Una gema que el juego ya trae no se toca: manda el juego.
 *  - Con los datos del juego ya en 1.x el avance no se usa: lo que el parche
 *    no traiga, no salió.
 *  - Solo hay inglés. La gema lleva `preview: true` para que la web lo diga.
 *  - Las asistencias entran sin nivel de tallado (`grade: null`): se pueden
 *    consultar, pero las reglas no las aconsejan.
 */
const PreviewGemSchema = z.object({
  slug: z.string(),
  name: z.string(),
  kind: z.enum(["skill", "support"]),
  attribute: GemAttributeSchema.nullable(),
  grade: z.number().int().nullable(),
  tags: z.array(z.string()),
  cutGroups: z.array(z.string()),
  weapon: z.string().nullable(),
  reserve: z.string().nullable(),
  category: z.string().nullable(),
  costMultiplier: z.string().nullable(),
  shownLevel: z.string().nullable(),
  description: z.string(),
  effects: z.array(z.string()),
});
export type PreviewGem = z.infer<typeof PreviewGemSchema>;

const PreviewDataSchema = z.object({
  source: z.string(),
  sourceUrl: z.string(),
  patch: z.string(),
  fetchedAt: z.string(),
  skills: z.array(PreviewGemSchema),
  supports: z.array(PreviewGemSchema),
});
export type GemPreviewData = z.infer<typeof PreviewDataSchema>;

const PREVIEW_PATH = fileURLToPath(new URL("../data/gemsPreview.json", import.meta.url));

let cached: GemPreviewData | null | undefined;

/** El avance guardado, o null si el archivo ya se borró. */
export function loadGemPreview(): GemPreviewData | null {
  if (cached !== undefined) return cached;
  cached = existsSync(PREVIEW_PATH) ? PreviewDataSchema.parse(JSON.parse(readFileSync(PREVIEW_PATH, "utf8")) as unknown) : null;
  return cached;
}

/** ¿Los datos del juego son aún de antes de la 1.0? Un archivo sin versión (script antiguo) también cuenta. */
export const beforeOneZero = (patch: string | undefined) => !patch || patch.startsWith("0.");

const key = (slug: string) => decodeURIComponent(slug).toLowerCase();

/** Las gemas del avance que el juego aún no trae. */
export function missingPreviewGems(
  preview: GemPreviewData | null,
  game: {
    patch?: string;
    skills: ReadonlyArray<{ slug: string }>;
    supports: ReadonlyArray<{ slug: string }>;
  },
): { skills: PreviewGem[]; supports: PreviewGem[] } {
  if (!preview || !beforeOneZero(game.patch)) return { skills: [], supports: [] };
  const known = new Set([...game.skills, ...game.supports].map((gem) => key(gem.slug)));
  return {
    skills: preview.skills.filter((gem) => !known.has(key(gem.slug))),
    // Una asistencia sin atributo no cabe en los datos de la web (el jugador filtra por él).
    supports: preview.supports.filter((gem) => gem.attribute !== null && !known.has(key(gem.slug))),
  };
}

const asSkill = (gem: PreviewGem): GemSkill => ({
  slug: gem.slug,
  name: gem.name,
  attribute: gem.attribute,
  grade: gem.grade,
  tags: gem.tags,
  cutGroups: gem.cutGroups,
  reserve: gem.reserve,
  description: gem.description,
  effects: gem.effects,
  preview: true,
});

/** Las gemas del juego, con las del avance que aún no trae al final de cada lista. */
export function withGemPreview(data: GemData, preview: GemPreviewData | null = loadGemPreview()): GemData {
  const missing = missingPreviewGems(preview, data);
  if (missing.skills.length === 0 && missing.supports.length === 0) return data;
  const supports: GemSupport[] = missing.supports.map((gem) => ({
    ...asSkill(gem),
    attribute: gem.attribute!,
    // Sin nivel de tallado: las reglas saltan las asistencias con `grade: null`.
    grade: null,
    category: gem.category,
    lineage: false,
    costMultiplier: gem.costMultiplier,
  }));
  return {
    ...data,
    skills: [...data.skills, ...missing.skills.map(asSkill)],
    supports: [...data.supports, ...supports],
  };
}

/** Lo mismo para el archivo en inglés: nombre, descripción y efectos de las que faltan. */
export function previewLocaleEntries(
  game: {
    patch?: string;
    skills?: ReadonlyArray<{ slug: string }>;
    supports?: ReadonlyArray<{ slug: string }>;
  },
  preview: GemPreviewData | null = loadGemPreview(),
): Array<{
  slug: string;
  name: string;
  description: string;
  effects: string[];
}> {
  const missing = missingPreviewGems(preview, {
    patch: game.patch,
    skills: game.skills ?? [],
    supports: game.supports ?? [],
  });
  return [...missing.skills, ...missing.supports].map((gem) => ({
    slug: gem.slug,
    name: gem.name,
    description: gem.description,
    effects: gem.effects,
  }));
}

/** Dónde se puede leer el avance, para decirlo plegado en una respuesta. */
export const PREVIEW_NOTE = {
  es: "Avance de la 1.0: lo que Grinding Gear Games ha enseñado antes del parche, recogido por poe2db. Aún solo en inglés, y las cifras pueden cambiar el día del lanzamiento.",
  en: "1.0 preview: what Grinding Gear Games has shown before the patch, as collected by poe2db. The numbers may change on launch day.",
} as const;
