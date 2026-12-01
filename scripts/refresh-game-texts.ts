/**
 * Textos del propio juego que cita el Mentor (plan de lanzamiento, paso 3,
 * 30-11-2026): qué hace cada moneda básica y las definiciones de palabras
 * clave (armadura, evasión, frascos, resistencias…). Desde el 1-12-2026,
 * también la tabla de cuánto oro cuesta devolver una pasiva a cada nivel.
 *
 * Fuente: poe2db.tw/sp y poe2db.tw/us, que publican los textos del cliente en
 * español y en inglés. No se interpreta nada: se copia el texto tal cual.
 *
 * Uso: npm run data:texts   → escribe server/data/gameTexts.json
 * Repetirlo el día de un parche (docs/DIA-DE-LA-1.0.md): si una moneda o una
 * palabra clave deja de existir, el script falla y lo dice.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = "https://poe2db.tw";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; exile-copilot-data)" };

/** Monedas básicas que se encuentra un novato en la campaña (nombre de la página en poe2db). */
const CURRENCIES = [
  "Scroll_of_Wisdom",
  "Orb_of_Transmutation",
  "Orb_of_Augmentation",
  "Regal_Orb",
  "Orb_of_Alchemy",
  "Exalted_Orb",
  "Chaos_Orb",
  "Vaal_Orb",
  "Divine_Orb",
  "Orb_of_Annulment",
  "Orb_of_Chance",
  "Artificers_Orb",
  "Armourers_Scrap",
  "Blacksmiths_Whetstone",
  "Arcanists_Etcher",
  "Gemcutters_Prism",
  "Glassblowers_Bauble",
  "Gold",
] as const;

/** Palabras clave del juego (id de poe2db). */
const KEYWORDS = [
  "Armour",
  "Evasion",
  "EnergyShield",
  "Resistances",
  "MaximumResistances",
  "Flask",
  "Checkpoint",
  "Wells",
  "ItemRarity",
  "Quality",
  "Rune",
  "Charm",
  "Block",
  "AscendancyPoints",
  "WeaponSetPassiveSkillPoints",
  "Waystone",
] as const;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#039": "'", nbsp: " " };
const decode = (text: string) => text.replace(/&(#?\w+);/g, (whole, name: string) => ENTITIES[name] ?? whole);
const plain = (fragment: string) =>
  decode(fragment.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""))
    .replace(/\s+/g, " ")
    .replace(/\s+([:,.%])/g, "$1")
    .trim();

async function get(url: string, attempt = 1): Promise<string> {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) {
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      return get(url, attempt + 1);
    }
    throw new Error(`${response.status} al leer ${url}`);
  }
  return response.text();
}

interface CurrencyText {
  name: string;
  /** Lo que hace, con las palabras del juego. */
  effect: string;
  /** Cómo se usa (la letra cursiva de la ficha), sin la línea de la pila. */
  use: string;
}

function parseCurrency(page: string, url: string): CurrencyText {
  const popup = /<div class="newItemPopup CurrencyPopup[\s\S]*?<div class="itemboximage">/.exec(page)?.[0];
  if (!popup) throw new Error(`Sin ficha de moneda en ${url}`);
  const name = /<span class="lc">([\s\S]*?)<\/span>/.exec(popup)?.[1];
  const effects = [...popup.matchAll(/<div class="explicitMod">([\s\S]*?)<\/div>/g)].map((match) => plain(match[1]!));
  const italic = /<div class="default fst-italic">([\s\S]*?)<\/div>/.exec(popup)?.[1] ?? "";
  const use = italic
    .split(/\r?\n|<br\s*\/?>/)
    .map(plain)
    .filter((line) => line.length > 0 && !/^shift/i.test(line))
    .join(" ");
  if (!name || (effects.length === 0 && use.length === 0)) throw new Error(`Ficha vacía en ${url}`);
  return { name: plain(name), effect: effects.join(" "), use };
}

function parseKeyword(fragment: string, url: string): { title: string; text: string } {
  const title = /<h5 class="card-header">([\s\S]*?)<\/h5>/.exec(fragment)?.[1];
  const body = /<div class="keyword-body">([\s\S]*?)<\/div><\/div>/.exec(fragment)?.[1];
  if (!title || !body) throw new Error(`Sin definición en ${url}`);
  const text = plain(body);
  if (text.length < 10) throw new Error(`Definición vacía en ${url}`);
  return { title: plain(title), text };
}

const currencies: Record<string, { source: string; es: CurrencyText; en: CurrencyText }> = {};
for (const slug of CURRENCIES) {
  const es = parseCurrency(await get(`${BASE}/sp/${slug}`), `${BASE}/sp/${slug}`);
  const en = parseCurrency(await get(`${BASE}/us/${slug}`), `${BASE}/us/${slug}`);
  currencies[slug] = { source: `${BASE}/sp/${slug}`, es, en };
  console.log(`moneda  ${es.name} / ${en.name}`);
}

const keywords: Record<string, { es: { title: string; text: string }; en: { title: string; text: string } }> = {};
for (const id of KEYWORDS) {
  const query = `hover?s=${encodeURIComponent(`Data\\KeywordPopups/${id}`)}`;
  const es = parseKeyword(await get(`${BASE}/sp/${query}`), `${BASE}/sp/${query}`);
  const en = parseKeyword(await get(`${BASE}/us/${query}`), `${BASE}/us/${query}`);
  keywords[id] = { es, en };
  console.log(`palabra ${id}: ${es.text.slice(0, 60)}…`);
}

/**
 * Cuánto oro cuesta devolver una pasiva, por nivel del personaje: la tabla
 * «Gold Respec» de la ficha del oro (datos del cliente que publica poe2db).
 * Encima de la tabla pone por cuánto se multiplica para la ascendencia.
 */
function parseGoldRespec(page: string, url: string): { source: string; byLevel: number[]; ascendancyTimes: number } {
  const pane = /<div id="GoldRespec"[\s\S]*?<\/table>/.exec(page)?.[0];
  if (!pane) throw new Error(`Sin tabla «Gold Respec» en ${url}`);
  const rows = [...pane.matchAll(/<tr><td>(\d+)<\/td><td>(\d+)<\/td><\/tr>/g)].map((match) => [Number(match[1]), Number(match[2])] as const);
  const ascendancy = /Ascendancy:\s*Gold\*(\d+(?:\.\d+)?)/.exec(pane)?.[1];
  if (rows.length < 90 || !ascendancy) throw new Error(`Tabla «Gold Respec» incompleta en ${url}`);
  rows.forEach(([level], index) => {
    if (level !== index + 1) throw new Error(`Tabla «Gold Respec» desordenada en ${url} (fila ${index + 1})`);
  });
  return { source: url, byLevel: rows.map(([, gold]) => gold), ascendancyTimes: Number(ascendancy) };
}

const goldRespec = parseGoldRespec(await get(`${BASE}/us/Gold`), `${BASE}/us/Gold`);
console.log(`devolver pasivas: ${goldRespec.byLevel.length} niveles (nivel 1 = ${goldRespec.byLevel[0]} de oro)`);

const out = {
  source: `${BASE}/sp/ y ${BASE}/us/ (textos del cliente del juego)`,
  fetchedAt: new Date().toISOString().slice(0, 10),
  currencies,
  keywords,
  goldRespec,
};
const target = fileURLToPath(new URL("../server/data/gameTexts.json", import.meta.url));
writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`);
console.log(`\nEscrito ${target}: ${Object.keys(currencies).length} monedas, ${Object.keys(keywords).length} palabras clave.`);
