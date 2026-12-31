/**
 * Regenera `server/data/gems.es.json` y `server/data/gems.en.json`: las gemas
 * de habilidad y de asistencia de PoE2 con los nombres y textos del juego. Las
 * reglas trabajan siempre sobre el archivo en español; el inglés solo trae
 * nombre, descripción y efectos, unidos por su identificador.
 *
 * Fuente (desde el 3-12-2026): los archivos del juego, leídos con
 * `scripts/lib/gameFiles.ts`. Nombre, etiquetas, arma, grado, reserva y
 * descripción salen directos de las tablas (`SkillGems`, `GemEffects`,
 * `GemTags`, `SupportGems`, `GrantedEffects`, `ActiveSkills`…). Los efectos
 * («El radio de la onda expansiva es de 2 metros») se escriben con el traductor
 * de `scripts/lib/statDescriptions.ts`, que lee las frases del juego. Los
 * números entre paréntesis van del nivel 1 al 20 de la gema.
 *
 * Antes salía de poe2db; ese script sigue en `refresh-gem-data.poe2db.ts`
 * (`npm run data:gems:poe2db`) por si el día de un parche el esquema de tablas
 * aún no está al día.
 *
 * Uso: npm run data:gems                       → escribe los dos archivos
 *      npm run data:gems -- --patch 0.5.5.10   → con una versión concreta
 *      npm run data:gems -- --out .tmp/gemas   → los deja en otra carpeta, sin tocar los de la web
 *      npm run data:gems -- --explain Spark    → de dónde sale cada línea de una gema (`--en`, en inglés); no escribe nada
 *
 * Cada gema conserva su puesto en el archivo; las nuevas van al final. Las
 * habilidades de un esbirro (la flecha de gas del tirador esqueleto)
 * salen de la criatura, que se llama como la gema.
 *
 * Tarda menos de un minuto. Al acabar dice qué gemas son nuevas, cuáles ya no
 * están y cuáles cambian de texto frente al archivo que había, y avisa de las
 * gemas del juego que se quedan fuera (`scripts/lib/gemRoster.ts`).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isRealGem } from "../shared/gemCatalog";
import { compareEntries, describeChanges, readPrevious } from "./lib/dataDiff";
import { exportGame, plainGameText, readUnnamedColumn, resolvePatch, type GameLang, type GameRow } from "./lib/gameFiles";
import { keepsUncraftable } from "./lib/gemRoster";
import { StatDescriptionLibrary, type DescriptionLang, type StatValue } from "./lib/statDescriptions";

type Attribute = "Fue" | "Des" | "Int";
const COLOUR_ATTRIBUTE: Record<number, Attribute> = { 1: "Fue", 2: "Des", 3: "Int" };
/** `SkillGems.GemType`: 0 habilidad, 1 asistencia, 2 metagema (se lista con las habilidades). */
const SUPPORT = 1;
/** Los efectos que se guardan de cada gema: los primeros de su ficha. */
const MAX_EFFECTS = 6;
/** Los rangos de los efectos van de este nivel de gema… */
const LOW_LEVEL = 1;
/** …a este. */
const HIGH_LEVEL = 20;
/** `SkillGems.GemType` de las metagemas: sus efectos de asistencia tienen archivo de frases propio. */
const META = 2;
const SKILL_DESCRIPTIONS = "Data/StatDescriptions/skill_stat_descriptions.csd";
const SUPPORT_DESCRIPTIONS = "Data/StatDescriptions/gem_stat_descriptions.csd";
const META_DESCRIPTIONS = "Data/StatDescriptions/meta_gem_stat_descriptions.csd";

const game = exportGame(await resolvePatch(), [
  { name: "BaseItemTypes", columns: ["Id", "Name"] },
  { name: "SkillGems", columns: ["BaseItemType", "GemType", "GemColour", "GemEffects", "CraftingTypes", "CraftingLevel"] },
  { name: "SkillCraftingData", columns: ["Id", "Name"] },
  { name: "GemEffects", columns: ["Id", "GrantedEffect", "AdditionalGrantedEffects", "SupportText", "GemTags"] },
  { name: "GemTags", columns: ["Id", "Name"] },
  { name: "SupportGems", columns: ["SkillGem", "Family", "IsLineage"] },
  { name: "SupportGemFamily", columns: ["Id", "Text"] },
  { name: "GrantedEffects", columns: ["Id", "ActiveSkill", "StatSet", "AdditionalStatSets"] },
  { name: "GrantedEffectsPerLevel", columns: ["GrantedEffect", "Level", "CostMultiplier", "Reservation"] },
  { name: "GrantedEffectStatSets", columns: ["Id", "ImplicitStats", "ConstantStats", "ConstantStatsValues", "IgnoredStats"] },
  {
    name: "GrantedEffectStatSetsPerLevel",
    columns: ["StatSet", "GemLevel", "AdditionalStats", "AdditionalStatsValues", "FloatStats", "BaseResolvedValues", "AdditionalFlags"],
  },
  { name: "ActiveSkills", columns: ["Id", "DisplayedName", "Description", "StatDescriptionType", "StatDescription"] },
  { name: "MonsterVarieties", columns: ["Id", "Name", "GrantedEffects"] },
  { name: "Stats", columns: ["Id"] },
]);
console.log(`${game.source}\n`);

const LANGS: Array<[GameLang, "es" | "en"]> = [
  ["Spanish", "es"],
  ["English", "en"],
];
const table = (name: string) => game.table("English", name);
const both = (name: string) => ({ es: game.table("Spanish", name), en: game.table("English", name) });

const baseItems = both("BaseItemTypes");
const gemEffects = both("GemEffects");
const gemTags = both("GemTags");
const activeSkills = both("ActiveSkills");
const families = both("SupportGemFamily");
const craftingTypes = both("SkillCraftingData");
const grantedEffects = table("GrantedEffects");
const statSets = table("GrantedEffectStatSets");
const stats = table("Stats").map((row) => String(row.Id));
const supportRows = new Map(table("SupportGems").map((row) => [row.SkillGem as number, row]));

/**
 * Qué gemas se tallan con una gema de espíritu sin tallar. El esquema aún no
 * nombra esa columna de `SkillGems`: es la segunda tras `BaseSkillGem`. Se
 * comprueba más abajo con gemas conocidas.
 */
const spiritFlags = await readUnnamedColumn(game.patch, "SkillGems", "BaseSkillGem", 2);

const levelRows = new Map<number, Map<number, GameRow>>();
for (const row of table("GrantedEffectsPerLevel")) {
  const levels = levelRows.get(row.GrantedEffect as number) ?? new Map<number, GameRow>();
  levels.set(row.Level as number, row);
  levelRows.set(row.GrantedEffect as number, levels);
}
const statLevelRows = new Map<number, Map<number, GameRow>>();
for (const row of table("GrantedEffectStatSetsPerLevel")) {
  const levels = statLevelRows.get(row.StatSet as number) ?? new Map<number, GameRow>();
  levels.set(row.GemLevel as number, row);
  statLevelRows.set(row.StatSet as number, levels);
}

/** El nivel pedido o, si la gema no llega (las asistencias solo tienen uno), el más alto que tenga por debajo. */
function atLevel(levels: Map<number, GameRow> | undefined, level: number): GameRow | undefined {
  if (!levels) return undefined;
  for (let current = level; current >= 1; current -= 1) {
    const row = levels.get(current);
    if (row) return row;
  }
  return undefined;
}

/** Identificador de la gema en la web: el nombre inglés con guiones bajos, como en las direcciones de poe2db. */
export function gemSlug(englishName: string): string {
  return encodeURIComponent(englishName.replace(/['’]/g, "").replace(/ /g, "_"));
}

interface GameGem {
  row: GameRow;
  /** Identificador interno, sin la ruta: `SkillGemBoneshatter`. */
  id: string;
  slug: string;
  kind: "skill" | "support";
  craftable: boolean;
}

// ── 1. Qué gemas entran ────────────────────────────────────────────────────
const candidates: GameGem[] = table("SkillGems").map((row) => {
  const base = baseItems.en[row.BaseItemType as number]!;
  return {
    row,
    id: String(base.Id).split("/").pop()!,
    slug: gemSlug(String(base.Name)),
    kind: row.GemType === SUPPORT ? "support" : "skill",
    craftable: (row.CraftingTypes as number[]).length > 0,
  };
});

/** El juego marca con «[DNT…» («do not translate») los textos de lo que aún no está terminado. */
function unfinishedText(gem: GameGem): boolean {
  const entry = gemEffects.en[(gem.row.GemEffects as number[])[0]!]!;
  const skill = entry.GrantedEffect === null ? null : grantedEffects[entry.GrantedEffect as number]!.ActiveSkill;
  const texts = [String(entry.SupportText ?? ""), skill === null ? "" : String(activeSkills.en[skill as number]!.Description ?? "")];
  return texts.some((text) => /^\s*\[DNT/i.test(text));
}

const skipped = { placeholder: 0, unfinished: [] as string[], noAttribute: [] as string[], unlisted: [] as string[] };
/** Habilidades que el juego tiene, con texto terminado, pero que no se tallan ni están en la lista: van a `gemsLeftOut.json`. */
const leftOut = new Map<string, GameGem>();
const chosen = new Map<string, GameGem>();
for (const gem of candidates) {
  const name = String(baseItems.en[gem.row.BaseItemType as number]!.Name);
  if (!isRealGem({ slug: gem.slug, name })) {
    skipped.placeholder += 1;
    continue;
  }
  const support = supportRows.get(gem.row._index);
  const lineage = Boolean(support?.IsLineage);
  if (!gem.craftable && !lineage && !keepsUncraftable(gem.id)) {
    skipped.unlisted.push(name);
    if (gem.kind === "skill" && !unfinishedText(gem) && !leftOut.has(gem.slug)) leftOut.set(gem.slug, gem);
    continue;
  }
  if (unfinishedText(gem)) {
    skipped.unfinished.push(name);
    continue;
  }
  // Una asistencia sin color no se puede filtrar por hueco: se avisa y se salta.
  if (gem.kind === "support" && !COLOUR_ATTRIBUTE[gem.row.GemColour as number]) {
    skipped.noAttribute.push(name);
    continue;
  }
  // Varias gemas del juego pueden llamarse igual (la del objeto único y la que se talla): manda la que se talla, y si no, la primera.
  const key = `${gem.kind} ${gem.slug}`;
  const current = chosen.get(key);
  if (!current || (gem.craftable && !current.craftable)) chosen.set(key, gem);
}

// ── 2. Los archivos de frases que hacen falta ──────────────────────────────
/** El archivo de frases de cada juego de estadísticas de un efecto. */
function descriptionFiles(gem: GameGem, effect: GameRow): string[] {
  const sets = [effect.StatSet as number, ...(effect.AdditionalStatSets as number[])];
  if (effect.ActiveSkill === null) return sets.map(() => (gem.row.GemType === META ? META_DESCRIPTIONS : SUPPORT_DESCRIPTIONS));
  const skill = activeSkills.en[effect.ActiveSkill as number]!;
  const file = String(skill.StatDescription || SKILL_DESCRIPTIONS);
  // Tipo 2: un archivo por juego de estadísticas (`…/statset_0.csd`, `…/statset_1.csd`).
  return sets.map((_set, index) => (skill.StatDescriptionType === 2 ? file.replace(/statset_0\.csd$/, `statset_${index}.csd`) : file));
}

/** Las criaturas que invoca el jugador, por su nombre: la de «Skeletal Sniper» se llama igual que su gema. */
const summoned = new Map<string, GameRow>();
for (const monster of table("MonsterVarieties")) {
  const name = String(monster.Name ?? "");
  if (name && String(monster.Id).includes("PlayerSummoned") && !summoned.has(name)) summoned.set(name, monster);
}
/** Los efectos que usan cada habilidad activa, por el nombre de la habilidad. */
const effectsBySkillName = new Map<string, number[]>();
for (const effect of grantedEffects) {
  if (effect.ActiveSkill === null) continue;
  const name = String(activeSkills.en[effect.ActiveSkill as number]!.DisplayedName ?? "");
  if (name) effectsBySkillName.set(name, [...(effectsBySkillName.get(name) ?? []), effect._index]);
}
const described = (effect: GameRow) => effect.ActiveSkill !== null && Boolean(activeSkills.en[effect.ActiveSkill as number]!.Description);

const effectCache = new Map<GameGem, GameRow[]>();
/**
 * Los efectos de una gema, en el orden de su ficha: los suyos y, detrás, los
 * de su criatura. El juego enseña en la ficha de «Tirador esqueleto»
 * la flecha de gas que dispara el esqueleto, pero esa habilidad no cuelga de
 * la gema sino de la criatura; y la orden de un djinn («Fractura de Navira»)
 * es una habilidad del djinn que se llama como la gema.
 */
function effectsOf(gem: GameGem): GameRow[] {
  const cached = effectCache.get(gem);
  if (cached) return cached;
  const entry = gemEffects.en[(gem.row.GemEffects as number[])[0]!]!;
  const own = [entry.GrantedEffect as number | null, ...(entry.AdditionalGrantedEffects as number[])]
    .filter((index): index is number => index !== null)
    .map((index) => grantedEffects[index]!);
  const effects = [...own];
  if (gem.kind === "skill") {
    const name = String(baseItems.en[gem.row.BaseItemType as number]!.Name);
    // `display_minion_monster_type` es la marca del juego para «esta ficha enseña a su criatura».
    const showsMinion = own.some((effect) => fixedStats(effect.StatSet as number).has("display_minion_monster_type"));
    const fromMinion = [
      ...(showsMinion ? ((summoned.get(name)?.GrantedEffects as number[] | undefined) ?? []) : []),
      // Solo si la gema no trae descripción propia: es la señal de que la habilidad de verdad es la de la criatura.
      ...(own.some(described) ? [] : (effectsBySkillName.get(name) ?? [])),
    ];
    for (const index of fromMinion) {
      const effect = grantedEffects[index]!;
      if (described(effect) && !effects.includes(effect)) effects.push(effect);
    }
  }
  effectCache.set(gem, effects);
  return effects;
}

const needed = new Set<string>();
for (const gem of chosen.values()) for (const effect of effectsOf(gem)) for (const file of descriptionFiles(gem, effect)) needed.add(file);
let files = exportGame(game.patch, [], [...needed]);
// Cada archivo hereda de otros con `include`: se piden hasta tenerlos todos.
for (let round = 0; round < 6; round += 1) {
  const before = needed.size;
  for (const path of [...needed]) for (const include of StatDescriptionLibrary.includesOf(files.file(path))) needed.add(include);
  if (needed.size === before) break;
  files = exportGame(game.patch, [], [...needed]);
}
console.log(`${needed.size} archivos de frases leídos`);

const library = new StatDescriptionLibrary((path) => files.file(path));

// ── 3. Los efectos de cada gema ────────────────────────────────────────────
/** Las estadísticas que un juego de estadísticas tiene a cualquier nivel: las marcas y las fijas. */
function fixedStats(setIndex: number): Map<string, number> {
  const set = statSets[setIndex]!;
  const values = new Map<string, number>();
  for (const stat of set.ImplicitStats as number[]) add(values, stats[stat]!, 1);
  (set.ConstantStats as number[]).forEach((stat, index) => add(values, stats[stat]!, (set.ConstantStatsValues as number[])[index]!));
  return values;
}

/** Una estadística que sale dos veces (fija y por nivel, propia y heredada) se suma: radio 24 fijo + 7 del nivel = 31. */
function add(values: Map<string, number>, stat: string, value: number): void {
  values.set(stat, (values.get(stat) ?? 0) + value);
}

/** Las estadísticas de un juego de estadísticas a un nivel de gema: las fijas, las del nivel y las marcas. */
function statsAt(setIndex: number, level: number): Map<string, number> {
  const values = fixedStats(setIndex);
  const row = atLevel(statLevelRows.get(setIndex), level);
  if (row) {
    (row.AdditionalStats as number[]).forEach((stat, index) => add(values, stats[stat]!, (row.AdditionalStatsValues as number[])[index]!));
    (row.FloatStats as number[]).forEach((stat, index) => add(values, stats[stat]!, (row.BaseResolvedValues as number[])[index]!));
    for (const stat of row.AdditionalFlags as number[]) add(values, stats[stat]!, 1);
  }
  return values;
}

function ranged(low: Map<string, number>, high: Map<string, number>): Map<string, StatValue> {
  const values = new Map<string, StatValue>();
  for (const stat of new Set([...low.keys(), ...high.keys()])) {
    const from = low.get(stat) ?? 0;
    const to = high.get(stat) ?? 0;
    values.set(stat, from === to ? from : [from, to]);
  }
  return values;
}

interface SetDetail {
  effect: string;
  set: string;
  file: string;
  values: Map<string, StatValue>;
  lines: Array<{ text: string; stats: string[] }>;
  untranslated: string[];
}

const untranslated = new Map<string, number>();
/** Las frases de cada juego de estadísticas de la gema, en el orden de la ficha. */
function effectDetail(gem: GameGem, lang: DescriptionLang): SetDetail[] {
  const detail: SetDetail[] = [];
  for (const effect of effectsOf(gem)) {
    const sets = [effect.StatSet as number, ...(effect.AdditionalStatSets as number[])];
    const paths = descriptionFiles(gem, effect);
    const first = fixedStats(sets[0]!);
    sets.forEach((setIndex, position) => {
      let low = statsAt(setIndex, LOW_LEVEL);
      let high = statsAt(setIndex, HIGH_LEVEL);
      if (position > 0) {
        // Los demás juegos de estadísticas heredan las estadísticas fijas del primero, menos las que descartan.
        const ignored = new Set((statSets[setIndex]!.IgnoredStats as number[]).map((stat) => stats[stat]!));
        const inherit = (own: Map<string, number>) => {
          const merged = new Map([...first].filter(([stat]) => !ignored.has(stat)));
          for (const [stat, value] of own) add(merged, stat, value);
          return merged;
        };
        low = inherit(low);
        high = inherit(high);
      }
      const values = ranged(low, high);
      const result = library.translator(paths[position]!).translate(values, lang);
      detail.push({
        effect: String(effect.Id),
        set: String(statSets[setIndex]!.Id),
        file: paths[position]!,
        values,
        // Una frase del juego con dos renglones se queda en una línea, como venía hasta ahora (190 gemas la traen así).
        lines: result.lines.map((line) => ({ text: plainGameText(line.text), stats: line.stats })).filter((line) => line.text),
        untranslated: result.untranslated,
      });
    });
  }
  return detail;
}

function effectLines(gem: GameGem, lang: DescriptionLang): string[] {
  const detail = effectDetail(gem, lang);
  if (lang === "English") for (const set of detail) for (const stat of set.untranslated) untranslated.set(stat, (untranslated.get(stat) ?? 0) + 1);
  // Dos juegos de estadísticas pueden dar la misma frase («El radio de la onda expansiva es de 3 metros»): se enseña una vez.
  return [...new Set(detail.flatMap((set) => set.lines.map((line) => line.text)))].slice(0, MAX_EFFECTS);
}

// ── 4. La ficha de cada gema ───────────────────────────────────────────────
function description(gem: GameGem, lang: "es" | "en"): string {
  const entryIndex = (gem.row.GemEffects as number[])[0]!;
  // Manda el inglés: cuando el juego vacía un texto, la traducción vieja se queda en la tabla
  // (el «valor» de los estandartes, que ya no existe) y no hay que enseñarla.
  const text = (rows: { es: GameRow[]; en: GameRow[] }, index: number, column: string) =>
    rows.en[index]![column] ? String(rows[lang][index]![column] ?? "") : "";
  const parts = [gem.kind === "support" ? text(gemEffects, entryIndex, "SupportText") : ""];
  for (const effect of effectsOf(gem)) {
    if (effect.ActiveSkill !== null) parts.push(text(activeSkills, effect.ActiveSkill as number, "Description"));
  }
  return [...new Set(parts.map(plainGameText).filter(Boolean))].join(" ");
}

function reserve(gem: GameGem): string | null {
  const levels = levelRows.get(effectsOf(gem)[0]?._index ?? -1);
  const at = (level: number) => (atLevel(levels, level)?.Reservation as number | undefined) ?? 0;
  const high = at(HIGH_LEVEL);
  // «Festín sombrío» trae 0 en el nivel 1, que no existe en el juego: vale el primer nivel que reserva algo.
  let low = at(LOW_LEVEL);
  for (let level = LOW_LEVEL; low <= 0 && level <= HIGH_LEVEL; level += 1) low = at(level);
  if (low <= 0 && high <= 0) return null;
  return low === high ? `${low} Espíritu` : `(${low}—${high}) Espíritu`;
}

function buildSpanish(gem: GameGem) {
  const row = gem.row;
  const entry = gemEffects.en[(row.GemEffects as number[])[0]!]!;
  const tagRows = entry.GemTags as number[];
  const tags = tagRows
    .filter((tag) => gemTags.en[tag]!.Id !== "support")
    .map((tag) => plainGameText(String(gemTags.es[tag]!.Name ?? "")))
    .filter(Boolean);
  const common = {
    slug: gem.slug,
    name: plainGameText(String(baseItems.es[row.BaseItemType as number]!.Name)),
    attribute: COLOUR_ATTRIBUTE[row.GemColour as number] ?? null,
    grade: (row.CraftingLevel as number) > 0 ? (row.CraftingLevel as number) : 1,
    tags,
  };
  const tail = { reserve: reserve(gem), description: description(gem, "es"), effects: effectLines(gem, "Spanish") };
  if (gem.kind === "skill") {
    // Una gema de espíritu se talla con su propia gema sin tallar: no pide el arma de los grupos donde el juego la enseña.
    const spirit = gem.craftable && spiritFlags[row._index] === true;
    const cutGroups = spirit ? ["Espíritu"] : (row.CraftingTypes as number[]).map((type) => plainGameText(String(craftingTypes.es[type]!.Name)));
    return { ...common, cutGroups, ...tail };
  }
  const support = supportRows.get(row._index);
  const multiplier = atLevel(levelRows.get(effectsOf(gem)[0]?._index ?? -1), LOW_LEVEL)?.CostMultiplier as number | undefined;
  return {
    ...common,
    category: ((support?.Family as number[] | undefined) ?? []).map((family) => plainGameText(String(families.es[family]!.Text))).join(", ") || null,
    lineage: Boolean(support?.IsLineage),
    costMultiplier: multiplier && multiplier !== 100 ? `${multiplier}%` : null,
    ...tail,
  };
}

function buildEnglish(gem: GameGem) {
  return {
    slug: gem.slug,
    name: plainGameText(String(baseItems.en[gem.row.BaseItemType as number]!.Name)),
    description: description(gem, "en"),
    effects: effectLines(gem, "English"),
  };
}

// `--explain Spark`: de dónde sale cada línea de una gema, sin escribir nada.
const explainFlag = process.argv.indexOf("--explain");
if (explainFlag >= 0) {
  const wanted = (process.argv[explainFlag + 1] ?? "").toLowerCase();
  const matches = [...chosen.values()].filter((gem) => decodeURIComponent(gem.slug).toLowerCase() === wanted || gem.id.toLowerCase() === wanted);
  if (matches.length === 0) console.log(`Ninguna gema se llama «${wanted}» (se busca por el identificador de la web, como Herald_of_Ash).`);
  for (const gem of matches) {
    console.log(`\n${gem.kind} ${gem.slug} (${gem.id})`);
    for (const set of effectDetail(gem, process.argv.includes("--en") ? "English" : "Spanish")) {
      console.log(`  ${set.effect} · ${set.set} · ${set.file}`);
      for (const [stat, value] of set.values) console.log(`      ${stat} = ${typeof value === "number" ? value : `${value[0]} → ${value[1]}`}`);
      for (const line of set.lines) console.log(`    «${line.text}»  ← ${line.stats.join(", ")}`);
      if (set.untranslated.length > 0) console.log(`    sin frase: ${set.untranslated.join(", ")}`);
    }
  }
  process.exit(0);
}

// Cada gema se queda en el puesto que tenía en el archivo de la web y las nuevas van al final, en el orden
// del juego: las reglas desempatan por ese orden, y así el `git diff` solo enseña las gemas que cambian.
const livePath = (lang: "es" | "en") => fileURLToPath(new URL(`../server/data/gems.${lang}.json`, import.meta.url));
type Saved = { fetchedAt?: string; skills?: Array<{ slug: string; name: string }>; supports?: Array<{ slug: string; name: string }> };
const formerPlace = new Map<string, number>();
const former = readPrevious<Saved>(livePath("es"));
(former?.skills ?? []).forEach((gem, index) => formerPlace.set(`skill ${gem.slug}`, index));
(former?.supports ?? []).forEach((gem, index) => formerPlace.set(`support ${gem.slug}`, index));
const place = (gem: GameGem) => formerPlace.get(`${gem.kind} ${gem.slug}`) ?? 1_000_000 + gem.row._index;
const ordered = [...chosen.values()].sort((a, b) => place(a) - place(b));
const roster = { skill: ordered.filter((gem) => gem.kind === "skill"), support: ordered.filter((gem) => gem.kind === "support") };
const output = {
  es: { skills: roster.skill.map(buildSpanish), supports: roster.support.map(buildSpanish) },
  en: { skills: roster.skill.map(buildEnglish), supports: roster.support.map(buildEnglish) },
};

// ── 5. Comprobaciones antes de escribir ────────────────────────────────────
if (output.es.skills.length < 300 || output.es.supports.length < 400) {
  throw new Error(`Demasiadas pocas gemas (${output.es.skills.length} habilidades, ${output.es.supports.length} asistencias): las tablas del juego han cambiado. No se sobrescribe nada.`);
}
const spiritGems = output.es.skills.filter((gem) => "cutGroups" in gem && gem.cutGroups.includes("Espíritu"));
const spiritNames = new Set(spiritGems.map((gem) => gem.slug));
if (spiritGems.length < 30 || !spiritNames.has("Herald_of_Ash") || spiritNames.has("Spark") || spiritGems.some((gem) => !gem.tags.includes("Persistente"))) {
  throw new Error("La columna sin nombre de SkillGems ya no marca las gemas de espíritu: revisa `spiritFlags`. No se sobrescribe nada.");
}
const empty = [...output.es.skills, ...output.es.supports].filter((gem) => !gem.name || !gem.description);
if (empty.length > 20) throw new Error(`${empty.length} gemas sin nombre o sin descripción: ${empty.slice(0, 8).map((gem) => gem.slug).join(", ")}…`);

console.log(`${output.es.skills.length} habilidades y ${output.es.supports.length} asistencias`);
console.log(`fuera: ${skipped.placeholder} retiradas o de plantilla`);
if (skipped.unfinished.length > 0) console.log(`fuera: ${skipped.unfinished.length} con el texto a medio escribir en el juego: ${skipped.unfinished.join(", ")}`);
if (skipped.noAttribute.length > 0) console.log(`fuera: ${skipped.noAttribute.length} asistencias sin color de hueco: ${skipped.noAttribute.join(", ")}`);
if (skipped.unlisted.length > 0) {
  console.log(`fuera: ${skipped.unlisted.length} gemas que no se tallan y no están en scripts/lib/gemRoster.ts: ${skipped.unlisted.join(", ")}`);
}
if (untranslated.size > 0) {
  const worst = [...untranslated].sort((a, b) => b[1] - a[1]);
  console.log(`${untranslated.size} estadísticas sin frase en el juego (no se enseñan), las más repetidas: ${worst.slice(0, 6).map(([stat, count]) => `${stat} ×${count}`).join(", ")}`);
}

// ── 6. Escribir y decir qué cambia ─────────────────────────────────────────
const outFlag = process.argv.indexOf("--out");
const outDir = outFlag >= 0 && process.argv[outFlag + 1] ? resolve(process.argv[outFlag + 1]!) : fileURLToPath(new URL("../server/data", import.meta.url));
mkdirSync(outDir, { recursive: true });
for (const [, lang] of LANGS) {
  const data = output[lang];
  // Qué ha cambiado desde la última vez: el archivo tiene cientos de líneas largas y el `git diff` no se lee.
  const previous = readPrevious<Saved>(livePath(lang));
  if (previous) {
    for (const [label, before, after] of [
      [`Habilidades (${lang})`, previous.skills ?? [], data.skills],
      [`Asistencias (${lang})`, previous.supports ?? [], data.supports],
    ] as const) {
      const names = new Map([...before, ...after].map((gem) => [gem.slug, gem.name]));
      const entries = (gems: ReadonlyArray<{ slug: string }>) => new Map(gems.map((gem) => [gem.slug, JSON.stringify(gem)]));
      for (const line of describeChanges(label, compareEntries(entries(before), entries(after)), (slug) => names.get(slug) ?? slug)) console.log(line);
    }
  }
  const target = join(outDir, `gems.${lang}.json`);
  writeFileSync(
    target,
    `{\n"source": ${JSON.stringify(game.source)},\n"patch": ${JSON.stringify(game.patch)},\n"fetchedAt": ${JSON.stringify(new Date().toISOString().slice(0, 10))},\n"skills": [\n${data.skills
      .map((entry) => JSON.stringify(entry))
      .join(",\n")}\n],\n"supports": [\n${data.supports.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n}\n`,
    "utf8",
  );
  console.log(`escrito ${target}`);
}

// Las habilidades que se quedan fuera, con su nombre y su texto: el Mentor las reconoce cuando un jugador
// las nombra («¿qué me puedes decir sobre las trampas de metralla?») y dice que no sabe cómo se consiguen.
const leftOutEntries = [...leftOut.values()]
  .filter((gem) => !chosen.has(`skill ${gem.slug}`))
  .map((gem) => ({ slug: gem.slug, es: { name: plainGameText(String(baseItems.es[gem.row.BaseItemType as number]!.Name)), description: description(gem, "es") }, en: { name: plainGameText(String(baseItems.en[gem.row.BaseItemType as number]!.Name)), description: description(gem, "en") } }))
  // «Playtest Attack» y compañía son de pruebas de GGG.
  .filter((entry) => entry.es.name && entry.en.name && entry.es.description && entry.en.description && !/^playtest /i.test(entry.en.name))
  .sort((a, b) => a.slug.localeCompare(b.slug));
const leftOutTarget = join(outDir, "gemsLeftOut.json");
writeFileSync(
  leftOutTarget,
  `{\n"source": ${JSON.stringify(game.source)},\n"patch": ${JSON.stringify(game.patch)},\n"skills": [\n${leftOutEntries.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n}\n`,
  "utf8",
);
console.log(`escrito ${leftOutTarget} (${leftOutEntries.length} habilidades del juego que no se tallan y no están en la lista)`);
