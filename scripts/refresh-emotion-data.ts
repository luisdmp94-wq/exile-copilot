/**
 * Saca de los archivos del juego lo que cada emoción líquida le pone a cada
 * joya y lo escribe en `shared/craftingEmotionData.ts` (planificador de
 * emociones). No se escribe a mano: cada línea es el texto del modificador
 * en el juego, en inglés y en español.
 *
 * Uso (proceso OFFLINE: nunca se ejecuta al servir la web):
 *
 *   npm run data:emotions                     la última versión del juego
 *   npm run data:emotions -- --patch 1.0.0.2  una versión concreta
 *
 * De dónde sale cada cosa (ver `scripts/lib/gameFiles.ts`):
 *  - Qué modificador pone cada emoción a cada joya: tabla
 *    `LiquidEmotionOutcomes` (una fila por emoción; una columna por joya y por
 *    prefijo o sufijo).
 *  - El nombre de la emoción: `BaseItemTypes`.
 *  - El texto del modificador: sus estadísticas (`Mods`) escritas con las
 *    frases de `stat_descriptions.csd`. En las joyas perdidas en el tiempo, el
 *    juego lo envuelve con «Las habilidades pasivas … dentro del radio también
 *    otorgan {0}» (`ClientStrings`).
 *
 * Hasta el 3-12-2026 se leían dos páginas de poe2db. Ese script sigue en
 * `scripts/refresh-emotion-data.poe2db.mjs` (`npm run data:emotions:poe2db`)
 * por si los archivos del juego fallan el día de un parche.
 *
 * Si una emoción deja de cuadrar (un modificador sin frase, o sin su pareja
 * en español), el script falla en vez de escribir datos a medias.
 */
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exportGame, plainGameText, resolvePatch, rowBy, type GameRow } from "./lib/gameFiles.js";
import { StatDescriptionLibrary, type StatValue } from "./lib/statDescriptions.js";

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), "../shared/craftingEmotionData.ts");
const DESCRIPTIONS = "Data/StatDescriptions/stat_descriptions.csd";

type Jewel = "ruby" | "sapphire" | "emerald" | "diamond";
type Affix = "prefix" | "suffix";
interface Outcome {
  jewel: Jewel;
  affix: Affix;
  text: { es: string; en: string };
}
interface Emotion {
  id: string;
  name: { es: string; en: string };
  target: "basic" | "time-lost";
  outcomes: Outcome[];
}

/** Las columnas de `LiquidEmotionOutcomes`, en el orden en que la web las enseña. */
const COLUMNS: Array<{ column: string; jewel: Jewel; affix: Affix }> = [
  { column: "RubyPrefix", jewel: "ruby", affix: "prefix" },
  { column: "RubySuffix", jewel: "ruby", affix: "suffix" },
  { column: "SapphirePrefix", jewel: "sapphire", affix: "prefix" },
  { column: "SapphireSuffix", jewel: "sapphire", affix: "suffix" },
  { column: "EmeraldPrefix", jewel: "emerald", affix: "prefix" },
  { column: "EmeraldSuffix", jewel: "emerald", affix: "suffix" },
  { column: "DiamondPrefix", jewel: "diamond", affix: "prefix" },
  { column: "DiamondSuffix", jewel: "diamond", affix: "suffix" },
];

/** `Mods.RadiusJewelType` → el texto del juego que envuelve la línea (el 3 es «no es de radio»). */
const RADIUS_FRAMES: Record<number, string> = { 1: "ModStatJewelAddToSmall", 2: "ModStatJewelAddToNotable" };

const patch = await resolvePatch();
const game = exportGame(
  patch,
  [
    { name: "Stats", columns: ["Id"] },
    { name: "Mods", columns: ["Id", "RadiusJewelType", ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [`Stat${n}`, `Stat${n}Value`])] },
    { name: "BaseItemTypes", columns: ["Id", "Name"] },
    { name: "LiquidEmotionOutcomes", columns: ["BaseItemType", "RadiusJewel", ...COLUMNS.map((entry) => entry.column)] },
    { name: "ClientStrings", columns: ["Id", "Text"] },
  ],
  [DESCRIPTIONS],
);
console.log(`[emotions] juego ${patch}`);

const stats = game.table("English", "Stats");
const mods = game.table("English", "Mods");
const basesEn = game.table("English", "BaseItemTypes");
const basesEs = game.table("Spanish", "BaseItemTypes");
const translator = new StatDescriptionLibrary((path) => game.file(path)).translator(DESCRIPTIONS);

function frame(type: unknown): { es: string; en: string } | null {
  const id = RADIUS_FRAMES[Number(type)];
  if (!id) return null;
  const text = (lang: "English" | "Spanish") =>
    plainGameText(String(rowBy(game.table(lang, "ClientStrings"), "Id", id, "Marco de las joyas de radio").Text ?? ""));
  const found = { es: text("Spanish"), en: text("English") };
  if (!found.es.includes("{0}") || !found.en.includes("{0}")) throw new Error(`El texto «${id}» del juego ya no lleva «{0}».`);
  return found;
}

/** El texto de un modificador en los dos idiomas, con sus rangos: «(10—20)% increased Armour». */
function modText(mod: GameRow, what: string): { es: string; en: string } {
  const values = new Map<string, StatValue>();
  for (let n = 1; n <= 8; n += 1) {
    const stat = mod[`Stat${n}`];
    const value = mod[`Stat${n}Value`];
    const id = typeof stat === "number" ? String(stats[stat]?.Id ?? "") : "";
    if (id && Array.isArray(value)) values.set(id, [Number(value[0]), Number(value[1])] as const);
  }
  // Una frase larga viene partida en renglones: va seguida. Varias frases, con « / ».
  const write = (lang: "English" | "Spanish") =>
    translator
      .translate(values, lang)
      .lines.map((line) => plainGameText(line.text))
      .filter(Boolean)
      .join(" / ");
  const text = { es: write("Spanish"), en: write("English") };
  if (!text.es || !text.en) throw new Error(`${what}: el modificador «${String(mod.Id)}» no tiene frase en el juego.`);
  const around = frame(mod.RadiusJewelType);
  return around ? { es: around.es.replace("{0}", text.es), en: around.en.replace("{0}", text.en) } : text;
}

const emotions: Emotion[] = game.table("English", "LiquidEmotionOutcomes").map((row) => {
  const base = Number(row.BaseItemType);
  const name = { es: String(basesEs[base]?.Name ?? "").trim(), en: String(basesEn[base]?.Name ?? "").trim() };
  if (!name.es || !name.en) throw new Error(`Una emoción no tiene nombre en el juego (fila de BaseItemTypes ${base}).`);
  const outcomes: Outcome[] = [];
  for (const { column, jewel, affix } of COLUMNS) {
    const mod = row[column];
    if (typeof mod !== "number") continue;
    const found = mods[mod];
    if (!found) throw new Error(`«${name.en}»: el modificador ${mod} no está en el juego.`);
    outcomes.push({ jewel, affix, text: modText(found, name.en) });
  }
  if (outcomes.length === 0) throw new Error(`«${name.en}» no le pone nada a ninguna joya.`);
  return {
    id: name.en.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, ""),
    name,
    target: row.RadiusJewel ? "time-lost" : "basic",
    outcomes,
  };
});
if (emotions.length === 0) throw new Error("El juego no trae ninguna emoción líquida: ¿ha cambiado la tabla LiquidEmotionOutcomes?");

// Lo que ya estaba conserva su puesto (la web las enseña en este orden); lo nuevo va detrás.
const former = await import("../shared/craftingEmotionData.js").then(
  (module) => module.EMOTION_DATA as Emotion[],
  () => [] as Emotion[],
);
const place = <T>(list: T[], key: (entry: T) => string, before: string[]): T[] => {
  const rank = (entry: T) => {
    const at = before.indexOf(key(entry));
    return at < 0 ? before.length : at;
  };
  return list.map((entry, index) => ({ entry, index })).sort((a, b) => rank(a.entry) - rank(b.entry) || a.index - b.index).map(({ entry }) => entry);
};
const data = place(emotions, (entry) => entry.id, former.map((entry) => entry.id)).map((entry) => {
  const before = former.find((other) => other.id === entry.id)?.outcomes ?? [];
  const key = (outcome: Outcome) => `${outcome.jewel}:${outcome.affix}`;
  return { ...entry, outcomes: place(entry.outcomes, key, before.map(key)) };
});

// Qué cambia frente a lo que había.
const flat = (list: Emotion[]) =>
  new Map(list.flatMap((entry) => [[`${entry.id} · nombre`, `${entry.name.es} | ${entry.name.en} | ${entry.target}`] as const, ...entry.outcomes.map((outcome) => [`${entry.id} · ${outcome.jewel} ${outcome.affix}`, `${outcome.text.es} | ${outcome.text.en}`] as const)]));
const was = flat(former);
const now = flat(data);
const changed = [...now.entries()].filter(([key, value]) => was.has(key) && was.get(key) !== value);
const added = [...now.keys()].filter((key) => !was.has(key));
const gone = [...was.keys()].filter((key) => !now.has(key));
console.log(`[emotions] ${data.length} emociones, ${now.size - data.length} modificadores; iguales ${now.size - changed.length - added.length}, cambian ${changed.length}, nuevas ${added.length}, ya no están ${gone.length}`);
for (const [key, value] of changed) console.log(`  cambia ${key}\n     antes: ${was.get(key)}\n     ahora: ${value}`);
for (const key of added) console.log(`  nueva ${key}: ${now.get(key)}`);
for (const key of gone) console.log(`  ya no está ${key}: ${was.get(key)}`);

const today = new Date().toISOString().slice(0, 10);
// Sin cambios, la fecha de lectura no se toca: así el archivo no cambia por lanzar el script.
const formerFile = await import("../shared/craftingEmotionData.js").then(
  (module) => ({ readAt: String(module.EMOTION_DATA_READ_AT ?? ""), patch: String((module as { EMOTION_DATA_PATCH?: string }).EMOTION_DATA_PATCH ?? "") }),
  () => ({ readAt: "", patch: "" }),
);
const same = changed.length + added.length + gone.length === 0 && formerFile.patch === patch && JSON.stringify(former) === JSON.stringify(data);
const readAt = same && formerFile.readAt ? formerFile.readAt : today;

const file = `// GENERADO por scripts/refresh-emotion-data.ts: no editar a mano.
// Texto de cada emoción líquida, de los archivos del propio juego
// (tabla LiquidEmotionOutcomes y las frases de stat_descriptions.csd).
import type { EmotionData } from "./craftingEmotions.js";

export const EMOTION_DATA_READ_AT = "${readAt}";
/** La versión del juego de la que se leyó. */
export const EMOTION_DATA_PATCH = "${patch}";

export const EMOTION_DATA: EmotionData[] = [
${data
  .map(
    (entry) =>
      `  {\n    id: ${JSON.stringify(entry.id)},\n    name: ${JSON.stringify(entry.name)},\n    target: ${JSON.stringify(entry.target)},\n    outcomes: [\n${entry.outcomes
        .map((outcome) => `      ${JSON.stringify(outcome)},`)
        .join("\n")}\n    ],\n  },`,
  )
  .join("\n")}
];
`;
writeFileSync(OUT, file, "utf8");
console.log(`[emotions] escrito ${OUT}`);
for (const entry of data) console.log(`  ${entry.target === "time-lost" ? "T" : "B"} ${entry.name.en} · ${entry.name.es} (${entry.outcomes.length})`);
