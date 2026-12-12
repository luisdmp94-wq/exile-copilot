/**
 * Traducción de objetos del cliente en español al inglés que lee Path of
 * Building 2:
 *
 *   server/data/pob/item-translations.json
 *     mods     plantilla en español → plantilla en inglés («+# a la inteligencia» → «+# to Intelligence»)
 *     bases    base en español → inglés («Varita marchita» → «Withered Wand»)
 *     uniques  único en español → inglés («Ramito de vida» → «Lifesprig»)
 *
 * Uso (proceso OFFLINE: nunca se ejecuta al servir la web):
 *
 *   npm run data:items-en                       versión del juego en curso
 *   npm run data:items-en -- --patch 0.5.5.10   una versión concreta
 *   npm run data:items-en -- --informe          además guarda el detalle en .tmp/datos/
 *
 * Fuente: los archivos del propio juego (ver `scripts/lib/gameFiles.ts`). No
 * se visita poe2db. Hasta el 3-12-2026 se leían 63 páginas suyas en dos
 * idiomas; ese script sigue como `npm run data:items-en:poe2db`.
 *
 * De dónde sale cada tabla:
 *  - bases: `BaseItemTypes`, el nombre en los dos idiomas, solo de las clases
 *    de objeto que se equipan (lista `EQUIPMENT` de abajo).
 *  - uniques: `Words`. El nombre que ve el jugador en español está en la
 *    columna `Text2`; `Text` es siempre el inglés.
 *  - mods: las frases de `Data/StatDescriptions/stat_descriptions.csd`, que
 *    traen todos los idiomas. Se sacan por dos caminos y se vota:
 *      1. Cada modificador de la tabla `Mods` con sus números de verdad.
 *      2. Cada variante de cada frase («aumentada» y «reducida», singular y
 *         plural) con números de ejemplo, lleve o no un modificador detrás.
 *    Una pareja solo vale si las dos frases llevan los mismos números en el
 *    mismo orden. Lo que más veces se da en modificadores de verdad gana.
 *  - rareNames: el nombre de un objeto raro son dos palabras de `Words`
 *    («Phoenix Core»): una de la lista 1 y otra de la lista 2. En español el
 *    juego pone primero la segunda («Núcleo», con su género en `Inflection`)
 *    y detrás la primera, que trae una forma por género y número («de fénix»,
 *    o «quimérico / quimérica / quiméricos / quiméricas»).
 *  - «Otorga la habilidad: …» no va en esta tabla: la web lo traduce con los
 *    nombres de las gemas (`parseGrantedSkill` en `shared/itemTranslation.ts`).
 *
 * Lo que había y el juego ya no escribe igual (el juego cambia redacciones
 * entre parches) se conserva mientras su inglés siga existiendo: son objetos
 * que el jugador pegó con el texto de antes. El script dice cuántas son.
 *
 * El orden del archivo importa: al traducir del inglés al español vale la
 * primera plantilla que da ese inglés. Las que ya estaban conservan su puesto
 * y las nuevas van detrás.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { itemTemplate, normaliseGameLine } from "../shared/itemTranslation.js";
import { compareEntries, describeChanges, readPrevious } from "./lib/dataDiff.js";
import { exportGame, plainGameText, resolvePatch, rowBy, type GameRow } from "./lib/gameFiles.js";
import { conditionHolds, StatDescriptionLibrary, type Description, type StatValue, type Variant } from "./lib/statDescriptions.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "server/data/pob/item-translations.json");
const REPORT = join(ROOT, ".tmp/datos");
const DESCRIPTIONS = "Data/StatDescriptions/stat_descriptions.csd";
const WITH_REPORT = process.argv.includes("--informe");

/**
 * Clases de objeto que se equipan (el `Id` de `ItemClasses`). Son las que
 * tenían alguna base en la tabla anterior. Una clase nueva del juego no entra
 * sola: el script avisa de las que tienen bases y se quedan fuera.
 */
const EQUIPMENT = new Set([
  "Body Armour", "Helmet", "Gloves", "Boots", "Shield", "Focus", "Buckler", "Quiver",
  "One Hand Mace", "Two Hand Mace", "One Hand Sword", "Two Hand Sword", "One Hand Axe", "Two Hand Axe",
  "Warstaff", "Staff", "Spear", "Crossbow", "Bow", "Wand", "Sceptre", "Dagger", "Claw", "Flail", "TrapTool", "Talisman",
  "Ring", "Amulet", "Belt", "Jewel", "LifeFlask", "ManaFlask", "UtilityFlask", "SoulCore", "TowerAugmentation", "Relic",
  // La 1.0 (12-12-2026) parte los escudos en tres clases.
  "TowerShield", "Targe", "CrestShield",
]);
/** Clases que se sabe que no son equipo: no hace falta avisar de ellas. */
const NOT_EQUIPMENT = /HiddenItem|GiftBox|PantheonSoul|ConventionTreasure|BrequelFruit|Currency|Gem|Map|Quest|Fragment|Stackable|Omen|Hideout|Microtransaction|Incubator|Breachstone|Sanctum|Expedition|Pinnacle|Ultimatum|Vault|Inscribed|Tablet|Wombgift|Graft|Idol|Book|Gold|Fishing|Piece|Memory|Sentinel|Heist|Atlas|Divination|Archnemesis|Leaguestone|Labyrinth|Incursion|Delve|Uncut|NPC|Instance|Corpse|Embers|Captured|Necropolis|Skill|Support|Meta|Unarmed/i;

/** Dominios de `Mods` que son de objetos del jugador (los demás son de monstruos, mapas, cofres…). */
const ITEM_DOMAINS = new Set([1, 2, 10, 11, 28, 29, 34, 37]);

/**
 * `Mods.RadiusJewelType` → el texto del juego que envuelve la línea en las
 * joyas que cambian las pasivas de su radio («Las habilidades pasivas notables
 * dentro del radio también otorgan {0}»). El 3 es «no es de esas».
 */
const RADIUS_FRAMES: Record<number, string> = { 1: "ModStatJewelAddToSmall", 2: "ModStatJewelAddToNotable" };

/** Lo que pesa una frase vista en un modificador de verdad frente a una sacada de la lista de frases. */
const REAL_MOD_WEIGHT = 1000;

/**
 * Conversores que no cambian un número sino que lo usan para buscar un nombre
 * en otra tabla («asigna la pasiva X»). Esas frases no se traducen con una
 * plantilla: se cuentan y se dejan.
 */
const LOOKUP_CONVERTERS = new Set([
  "passive_keystone_index", "mod_value_to_item_class", "specific_skill", "mages_legacy_index", "ultimatum_wager_type_hash",
  "display_indexable_support", "passive_hash", "tree_expansion_jewel_passive", "affliction_reward_type",
]);


/** El juego guarda cosas a medio hacer con esta marca delante del nombre. */
const UNFINISHED = /^\s*\[(?:DNT|UNUSED)/i;

const patch = await resolvePatch();
const game = exportGame(
  patch,
  [
    { name: "Stats", columns: ["Id"] },
    {
      name: "Mods",
      columns: [
        "Id", "Domain", "GenerationType", "RadiusJewelType",
        ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [`Stat${n}`, `Stat${n}Value`]),
      ],
    },
    { name: "BaseItemTypes", columns: ["Id", "Name", "ItemClass", "DropLevel"] },
    { name: "ItemClasses", columns: ["Id", "Name"] },
    { name: "Words", columns: ["Wordlist", "Text", "Text2", "Inflection"] },
    { name: "UniqueStashLayout", columns: ["WordsKey"] },
    { name: "SoulCoreStats", columns: ["Stats", "StatsValues", "BondedStats", "BondedStatsValues"] },
    { name: "ClientStrings", columns: ["Id", "Text"] },
  ],
  [DESCRIPTIONS],
);
console.log(`[items-en] juego ${patch}`);

interface Translations {
  source?: string;
  generatedAt?: string;
  mods: Record<string, string>;
  bases: Record<string, string>;
  uniques: Record<string, string>;
}
const previous = readPrevious<Translations>(OUT);

// ---------------------------------------------------------------------------
// Modificadores
// ---------------------------------------------------------------------------

/** plantilla en español → (plantilla en inglés → peso). */
const votes = new Map<string, Map<string, number>>();
function vote(spanish: string, english: string, weight: number): boolean {
  const es = itemTemplate(normaliseGameLine(spanish));
  const en = itemTemplate(english);
  // Mismos números en el mismo orden: si no, al rellenar los «#» saldrían cambiados.
  if (!es || !en || es.numbers.join("|") !== en.numbers.join("|")) return false;
  const options = votes.get(es.key) ?? new Map<string, number>();
  options.set(en.text, (options.get(en.text) ?? 0) + weight);
  votes.set(es.key, options);
  return true;
}

const translator = new StatDescriptionLibrary((path) => game.file(path)).translator(DESCRIPTIONS);
const unknownConverters = new Map<string, number>();
let lookups = 0;
let outOfOrder = 0;

interface Frame {
  es: string;
  en: string;
}

/** El marco de las joyas de radio en los dos idiomas, con su `{0}`. */
function radiusFrame(type: unknown): Frame | undefined {
  const id = RADIUS_FRAMES[Number(type)];
  if (!id) return undefined;
  const text = (lang: "English" | "Spanish") => plainGameText(String(rowBy(game.table(lang, "ClientStrings"), "Id", id, "Marco de las joyas de radio").Text ?? ""));
  const frame = { es: text("Spanish"), en: text("English") };
  if (!frame.es.includes("{0}") || !frame.en.includes("{0}")) throw new Error(`El texto «${id}» del juego ya no lleva «{0}»: «${frame.en}».`);
  return frame;
}

/** Las frases de unos valores en los dos idiomas, emparejadas línea a línea. */
function pairLines(values: ReadonlyMap<string, StatValue>, weight: number, frame?: Frame): void {
  let english;
  let spanish;
  try {
    english = translator.translate(values, "English");
    spanish = translator.translate(values, "Spanish");
  } catch (error) {
    const name = /Conversor desconocido «([^»]+)»/.exec(String(error))?.[1];
    if (!name) throw error;
    if (LOOKUP_CONVERTERS.has(name)) lookups += 1;
    else unknownConverters.set(name, (unknownConverters.get(name) ?? 0) + 1);
    return;
  }
  const byStats = new Map(english.lines.map((line) => [line.stats.join("|"), line.text]));
  for (const line of spanish.lines) {
    const other = byStats.get(line.stats.join("|"));
    if (other === undefined) continue;
    // Una frase puede traer varias líneas; el objeto las enseña una debajo de otra.
    const esLines = line.text.split(/\\n|\r?\n/).map(plainGameText).filter(Boolean);
    const enLines = other.split(/\\n|\r?\n/).map(plainGameText).filter(Boolean);
    if (esLines.length !== enLines.length) continue;
    esLines.forEach((text, index) => {
      const pair = frame ? [frame.es.replace("{0}", text), frame.en.replace("{0}", enLines[index]!)] : [text, enLines[index]!];
      if (!vote(pair[0]!, pair[1]!, weight)) outOfOrder += 1;
    });
  }
}

const stats = game.table("English", "Stats");
const mods = game.table("English", "Mods");
const statId = (row: unknown): string | null => (typeof row === "number" ? String(stats[row]?.Id ?? "") || null : null);

// 1. Cada modificador de objeto, con sus números de verdad. Y lo que da cada runa.
/** Estadísticas que salen en algún objeto: solo sus frases entran en el paso 2. */
const itemStats = new Set<string>();
let realMods = 0;
for (const mod of mods) {
  if (!ITEM_DOMAINS.has(Number(mod.Domain))) continue;
  const values = new Map<string, StatValue>();
  for (let n = 1; n <= 8; n += 1) {
    const id = statId(mod[`Stat${n}`]);
    const value = mod[`Stat${n}Value`];
    if (!id || !Array.isArray(value)) continue;
    values.set(id, [Number(value[0]), Number(value[1])] as const);
    itemStats.add(id);
  }
  if (values.size === 0) continue;
  pairLines(values, REAL_MOD_WEIGHT, radiusFrame(mod.RadiusJewelType));
  realMods += 1;
}
let runeLines = 0;
for (const row of game.table("English", "SoulCoreStats")) {
  for (const [statsColumn, valuesColumn] of [["Stats", "StatsValues"], ["BondedStats", "BondedStatsValues"]] as const) {
    const ids = ((row[statsColumn] as number[] | undefined) ?? []).map(statId);
    const amounts = (row[valuesColumn] as number[] | undefined) ?? [];
    const values = new Map<string, StatValue>();
    ids.forEach((id, index) => {
      if (!id || typeof amounts[index] !== "number") return;
      values.set(id, amounts[index]!);
      itemStats.add(id);
    });
    if (values.size === 0) continue;
    pairLines(values, REAL_MOD_WEIGHT);
    runeLines += 1;
  }
}
const fromMods = votes.size;

/**
 * ¿La frase es de un objeto? Lo es si alguna de sus estadísticas sale en un
 * modificador de objeto o en una runa, o si es de las joyas que cambian las
 * pasivas de su radio (esas no cuelgan de ningún modificador).
 */
const isItemDescription = (description: Description): boolean => description.stats.some((stat) => itemStats.has(stat) || stat.startsWith("local_jewel_"));

// 2. Cada variante de cada frase, con números de ejemplo.

/** Números con los que probar una condición («#», «3», «1|#», «#|-1», «2|5», «!0»). */
function candidates(condition: string): number[] {
  if (condition === "#") return [];
  if (condition.startsWith("!")) return [];
  if (condition.includes("|")) {
    const [low, high] = condition.split("|") as [string, string];
    const found: number[] = [];
    if (low !== "#") found.push(Number(low), Number(low) + 6);
    if (high !== "#") found.push(Number(high), Number(high) - 6);
    return found;
  }
  return [Number(condition)];
}

/**
 * Unos valores con los que el juego elegiría justo esta variante (y no una
 * anterior, que tiene preferencia), o `null` si no se encuentran.
 */
function valuesFor(description: Description, variants: Variant[], wanted: number): number[] | null {
  const perStat = description.stats.map((_stat, position) => {
    const own = candidates(variants[wanted]!.conditions[position]!);
    const others = variants.flatMap((variant) => candidates(variant.conditions[position]!)).flatMap((value) => [value, value + 1, value - 1]);
    // Primero lo que pide esta variante; después números corrientes; al final los bordes de las demás.
    return [...new Set([...own, 60, -60, 2, -2, 1, -1, 1000, ...others])];
  });
  const chosen: number[] = [];
  let tries = 0;
  const search = (position: number): boolean => {
    if (position === perStat.length) {
      tries += 1;
      const first = variants.findIndex((variant) => variant.conditions.every((condition, index) => conditionHolds(condition, chosen[index]!)));
      return first === wanted;
    }
    for (const value of perStat[position]!) {
      if (!conditionHolds(variants[wanted]!.conditions[position]!, value)) continue;
      chosen[position] = value;
      if (search(position + 1)) return true;
      if (tries > 4000) return false;
    }
    return false;
  };
  return search(0) ? [...chosen] : null;
}

let variantsSeen = 0;
let variantsUnreachable = 0;
for (const description of translator.descriptions()) {
  if (!isItemDescription(description)) continue;
  for (const lang of ["Spanish", "English"] as const) {
    const variants = (description.langs.get(lang) ?? []).filter((variant) => !variant.elsewhere);
    variants.forEach((variant, index) => {
      if (variant.text === "") return;
      variantsSeen += 1;
      const values = valuesFor(description, variants, index);
      if (!values) {
        variantsUnreachable += 1;
        return;
      }
      pairLines(new Map(description.stats.map((stat, position) => [stat, values[position]!])), 1);
    });
  }
}

const classes = game.table("English", "ItemClasses");
const basesEn = game.table("English", "BaseItemTypes");
const basesEs = game.table("Spanish", "BaseItemTypes");
const classOf = (row: GameRow): string => String(classes[Number(row.ItemClass)]?.Id ?? "");


const best = (options: Map<string, number>): [string, number] => [...options.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]!;
const fresh = new Map<string, string>();
const weightOf = new Map<string, number>();
for (const [spanish, options] of votes) {
  const [english, weight] = best(options);
  fresh.set(spanish, english);
  weightOf.set(spanish, weight);
}

// Lo que había y el juego ya no escribe así: se queda si su inglés sigue existiendo.
const englishNow = new Set([...fresh.values()].map((text) => text.toLowerCase()));
const kept: string[] = [];
const dropped: string[] = [];
for (const [spanish, english] of Object.entries(previous?.mods ?? {})) {
  if (fresh.has(spanish)) continue;
  if (englishNow.has(english.toLowerCase())) kept.push(spanish);
  else dropped.push(spanish);
}

// Orden: lo que ya estaba, en su puesto; lo nuevo detrás, primero lo más visto en modificadores de verdad.
const mods_: Record<string, string> = {};
for (const spanish of Object.keys(previous?.mods ?? {})) {
  if (fresh.has(spanish)) mods_[spanish] = fresh.get(spanish)!;
  else if (kept.includes(spanish)) mods_[spanish] = previous!.mods[spanish]!;
}
const added = [...fresh.keys()].filter((spanish) => !(spanish in mods_));
added.sort((a, b) => weightOf.get(b)! - weightOf.get(a)! || a.localeCompare(b, "es"));
for (const spanish of added) mods_[spanish] = fresh.get(spanish)!;

// ---------------------------------------------------------------------------
// Bases
// ---------------------------------------------------------------------------

/**
 * Un nombre en español que el juego ha cambiado («Puñotrueno» → «Puño de
 * trueno») se conserva mientras su inglés siga existiendo: es lo que lleva el
 * objeto que el jugador pegó antes del cambio. Devuelve cuáles conserva.
 */
function keepFormer(next: Map<string, string>, before: Record<string, string> | undefined): string[] {
  const english = new Set([...next.values()].map((name) => name.toLowerCase()));
  const kept: string[] = [];
  for (const [spanish, name] of Object.entries(before ?? {})) {
    if (next.has(spanish) || !english.has(name.toLowerCase())) continue;
    next.set(spanish, name);
    kept.push(spanish);
  }
  return kept;
}

const candidatesByName = new Map<string, GameRow[]>();
const leftOut = new Map<string, number>();
basesEs.forEach((row, index) => {
  const spanish = String(row.Name ?? "").trim();
  const english = String(basesEn[index]!.Name ?? "").trim();
  if (!spanish || !english || UNFINISHED.test(english) || UNFINISHED.test(spanish)) return;
  const itemClass = classOf(row);
  if (!EQUIPMENT.has(itemClass)) {
    if (!NOT_EQUIPMENT.test(itemClass)) leftOut.set(itemClass, (leftOut.get(itemClass) ?? 0) + 1);
    return;
  }
  const list = candidatesByName.get(spanish) ?? [];
  list.push(basesEn[index]!);
  candidatesByName.set(spanish, list);
});
const bases = new Map<string, string>();
const ambiguousBases: string[] = [];
for (const [spanish, rows] of candidatesByName) {
  const names = [...new Set(rows.map((row) => String(row.Name).trim()))];
  if (names.length > 1) ambiguousBases.push(`${spanish} → ${names.join(" / ")}`);
  // Dos bases con el mismo nombre en español: vale la que ya estaba; si no, la primera del juego.
  const before = previous?.bases[spanish];
  bases.set(spanish, before && names.includes(before) ? before : names[0]!);
}
const keptBases = keepFormer(bases, previous?.bases);

// ---------------------------------------------------------------------------
// Únicos
// ---------------------------------------------------------------------------

const wordsEn = game.table("English", "Words");
const wordsEs = game.table("Spanish", "Words");
const layout = game.table("English", "UniqueStashLayout");
// Qué lista de `Words` es la de los únicos: la de los nombres del alijo de únicos.
const lists = new Map<number, number>();
const inStash = new Set<number>();
for (const row of layout) {
  const word = Number(row.WordsKey);
  inStash.add(word);
  const list = Number(wordsEn[word]?.Wordlist);
  lists.set(list, (lists.get(list) ?? 0) + 1);
}
const uniqueList = [...lists.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
if (uniqueList === undefined) throw new Error("El alijo de únicos del juego viene vacío: no se sabe qué lista de nombres es la de los únicos.");
const uniques = new Map<string, string>();
wordsEs.forEach((row, index) => {
  if (Number(row.Wordlist) !== uniqueList) return;
  // `Text2` es el nombre que se enseña; `Text`, el de dentro («Sekhema's Resolve Fire» se enseña «Safrin's Resolve»).
  const spanish = String(row.Text2 ?? "").trim();
  const english = String(wordsEn[index]!.Text2 || wordsEn[index]!.Text || "").trim();
  if (!spanish || !english || UNFINISHED.test(english) || UNFINISHED.test(spanish)) return;
  // Si dos únicos comparten nombre en español, manda el que está en el alijo de únicos.
  if (uniques.has(spanish) && !inStash.has(index)) return;
  uniques.set(spanish, english);
});
const keptUniques = keepFormer(uniques, previous?.uniques);

// ---------------------------------------------------------------------------
// Nombres de los objetos raros
// ---------------------------------------------------------------------------

/** Las dos listas de `Words` de las que sale el nombre de un objeto raro. */
const RARE_FIRST_WORDS = 1;
const RARE_SECOND_WORDS = 2;
const NBSP = String.fromCharCode(160);
const tidyWord = (text: string) => text.split(NBSP).join(" ").replace(/\s+/g, " ").trim();

/** «<if:MS>{ quimérico}<elif:FS>{ quimérica}» → { MS: "quimérico", FS: "quimérica" }; sin marcas, una sola forma. */
function wordForms(text: string): string | Record<string, string> | null {
  if (!text.includes("<")) return tidyWord(text) || null;
  const forms: Record<string, string> = {};
  for (const match of text.matchAll(/<(?:el)?if:([A-Z]{2})>\{([^}]*)\}/g)) forms[match[1]!] = tidyWord(match[2]!);
  const values = Object.values(forms);
  if (values.length === 0 || values.some((value) => !value)) return null;
  return values.every((value) => value === values[0]) ? values[0]! : forms;
}

const rarePrefixes: Record<string, string | Record<string, string>> = {};
const rareSuffixes: Record<string, [string, string]> = {};
const rareClashes = new Set<string>();
wordsEs.forEach((row, index) => {
  const list = Number(row.Wordlist);
  if (list !== RARE_FIRST_WORDS && list !== RARE_SECOND_WORDS) return;
  const english = tidyWord(String(wordsEn[index]!.Text ?? ""));
  const spanish = String(row.Text2 ?? "");
  if (!english || english.includes(" ") || UNFINISHED.test(english) || UNFINISHED.test(spanish)) return;
  if (list === RARE_FIRST_WORDS) {
    const forms = wordForms(spanish);
    if (forms === null) return;
    if (english in rarePrefixes && JSON.stringify(rarePrefixes[english]) !== JSON.stringify(forms)) rareClashes.add(english);
    rarePrefixes[english] = forms;
  } else {
    const word = tidyWord(spanish);
    // M, F, MP o FP; sin número es singular.
    const inflection = String(row.Inflection ?? "").trim();
    if (!word || !/^[MF]P?$/.test(inflection)) return;
    const entry: [string, string] = [word, inflection.length === 1 ? `${inflection}S` : inflection];
    if (english in rareSuffixes && JSON.stringify(rareSuffixes[english]) !== JSON.stringify(entry)) rareClashes.add(english);
    rareSuffixes[english] = entry;
  }
});
// Una palabra con dos traducciones distintas no se puede saber cuál toca: fuera.
for (const word of rareClashes) {
  delete rarePrefixes[word];
  delete rareSuffixes[word];
}
if (Object.keys(rarePrefixes).length < 100 || Object.keys(rareSuffixes).length < 300) {
  throw new Error(`Pocas palabras para los nombres raros (${Object.keys(rarePrefixes).length} y ${Object.keys(rareSuffixes).length}): ¿ha cambiado la tabla Words?`);
}
const sortedByKey = <T,>(table: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b, "en")));

// ---------------------------------------------------------------------------
// Salida
// ---------------------------------------------------------------------------

/** Lo que ya estaba conserva su puesto; lo nuevo va detrás, por orden alfabético. */
function ordered(next: Map<string, string>, before: Record<string, string> | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of Object.keys(before ?? {})) if (next.has(key)) result[key] = next.get(key)!;
  for (const key of [...next.keys()].sort((a, b) => a.localeCompare(b, "es"))) if (!(key in result)) result[key] = next.get(key)!;
  return result;
}

const output = {
  source: `${game.source}: frases de ${DESCRIPTIONS} y tablas Mods, BaseItemTypes y Words`,
  patch,
  generatedAt: new Date().toISOString().slice(0, 10),
  generatedBy: "scripts/build-item-translations.ts",
  mods: mods_,
  bases: ordered(bases, previous?.bases),
  uniques: ordered(uniques, previous?.uniques),
  rareNames: { prefixes: sortedByKey(rarePrefixes), suffixes: sortedByKey(rareSuffixes) },
};
console.log(`[items-en] nombres raros: ${Object.keys(rarePrefixes).length} primeras palabras y ${Object.keys(rareSuffixes).length} segundas${rareClashes.size > 0 ? `; ${rareClashes.size} con dos traducciones, fuera` : ""}`);

console.log(`[items-en] ${realMods} modificadores de objeto → ${fromMods} plantillas; con todas las variantes de las frases (${variantsSeen}), ${fresh.size}`);
console.log(`[items-en] ${runeLines} líneas de runas y núcleos`);
if (lookups > 0) console.log(`[items-en] ${lookups} frases que nombran otra cosa del juego (una pasiva, una clase de objeto): no llevan plantilla`);
if (keptBases.length + keptUniques.length > 0) console.log(`[items-en] nombres de antes que el juego ha cambiado y se conservan: ${[...keptBases, ...keptUniques].join(", ")}`);
if (variantsUnreachable > 0) console.log(`[items-en] ${variantsUnreachable} variantes a las que no se supo llegar con números de ejemplo`);
if (outOfOrder > 0) console.log(`[items-en] ${outOfOrder} líneas sin emparejar porque los dos idiomas no llevan los mismos números en el mismo orden`);
for (const [name, times] of unknownConverters) console.log(`[items-en] AVISO: conversor «${name}» sin conocer, ${times} frases sin traducir`);
if (kept.length > 0) console.log(`[items-en] ${kept.length} plantillas de antes que el juego ya no escribe igual: se conservan (su inglés sigue existiendo)`);
if (ambiguousBases.length > 0) console.log(`[items-en] ${ambiguousBases.length} bases con el mismo nombre en español y varios en inglés (vale la que ya estaba)`);
for (const [itemClass, count] of leftOut) console.log(`[items-en] AVISO: la clase «${itemClass}» tiene ${count} bases y no está en la lista de equipo`);

// Qué ha cambiado: el archivo es una sola línea y el `git diff` no se lee.
// Lo que «ya no está» son traducciones que se pierden: mirarlas antes de subir.
if (previous) {
  for (const [label, key] of [
    ["Modificadores", "mods"],
    ["Bases", "bases"],
    ["Únicos", "uniques"],
  ] as const) {
    const changes = compareEntries(new Map(Object.entries(previous[key] ?? {})), new Map(Object.entries(output[key])));
    for (const line of describeChanges(label, changes)) console.log(`[items-en] ${line}`);
  }
}

if (WITH_REPORT) {
  mkdirSync(REPORT, { recursive: true });
  const before = previous?.mods ?? {};
  const lines = (entries: string[]) => `${entries.join("\n")}\n`;
  writeFileSync(join(REPORT, "objetos-ya-no-estan.txt"), lines(dropped.map((key) => `${key}\t${before[key]}`)));
  writeFileSync(join(REPORT, "objetos-conservadas.txt"), lines(kept.map((key) => `${key}\t${before[key]}`)));
  writeFileSync(
    join(REPORT, "objetos-cambian.txt"),
    lines(Object.keys(before).filter((key) => fresh.has(key) && fresh.get(key) !== before[key]).map((key) => `${key}\n   antes: ${before[key]}\n   ahora: ${fresh.get(key)}`)),
  );
  writeFileSync(join(REPORT, "objetos-nuevas.txt"), lines(added.map((key) => `${weightOf.get(key)}\t${key}\t${fresh.get(key)}`)));
  writeFileSync(join(REPORT, "objetos-bases-dudosas.txt"), lines(ambiguousBases));
  writeFileSync(
    join(REPORT, "objetos-empates.txt"),
    lines(
      [...votes.entries()]
        .filter(([, options]) => options.size > 1)
        .map(([spanish, options]) => `${spanish}\n${[...options.entries()].sort((a, b) => b[1] - a[1]).map(([text, weight]) => `   ${weight}\t${text}`).join("\n")}`),
    ),
  );
  console.log(`[items-en] detalle en ${REPORT}/objetos-*.txt`);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(output)}\n`);
console.log(`[items-en] ${Object.keys(output.mods).length} plantillas, ${Object.keys(output.bases).length} bases, ${Object.keys(output.uniques).length} únicos`);
