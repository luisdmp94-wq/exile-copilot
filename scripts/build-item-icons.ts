/**
 * Los iconos del juego que la web enseña junto al nombre de una moneda, una
 * runa, una esencia… (8-12-2026, pedido por Luis: «si los demás lo hacen, ¿por
 * qué nosotros no?»).
 *
 * La web NO guarda ni reparte ninguna imagen. Guarda la dirección de cada
 * icono en el servidor de imágenes de Grinding Gear Games (`web.poecdn.com`),
 * la misma que usan la web oficial de comercio y poe.ninja, y el navegador la
 * pide allí.
 *
 * De dónde sale cada cosa:
 *  - la dirección del icono: poe.ninja, de sus listas de intercambio (campo
 *    `image` de cada objeto). Solo las listas documentadas que ya usa la web
 *    para los precios (`server/services/poeninja.ts`);
 *  - el nombre en español: la tabla `BaseItemTypes` del propio juego, en los
 *    dos idiomas (`scripts/lib/gameFiles.ts`). Si el juego no trae el nombre,
 *    se queda solo el inglés: no se traduce nada a mano.
 *
 * Las gemas, los únicos y el equipo no salen en esas listas (8-12-2026, segunda
 * vuelta). De ellos se guarda la ruta del dibujo dentro del juego
 * (`ItemVisualIdentity.DDSFile`, de los archivos del juego) y el navegador lo
 * pide a `image.ggpk.exposed`, el servicio de la comunidad que RePoE recomienda
 * a quien hace herramientas (repoe-fork.github.io, «try ggpk-exposed»). Tampoco
 * aquí se guarda ninguna imagen.
 *  - gemas: solo las que la web ya conoce (`server/data/gems.en.json`);
 *  - únicos: la tabla `UniqueStashLayout` (nombre en `Words`, en los dos idiomas);
 *  - equipo: las bases que la web ya traduce (`server/data/pob/item-translations.json`).
 *
 * Uso: npm run data:icons                       → escribe server/data/itemIcons.json
 *      npm run data:icons -- --league Standard  → otra liga de poe.ninja
 *      npm run data:icons -- --patch 0.5.5.10   → una versión concreta del juego
 * Repetirlo el día de un parche (docs/DIA-DE-LA-1.0.md): la dirección de un
 * icono cambia si GGG cambia el dibujo. Un icono que ya no carga se esconde
 * solo en la web (`src/components/GameIconText.tsx`).
 *
 * Proceso OFFLINE: nunca se ejecuta al servir la web.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { GAME_ART_HOST, GAME_ART_PATH, GAME_IMAGE_HOST, GAME_IMAGE_PATH, type GameArtKind } from "../shared/gameIcons.js";
import { exportGame, resolvePatch } from "./lib/gameFiles";

const OUTPUT = fileURLToPath(new URL("../server/data/itemIcons.json", import.meta.url));
const OVERVIEW_URL = "https://poe.ninja/poe2/api/economy/exchange/current/overview";
const USER_AGENT = process.env.POE_NINJA_USER_AGENT ?? "exile-copilot/0.1.0 (data script)";

/** Las listas de intercambio de poe.ninja de las que se toman iconos. */
const TYPES = [
  "Currency",
  "Fragments",
  "Runes",
  "Essences",
  "UncutGems",
  "LineageSupportGems",
  "SoulCores",
  "Idols",
  "Ritual",
  "Expedition",
  "Delirium",
  "Breach",
  "Abyss",
] as const;

/** Con menos que esto algo ha fallado (poe.ninja caído, liga vacía): no se pisa el archivo. */
const MINIMUM = 150;

interface NinjaItem {
  name?: unknown;
  image?: unknown;
}

export interface ItemIcon {
  /** Nombre en inglés, como lo da poe.ninja. */
  en: string;
  /** Nombre del juego en español, o null si el juego no lo trae. */
  es: string | null;
  /** Ruta de la imagen dentro del servidor de imágenes de GGG. */
  image: string;
  /** La lista de poe.ninja de la que sale. */
  kind: string;
}

function leagueFromArgs(): string {
  const flag = process.argv.indexOf("--league");
  return (flag >= 0 ? process.argv[flag + 1] : undefined) ?? "Standard";
}

/** «Uncut Skill Gem (Level 19)» → «Uncut Skill Gem»: el icono es el mismo en todos los niveles. */
const withoutLevel = (name: string): string => name.replace(/ \(Level \d+\)$/, "");

async function overview(league: string, type: string): Promise<NinjaItem[]> {
  const url = `${OVERVIEW_URL}?league=${encodeURIComponent(league)}&type=${encodeURIComponent(type)}`;
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
  if (!response.ok) throw new Error(`poe.ninja contestó ${response.status} en ${url}`);
  const payload = (await response.json()) as { items?: unknown; core?: { items?: unknown } };
  const own = Array.isArray(payload.items) ? payload.items : [];
  const core = Array.isArray(payload.core?.items) ? payload.core.items : [];
  return [...own, ...core] as NinjaItem[];
}

const league = leagueFromArgs();
const patch = await resolvePatch();
const game = exportGame(patch, [
  { name: "BaseItemTypes", columns: ["Id", "Name", "ItemVisualIdentity"] },
  { name: "ItemVisualIdentity", columns: ["Id", "DDSFile"] },
  { name: "UniqueStashLayout", columns: ["WordsKey", "ItemVisualIdentityKey"] },
  { name: "Words", columns: ["Text", "Text2"] },
]);
const english = game.table("English", "BaseItemTypes");
const spanish = game.table("Spanish", "BaseItemTypes");

/** Nombre en inglés → nombre en español del juego (el primero que lo tenga). */
const spanishOf = new Map<string, string>();
english.forEach((row, index) => {
  const en = typeof row.Name === "string" ? row.Name.trim() : "";
  const esName = spanish[index]?.Name;
  const es = typeof esName === "string" ? esName.trim() : "";
  if (en && es && !spanishOf.has(en)) spanishOf.set(en, es);
});

/*
 * Desde la 1.0 (12-12-2026) poe.ninja da sus propias imágenes
 * (`https://assets.poe.ninja/…webp`), no la ruta en el servidor de GGG. La web
 * no enlaza imágenes de poe.ninja: lo que ya tenía icono conserva su ruta de GGG
 * (sigue sirviendo), y lo nuevo saca su dibujo de los archivos del juego (abajo,
 * con las gemas y los únicos). La lista de poe.ninja de cada objeto se guarda
 * aparte (`exchange`): es la que usa Mercado para buscar su precio.
 */
const previous = new Map<string, ItemIcon>();
try {
  const old = JSON.parse(readFileSync(OUTPUT, "utf8")) as { icons?: ItemIcon[] };
  for (const icon of old.icons ?? []) if (GAME_IMAGE_PATH.test(icon.image)) previous.set(icon.en, icon);
} catch {
  // Sin archivo anterior, solo vale lo que dé poe.ninja.
}
// Lo de antes se queda: en una liga recién empezada poe.ninja aún no lista todo.
const icons = new Map<string, ItemIcon>(previous);
const exchange = new Map<string, string>([...previous.values()].map((icon) => [icon.en, icon.kind]));
const seen = new Set<string>();
const withoutIcon: string[] = [];
for (const type of TYPES) {
  const items = await overview(league, type);
  for (const item of items) {
    if (typeof item.name !== "string") continue;
    const en = withoutLevel(item.name.trim());
    if (!en || seen.has(en)) continue;
    seen.add(en);
    exchange.set(en, type);
    const image = typeof item.image === "string" ? item.image : "";
    if (GAME_IMAGE_PATH.test(image)) icons.set(en, { en, es: spanishOf.get(en) ?? null, image, kind: type });
    else if (previous.has(en)) icons.set(en, { ...previous.get(en)!, es: spanishOf.get(en) ?? previous.get(en)!.es, kind: type });
    else withoutIcon.push(en);
  }
  console.log(`[icons] ${type}: ${items.length} objetos`);
}

const list = [...icons.values()].sort((a, b) => a.en.localeCompare(b.en, "en"));
if (list.length < MINIMUM) {
  throw new Error(`Solo ${list.length} iconos (mínimo ${MINIMUM}). ¿La liga «${league}» tiene datos en poe.ninja? No se escribe nada.`);
}

// ---------------------------------------------------------------------------
// Gemas, únicos y equipo: la ruta del dibujo dentro del juego
// ---------------------------------------------------------------------------

export interface ItemArt {
  en: string;
  es: string | null;
  /** Ruta del dibujo en los archivos del juego («Art/2DItems/….dds»). */
  path: string;
  kind: GameArtKind;
}

const DATA = (name: string): string => fileURLToPath(new URL(`../server/data/${name}`, import.meta.url));
const readJson = <T>(name: string): T => JSON.parse(readFileSync(DATA(name), "utf8")) as T;

const gemFile = readJson<{ skills: Array<{ name: string }>; supports: Array<{ name: string }> }>("gems.en.json");
const knownGems = new Set([...gemFile.skills, ...gemFile.supports].map((gem) => gem.name));
const knownBases = new Set(Object.values(readJson<{ bases: Record<string, string> }>("pob/item-translations.json").bases));

const visuals = game.table("English", "ItemVisualIdentity");
const artOf = (visual: unknown): string | null => {
  const path = typeof visual === "number" ? visuals[visual]?.DDSFile : undefined;
  // «BlankGem» es el hueco que el juego pone a una gema sin dibujo propio: no ayuda a reconocerla.
  return typeof path === "string" && GAME_ART_PATH.test(path) && !path.endsWith("/BlankGem.dds") ? path : null;
};

const art = new Map<string, ItemArt>();
const addArt = (en: string, es: string | null, path: string | null, kind: GameArtKind): void => {
  if (!en || path === null || icons.has(en) || art.has(en)) return;
  art.set(en, { en, es, path, kind });
};

english.forEach((row, index) => {
  const en = typeof row.Name === "string" ? row.Name.trim() : "";
  const kind: GameArtKind | null = exchange.has(en)
    ? "exchange"
    : knownGems.has(en)
      ? "gem"
      : knownBases.has(en)
        ? "base"
        : null;
  if (kind === null) return;
  const esName = spanish[index]?.Name;
  addArt(en, typeof esName === "string" && esName.trim() ? esName.trim() : null, artOf(row.ItemVisualIdentity), kind);
});

const wordsEn = game.table("English", "Words");
const wordsEs = game.table("Spanish", "Words");
for (const row of game.table("English", "UniqueStashLayout")) {
  const word = typeof row.WordsKey === "number" ? row.WordsKey : -1;
  // `Text2` es el nombre que se enseña; `Text` es siempre el inglés, también en
  // la tabla en español. Hasta el 8-12 se leía `Text` en las dos y ningún único
  // tenía nombre en español: «Abrazo de avaricia» se quedaba sin su dibujo.
  const shown = (row: Record<string, unknown> | undefined, column: string): string =>
    typeof row?.[column] === "string" ? (row[column] as string).trim() : "";
  const en = shown(wordsEn[word], "Text2") || shown(wordsEn[word], "Text");
  const es = shown(wordsEs[word], "Text2");
  addArt(en, es || null, artOf(row.ItemVisualIdentityKey), "unique");
}

// Lo nuevo de poe.ninja sin icono de GGG: su dibujo en los archivos del juego.
const rowByEnglish = new Map<string, Record<string, unknown>>();
english.forEach((row, index) => {
  const en = typeof row.Name === "string" ? row.Name.trim() : "";
  if (en && !rowByEnglish.has(en)) rowByEnglish.set(en, { ...row, es: spanish[index]?.Name });
});
const stillWithout: string[] = [];
for (const en of withoutIcon) {
  const row = rowByEnglish.get(en);
  const path = row ? artOf(row.ItemVisualIdentity) : null;
  if (path === null) stillWithout.push(en);
  else addArt(en, typeof row?.es === "string" && row.es.trim() ? row.es.trim() : null, path, "exchange");
}
if (stillWithout.length > 0) console.log(`[icons] sin dibujo: ${stillWithout.join(", ")}`);

const artList = [...art.values()].sort((a, b) => a.en.localeCompare(b.en, "en"));
const countOf = (kind: GameArtKind): number => artList.filter((entry) => entry.kind === kind).length;
if (countOf("gem") < 300 || countOf("unique") < 200) {
  throw new Error(`Solo ${countOf("gem")} gemas y ${countOf("unique")} únicos con dibujo: algo ha cambiado en las tablas del juego. No se escribe nada.`);
}

const output = {
  source: `poe.ninja (listas de intercambio, liga ${league}) para la dirección de cada icono; ${game.source} para el nombre en español`,
  sourceUrl: OVERVIEW_URL,
  imageHost: GAME_IMAGE_HOST,
  artSource: `${game.source}: tablas BaseItemTypes, ItemVisualIdentity, UniqueStashLayout y Words`,
  artHost: GAME_ART_HOST,
  patch,
  fetchedAt: new Date().toISOString().slice(0, 10),
  icons: list,
  art: artList,
  /** Nombre inglés → lista de intercambio de poe.ninja donde tiene precio (Mercado). */
  exchange: Object.fromEntries([...exchange.entries()].sort(([a], [b]) => a.localeCompare(b, "en"))),
};
writeFileSync(OUTPUT, `${JSON.stringify(output, null, 2)}\n`);

const withoutSpanish = list.filter((icon) => icon.es === null);
console.log(`[icons] ${list.length} iconos escritos en server/data/itemIcons.json`);
console.log(`[icons] ${withoutSpanish.length} sin nombre en español: ${withoutSpanish.slice(0, 12).map((icon) => icon.en).join(", ")}`);
console.log(
  `[icons] dibujos del juego: ${countOf("gem")} gemas, ${countOf("unique")} únicos, ${countOf("base")} bases de equipo, ${countOf("exchange")} de intercambio`,
);
const missingGems = [...knownGems].filter((name) => !art.has(name) && !icons.has(name));
if (missingGems.length > 0) console.log(`[icons] ${missingGems.length} gemas de la web sin dibujo: ${missingGems.slice(0, 12).join(", ")}`);
console.log(`[icons] ${seen.size} objetos en poe.ninja; ${withoutIcon.length} sin icono de GGG (van con el dibujo del juego si lo tiene)`);
