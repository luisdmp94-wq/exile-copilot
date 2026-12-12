/**
 * Avance de los objetos únicos nuevos de la 1.0, leído de poe2db (8-12-2026).
 *
 * La web no tiene datos de objetos únicos. Hasta que el parche salga, poe2db
 * guarda en una página los que Grinding Gear Games ha enseñado en el anuncio
 * (nombre, base, tipo, requisitos y modificadores):
 *
 *      https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques
 *
 * Este script la lee y escribe `server/data/uniquesPreview.json`. El Mentor
 * la usa para «¿qué únicos nuevos hay?» y «¿qué hace Abyssus?»
 * (`server/mentor/oneZeroPreview.ts`).
 *
 * Límites, que el Mentor dice al enseñarlos:
 *  - Solo hay inglés: poe2db no los tiene en español y no se traducen a mano.
 *  - Son las cifras del objeto que se enseñó: pueden cambiar con el parche.
 *
 * Uso:  npm run data:unicos:avance
 *       npm run data:unicos:avance -- --input pagina.html   (una copia ya bajada)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE_URL = "https://poe2db.tw/us/Conquerors_of_Wraeclast_uniques";
const OUTPUT = fileURLToPath(new URL("../server/data/uniquesPreview.json", import.meta.url));
// Con «Mozilla/5.0» a secas poe2db contesta 403.
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface PreviewUnique {
  slug: string;
  name: string;
  /** La base del objeto («Goliath Greathelm»). */
  base: string;
  /** El tipo, como lo escribe la página («Helmet», «Two Hand Sword»). */
  itemClass: string;
  /** «Level 58, 82 Str», o null si no pide nada. */
  requires: string | null;
  /** Habilidades que da el objeto. */
  grants: string[];
  /** Daño, armadura, velocidad… de la base. */
  properties: string[];
  implicits: string[];
  mods: string[];
}

const args = process.argv.slice(2);
const inputAt = args.indexOf("--input");

async function page(): Promise<string> {
  if (inputAt >= 0) return readFileSync(args[inputAt + 1], "utf8");
  const response = await fetch(SOURCE_URL, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`poe2db contesta ${response.status} en ${SOURCE_URL}`);
  return response.text();
}

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    // «[RallyAura|Rallies]» → «Rallies»; «[Wayfarer]» → «Wayfarer».
    .replace(/\[[^\]|]*\|([^\]]*)\]/g, "$1")
    .replace(/\[([^\]]*)\]/g, "$1")
    // «(140—180)» → «(140-180)».
    .replace(/—/g, "-")
    .replace(/\s+/g, " ")
    .trim();

const slugOf = (name: string) => encodeURIComponent(name.replace(/['’]/g, "").replace(/ /g, "_"));

/**
 * Cada ficha empieza de una de dos formas: la del anuncio (nombre en el enlace)
 * o la de poe2db (nombre en un `<span class="uniqueName">`, como «Molten Tenet»).
 * Los enlaces de la lista lateral no llevan ninguna de las dos.
 */
const CARD_HEAD =
  /<div class="UniqueItem"><a class="UniqueItem"[^>]*>([^<]+)<\/a>|<a class="UniqueItem"[^>]*><span class="uniqueName">([^<]+)<\/span>/g;

export function parseUniquePreview(html: string): PreviewUnique[] {
  const heads = [...html.matchAll(CARD_HEAD)];
  const out: PreviewUnique[] = [];
  for (const [index, head] of heads.entries()) {
    const chunk = html.slice(head.index, heads[index + 1]?.index ?? html.length);
    const name = head[1] ?? head[2];
    const base = /<span class="uniqueTypeLine">([^<]*)<\/span>/.exec(chunk)?.[1];
    if (!name || !base) continue;
    // En la ficha de poe2db el tipo va suelto, sin clase: «</a></div><div>Belts</div>».
    const looseClass = /<\/a><\/div><div>([^<]+)<\/div>/.exec(chunk)?.[1];
    const unique: PreviewUnique = {
      slug: slugOf(text(name)),
      name: text(name),
      base: text(base),
      itemClass: looseClass ? text(looseClass).replace(/^Belts$/, "Belt") : "",
      requires: null,
      grants: [],
      properties: [],
      implicits: [],
      mods: [],
    };
    for (const match of chunk.matchAll(/<div class="(property|requirements|implicitMod|explicitMod)">(.*?)<\/div>/gs)) {
      const kind = match[1]!;
      const line = text(match[2]!);
      if (!line) continue;
      // poe2db trae alguna línea a medio escribir («+239 to [Accuracy», «Damag]»)
      // o de uso interno («play … effects on strikes»): mejor no enseñarla (12-12-2026).
      if (/[[\]]|^play .* effects\b|\bhidden\b|^local /.test(line)) continue;
      const granted = /^Grants Skill: (?:Level \d+ )?(.+)$/.exec(line)?.[1];
      if (granted) unique.grants.push(granted);
      else if (kind === "requirements") unique.requires = line.replace(/^Requires:\s*/, "");
      else if (kind === "property" && !line.includes(":") && unique.itemClass === "") unique.itemClass = line.replace(/^Belts$/, "Belt");
      else if (kind === "property") unique.properties.push(line);
      else if (kind === "implicitMod") unique.implicits.push(line);
      else unique.mods.push(line);
    }
    if (unique.itemClass && unique.mods.length > 0 && !out.some((other) => other.slug === unique.slug)) out.push(unique);
  }
  return out;
}

async function main() {
  const uniques = parseUniquePreview(await page());
  if (uniques.length < 10) throw new Error(`Solo ${uniques.length} únicos leídos: la página ha cambiado de forma. No se escribe nada.`);
  const data = {
    source: "poe2db, avance de la 1.0 (los objetos únicos que Grinding Gear Games ha enseñado antes del parche)",
    sourceUrl: SOURCE_URL,
    patch: "1.0",
    fetchedAt: new Date().toISOString().slice(0, 10),
    uniques,
  };
  writeFileSync(OUTPUT, `${JSON.stringify(data, null, 1)}\n`, "utf8");
  console.log(`${uniques.length} únicos del avance de la 1.0`);
  for (const unique of uniques) console.log(`  ${unique.name} (${unique.base}, ${unique.itemClass}): ${unique.mods.length} modificadores`);
  console.log(`escrito ${OUTPUT}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
