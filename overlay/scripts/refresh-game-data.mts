/**
 * Los datos del final del juego que usa el overlay, sacados de los archivos
 * del propio juego (`scripts/lib/gameFiles.ts`, sin pedir nada a la web de
 * nadie):
 *
 * - `overlay/src/data/mapas.ts`: el jefe de cada mapa y con qué pega;
 * - `overlay/src/data/atlas.ts`: las misiones del atlas de `atlasTexts.ts`,
 *   con su nombre, dónde se hacen y en qué pelea acaban.
 *
 * Uso, desde `overlay/`:  npm run datos            (o con  -- --patch 0.5.5.10)
 *                         npm run datos -- --informe   además lo enseña todo
 *                         npm run datos -- --jefe Vornas   con qué pega un monstruo cualquiera
 *
 * El día de un parche (la 1.0, el 11-12-2026): pasarlo, mirar el resumen que
 * imprime (mapas con jefe, mapas que entran y salen) y publicar versión nueva
 * del overlay. Proceso OFFLINE: el overlay no lo ejecuta nunca.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { exportGame, plainGameText, resolvePatch, type GameRow } from "../../scripts/lib/gameFiles";
import { ATLAS_QUESTS } from "../src/atlasTexts";
import type { AtlasData, AtlasPlace, AtlasQuest, MapBoss, MapData } from "../src/gameData";
import { bossDamage, type SkillFacts } from "./lib/bossDamage";

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "..", "src", "data");
const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(name);
const valueOf = (name: string) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);

const patch = await resolvePatch();
const game = exportGame(patch, [
  { name: "WorldAreas", columns: ["Id", "Name", "Act", "Bosses_MonsterVarietiesKeys"] },
  { name: "MonsterVarieties", columns: ["Id", "Name", "GrantedEffects"] },
  { name: "GrantedEffects", columns: ["Id", "ActiveSkill", "StatSet", "AdditionalStatSets"] },
  { name: "GrantedEffectStatSets", columns: ["Id", "ImplicitStats", "ConstantStats", "ConstantStatsValues"] },
  { name: "GrantedEffectStatSetsPerLevel", columns: ["StatSet", "GemLevel", "AdditionalFlags", "FloatStats", "AdditionalStats"] },
  { name: "ActiveSkills", columns: ["Id", "ActiveSkillTypes"] },
  { name: "ActiveSkillType", columns: ["Id"] },
  { name: "Stats", columns: ["Id"] },
  { name: "Quest", columns: ["Id", "Name"] },
  { name: "QuestStates", columns: ["Quest", "Order", "Text", "WorldArea"] },
  { name: "EndgameMaps", columns: ["WorldArea"] },
  { name: "EndgameQuickTravelHubs", columns: ["Area", "Description1"] },
  { name: "ClientStrings", columns: ["Id", "Text"] },
]);

const areas = game.table("Spanish", "WorldAreas");
const monsters = game.table("Spanish", "MonsterVarieties");
const effects = game.table("English", "GrantedEffects");
const statSets = game.table("English", "GrantedEffectStatSets");
const activeSkills = game.table("English", "ActiveSkills");
const skillTypes = game.table("English", "ActiveSkillType");
const stats = game.table("English", "Stats");
const firstLevel = new Map<number, GameRow>();
for (const row of game.table("English", "GrantedEffectStatSetsPerLevel")) {
  const set = row.StatSet as number;
  if (!firstLevel.has(set)) firstLevel.set(set, row);
}

const numbers = (value: unknown): number[] => (Array.isArray(value) ? (value as number[]) : []);
const statId = (index: number) => String(stats[index]?.Id ?? "");

/** Lo que el juego dice de cada habilidad de un monstruo. */
function skillsOf(monster: GameRow): Array<SkillFacts & { id: string }> {
  return numbers(monster.GrantedEffects).map((index) => {
    const effect = effects[index]!;
    const active = typeof effect.ActiveSkill === "number" ? activeSkills[effect.ActiveSkill] : undefined;
    const found = new Map<string, number | null>();
    for (const setIndex of [effect.StatSet, ...numbers(effect.AdditionalStatSets)]) {
      if (typeof setIndex !== "number") continue;
      const set = statSets[setIndex];
      for (const stat of numbers(set?.ImplicitStats)) found.set(statId(stat), null);
      const values = numbers(set?.ConstantStatsValues);
      numbers(set?.ConstantStats).forEach((stat, at) => found.set(statId(stat), values[at] ?? null));
      const level = firstLevel.get(setIndex);
      for (const stat of [...numbers(level?.AdditionalFlags), ...numbers(level?.FloatStats), ...numbers(level?.AdditionalStats)]) {
        if (!found.has(statId(stat))) found.set(statId(stat), null);
      }
    }
    return {
      id: String(effect.Id),
      activeSkill: String(active?.Id ?? ""),
      types: numbers(active?.ActiveSkillTypes).map((type) => String(skillTypes[type]?.Id ?? "")),
      stats: found,
    };
  });
}

// --jefe <trozo del nombre o del id>: con qué pega cualquier monstruo, para contrastar con uno conocido.
const wanted = valueOf("--jefe");
if (wanted) {
  const needle = wanted.toLowerCase();
  for (const monster of monsters) {
    if (!String(monster.Name).toLowerCase().includes(needle) && !String(monster.Id).toLowerCase().includes(needle)) continue;
    const damage = bossDamage(skillsOf(monster));
    if (damage.hits === 0) continue;
    console.log(`${monster.Name} <${String(monster.Id).split("/").slice(-2).join("/")}>: ${damage.kinds.join(", ") || "?"}${damage.ailments.length ? ` + ${damage.ailments.join(", ")}` : ""} (${damage.hits} habilidades que pegan)`);
  }
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Mapas: su jefe y con qué pega
// ---------------------------------------------------------------------------

/** Un jefe de pega: el juego deja a un PNJ sin usar donde aún no hay jefe. */
const isPlaceholder = (monster: GameRow) => /\[DNT|UNUSED/i.test(String(monster.Name)) || /\/NPC\//.test(String(monster.Id)) || !String(monster.Name).trim();

const maps: MapData["maps"] = {};
const skipped: string[] = [];
for (const area of areas) {
  const code = String(area.Id);
  // El final del juego: los mapas y las zonas de sus misiones (el acto 10 de la tabla). La campaña tiene su guía.
  if (!/^Map/.test(code) && area.Act !== 10) continue;
  if (/^BossRush/.test(code)) continue;
  const bosses: MapBoss[] = [];
  for (const index of numbers(area.Bosses_MonsterVarietiesKeys)) {
    const monster = monsters[index]!;
    if (isPlaceholder(monster)) continue;
    const damage = bossDamage(skillsOf(monster));
    const name = plainGameText(String(monster.Name));
    if (damage.kinds.length === 0) {
      skipped.push(`${code}: ${name} (no se sabe con qué pega)`);
      continue;
    }
    // El mismo jefe en dos formas (Geonor hombre y lobo) son dos filas con nombre distinto: se quedan las dos.
    if (!bosses.some((boss) => boss.name === name)) bosses.push({ name, damage: damage.kinds, ailments: damage.ailments });
  }
  if (bosses.length > 0) maps[code] = { name: plainGameText(String(area.Name)), bosses };
}

// ---------------------------------------------------------------------------
// Atlas: las misiones de `atlasTexts.ts`
// ---------------------------------------------------------------------------

const questRows = game.table("Spanish", "Quest");
const states = game.table("Spanish", "QuestStates");
const endgameMaps = game.table("Spanish", "EndgameMaps");
const strings = game.table("Spanish", "ClientStrings");
const hubCounts = new Map<number, string>();
for (const hub of game.table("Spanish", "EndgameQuickTravelHubs")) {
  const area = typeof hub.Area === "number" ? endgameMaps[hub.Area]?.WorldArea : undefined;
  const text = typeof hub.Description1 === "number" ? String(strings[hub.Description1]?.Text ?? "") : "";
  // «<rgb(…)>{{{1}/{0}}} puntos de habilidad del Atlas de abismo adquiridos» → «puntos de habilidad del Atlas de abismo».
  const clean = text.replace(/<[^>]+>/g, "").replace(/\{+[^}]*\}+/g, "").replace(/[{}]/g, "").replace(/^[^\p{L}]+/u, "").replace(/\s+(?:adquiridos|completad[oa]s|derrotados)\s*$/i, "").trim();
  if (typeof area === "number" && clean) hubCounts.set(area, clean);
}

const quests: AtlasQuest[] = ATLAS_QUESTS.map(({ id }) => {
  const quest = questRows.find((row) => row.Id === id);
  if (!quest) throw new Error(`El juego ${patch} ya no trae la misión «${id}» de overlay/src/atlasTexts.ts: quítala de ahí o busca su id nuevo con --informe.`);
  // El juego numera los pasos al revés: el 0 es «Misión completa».
  const mine = states.filter((state) => state.Quest === quest._index).sort((a, b) => (b.Order as number) - (a.Order as number));
  const seen = new Map<number, number>();
  for (const state of mine) for (const area of numbers(state.WorldArea)) seen.set(area, (seen.get(area) ?? 0) + 1);
  const place = (index: number): AtlasPlace => ({ code: String(areas[index]!.Id), name: plainGameText(String(areas[index]!.Name)) });
  // Dónde se hace: el primer sitio que nombran sus pasos, sin contar el pueblo, que es de paso.
  const main = [...seen].find(([index]) => !/_town$/i.test(String(areas[index]!.Id)));
  const fights = mine.map((state) => plainGameText(String(state.Text ?? "")).split(/(?<=\.)\s+/)[0] ?? "").filter((text) => /^Derrota /.test(text));
  // Solo lo que cuenta el botón de ESE sitio: el del pueblo cuenta otra cosa.
  const hub = main ? (hubCounts.get(main[0]) ?? null) : null;
  return {
    id,
    name: plainGameText(String(quest.Name)),
    place: main ? place(main[0]) : null,
    places: [...seen.keys()].map(place),
    finale: fights.at(-1) ?? null,
    hubCounts: hub,
  };
});

// ---------------------------------------------------------------------------
// Escribir
// ---------------------------------------------------------------------------

const header = (what: string) =>
  `// GENERADO por overlay/scripts/refresh-game-data.mts (npm run datos, en overlay/). No editar a mano.\n// ${what}\n// ${game.source}.\n`;

function previous(file: string): Set<string> {
  const path = join(OUT, file);
  if (!existsSync(path)) return new Set();
  return new Set([...readFileSync(path, "utf8").matchAll(/^\s{4}"?([A-Za-z0-9_]+)"?: \{$/gm)].map((match) => match[1]!));
}

mkdirSync(OUT, { recursive: true });
const before = previous("mapas.ts");
const mapData: MapData = { source: game.source, patch, maps };
writeFileSync(
  join(OUT, "mapas.ts"),
  `${header("El jefe de cada mapa y con qué pega.")}import type { MapData } from "../gameData";\n\nexport const MAP_DATA: MapData = ${JSON.stringify(mapData, null, 2)};\n`,
);
const atlasData: AtlasData = { source: game.source, patch, quests };
writeFileSync(
  join(OUT, "atlas.ts"),
  `${header("Las misiones del atlas de overlay/src/atlasTexts.ts.")}import type { AtlasData } from "../gameData";\n\nexport const ATLAS_DATA: AtlasData = ${JSON.stringify(atlasData, null, 2)};\n`,
);

const codes = Object.keys(maps);
const added = codes.filter((code) => !before.has(code));
const removed = [...before].filter((code) => !(code in maps));
console.log(`Juego ${patch}: ${codes.length} zonas del final con jefe conocido (${codes.filter((code) => /^Map/.test(code)).length} mapas), ${quests.length} misiones del atlas.`);
if (before.size > 0) console.log(`Respecto a lo que había: entran ${added.length}${added.length ? ` (${added.join(", ")})` : ""}, salen ${removed.length}${removed.length ? ` (${removed.join(", ")})` : ""}.`);
if (skipped.length > 0) console.log(`Sin ficha (${skipped.length}): ${skipped.join("; ")}`);
const noBoss = areas.filter((area) => /^Map/.test(String(area.Id)) && !(String(area.Id) in maps)).map((area) => `${area.Id} (${area.Name})`);
console.log(`Mapas sin jefe en los archivos (${noBoss.length}): no enseñan ficha.`);

if (flag("--informe")) {
  console.log(`\n${noBoss.join(", ")}\n`);
  for (const [code, entry] of Object.entries(maps)) {
    console.log(`${code.padEnd(34)} ${entry.name.padEnd(30)} ${entry.bosses.map((boss) => `${boss.name}: ${boss.damage.join(", ")}${boss.ailments.length ? ` + ${boss.ailments.join(", ")}` : ""}`).join(" | ")}`);
  }
  console.log("");
  for (const quest of quests) {
    const text = ATLAS_QUESTS.find((entry) => entry.id === quest.id)!;
    console.log(`${quest.name} · ${quest.place?.name ?? "—"} · final: ${quest.finale ?? "—"} · el sitio cuenta: ${quest.hubCounts ?? "—"} · a mano: ${text.gives ?? "(sin frase)"}`);
  }
  const listed = new Set(ATLAS_QUESTS.map((entry) => entry.id));
  console.log(`\nOtras misiones del final en el juego: ${questRows.filter((row) => /^Endgame/.test(String(row.Id)) && !listed.has(String(row.Id)) && !/^\[DNT/.test(String(row.Name))).map((row) => `${row.Id} («${row.Name}»)`).join(", ")}`);
}
