/**
 * Genera el árbol de pasivas que dibuja la web y con el que el consejero
 * elige los próximos notables:
 *
 *   server/data/passives/tree.json        nodos, posiciones, conexiones,
 *                                         nombres y textos en inglés y español
 *   src/assets/arbol/skills.webp          iconos oficiales (encendidos)
 *   src/assets/arbol/skills-disabled.webp iconos oficiales (apagados)
 *   src/assets/arbol/frame.webp           marcos oficiales de los nodos
 *
 * Uso (proceso OFFLINE: nunca se ejecuta al servir la web):
 *
 *   npm run data:tree                      commit fijado abajo
 *   npm run data:tree -- --latest          el último commit publicado por GGG
 *   npm run data:tree -- --commit <sha>    un commit concreto
 *   npm run data:tree -- --input data.json usa un data.json ya descargado
 *   npm run data:tree -- --label 1.0       la versión que enseña la web, si el
 *                                          mensaje del commit de GGG no la dice
 *   npm run data:tree -- --patch 1.0.0.2   la versión del juego de la que sale
 *                                          el español (por defecto, la última)
 *
 * Fuentes:
 *  - Árbol, posiciones, iconos y marcos: grindinggear/poe2-skilltree-export
 *    (los datos son de Grinding Gear Games; el repositorio no declara licencia).
 *    Ese export solo trae inglés.
 *  - Nombres y textos en español: los archivos del propio juego (ver
 *    `scripts/lib/gameFiles.ts`). El nombre sale de la tabla `PassiveSkills`
 *    (cada nodo del export lleva el mismo `id`) y los efectos se escriben con
 *    las frases de `passive_skill_stat_descriptions.csd`. Sale el español de
 *    TODOS los nodos, también los pequeños. Hasta el 3-12-2026 se leían tres
 *    páginas de poe2db y los pequeños se traducían por parecido; ese script
 *    sigue como `npm run data:tree:poe2db`.
 *
 * Cada línea en español se casa con su línea del export: el script escribe la
 * misma frase en inglés con los archivos del juego y busca cuál es. Si el
 * árbol de GGG y el juego no son de la misma versión, un nodo puede no casar:
 * se queda en inglés y el resumen lo cuenta.
 *
 * Cuando GGG publique el árbol de la 1.0: `npm run data:tree -- --latest`,
 * revisar el resumen que imprime y pasar `npx vitest run tests/unit/passiveTree*`.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { compareEntries, describeChanges, readPrevious } from "./lib/dataDiff.js";
import { exportGame, plainGameText, resolvePatch, type GameRow } from "./lib/gameFiles.js";
import { StatDescriptionLibrary, type StatValue } from "./lib/statDescriptions.js";

const PASSIVE_DESCRIPTIONS = "Data/StatDescriptions/passive_skill_stat_descriptions.csd";

const REPOSITORY = "grindinggear/poe2-skilltree-export";
/** Commit fijado: árbol 0.5 publicado por GGG (el mismo que usan las rutas de pasivas). */
const PINNED_COMMIT = "bd87e6512c92b868542eddfb1ba4ea8b6dc2da36";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; exile-copilot-data)" };

const OUT_TREE = fileURLToPath(new URL("../server/data/passives/tree.json", import.meta.url));
const OUT_ASSETS = fileURLToPath(new URL("../src/assets/arbol/", import.meta.url));

interface ExportNode {
  id?: string;
  skill?: number;
  name?: string;
  icon?: string;
  stats?: string[];
  group?: number;
  orbit?: number;
  orbitIndex?: number;
  x?: number;
  y?: number;
  out?: string[];
  in?: string[];
  isNotable?: boolean;
  isKeystone?: boolean;
  isMastery?: boolean;
  isJewelSocket?: boolean;
  isGenericAttribute?: boolean;
  isBlighted?: boolean;
  isFree?: boolean;
  isMultipleChoiceOption?: boolean;
  multipleChoiceParent?: number;
  ascendancyId?: string;
  classStartIndex?: number[];
  unlockConstraint?: unknown;
  grantedPassivePoints?: number;
}
interface ExportGroup {
  x: number;
  y: number;
}
interface TreeExport {
  classes: Array<{
    name: string;
    overridePairs?: Record<string, number> | unknown[];
    ascendancies?: Array<{ id: string; name: string; overridePairs?: Record<string, number> | unknown[] }>;
  }>;
  skillOverrides?: Record<string, { id?: string; name?: string; icon?: string; stats?: string[] }>;
  groups: Record<string, ExportGroup>;
  nodes: Record<string, ExportNode>;
}
interface SpriteSheet {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  meta: { image: string; size: { w: number; h: number } };
}

/** Radio de cada órbita en unidades del árbol, medido sobre el export (0.5). */
const ORBIT_RADII = [0, 82, 162, 335, 493, 662, 846, 251, 1080, 1322];

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

function fail(message: string): never {
  console.error(`\n[build-passive-tree] ERROR: ${message}\n`);
  process.exit(1);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) fail(`${url} devolvió HTTP ${response.status}.`);
  return response.text();
}

async function fetchBytes(url: string): Promise<Buffer> {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) fail(`${url} devolvió HTTP ${response.status}.`);
  return Buffer.from(await response.arrayBuffer());
}

async function resolveCommit(): Promise<{ sha: string; message: string; date: string }> {
  const wanted = process.argv.includes("--latest") ? "HEAD" : (arg("--commit") ?? PINNED_COMMIT);
  const body = JSON.parse(await fetchText(`https://api.github.com/repos/${REPOSITORY}/commits/${wanted}`)) as {
    sha: string;
    commit: { message: string; committer: { date: string } };
  };
  return { sha: body.sha, message: body.commit.message.split("\n")[0].trim(), date: body.commit.committer.date };
}

// ---------------------------------------------------------------------------
// Textos
// ---------------------------------------------------------------------------

/** «[Hit|Hits] against you» → «Hits against you»; «[Chaos]» → «Chaos». */
export function cleanStat(stat: string): string {
  return stat.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, "$2").replace(/\s+/g, " ").trim();
}

/** Para casar una línea del export con la misma línea escrita por el script: sin mayúsculas ni espacios de más. */
const lineKey = (line: string): string => line.toLowerCase().replace(/\s+/g, " ").trim();

/** ¿Este trozo sigue la frase del anterior? El juego parte las frases largas en dos renglones. */
const continues = (piece: string): boolean => /^\p{Ll}/u.test(piece);

/**
 * Los renglones españoles de un efecto, en una sola línea. El juego usa el
 * salto de renglón para dos cosas: separar las frases de una clave (van con
 * « · », como hasta ahora) y partir una frase larga (va seguida). Cada idioma
 * parte por donde quiere, así que se miran los dos.
 */
export function joinSpanishPieces(enPieces: string[], esPieces: string[]): string {
  if (esPieces.length <= 1) return esPieces.join("");
  if (enPieces.length === 1) return esPieces.join(" ");
  const sameCut = enPieces.length === esPieces.length;
  return esPieces.reduce((text, piece, index) => {
    if (index === 0) return piece;
    const wrapped = continues(piece) || (sameCut && continues(enPieces[index]!));
    return `${text}${wrapped ? " " : " · "}${piece}`;
  });
}

interface SpanishNode {
  name: string | null;
  /** El nombre inglés que le da el juego: si el export lo llama de otra forma, el español no vale. */
  nameEn: string;
  /** Línea en inglés (ver `lineKey`) → la misma línea en español. */
  lines: Map<string, string>;
}

/**
 * El español de cada pasiva del juego, por su `Id` (el `id` de cada nodo del
 * export de GGG). Los efectos se escriben en los dos idiomas con las frases
 * del juego: la línea en inglés es la llave para encontrar la española.
 */
async function spanishPassives(): Promise<{
  byId: Map<string, SpanishNode>;
  byEnglishName: Map<string, string>;
  patch: string;
  source: string;
}> {
  const patch = await resolvePatch();
  // Cada archivo de frases hereda de otros con `include`: se piden hasta tenerlos todos.
  const needed = new Set([PASSIVE_DESCRIPTIONS]);
  for (let round = 0; round < 6; round += 1) {
    const files = exportGame(patch, [], [...needed]);
    const before = needed.size;
    for (const path of [...needed]) for (const include of StatDescriptionLibrary.includesOf(files.file(path))) needed.add(include);
    if (needed.size === before) break;
  }
  const game = exportGame(
    patch,
    [
      { name: "Stats", columns: ["Id"] },
      { name: "PassiveSkills", columns: ["Id", "Name", "Stats", ...[1, 2, 3, 4, 5, 6, 7].map((n) => `Stat${n}Value`)] },
    ],
    [...needed],
  );
  const stats = game.table("English", "Stats");
  const english = game.table("English", "PassiveSkills");
  const spanish = game.table("Spanish", "PassiveSkills");
  const translator = new StatDescriptionLibrary((path) => game.file(path)).translator(PASSIVE_DESCRIPTIONS);
  // «Los hechizos de tormenta y planta :» viene así del juego: los dos puntos van pegados.
  const sublines = (text: string) =>
    text
      .split(/\\n|\r?\n/)
      .map((piece) => plainGameText(piece).replace(/\s+:$/, ":"))
      .filter(Boolean);

  const byId = new Map<string, SpanishNode>();
  /** Nombre inglés → cuántas pasivas del juego llevan cada nombre español. */
  const namesByEnglish = new Map<string, Map<string, number>>();
  english.forEach((row: GameRow, index) => {
    const values = new Map<string, StatValue>();
    ((row.Stats as number[] | undefined) ?? []).forEach((stat, position) => {
      const id = String(stats[stat]?.Id ?? "");
      const value = row[`Stat${position + 1}Value`];
      if (id && typeof value === "number") values.set(id, value);
    });
    const lines = new Map<string, string>();
    if (values.size > 0) {
      const en = translator.translate(values, "English");
      const es = new Map(translator.translate(values, "Spanish").lines.map((line) => [line.stats.join("|"), line.text]));
      for (const line of en.lines) {
        const other = es.get(line.stats.join("|"));
        if (other === undefined) continue;
        const enLines = sublines(line.text);
        const esLines = sublines(other);
        if (enLines.length === 0 || esLines.length === 0) continue;
        lines.set(lineKey(enLines.join(" ")), joinSpanishPieces(enLines, esLines));
      }
    }
    const name = plainGameText(String(spanish[index]?.Name ?? ""));
    const nameEn = plainGameText(String(row.Name ?? ""));
    byId.set(String(row.Id), { name: name || null, nameEn, lines });
    // Un nombre sin traducir (el juego repite el inglés) no enseña nada a otro nodo.
    if (name && nameEn && name !== nameEn) {
      const options = namesByEnglish.get(nameKey(nameEn)) ?? new Map<string, number>();
      options.set(name, (options.get(name) ?? 0) + 1);
      namesByEnglish.set(nameKey(nameEn), options);
    }
  });
  // Solo vale el nombre inglés que el juego traduce siempre igual: sin dudas, sin elegir.
  const byEnglishName = new Map<string, string>();
  for (const [key, options] of namesByEnglish) if (options.size === 1) byEnglishName.set(key, [...options.keys()][0]!);
  return { byId, byEnglishName, patch, source: game.source };
}

/** Para comparar el nombre de un nodo del export con el del juego: sin marcas, mayúsculas ni espacios de más. */
const nameKey = (name: string): string => plainGameText(name).toLowerCase();

/**
 * El nombre en español de un nodo del export, o null si el juego leído no lo
 * tiene. El `id` no basta: de una versión a otra GGG reutiliza ids con otro
 * nombre («accuracy6» era «Accuracy» en la 0.5 y es «Frenzy Charge Duration»
 * en la 1.0), y el español viejo sería de otro nodo. Si el juego no llama así
 * a ese id, vale el español de otra pasiva con el mismo nombre inglés, cuando
 * el juego lo traduce siempre igual. Nunca se inventa.
 */
function spanishName(
  exportName: string | undefined,
  fromGame: SpanishNode | undefined,
  byEnglishName: Map<string, string>,
): { name: string | null; how: "id" | "name" | "none" } {
  if (!exportName) return { name: null, how: "none" };
  const key = nameKey(exportName);
  if (fromGame?.name && nameKey(fromGame.nameEn) === key) return { name: fromGame.name, how: "id" };
  const other = byEnglishName.get(key);
  return other ? { name: other, how: "name" } : { name: null, how: "none" };
}

/**
 * Las líneas de un nodo del export, en español y en el mismo orden (los
 * renglones de cada una ya vienen unidos, ver `joinSpanishPieces`). `null` si
 * alguna línea no casa con las del juego.
 */
function spanishStats(exportStats: string[], node: SpanishNode | undefined): string[] | null {
  if (!node || exportStats.length === 0) return null;
  const result: string[] = [];
  for (const stat of exportStats) {
    const line = node.lines.get(lineKey(cleanStat(stat.replace(/\\n/g, " "))));
    if (line === undefined) return null;
    result.push(line);
  }
  return result;
}

const NUMBER = /\d+(?:[.,]\d+)?/g;

/** «20% increased Chaos Damage» → «#% increased Chaos Damage» y los números. */
function template(line: string): { text: string; numbers: string[] } {
  const numbers = line.match(NUMBER) ?? [];
  return { text: line.replace(NUMBER, "#"), numbers };
}

/**
 * Plantillas inglés → español sacadas de los nodos que casan (mismo nodo,
 * misma línea). Solo se aceptan si llevan los mismos números: así «#» se
 * rellena con seguridad. Es el respaldo para el nodo que no casa con el juego
 * (un árbol de GGG más nuevo o más viejo que la versión del juego leída).
 */
function learnTemplates(pairs: Array<{ en: string[]; es: string[] }>): Map<string, string> {
  const votes = new Map<string, Map<string, number>>();
  for (const { en, es } of pairs) {
    if (en.length !== es.length) continue;
    en.forEach((line, index) => {
      const source = template(line);
      const target = es[index];
      const targetNumbers = target.match(NUMBER) ?? [];
      if (source.numbers.join("|") !== targetNumbers.join("|")) return;
      const spanish = target.replace(NUMBER, "#");
      const options = votes.get(source.text) ?? new Map<string, number>();
      options.set(spanish, (options.get(spanish) ?? 0) + 1);
      votes.set(source.text, options);
    });
  }
  const chosen = new Map<string, string>();
  for (const [english, options] of votes) {
    const best = [...options.entries()].sort((a, b) => b[1] - a[1])[0];
    chosen.set(english, best[0]);
  }
  return chosen;
}

function translateLine(line: string, templates: Map<string, string>): string | null {
  const { text, numbers } = template(line);
  const spanish = templates.get(text);
  if (spanish === undefined) return null;
  let index = 0;
  return spanish.replace(/#/g, () => numbers[index++] ?? "#");
}

// ---------------------------------------------------------------------------
// Árbol
// ---------------------------------------------------------------------------

type Kind = "small" | "notable" | "keystone" | "jewel" | "start" | "attribute";

export interface TreeFileNode {
  id: string;
  kind: Kind;
  x: number;
  y: number;
  group: number;
  orbit: number;
  icon: string;
  nameEn: string;
  nameEs: string | null;
  statsEn: string[];
  statsEs: string[] | null;
  /** No se puede coger por camino normal (lo abre una ascendencia, un objeto…). */
  locked?: true;
  /** Opción de un nodo de elegir una entre varias (Implantes, Infusiones…). */
  choiceOf?: string;
  /** Clases que empiezan aquí. */
  classes?: string[];
}

export interface TreeFileOverride {
  nameEn: string;
  nameEs: string | null;
  statsEn: string[];
  statsEs: string[] | null;
  icon?: string;
}

function kindOf(node: ExportNode): Kind {
  if (node.classStartIndex) return "start";
  if (node.isKeystone) return "keystone";
  if (node.isNotable) return "notable";
  if (node.isJewelSocket) return "jewel";
  if (node.isGenericAttribute) return "attribute";
  return "small";
}

async function main(): Promise<void> {
  const input = arg("--input");
  const commit = input
    ? { sha: arg("--commit") ?? PINNED_COMMIT, message: "local", date: new Date().toISOString() }
    : await resolveCommit();
  console.log(`[build-passive-tree] árbol de ${REPOSITORY}@${commit.sha.slice(0, 8)} (${commit.message})`);

  const raw = `https://raw.githubusercontent.com/${REPOSITORY}/${commit.sha}`;
  const tree = JSON.parse(input ? readFileSync(input, "utf8") : await fetchText(`${raw}/data.json`)) as TreeExport;

  const { byId: spanish, byEnglishName, patch, source: spanishSource } = await spanishPassives();
  console.log(`[build-passive-tree] español del juego ${patch}: ${spanish.size} pasivas`);
  /** Nombres que no salen del `id` del nodo: por otra pasiva con el mismo nombre inglés, o ninguno. */
  const names = { byName: 0, renamed: [] as string[] };
  /** Nodos cuyo español no casa con el juego: nombre o alguna línea. */
  const unmatched: string[] = [];

  const nodes: Record<string, TreeFileNode> = {};
  // Los nodos de ascendencia no se dibujan, pero un código de PoB2 los trae:
  // así se distinguen de un nodo que de verdad no casa con este árbol.
  const ascendancyNodes = Object.entries(tree.nodes)
    .filter(([key, node]) => key !== "root" && node.ascendancyId)
    .map(([key]) => key);
  const usedGroups = new Set<number>();
  const pairs: Array<{ en: string[]; es: string[] }> = [];

  for (const [key, node] of Object.entries(tree.nodes)) {
    if (key === "root" || node.ascendancyId || node.isMastery) continue;
    if (node.x === undefined || node.y === undefined || node.group === undefined) continue;
    const kind = kindOf(node);
    const statsEn = (node.stats ?? []).map(cleanStat);
    const fromGame = spanish.get(node.id ?? "");
    const statsEs = spanishStats(node.stats ?? [], fromGame);
    if (statsEs) pairs.push({ en: statsEn, es: statsEs });
    else if (statsEn.length > 0) unmatched.push(node.name ?? key);
    const named = spanishName(node.name, fromGame, byEnglishName);
    if (named.how === "name") names.byName += 1;
    if (named.how !== "id" && fromGame?.nameEn && node.name) names.renamed.push(`${fromGame.nameEn} → ${plainGameText(node.name)}`);
    const es = { name: named.name, stats: statsEs ?? [] };
    const entry: TreeFileNode = {
      id: node.id ?? key,
      kind,
      x: Math.round(node.x),
      y: Math.round(node.y),
      group: node.group,
      orbit: node.orbit ?? 0,
      icon: node.icon ?? "",
      nameEn: node.name ?? "",
      // Un nodo sin nombre en el export (el arranque de una clase) tampoco lo lleva en español.
      nameEs: node.name ? es.name : null,
      statsEn,
      statsEs: es.stats.length > 0 ? es.stats : null,
    };
    if (node.unlockConstraint !== undefined || node.isBlighted) entry.locked = true;
    if (node.isMultipleChoiceOption && node.multipleChoiceParent !== undefined) {
      entry.choiceOf = String(node.multipleChoiceParent);
    }
    if (node.classStartIndex) {
      entry.classes = node.classStartIndex.map((index) => tree.classes[index]?.name).filter(Boolean);
    }
    nodes[key] = entry;
    usedGroups.add(node.group);
  }

  // Respaldo: el nodo que no casa con el juego se traduce con las frases de los que sí.
  const templates = learnTemplates(pairs);
  let lines = 0;
  let translated = 0;
  for (const entry of Object.values(nodes)) {
    if (entry.statsEs !== null || entry.statsEn.length === 0) continue;
    const spanishLines = entry.statsEn.map((line) => translateLine(line, templates));
    lines += spanishLines.length;
    translated += spanishLines.filter((line) => line !== null).length;
    if (spanishLines.every((line): line is string => line !== null)) entry.statsEs = spanishLines;
  }

  // Versiones de una clase o ascendencia: la Bruja ve «Daño de hechizos y de
  // esbirros» donde las demás ven «Daño de hechizos», por ejemplo.
  const overrides: Record<string, Record<string, TreeFileOverride>> = {};
  const addOverrides = (owner: string, pairsOf: TreeExport["classes"][number]["overridePairs"]) => {
    if (!pairsOf || Array.isArray(pairsOf)) return;
    for (const [nodeKey, overrideSkill] of Object.entries(pairsOf)) {
      const base = nodes[nodeKey];
      const source = tree.skillOverrides?.[String(overrideSkill)];
      if (!base || !source) continue;
      const statsEn = (source.stats ?? []).map(cleanStat);
      // La versión de una clase es otra pasiva del juego, con su propio `id`.
      const fromGame = spanish.get(source.id ?? "");
      const translatedLines = statsEn.map((line) => translateLine(line, templates));
      const statsEs =
        spanishStats(source.stats ?? [], fromGame) ??
        (translatedLines.every((line): line is string => line !== null) ? translatedLines : null);
      if (statsEs === null && statsEn.length > 0) unmatched.push(`${owner}: ${source.name ?? base.nameEn}`);
      (overrides[owner] ??= {})[nodeKey] = {
        nameEn: source.name ?? base.nameEn,
        nameEs:
          spanishName(source.name ?? base.nameEn, fromGame, byEnglishName).name ??
          (source.name === base.nameEn ? base.nameEs : null),
        statsEn,
        statsEs,
        ...(source.icon ? { icon: source.icon } : {}),
      };
    }
  };
  for (const characterClass of tree.classes) {
    addOverrides(characterClass.name, characterClass.overridePairs);
    for (const ascendancy of characterClass.ascendancies ?? []) addOverrides(ascendancy.name, ascendancy.overridePairs);
  }

  const edges: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const [key, node] of Object.entries(tree.nodes)) {
    if (!(key in nodes)) continue;
    for (const other of [...(node.out ?? []), ...(node.in ?? [])]) {
      if (!(other in nodes) || other === key) continue;
      const id = key < other ? `${key}-${other}` : `${other}-${key}`;
      if (seen.has(id)) continue;
      seen.add(id);
      edges.push(key < other ? [key, other] : [other, key]);
    }
  }

  const groups: Record<string, [number, number]> = {};
  for (const group of usedGroups) {
    const source = tree.groups[String(group)];
    if (source) groups[group] = [Math.round(source.x), Math.round(source.y)];
  }

  // Sprites oficiales: solo las piezas que usan los nodos del árbol principal.
  const sheets = {
    skills: JSON.parse(await fetchText(`${raw}/assets/skills.json`)) as SpriteSheet,
    disabled: JSON.parse(await fetchText(`${raw}/assets/skills-disabled.json`)) as SpriteSheet,
    frame: JSON.parse(await fetchText(`${raw}/assets/frame.json`)) as SpriteSheet,
  };
  const rect = (sheet: SpriteSheet, name: string): [number, number, number, number] | null => {
    const frame = sheet.frames[name]?.frame;
    return frame ? [frame.x, frame.y, frame.w, frame.h] : null;
  };
  const prefix: Record<Kind, string> = {
    small: "normal",
    attribute: "normal",
    jewel: "normal",
    start: "normal",
    notable: "notable",
    keystone: "keystone",
  };
  const icons: Record<string, { on: [number, number, number, number]; off: [number, number, number, number] }> = {};
  let missingIcons = 0;
  const iconUses = [
    ...Object.values(nodes).map((entry) => ({ kind: entry.kind, icon: entry.icon })),
    ...Object.values(overrides).flatMap((byNode) =>
      Object.entries(byNode).flatMap(([nodeKey, override]) =>
        override.icon ? [{ kind: nodes[nodeKey].kind, icon: override.icon }] : [],
      ),
    ),
  ];
  for (const entry of iconUses) {
    const key = `${prefix[entry.kind]}:${entry.icon}`;
    if (key in icons) continue;
    const on = rect(sheets.skills, `${prefix[entry.kind]}Active:${entry.icon}`);
    const off = rect(sheets.disabled, `${prefix[entry.kind]}Inactive:${entry.icon}`);
    if (on && off) icons[key] = { on, off };
    else missingIcons += 1;
  }
  // La versión de una clase con un icono que la hoja de GGG no trae se queda con el icono del nodo.
  for (const byNode of Object.values(overrides)) {
    for (const [nodeKey, override] of Object.entries(byNode)) {
      if (override.icon && !(`${prefix[nodes[nodeKey].kind]}:${override.icon}` in icons)) delete override.icon;
    }
  }
  const frames: Record<string, [number, number, number, number]> = {};
  for (const name of Object.keys(sheets.frame.frames)) {
    const short = name.replace(/^frame:/, "");
    if (/^(PSSkillFrame|NotableFrame|KeystoneFrame|JewelFrame)/.test(short)) {
      const value = rect(sheets.frame, name);
      if (value) frames[short] = value;
    }
  }

  const output = {
    version: 1,
    source: {
      repository: REPOSITORY,
      commit: commit.sha,
      // La web enseña esto como versión del árbol («árbol 0.5.5»).
      commitMessage: arg("--label") ?? commit.message,
      commitDate: commit.date,
      spanishFrom: spanishSource,
      spanishPatch: patch,
      generatedAt: new Date().toISOString().slice(0, 10),
      generatedBy: "scripts/build-passive-tree.ts",
    },
    orbitRadii: ORBIT_RADII,
    sheets: {
      skills: sheets.skills.meta.size,
      frame: sheets.frame.meta.size,
    },
    icons,
    frames,
    groups,
    nodes,
    edges,
    ascendancyNodes,
    overrides,
  };

  // Qué ha cambiado frente al árbol que había: el archivo es una sola línea y
  // el `git diff` no se lee. Se comparan nombre y efectos, no la posición.
  type SavedNode = { nameEn: string; nameEs: string | null; statsEn?: string[] | null; statsEs?: string[] | null };
  const previous = readPrevious<{ nodes?: Record<string, SavedNode> }>(OUT_TREE);
  if (previous?.nodes) {
    const text = (node: SavedNode) => JSON.stringify([node.nameEn, node.nameEs, node.statsEn ?? [], node.statsEs ?? []]);
    const table = (list: Record<string, SavedNode>) => new Map(Object.entries(list).map(([key, node]) => [key, text(node)]));
    const savedNodes: Record<string, SavedNode> = nodes;
    const changes = compareEntries(table(previous.nodes), table(savedNodes));
    const name = (key: string) => (savedNodes[key] ?? previous.nodes?.[key])?.nameEn ?? key;
    for (const line of describeChanges("nodos", changes, name)) console.log(`[build-passive-tree] ${line}`);
  }

  mkdirSync(dirname(OUT_TREE), { recursive: true });
  writeFileSync(OUT_TREE, JSON.stringify(output));
  mkdirSync(OUT_ASSETS, { recursive: true });
  for (const [file, name] of [
    ["skills.webp", "skills.webp"],
    ["skills-disabled.webp", "skills-disabled.webp"],
    ["frame.webp", "frame.webp"],
  ] as const) {
    writeFileSync(`${OUT_ASSETS}${name}`, await fetchBytes(`${raw}/assets/${file}`));
  }

  const all = Object.values(nodes);
  const notables = all.filter((node) => node.kind === "notable" || node.kind === "keystone");
  const withoutSpanish = notables.filter((node) => node.nameEs === null);
  console.log(`[build-passive-tree] ${all.length} nodos, ${edges.length} conexiones, ${Object.keys(groups).length} grupos`);
  console.log(`[build-passive-tree] notables y claves sin nombre en español: ${withoutSpanish.length} de ${notables.length}`);
  if (withoutSpanish.length > 0) {
    console.log(`  p. ej.: ${withoutSpanish.slice(0, 12).map((node) => node.nameEn).join(", ")}`);
  }
  const unnamed = all.filter((node) => node.nameEn && node.nameEs === null);
  console.log(`[build-passive-tree] nodos sin nombre en español (todos los tipos): ${unnamed.length} de ${all.filter((node) => node.nameEn).length}`);
  console.log(
    `[build-passive-tree] nodos que el juego ${patch} llama de otra forma con el mismo id: ${names.renamed.length}` +
      ` (no heredan el español viejo); nombres sacados de otra pasiva con el mismo nombre inglés: ${names.byName}`,
  );
  if (names.renamed.length > 0) console.log(`  p. ej.: ${names.renamed.slice(0, 8).join(", ")}`);
  const withoutStats = all.filter((node) => node.statsEn.length > 0 && node.statsEs === null);
  console.log(`[build-passive-tree] nodos con efectos y sin español: ${withoutStats.length} de ${all.filter((node) => node.statsEn.length > 0).length}`);
  console.log(`[build-passive-tree] nodos que no casan con el juego ${patch}: ${unmatched.length}; de sus ${lines} líneas, ${translated} salen por parecido con otros nodos`);
  if (unmatched.length > 0) console.log(`  p. ej.: ${[...new Set(unmatched)].slice(0, 12).join(", ")}`);
  console.log(`[build-passive-tree] iconos sin sprite: ${missingIcons}`);
  console.log(`[build-passive-tree] versiones de clase: ${Object.entries(overrides).map(([owner, byNode]) => `${owner} ${Object.keys(byNode).length}`).join(", ")}`);
  console.log(`[build-passive-tree] escrito ${OUT_TREE} (${Math.round(JSON.stringify(output).length / 1024)} KB)`);
}

void main();
