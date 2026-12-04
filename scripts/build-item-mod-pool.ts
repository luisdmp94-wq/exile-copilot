/**
 * Qué líneas puede traer cada tipo de pieza al salir rara, según el propio
 * juego (4-12-2026):
 *
 *   server/data/itemModPool.json
 *     classes["Bow"].mods  una entrada por línea distinta (prefijo o sufijo,
 *                          mismos efectos), con su mejor tramo en español y en inglés
 *
 * Uso (proceso OFFLINE: nunca se ejecuta al servir la web):
 *
 *   npm run data:item-mods                       versión del juego en curso
 *   npm run data:item-mods -- --patch 0.5.5.10   una versión concreta
 *
 * Para qué: el Mentor contestaba «de ese tipo de arma aún no tengo la lista de
 * líneas» a «¿qué arco busco?», y lo que pedía a anillos, botas o guantes
 * estaba comprobado a mano en poe2db. Con esta tabla la lista sale del juego y
 * una prueba comprueba que todo lo que el Mentor pide a una pieza existe en
 * ella (`tests/unit/itemModPool.test.ts`).
 *
 * De dónde sale, todo de los archivos del juego (`scripts/lib/gameFiles.ts`):
 *  - `Mods`: los modificadores de objeto (dominio 1), prefijos y sufijos, con
 *    en qué etiquetas pueden salir y con qué peso (`SpawnWeight_*`). Vale la
 *    primera etiqueta de la lista que la pieza tenga; peso 0 es «no sale».
 *  - Las etiquetas de una pieza: las de su base (`BaseItemTypes.Tags`) más las
 *    que hereda de su plantilla (`…/AbstractBow.it` y las que esta extiende).
 *  - El texto: las frases de `stat_descriptions.csd`, en los dos idiomas.
 *
 * Lo que NO trae: implícitos, líneas de únicos, runas, corrupción ni esencias.
 * Solo lo que puede salir al azar en una pieza rara normal.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { itemTemplate, normaliseGameLine } from "../shared/itemTranslation.js";
import { exportGame, plainGameText, resolvePatch, type GameRow } from "./lib/gameFiles.js";
import { StatDescriptionLibrary, type StatValue } from "./lib/statDescriptions.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "server/data/itemModPool.json");
const DESCRIPTIONS = "Data/StatDescriptions/stat_descriptions.csd";

/** Clases de objeto (el `Id` de `ItemClasses`) de las que el Mentor aconseja. */
const CLASSES = [
  "Ring", "Amulet", "Belt", "Helmet", "Body Armour", "Gloves", "Boots", "Quiver", "Focus", "Shield", "Buckler",
  "Bow", "Crossbow", "Wand", "Staff", "Sceptre", "One Hand Mace", "Two Hand Mace", "Warstaff", "Spear",
];

/** Clases que no se distinguen por el hueco: las armas y lo que va en la mano secundaria. */
const NAMED_BY_BASE = new Set(["Quiver", "Focus", "Shield", "Buckler", "Bow", "Crossbow", "Wand", "Staff", "Sceptre", "One Hand Mace", "Two Hand Mace", "Warstaff", "Spear"]);

/** El juego guarda cosas a medio hacer con esta marca delante del nombre. */
const UNFINISHED = /\[(?:DNT|UNUSED)/i;
const PREFIX = 1;
const SUFFIX = 2;
const ITEM_DOMAIN = 1;

const patch = await resolvePatch();
const tables = [
  { name: "Stats", columns: ["Id"] },
  { name: "Tags", columns: ["Id"] },
  { name: "ItemClasses", columns: ["Id", "Name"] },
  { name: "BaseItemTypes", columns: ["Id", "Name", "ItemClass", "Tags", "InheritsFrom"] },
  {
    name: "Mods",
    columns: [
      "Id", "Domain", "GenerationType", "Level", "Families", "SpawnWeight_Tags", "SpawnWeight_Values",
      ...[1, 2, 3, 4, 5, 6].flatMap((n) => [`Stat${n}`, `Stat${n}Value`]),
    ],
  },
];
// Primera pasada: las tablas, para saber de qué plantillas heredan las bases.
let game = exportGame(patch, tables, [DESCRIPTIONS]);
const classes = game.table("English", "ItemClasses");
const bases = game.table("English", "BaseItemTypes").filter((row) => CLASSES.includes(String(classes[row.ItemClass as number]?.Id)));

/** Las plantillas (`.it`) se piden por tandas: cada una dice cuál extiende. */
const templates = new Map<string, { tags: string[]; parent: string | null }>();
let pending = [...new Set(bases.map((row) => String(row.InheritsFrom)))];
while (pending.length > 0) {
  game = exportGame(patch, tables, [DESCRIPTIONS, ...pending.map((path) => `${path}.it`)]);
  const next: string[] = [];
  for (const path of pending) {
    const text = game.file(`${path}.it`);
    const parent = /^extends\s+"([^"]+)"/m.exec(text)?.[1] ?? null;
    const tags = [...text.matchAll(/^\s*tag\s*=\s*"([^"]+)"/gm)].map((match) => match[1]!);
    templates.set(path, { tags, parent: parent && parent !== "nothing" ? parent : null });
    if (parent && parent !== "nothing" && !templates.has(parent) && !next.includes(parent)) next.push(parent);
  }
  pending = next;
}
function inheritedTags(path: string): string[] {
  const out: string[] = [];
  for (let at: string | null = path; at; at = templates.get(at)?.parent ?? null) out.push(...(templates.get(at)?.tags ?? []));
  return out;
}

const spanishBases = game.table("Spanish", "BaseItemTypes");
const stats = game.table("English", "Stats");
const tags = game.table("English", "Tags");
const mods = game.table("English", "Mods");
const translator = new StatDescriptionLibrary((path) => game.file(path)).translator(DESCRIPTIONS);
console.log(`[item-mods] juego ${patch}: ${mods.length} modificadores, ${bases.length} bases`);

function modText(mod: GameRow, lang: "Spanish" | "English"): string | null {
  const values = new Map<string, StatValue>();
  for (let n = 1; n <= 6; n += 1) {
    const stat = mod[`Stat${n}`];
    const value = mod[`Stat${n}Value`];
    if (typeof stat === "number" && Array.isArray(value)) values.set(String(stats[stat]!.Id), [Number(value[0]), Number(value[1])]);
  }
  try {
    const lines = translator
      .translate(values, lang)
      .lines.flatMap((line) => line.text.split(/\\n|\r?\n/))
      .map(plainGameText)
      .filter(Boolean);
    return lines.length > 0 ? lines.join(" / ") : null;
  } catch {
    return null;
  }
}

/** Los modificadores de objeto que salen al azar, con sus etiquetas ya por nombre. */
const rollable = mods
  .filter((mod) => mod.Domain === ITEM_DOMAIN && (mod.GenerationType === PREFIX || mod.GenerationType === SUFFIX) && !UNFINISHED.test(String(mod.Id)))
  .map((mod) => ({
    mod,
    spawnTags: (mod.SpawnWeight_Tags as number[]).map((tag) => String(tags[tag]!.Id)),
    weights: mod.SpawnWeight_Values as number[],
    statKey: [1, 2, 3, 4, 5, 6].map((n) => mod[`Stat${n}`]).filter((stat) => typeof stat === "number").join("+"),
  }));

interface PoolMod {
  /** "prefix" o "suffix". */
  gen: "prefix" | "suffix";
  /** Plantilla en inglés, en minúsculas y con «#» por número: con ella se busca. */
  key: string;
  /** Lo mismo con la frase en español, para reconocer la línea en una pieza en español. */
  keyEs: string;
  /** El mejor tramo, en inglés y en español, con su rango. */
  en: string;
  es: string;
  /** El tramo más bajo, en inglés (para saber desde dónde empieza). */
  lowEn: string;
  /** Cuántos tramos tiene y el nivel de objeto que pide el mejor. */
  tiers: number;
  level: number;
  /** false: solo sale en algunas bases de esta clase (las de armadura, las de evasión…). */
  all: boolean;
}

const output: { source: string; patch: string; generatedAt: string; classes: Record<string, { tags: string[]; bases: string[]; mods: PoolMod[] }> } = {
  source: `${game.source}: tabla Mods (dominio de objetos, prefijos y sufijos con peso), etiquetas de BaseItemTypes y de las plantillas .it, y frases de ${DESCRIPTIONS}`,
  patch,
  generatedAt: new Date().toISOString(),
  classes: {},
};

for (const className of CLASSES) {
  const ofClass = bases.filter((row) => classes[row.ItemClass as number]?.Id === className);
  if (ofClass.length === 0) {
    console.warn(`[item-mods] AVISO: el juego no trae bases de «${className}».`);
    continue;
  }
  // Las bases con las mismas etiquetas se cuentan una vez.
  const tagSets = new Map<string, Set<string>>();
  for (const base of ofClass) {
    const set = new Set(["default", ...inheritedTags(String(base.InheritsFrom)), ...(base.Tags as number[]).map((tag) => String(tags[tag]!.Id))]);
    tagSets.set([...set].sort().join(","), set);
  }
  const groups = [...tagSets.values()];
  const byFamily = new Map<string, { rows: GameRow[]; on: Set<number> }>();
  for (const entry of rollable) {
    groups.forEach((set, group) => {
      const hit = entry.spawnTags.findIndex((tag) => set.has(tag));
      if (hit < 0 || !(entry.weights[hit]! > 0)) return;
      // Una familia del juego junta a veces líneas distintas («+ al nivel de las habilidades de proyectil», «…cuerpo a
      // cuerpo»): cada combinación de efectos es una línea aparte.
      const family = `${entry.mod.GenerationType}:${entry.statKey}`;
      const slot = byFamily.get(family) ?? { rows: [], on: new Set<number>() };
      if (!slot.rows.includes(entry.mod)) slot.rows.push(entry.mod);
      slot.on.add(group);
      byFamily.set(family, slot);
    });
  }
  const list: PoolMod[] = [];
  for (const { rows, on } of byFamily.values()) {
    rows.sort((a, b) => Number(a.Level) - Number(b.Level));
    const top = rows[rows.length - 1]!;
    const en = modText(top, "English");
    const es = modText(top, "Spanish");
    const lowEn = modText(rows[0]!, "English");
    const key = en ? en.split(" / ").map((line) => itemTemplate(line)?.key ?? line.toLowerCase()).join(" / ") : null;
    if (!en || !es || !lowEn || !key) continue;
    const keyEs = es.split(" / ").map((line) => itemTemplate(normaliseGameLine(line))?.key ?? line.toLowerCase()).join(" / ");
    list.push({ gen: top.GenerationType === PREFIX ? "prefix" : "suffix", key, keyEs, en, es, lowEn, tiers: rows.length, level: Number(top.Level), all: on.size === groups.length });
  }
  list.sort((a, b) => a.gen.localeCompare(b.gen) || a.key.localeCompare(b.key));
  const common = [...groups[0]!].filter((tag) => groups.every((set) => set.has(tag))).sort();
  // Los nombres de las bases, en los dos idiomas y en minúsculas: con ellos se sabe de qué clase es un arma o una
  // mano secundaria (el hueco no lo dice). En las demás piezas el hueco basta.
  const named = NAMED_BY_BASE.has(className)
    ? [...new Set(ofClass.flatMap((base) => [String(base.Name), String(spanishBases[base._index]?.Name ?? "")]).map((name) => plainGameText(name).toLowerCase()).filter(Boolean))].sort()
    : [];
  output.classes[className] = { tags: common, bases: named, mods: list };
  console.log(`[item-mods] ${className}: ${ofClass.length} bases, ${list.length} familias (${list.filter((mod) => mod.gen === "prefix").length} prefijos)`);
}

writeFileSync(OUT, `${JSON.stringify(output, null, 1)}\n`);
console.log(`[item-mods] escrito ${OUT}`);
