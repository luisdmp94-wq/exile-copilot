/**
 * Genera el catálogo bilingüe completo del inspector de crafteo
 * (`server/data/craftingInspector.json`) directamente desde los archivos de
 * Path of Exile 2 (sin poe2db y sin código externo).
 *
 * Uso:
 *   npm run data:crafting-inspector
 *   npx tsx scripts/build-crafting-inspector-data.ts --steam --schema <ruta-schema.json>
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type {
  AbyssLordKind,
  CraftAffixKind,
  CraftingInspectorCatalog,
  InspectorBasicCurrency,
  InspectorBoneEntry,
  InspectorClassInfo,
  InspectorCurrencyTierVariant,
  InspectorEssenceEntry,
  InspectorEssenceOutcome,
  InspectorModGroup,
  InspectorModTier,
  InspectorOmenEntry,
} from "../shared/craftingInspectorCatalog.js";
import { itemTemplate, normaliseGameLine } from "../shared/itemTranslation.js";
import { exportGame, plainGameText, resolvePatch, rowBy, type GameExport, type GameLang, type GameRow, type TableRequest } from "./lib/gameFiles.js";
import { StatDescriptionLibrary, type StatValue } from "./lib/statDescriptions.js";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "server/data/craftingInspector.json");
const DESCRIPTIONS = "Data/StatDescriptions/stat_descriptions.csd";
const DEFAULT_STEAM_DIR = "C:/Program Files (x86)/Steam/steamapps/common/Path of Exile 2";

const UNFINISHED = /\[(?:DNT|UNUSED)/i;
const PREFIX = 1;
const SUFFIX = 2;

const MARTIAL_WEAPONS = new Set([
  "Claw", "Dagger", "One Hand Sword", "One Hand Axe", "One Hand Mace", "Bow",
  "Two Hand Sword", "Two Hand Axe", "Two Hand Mace", "Warstaff", "Spear",
  "Crossbow", "Flail", "TrapTool", "Talisman",
]);

interface CraftClassConfig {
  id: string;
  domain: number;
  canBeRare: boolean;
  maxMagicPrefixes: number;
  maxMagicSuffixes: number;
  maxRarePrefixes: number;
  maxRareSuffixes: number;
}

const CRAFTABLE_CLASSES: readonly CraftClassConfig[] = [
  ...[
    "Amulet", "Ring", "Belt",
    "Helmet", "Body Armour", "Gloves", "Boots",
    "Quiver", "Focus", "TowerShield", "Buckler", "Targe", "CrestShield",
    "Claw", "Dagger", "Wand", "One Hand Sword", "One Hand Axe", "One Hand Mace",
    "Bow", "Staff", "Two Hand Sword", "Two Hand Axe", "Two Hand Mace",
    "Sceptre", "Warstaff", "Spear", "Crossbow", "Flail", "TrapTool", "Talisman",
  ].map((id): CraftClassConfig => ({
    id,
    domain: 1,
    canBeRare: true,
    maxMagicPrefixes: 1,
    maxMagicSuffixes: 1,
    maxRarePrefixes: 3,
    maxRareSuffixes: 3,
  })),
  ...["LifeFlask", "ManaFlask", "UtilityFlask"].map((id): CraftClassConfig => ({
    id,
    domain: 2,
    canBeRare: false,
    maxMagicPrefixes: 1,
    maxMagicSuffixes: 1,
    maxRarePrefixes: 1,
    maxRareSuffixes: 1,
  })),
  {
    id: "Jewel",
    domain: 11,
    canBeRare: true,
    maxMagicPrefixes: 1,
    maxMagicSuffixes: 1,
    maxRarePrefixes: 2,
    maxRareSuffixes: 2,
  },
  {
    id: "Map",
    domain: 6,
    canBeRare: true,
    maxMagicPrefixes: 1,
    maxMagicSuffixes: 1,
    maxRarePrefixes: 3,
    maxRareSuffixes: 3,
  },
  {
    id: "TowerAugmentation",
    domain: 36,
    canBeRare: false,
    maxMagicPrefixes: 1,
    maxMagicSuffixes: 1,
    maxRarePrefixes: 1,
    maxRareSuffixes: 1,
  },
];

const CRAFT_CLASS_BY_ID = new Map(CRAFTABLE_CLASSES.map((entry) => [entry.id, entry]));
const ROLLABLE_DOMAINS = new Set([1, 2, 6, 11, 28, 36]);
const RADIUS_FRAMES: Record<number, string> = {
  1: "ModStatJewelAddToSmall",
  2: "ModStatJewelAddToNotable",
};

interface SchemaTable {
  name: string;
  validFor: number;
  columns: Array<{ name: string | null; type: string; array: boolean; interval: boolean }>;
}

async function openSteamGame(steamDir: string, schemaPath: string, patchLabel: string): Promise<GameExport & { readFileAsync: (path: string) => Promise<string> }> {
  const req = createRequire(join(ROOT, "package.json"));
  const datLib = req.resolve("pathofexile-dat/dat.js");
  const dat = await import(pathToFileURL(datLib).href);
  const loaders = await import(pathToFileURL(join(dirname(datLib), "cli", "bundle-loaders.js")).href);
  const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as { tables: SchemaTable[] };
  const loader = await loaders.FileLoader.create(
    new loaders.CachingBundleLoader(new loaders.SteamBundleLoader(steamDir)),
  );

  const tableCache = new Map<string, GameRow[]>();
  const fileCache = new Map<string, string>();

  async function preloadTable(lang: GameLang, tableName: string, wantedCols: string[]): Promise<void> {
    const key = `${lang}:${tableName}`;
    if (tableCache.has(key)) return;
    const def =
      schema.tables.find((t) => t.name === tableName && (t.validFor & 2) !== 0) ??
      schema.tables.find((t) => t.name === tableName);
    if (!def) throw new Error(`El esquema no contiene la tabla «${tableName}».`);
    const langFolder = lang === "Spanish" ? "Data/Balance/Spanish" : "Data/Balance";
    let raw: Uint8Array;
    try {
      raw = await loader.getFileContents(`${langFolder}/${tableName}.datc64`);
    } catch {
      raw = await loader.getFileContents(`Data/Balance/${tableName}.datc64`);
    }
    const df = dat.readDatFile(".datc64", raw);
    const colData: Record<string, unknown[]> = {};
    let offset = 0;
    for (const col of def.columns) {
      const integer =
        col.type === "u16" ? { unsigned: true, size: 2 }
        : col.type === "u32" ? { unsigned: true, size: 4 }
        : col.type === "i16" ? { unsigned: false, size: 2 }
        : col.type === "i32" || col.type === "enumrow" ? { unsigned: false, size: 4 }
        : col.type === "u8" ? { unsigned: true, size: 1 }
        : col.type === "i8" ? { unsigned: false, size: 1 }
        : undefined;
      const header = {
        name: col.name ?? "",
        offset,
        type: {
          array: col.array,
          interval: col.interval,
          integer,
          decimal: col.type === "f32" ? { size: 4 } : col.type === "f64" ? { size: 8 } : undefined,
          string: col.type === "string" ? {} : undefined,
          boolean: col.type === "bool" ? {} : undefined,
          key: col.type === "row" || col.type === "foreignrow" ? { foreign: col.type === "foreignrow" } : undefined,
        },
      };
      if (col.name && wantedCols.includes(col.name)) {
        colData[col.name] = dat.readColumn(header, df) as unknown[];
      }
      offset += dat.getHeaderLength(header, df);
    }
    const rows: GameRow[] = [];
    for (let i = 0; i < df.rowCount; i += 1) {
      const row: GameRow = { _index: i };
      for (const c of wantedCols) row[c] = colData[c]?.[i];
      rows.push(row);
    }
    tableCache.set(key, rows);
  }

  async function readFileAsync(filePath: string): Promise<string> {
    const cached = fileCache.get(filePath);
    if (cached !== undefined) return cached;
    const raw = await loader.getFileContents(filePath);
    const decoded =
      raw[0] === 0xff && raw[1] === 0xfe
        ? Buffer.from(raw.subarray(2)).toString("utf16le")
        : Buffer.from(raw).toString("utf8");
    fileCache.set(filePath, decoded);
    return decoded;
  }

  for (const reqTable of TABLES) {
    await preloadTable("English", reqTable.name, reqTable.columns);
    await preloadTable("Spanish", reqTable.name, reqTable.columns);
  }
  await readFileAsync(DESCRIPTIONS);

  return {
    patch: patchLabel,
    source: `Archivos del juego (Path of Exile 2), versión ${patchLabel}`,
    table: (lang, name) => {
      const rows = tableCache.get(`${lang}:${name}`);
      if (!rows) throw new Error(`Tabla no precargada: ${lang}:${name}`);
      return rows;
    },
    file: (filePath) => {
      const text = fileCache.get(filePath);
      if (text === undefined) throw new Error(`Archivo no precargado: ${filePath}`);
      return text;
    },
    readFileAsync,
  };
}

const TABLES: TableRequest[] = [
  { name: "Stats", columns: ["Id"] },
  { name: "Tags", columns: ["Id"] },
  { name: "ModFamily", columns: ["Id"] },
  { name: "ItemClasses", columns: ["Id", "Name"] },
  { name: "ClientStrings", columns: ["Id", "Text"] },
  { name: "BaseItemTypes", columns: ["Id", "Name", "ItemClass", "Tags", "ModDomain", "InheritsFrom"] },
  { name: "CurrencyItems", columns: ["BaseItemType", "Description"] },
  { name: "TieredCurrency", columns: ["BaseItemType", "Tier", "MinimumModLevel", "LowerTierBaseItemType"] },
  { name: "AbyssBenchTicketTypes", columns: ["BaseItemType", "UsableOnItemClasses", "MaximumItemLevel", "MinimumModLevel", "Tag"] },
  { name: "Essences", columns: ["BaseItemType", "Perfect", "Tier"] },
  { name: "EssenceTargetItemCategories", columns: ["Id", "ItemClasses", "Text"] },
  { name: "EssenceMods", columns: ["Essence", "TargetItemCategory", "Mod", "DisplayMod", "Text", "OutcomeMods"] },
  {
    name: "Mods",
    columns: [
      "Id", "Name", "Domain", "GenerationType", "Level", "Families", "ImplicitTags", "Tags",
      "RadiusJewelType", "SpawnWeight_Tags", "SpawnWeight_Values",
      ...[1, 2, 3, 4, 5, 6].flatMap((n) => [`Stat${n}`, `Stat${n}Value`]),
    ],
  },
];

function argValue(flag: string): string | null {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1]! : null;
}

const useSteam = process.argv.includes("--steam");
const schemaArg = argValue("--schema");
const steamDir = argValue("--steam-dir") ?? DEFAULT_STEAM_DIR;
const patchArg = argValue("--patch");

let game: GameExport;
let loadTemplateFile: (itPath: string) => Promise<string>;
let patch: string;

if (useSteam && schemaArg && existsSync(steamDir) && existsSync(schemaArg)) {
  patch = patchArg ?? "1.0.0.4";
  const steamGame = await openSteamGame(steamDir, schemaArg, patch);
  game = steamGame;
  loadTemplateFile = (itPath) => steamGame.readFileAsync(itPath);
} else {
  patch = patchArg ?? (await resolvePatch());
  game = exportGame(patch, TABLES, [DESCRIPTIONS]);
  loadTemplateFile = async (itPath) => {
    game = exportGame(patch, TABLES, [DESCRIPTIONS, itPath]);
    return game.file(itPath);
  };
}

function cleanLocalizedAffixName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.includes("<if:")) {
    const forms: Record<string, string> = {};
    for (const m of trimmed.matchAll(/<(?:el)?if:([A-Z]{2})>\{([^}]*)\}/g)) {
      forms[m[1]!] = plainGameText(m[2]!);
    }
    return forms.MS ?? forms.FS ?? Object.values(forms)[0] ?? plainGameText(trimmed);
  }
  return plainGameText(trimmed);
}

/** Extrae los intervalos numéricos `[min, max]` de una línea ya traducida con rangos `(a–b)` o números fijos. */
function extractLineNumberIntervals(line: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const re = /\((-?\d+(?:[.,]\d+)?)\s*[—–-]\s*(-?\d+(?:[.,]\d+)?)\)|(-?\d+(?:[.,]\d+)?)/g;
  for (const m of line.matchAll(re)) {
    if (m[1] !== undefined && m[2] !== undefined) {
      const a = Number.parseFloat(m[1].replace(",", "."));
      const b = Number.parseFloat(m[2].replace(",", "."));
      out.push([Math.min(a, b), Math.max(a, b)]);
    } else if (m[3] !== undefined) {
      const v = Number.parseFloat(m[3].replace(",", "."));
      out.push([v, v]);
    }
  }
  return out;
}

const enClasses = game.table("English", "ItemClasses");
const esClasses = game.table("Spanish", "ItemClasses");
const enBases = game.table("English", "BaseItemTypes");
const esBases = game.table("Spanish", "BaseItemTypes");
const stats = game.table("English", "Stats");
const tags = game.table("English", "Tags");
const modFamilies = game.table("English", "ModFamily");
const enMods = game.table("English", "Mods");
const esMods = game.table("Spanish", "Mods");

const craftableBases = enBases.filter((row) => {
  const clsId = String(enClasses[row.ItemClass as number]?.Id ?? "");
  const name = String(row.Name ?? "");
  return CRAFT_CLASS_BY_ID.has(clsId) && Boolean(name.trim()) && !UNFINISHED.test(name) && !UNFINISHED.test(String(row.Id ?? ""));
});

// Solo nos importan las etiquetas de base que algún modificador de nuestros dominios consulta en `SpawnWeight_Tags`.
const relevantSpawnTags = new Set<string>(["default"]);
for (const mod of enMods) {
  const domain = Number(mod.Domain);
  const gen = Number(mod.GenerationType);
  if (!ROLLABLE_DOMAINS.has(domain) || (gen !== PREFIX && gen !== SUFFIX)) continue;
  if (UNFINISHED.test(String(mod.Id ?? ""))) continue;
  for (const t of mod.SpawnWeight_Tags as number[]) {
    const tagId = String(tags[t]?.Id ?? "");
    if (tagId) relevantSpawnTags.add(tagId);
  }
}

// Cargar todas las plantillas `.it` de las bases crafteables.
const templates = new Map<string, { tags: string[]; parent: string | null }>();
let pendingTemplates = [...new Set(craftableBases.map((row) => String(row.InheritsFrom)).filter(Boolean))];
while (pendingTemplates.length > 0) {
  const next: string[] = [];
  if (!useSteam) {
    game = exportGame(patch, TABLES, [DESCRIPTIONS, ...pendingTemplates.map((p) => `${p}.it`)]);
  }
  for (const path of pendingTemplates) {
    const text = useSteam ? await loadTemplateFile(`${path}.it`) : game.file(`${path}.it`);
    const parent = /^extends\s+"([^"]+)"/m.exec(text)?.[1] ?? null;
    const foundTags = [...text.matchAll(/^\s*tag\s*=\s*"([^"]+)"/gm)].map((match) => match[1]!);
    templates.set(path, {
      tags: foundTags,
      parent: parent && parent !== "nothing" ? parent : null,
    });
    if (parent && parent !== "nothing" && !templates.has(parent) && !next.includes(parent)) {
      next.push(parent);
    }
  }
  pendingTemplates = next;
}

function inheritedTags(path: string): string[] {
  const out: string[] = [];
  for (let at: string | null = path; at; at = templates.get(at)?.parent ?? null) {
    out.push(...(templates.get(at)?.tags ?? []));
  }
  return out;
}

// Construir `tagGroups`, `bases` y `classes`.
const tagGroupIndexByKey = new Map<string, number>();
const tagGroups: string[][] = [];
const tagGroupSets: Array<Set<string>> = [];
const tagGroupDomains = new Map<number, Set<number>>();

function registerTagGroup(tagList: Iterable<string>, domain: number): number {
  const sorted = [...new Set(tagList)].sort();
  const key = sorted.join(",");
  let idx = tagGroupIndexByKey.get(key);
  if (idx === undefined) {
    idx = tagGroups.length;
    tagGroupIndexByKey.set(key, idx);
    tagGroups.push(sorted);
    tagGroupSets.push(new Set(sorted));
  }
  const doms = tagGroupDomains.get(idx) ?? new Set<number>();
  doms.add(domain);
  tagGroupDomains.set(idx, doms);
  return idx;
}

const basesMap: Record<string, [string, number]> = {};
const classGroupCounts = new Map<string, Map<number, number>>();

for (const base of craftableBases) {
  const clsRow = enClasses[base.ItemClass as number]!;
  const classId = String(clsRow.Id);
  const cfg = CRAFT_CLASS_BY_ID.get(classId)!;
  const extraTags = classId === "Map" ? ["map"] : [];
  const fullTags = [
    "default",
    ...extraTags,
    ...inheritedTags(String(base.InheritsFrom)),
    ...(base.Tags as number[]).map((t) => String(tags[t]?.Id ?? "")).filter(Boolean),
  ].filter((t) => relevantSpawnTags.has(t));
  const groupIdx = registerTagGroup(fullTags, cfg.domain);

  const counts = classGroupCounts.get(classId) ?? new Map<number, number>();
  counts.set(groupIdx, (counts.get(groupIdx) ?? 0) + 1);
  classGroupCounts.set(classId, counts);

  const nameEn = plainGameText(String(base.Name ?? "")).toLowerCase();
  const nameEs = plainGameText(String(esBases[base._index]?.Name ?? "")).toLowerCase();
  if (nameEn && !(nameEn in basesMap)) basesMap[nameEn] = [classId, groupIdx];
  if (nameEs && !(nameEs in basesMap)) basesMap[nameEs] = [classId, groupIdx];
}

const classesOut: Record<string, InspectorClassInfo> = {};
const classLabels: Record<string, string> = {};

function addClassAlias(alias: string, classId: string): void {
  const clean = alias.trim().toLowerCase();
  if (clean && !(clean in classLabels)) classLabels[clean] = classId;
}

for (const cfg of CRAFTABLE_CLASSES) {
  const rowIdx = enClasses.findIndex((r) => String(r.Id) === cfg.id);
  if (rowIdx < 0) continue;
  const counts = classGroupCounts.get(cfg.id);
  if (!counts || counts.size === 0) continue;
  const sortedGroups = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const enName = plainGameText(String(enClasses[rowIdx]!.Name ?? cfg.id));
  const esName = plainGameText(String(esClasses[rowIdx]?.Name ?? enName));

  classesOut[cfg.id] = {
    id: cfg.id,
    en: enName,
    es: esName,
    domain: cfg.domain,
    canBeRare: cfg.canBeRare,
    isMartialWeapon: MARTIAL_WEAPONS.has(cfg.id),
    maxMagicPrefixes: cfg.maxMagicPrefixes,
    maxMagicSuffixes: cfg.maxMagicSuffixes,
    maxRarePrefixes: cfg.maxRarePrefixes,
    maxRareSuffixes: cfg.maxRareSuffixes,
    defaultTagGroup: sortedGroups[0]![0],
    tagGroups: sortedGroups.map(([g]) => g),
  };

  addClassAlias(cfg.id, cfg.id);
  addClassAlias(enName, cfg.id);
  addClassAlias(esName, cfg.id);
  // Variantes singulares habituales cuando alguien o una herramienta escribe la clase en singular.
  if (enName.endsWith("s")) addClassAlias(enName.slice(0, -1), cfg.id);
  if (esName.endsWith("es")) addClassAlias(esName.slice(0, -2), cfg.id);
  if (esName.endsWith("s")) addClassAlias(esName.slice(0, -1), cfg.id);
}

// Alias adicionales del cliente en español e inglés.
const EXTRA_CLASS_ALIASES: Array<[string, string]> = [
  ["body armor", "Body Armour"],
  ["body armors", "Body Armour"],
  ["armadura", "Body Armour"],
  ["armaduras", "Body Armour"],
  ["shields", "TowerShield"],
  ["shield", "TowerShield"],
  ["escudo", "TowerShield"],
  ["escudos", "TowerShield"],
  ["yelmo", "Helmet"],
  ["yelmos", "Helmet"],
  ["quarterstaff", "Warstaff"],
  ["báculo", "Staff"],
  ["báculos", "Staff"],
  ["bastón", "Warstaff"],
  ["bastones", "Warstaff"],
  ["focus", "Focus"],
  ["foco", "Focus"],
  ["vial", "UtilityFlask"],
  ["charm", "UtilityFlask"],
  ["waystone", "Map"],
  ["piedra guía", "Map"],
  ["tablets", "TowerAugmentation"],
  ["tablillas", "TowerAugmentation"],
];
for (const [alias, target] of EXTRA_CLASS_ALIASES) {
  if (target in classesOut) addClassAlias(alias, target);
}

// Traducción de líneas de modificadores con `stat_descriptions.csd` + marcos de joyas de radio.
const translator = new StatDescriptionLibrary((p) => game.file(p)).translator(DESCRIPTIONS);
const radiusFramesCache = new Map<number, { en: string; es: string }>();
function getRadiusFrame(radiusType: unknown): { en: string; es: string } | null {
  const id = RADIUS_FRAMES[Number(radiusType)];
  if (!id) return null;
  const hit = radiusFramesCache.get(Number(radiusType));
  if (hit) return hit;
  const en = plainGameText(String(rowBy(game.table("English", "ClientStrings"), "Id", id, "Marco joya").Text ?? ""));
  const es = plainGameText(String(rowBy(game.table("Spanish", "ClientStrings"), "Id", id, "Marco joya").Text ?? ""));
  const pair = { en, es };
  radiusFramesCache.set(Number(radiusType), pair);
  return pair;
}

/**
 * Cinco líneas de 1.0 que en `stat_descriptions.csd` (1.0.0.4) aún no traen
 * bloque `lang "Spanish"`, traducidas con el vocabulario literal de GGG en
 * `gems.es.json` («Perforar I») y `tree.json`, más mayúscula inicial.
 */
function polishSpanishStatLine(line: string): string {
  const num = "(\\([^)]+\\)|-?\\d+(?:\\.\\d+)?)";
  const rules: Array<[RegExp, string]> = [
    [
      new RegExp(`^([+-]?${num}%)\\s+Surpassing chance to Pierce a target$`, "i"),
      "$1 de probabilidad sobrepasante de perforar a un objetivo",
    ],
    [
      new RegExp(`^Invocated Spells deal ${num}% more Damage$`, "i"),
      "Los hechizos conjurados infligen un $1% más de daño",
    ],
    [
      new RegExp(`^${num}% more Spell Damage with Spells that cost Life$`, "i"),
      "$1% más de daño de hechizos con hechizos que cuestan vida",
    ],
    [
      new RegExp(`^${num}% more Spell Damage while wielding a Melee Weapon$`, "i"),
      "$1% más de daño de hechizos mientras empuñas un arma cuerpo a cuerpo",
    ],
    [
      new RegExp(`^${num}% increased bonuses gained from Shapeshifting forms$`, "i"),
      "Bonificaciones obtenidas de las formas de transformación aumentadas un $1%",
    ],
  ];
  let out = line;
  for (const [re, rep] of rules) {
    if (re.test(out)) {
      out = out.replace(re, rep);
      break;
    }
  }
  return out.replace(/^\p{Ll}/u, (ch) => ch.toLocaleUpperCase("es"));
}

function translateModRow(mod: GameRow, lang: GameLang): string | null {
  const values = new Map<string, StatValue>();
  for (let n = 1; n <= 6; n += 1) {
    const statIdx = mod[`Stat${n}`];
    const val = mod[`Stat${n}Value`];
    if (typeof statIdx === "number" && Array.isArray(val)) {
      values.set(String(stats[statIdx]!.Id), [Number(val[0]), Number(val[1])]);
    }
  }
  if (values.size === 0) return null;
  try {
    const frame = getRadiusFrame(mod.RadiusJewelType);
    const lines = translator
      .translate(values, lang)
      .lines.flatMap((line) => line.text.split(/\\n|\r?\n/))
      .map(plainGameText)
      .filter(Boolean)
      .map((line) => (lang === "Spanish" ? polishSpanishStatLine(line) : line))
      .map((line) => (frame ? (lang === "Spanish" ? frame.es : frame.en).replace("{0}", line) : line));
    return lines.length > 0 ? lines.join(" / ") : null;
  } catch {
    return null;
  }
}

function templateKeyOf(text: string, isSpanish: boolean): string {
  return text
    .split(" / ")
    .map((line) => {
      const cleaned = isSpanish ? normaliseGameLine(line) : line;
      return itemTemplate(cleaned)?.key ?? cleaned.toLowerCase();
    })
    .join(" / ");
}

function detectAbyssLord(spawnTags: string[]): AbyssLordKind | undefined {
  if (spawnTags.includes("ulaman_mod")) return "ulaman";
  if (spawnTags.includes("amanamu_mod")) return "amanamu";
  if (spawnTags.includes("kurgal_mod")) return "kurgal";
  if (spawnTags.includes("breach_desecration")) return "breach";
  return undefined;
}

// Agrupar modificadores que pueden salir en objetos crafteables.
interface PendingModRow {
  mod: GameRow;
  esMod: GameRow;
  enText: string;
  esText: string;
  weights: Record<string, number>;
  families: string[];
  modTags: string[];
  abyssLord?: AbyssLordKind;
}

const groupedMods = new Map<string, { domain: number; affix: CraftAffixKind; abyssLord?: AbyssLordKind; rows: PendingModRow[] }>();

for (const mod of enMods) {
  const domain = Number(mod.Domain);
  const gen = Number(mod.GenerationType);
  if (!ROLLABLE_DOMAINS.has(domain) || (gen !== PREFIX && gen !== SUFFIX)) continue;
  const modId = String(mod.Id ?? "");
  if (UNFINISHED.test(modId)) continue;

  const spawnTags = (mod.SpawnWeight_Tags as number[]).map((t) => String(tags[t]?.Id ?? ""));
  const spawnValues = mod.SpawnWeight_Values as number[];
  const abyssLord = domain === 28 ? detectAbyssLord(spawnTags) : undefined;

  // Si es señor abisal y su propio peso de señor es 0, está desactivado en este parche.
  if (abyssLord) {
    const lordTag = abyssLord === "breach" ? "breach_desecration" : `${abyssLord}_mod`;
    const lordIdx = spawnTags.indexOf(lordTag);
    if (lordIdx >= 0 && !(spawnValues[lordIdx]! > 0)) continue;
  }

  const weights: Record<string, number> = {};
  for (let gIdx = 0; gIdx < tagGroupSets.length; gIdx += 1) {
    const doms = tagGroupDomains.get(gIdx)!;
    // Dominio 28 (profanados) aplica sobre equipo (1), joyas (11) y piedras guía (6).
    const domainCompatible =
      domain === 28 ? doms.has(1) || doms.has(11) || doms.has(6) : doms.has(domain);
    if (!domainCompatible) continue;
    const tagSet = tagGroupSets[gIdx]!;
    const hit = spawnTags.findIndex((t) => tagSet.has(t));
    if (hit >= 0 && spawnValues[hit]! > 0) {
      weights[String(gIdx)] = spawnValues[hit]!;
    }
  }
  if (Object.keys(weights).length === 0) continue;

  const enText = translateModRow(mod, "English");
  const esText = translateModRow(mod, "Spanish");
  if (!enText || !esText) continue;

  const statKey = [1, 2, 3, 4, 5, 6]
    .map((n) => mod[`Stat${n}`])
    .filter((s) => typeof s === "number")
    .join("+");
  const radiusKey = Number(mod.RadiusJewelType ?? 0);
  const affix: CraftAffixKind = gen === PREFIX ? "prefix" : "suffix";
  const groupKey = `${domain}:${affix}:${statKey}:${radiusKey}:${abyssLord ?? ""}`;

  const families = (mod.Families as number[])
    .map((f) => String(modFamilies[f]?.Id ?? ""))
    .filter(Boolean);
  const modTags = [
    ...new Set([
      ...(mod.ImplicitTags as number[]).map((t) => String(tags[t]?.Id ?? "")),
      ...(mod.Tags as number[]).map((t) => String(tags[t]?.Id ?? "")),
    ].filter(Boolean)),
  ];

  const bucket = groupedMods.get(groupKey) ?? { domain, affix, ...(abyssLord ? { abyssLord } : {}), rows: [] };
  bucket.rows.push({
    mod,
    esMod: esMods[mod._index]!,
    enText,
    esText,
    weights,
    families,
    modTags,
    ...(abyssLord ? { abyssLord } : {}),
  });
  groupedMods.set(groupKey, bucket);
}

const modsOut: InspectorModGroup[] = [];
for (const [groupKey, bucket] of groupedMods.entries()) {
  // PoE2 1.0: Grado 1 / Tier 1 es el tramo de MAYOR nivel (`Mods.Level`), y Grado N el más bajo.
  bucket.rows.sort((a, b) => Number(b.mod.Level) - Number(a.mod.Level) || String(a.mod.Id).localeCompare(String(b.mod.Id)));
  const top = bucket.rows[0]!;
  const keyEn = templateKeyOf(top.enText, false);
  const keyEs = templateKeyOf(top.esText, true);
  if (!keyEn || !keyEs) continue;

  const allFamilies = [...new Set(bucket.rows.flatMap((r) => r.families))].sort();
  const allTags = [...new Set(bucket.rows.flatMap((r) => r.modTags))].sort();

  const tiers: InspectorModTier[] = bucket.rows.map((row, idx) => {
    const numsEn = extractLineNumberIntervals(row.enText);
    const numsEs = extractLineNumberIntervals(row.esText);
    const sameNums = JSON.stringify(numsEn) === JSON.stringify(numsEs);
    return {
      tier: idx + 1,
      ilvl: Number(row.mod.Level),
      nameEn: cleanLocalizedAffixName(String(row.mod.Name ?? "")),
      nameEs: cleanLocalizedAffixName(String(row.esMod.Name ?? "")),
      en: row.enText,
      es: row.esText,
      numsEn,
      ...(!sameNums ? { numsEs } : {}),
      w: row.weights,
    };
  });

  modsOut.push({
    id: groupKey,
    domain: bucket.domain,
    affix: bucket.affix,
    families: allFamilies,
    tags: allTags,
    keyEn,
    keyEs,
    ...(bucket.abyssLord ? { abyssLord: bucket.abyssLord } : {}),
    tiers,
  });
}

modsOut.sort((a, b) => a.domain - b.domain || a.affix.localeCompare(b.affix) || a.keyEn.localeCompare(b.keyEn));

// Orbes básicos y sus variantes en `TieredCurrency`.
const enCurrency = game.table("English", "CurrencyItems");
const esCurrency = game.table("Spanish", "CurrencyItems");
const tieredCurrencyRows = game.table("English", "TieredCurrency");

const currencyByEnName = new Map<string, { baseIdx: number; enDesc: string; esDesc: string }>();
enCurrency.forEach((row, idx) => {
  const bIdx = row.BaseItemType as number;
  const name = plainGameText(String(enBases[bIdx]?.Name ?? ""));
  if (name) {
    currencyByEnName.set(name, {
      baseIdx: bIdx,
      enDesc: plainGameText(String(row.Description ?? "")),
      esDesc: plainGameText(String(esCurrency[idx]?.Description ?? "")),
    });
  }
});

function buildVariantsFor(baseEnName: string): InspectorCurrencyTierVariant[] {
  const baseHit = currencyByEnName.get(baseEnName);
  if (!baseHit) throw new Error(`Falta la moneda base «${baseEnName}» en CurrencyItems.`);
  const out: InspectorCurrencyTierVariant[] = [
    {
      id: "base",
      en: plainGameText(String(enBases[baseHit.baseIdx]!.Name)),
      es: plainGameText(String(esBases[baseHit.baseIdx]!.Name)),
      minModLevel: 1,
    },
  ];
  // Encadenar Tier 2 (`LowerTierBaseItemType === baseIdx`) y Tier 3.
  const tier2 = tieredCurrencyRows.find((r) => r.LowerTierBaseItemType === baseHit.baseIdx);
  if (tier2) {
    const b2 = tier2.BaseItemType as number;
    out.push({
      id: "greater",
      en: plainGameText(String(enBases[b2]!.Name)),
      es: plainGameText(String(esBases[b2]!.Name)),
      minModLevel: Number(tier2.MinimumModLevel),
    });
    const tier3 = tieredCurrencyRows.find((r) => r.LowerTierBaseItemType === b2);
    if (tier3) {
      const b3 = tier3.BaseItemType as number;
      out.push({
        id: "perfect",
        en: plainGameText(String(enBases[b3]!.Name)),
        es: plainGameText(String(esBases[b3]!.Name)),
        minModLevel: Number(tier3.MinimumModLevel),
      });
    }
  }
  return out;
}

const BASIC_SPECS: Array<[InspectorBasicCurrency["id"], string]> = [
  ["transmutation", "Orb of Transmutation"],
  ["augmentation", "Orb of Augmentation"],
  ["regal", "Regal Orb"],
  ["alchemy", "Orb of Alchemy"],
  ["exalted", "Exalted Orb"],
  ["chaos", "Chaos Orb"],
  ["annulment", "Orb of Annulment"],
  ["divine", "Divine Orb"],
  ["fracturing", "Fracturing Orb"],
  ["vaal", "Vaal Orb"],
];

const currenciesOut: InspectorBasicCurrency[] = BASIC_SPECS.map(([id, enName]) => {
  const hit = currencyByEnName.get(enName);
  if (!hit) throw new Error(`Moneda no encontrada: ${enName}`);
  return {
    id,
    en: plainGameText(String(enBases[hit.baseIdx]!.Name)),
    es: plainGameText(String(esBases[hit.baseIdx]!.Name)),
    descEn: hit.enDesc,
    descEs: hit.esDesc,
    variants: buildVariantsFor(enName),
  };
});

// Esencias y aleaciones.
const essRows = game.table("English", "Essences");
const essCats = game.table("English", "EssenceTargetItemCategories");
const enEssMods = game.table("English", "EssenceMods");
const esEssMods = game.table("Spanish", "EssenceMods");

const essencesOut: InspectorEssenceEntry[] = [];
essRows.forEach((ess, essIdx) => {
  const bIdx = ess.BaseItemType as number;
  const enName = plainGameText(String(enBases[bIdx]?.Name ?? ""));
  const esName = plainGameText(String(esBases[bIdx]?.Name ?? ""));
  if (!enName || UNFINISHED.test(enName)) return;

  const isAlloy = /\bAlloy$/i.test(enName);
  const tierNum = Number(ess.Tier ?? 0);
  const isPerfect = Boolean(ess.Perfect);
  const kind: InspectorEssenceEntry["kind"] = isAlloy
    ? "alloy"
    : isPerfect
      ? "perfect"
      : tierNum >= 2
        ? "corrupted"
        : /^Lesser /i.test(enName)
          ? "lesser"
          : /^Greater /i.test(enName)
            ? "greater"
            : tierNum === 1
              ? "special"
              : "normal";

  const outcomes: InspectorEssenceOutcome[] = [];
  enEssMods.forEach((em, emIdx) => {
    if (em.Essence !== essIdx) return;
    const cat = essCats[em.TargetItemCategory as number];
    if (!cat) return;
    const targetClasses = (cat.ItemClasses as number[])
      .map((cIdx) => String(enClasses[cIdx]?.Id ?? ""))
      .filter((cid) => cid in classesOut);
    if (targetClasses.length === 0) return;

    const directMod = typeof em.Mod === "number" ? enMods[em.Mod] : null;
    const displayMod = typeof em.DisplayMod === "number" ? enMods[em.DisplayMod] : null;
    const outcomeMods = (em.OutcomeMods as number[]).map((mIdx) => enMods[mIdx]).filter((m): m is GameRow => Boolean(m));

    const textEn = plainGameText(String(em.Text ?? ""));
    const textEs = plainGameText(String(esEssMods[emIdx]?.Text ?? ""));
    const modForText = directMod ?? displayMod ?? outcomeMods[0] ?? null;
    const enLine = textEn || (modForText ? translateModRow(modForText, "English") : null);
    const esLine = textEs || (modForText ? translateModRow(modForText, "Spanish") : null);
    if (!enLine || !esLine) return;

    const gens = new Set(
      (directMod ? [directMod] : outcomeMods.length > 0 ? outcomeMods : displayMod ? [displayMod] : [])
        .map((m) => Number(m.GenerationType))
        .filter((g) => g === PREFIX || g === SUFFIX),
    );
    const affix: CraftAffixKind | "both" =
      gens.size === 1 ? ([...gens][0] === PREFIX ? "prefix" : "suffix") : "both";
    const refMods = directMod ? [directMod] : outcomeMods;
    const families = [
      ...new Set(
        refMods.flatMap((m) => (m.Families as number[]).map((f) => String(modFamilies[f]?.Id ?? "")).filter(Boolean)),
      ),
    ];
    const outTags = [
      ...new Set(
        refMods.flatMap((m) => [
          ...(m.ImplicitTags as number[]).map((t) => String(tags[t]?.Id ?? "")),
          ...(m.Tags as number[]).map((t) => String(tags[t]?.Id ?? "")),
        ]).filter(Boolean),
      ),
    ];
    const ilvl = refMods.length > 0 ? Math.min(...refMods.map((m) => Number(m.Level ?? 1))) : 1;

    outcomes.push({
      classes: targetClasses,
      affix,
      ilvl,
      en: enLine,
      es: esLine,
      families,
      tags: outTags,
    });
  });

  if (outcomes.length === 0) return;
  essencesOut.push({
    id: String(enBases[bIdx]?.Id ?? enName),
    en: enName,
    es: esName,
    kind,
    replacesRareMod: tierNum >= 1 || isPerfect || isAlloy,
    outcomes,
  });
});

// Huesos abisales (`AbyssBenchTicketTypes`).
const bonesOut: InspectorBoneEntry[] = game.table("English", "AbyssBenchTicketTypes").flatMap((row) => {
  const bIdx = row.BaseItemType as number;
  const enName = plainGameText(String(enBases[bIdx]?.Name ?? ""));
  const esName = plainGameText(String(esBases[bIdx]?.Name ?? ""));
  if (!enName || UNFINISHED.test(enName)) return [];
  const targetClasses = (row.UsableOnItemClasses as number[])
    .map((cIdx) => String(enClasses[cIdx]?.Id ?? ""))
    .filter((cid) => cid in classesOut);
  if (targetClasses.length === 0) return [];
  const maxLvl = Number(row.MaximumItemLevel ?? 0);
  const tagName = typeof row.Tag === "number" ? String(tags[row.Tag]?.Id ?? "") : "";
  const abyssLord: AbyssLordKind | null =
    tagName === "breach_desecration" ? "breach" : null;
  return [{
    id: String(enBases[bIdx]?.Id ?? enName),
    en: enName,
    es: esName,
    classes: targetClasses,
    maxItemLevel: maxLvl > 0 ? maxLvl : null,
    minModLevel: Number(row.MinimumModLevel ?? 0),
    abyssLord,
  }];
});

// Augurios de crafteo (`Omens`), con sus nombres y descripciones exactos del juego.
const OMEN_SPECS: Array<{ en: string } & Omit<InspectorOmenEntry, "id" | "en" | "es" | "descEn" | "descEs">> = [
  { en: "Omen of Sinistral Exaltation", appliesTo: ["exalted"], addAffix: "prefix" },
  { en: "Omen of Dextral Exaltation", appliesTo: ["exalted"], addAffix: "suffix" },
  { en: "Omen of Greater Exaltation", appliesTo: ["exalted"], doubleCount: true },
  { en: "Omen of Homogenising Exaltation", appliesTo: ["exalted"], homogenise: true },
  { en: "Omen of Sinistral Coronation", appliesTo: ["regal"], addAffix: "prefix" },
  { en: "Omen of Dextral Coronation", appliesTo: ["regal"], addAffix: "suffix" },
  { en: "Omen of Homogenising Coronation", appliesTo: ["regal"], homogenise: true },
  { en: "Omen of Sinistral Alchemy", appliesTo: ["alchemy"], addAffix: "prefix" },
  { en: "Omen of Dextral Alchemy", appliesTo: ["alchemy"], addAffix: "suffix" },
  { en: "Omen of Whittling", appliesTo: ["chaos"], removeLowest: true },
  { en: "Omen of Sinistral Erasure", appliesTo: ["chaos"], removeAffix: "prefix" },
  { en: "Omen of Dextral Erasure", appliesTo: ["chaos"], removeAffix: "suffix" },
  { en: "Omen of Chaotic Rarity", appliesTo: ["chaos"], excludeModTag: "map_item_rarity" },
  { en: "Omen of Chaotic Quantity", appliesTo: ["chaos"], excludeModTag: "map_pack_size" },
  { en: "Omen of Chaotic Monsters", appliesTo: ["chaos"], excludeModTag: "map_monster_rarity" },
  { en: "Omen of Chaotic Effectiveness", appliesTo: ["chaos"], excludeModTag: "map_monster_potency" },
  { en: "Omen of Sinistral Annulment", appliesTo: ["annulment"], removeAffix: "prefix" },
  { en: "Omen of Dextral Annulment", appliesTo: ["annulment"], removeAffix: "suffix" },
  { en: "Omen of Greater Annulment", appliesTo: ["annulment"], doubleCount: true },
  { en: "Omen of Light", appliesTo: ["annulment"], removeDesecratedOnly: true },
  { en: "Omen of Sinistral Crystallisation", appliesTo: ["essence-rare"], removeAffix: "prefix" },
  { en: "Omen of Dextral Crystallisation", appliesTo: ["essence-rare"], removeAffix: "suffix" },
  { en: "Omen of Sinistral Necromancy", appliesTo: ["bone"], addAffix: "prefix" },
  { en: "Omen of Dextral Necromancy", appliesTo: ["bone"], addAffix: "suffix" },
  { en: "Omen of the Sovereign", appliesTo: ["bone"], abyssLord: "ulaman" },
  { en: "Omen of the Liege", appliesTo: ["bone"], abyssLord: "amanamu" },
  { en: "Omen of the Blackblooded", appliesTo: ["bone"], abyssLord: "kurgal" },
  { en: "Omen of Putrefaction", appliesTo: ["bone"], putrefaction: true },
  { en: "Omen of the Blessed", appliesTo: ["divine"] },
  { en: "Omen of Sanctification", appliesTo: ["divine"] },
  { en: "Omen of Corruption", appliesTo: ["vaal"] },
];

const omensOut: InspectorOmenEntry[] = OMEN_SPECS.flatMap((spec) => {
  const hit = currencyByEnName.get(spec.en);
  if (!hit) return [];
  const { en: enName, ...rest } = spec;
  return [{
    id: enName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    en: plainGameText(String(enBases[hit.baseIdx]!.Name)),
    es: plainGameText(String(esBases[hit.baseIdx]!.Name)),
    descEn: hit.enDesc,
    descEs: hit.esDesc,
    ...rest,
  }];
});

// Nombres bilingües de bases crafteables, engarzables (runas, ídolos, núcleos de alma) y habilidades otorgadas.
const enToEsNames: Record<string, string> = {};
const esToEnNames: Record<string, string> = {};
const SOCKETABLE_CLASS_IDS = new Set(["SoulCore", "Active Skill Gem", "Support Skill Gem"]);

enBases.forEach((row, idx) => {
  const clsId = String(enClasses[row.ItemClass as number]?.Id ?? "");
  const idStr = String(row.Id ?? "");
  const isSocketable =
    SOCKETABLE_CLASS_IDS.has(clsId) ||
    idStr.startsWith("Metadata/Items/SoulCores/") ||
    idStr.startsWith("Metadata/Items/Runes/");
  if (!CRAFT_CLASS_BY_ID.has(clsId) && !isSocketable) return;
  const enName = plainGameText(String(row.Name ?? "")).trim();
  const esName = plainGameText(String(esBases[idx]?.Name ?? "")).trim();
  if (!enName || !esName || UNFINISHED.test(enName) || UNFINISHED.test(idStr)) return;
  const enLow = enName.toLowerCase();
  const esLow = esName.toLowerCase();
  if (!(enLow in enToEsNames)) enToEsNames[enLow] = esName;
  if (!(esLow in esToEnNames)) esToEnNames[esLow] = enName;
});

const gemsEnPath = join(ROOT, "server/data/gems.en.json");
const gemsEsPath = join(ROOT, "server/data/gems.es.json");
if (existsSync(gemsEnPath) && existsSync(gemsEsPath)) {
  const gEn = JSON.parse(readFileSync(gemsEnPath, "utf8")) as {
    skills: Array<{ slug: string; name: string }>;
    supports: Array<{ slug: string; name: string }>;
  };
  const gEs = JSON.parse(readFileSync(gemsEsPath, "utf8")) as {
    skills: Array<{ slug: string; name: string }>;
    supports: Array<{ slug: string; name: string }>;
  };
  const esBySlug = new Map([...gEs.skills, ...gEs.supports].map((g) => [g.slug, g.name]));
  for (const g of [...gEn.skills, ...gEn.supports]) {
    const esName = esBySlug.get(g.slug);
    if (!esName || !g.name) continue;
    const enLow = g.name.trim().toLowerCase();
    const esLow = esName.trim().toLowerCase();
    if (!(enLow in enToEsNames)) enToEsNames[enLow] = esName.trim();
    if (!(esLow in esToEnNames)) esToEnNames[esLow] = g.name.trim();
  }
}

const catalog: CraftingInspectorCatalog = {
  source: `${game.source}: tablas Mods, ModFamily, BaseItemTypes, ItemClasses, Tags, CurrencyItems, TieredCurrency, Essences, EssenceMods, AbyssBenchTicketTypes y ${DESCRIPTIONS}`,
  patch,
  generatedAt: new Date().toISOString(),
  classes: classesOut,
  classLabels,
  tagGroups,
  bases: basesMap,
  mods: modsOut,
  currencies: currenciesOut,
  essences: essencesOut,
  bones: bonesOut,
  omens: omensOut,
  itemNames: {
    enToEs: enToEsNames,
    esToEn: esToEnNames,
  },
};

writeFileSync(OUT, `${JSON.stringify(catalog)}\n`);
const bytes = readFileSync(OUT).byteLength;
console.log(
  `[crafting-inspector] ${patch}: ${Object.keys(classesOut).length} clases, ${Object.keys(basesMap).length} nombres de base, ` +
    `${tagGroups.length} grupos de etiquetas, ${modsOut.length} familias de mods, ${currenciesOut.length} orbes, ` +
    `${essencesOut.length} esencias/aleaciones, ${bonesOut.length} huesos, ${omensOut.length} augurios → ${(bytes / 1024).toFixed(1)} KB`,
);
