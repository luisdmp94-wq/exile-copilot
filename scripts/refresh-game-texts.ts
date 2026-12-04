/**
 * Textos del propio juego que cita el Mentor: qué hace cada moneda básica, las
 * definiciones de palabras clave (armadura, evasión, frascos, resistencias…) y
 * la tabla de cuánto oro cuesta devolver una pasiva a cada nivel.
 *
 * Fuente (desde el 3-12-2026): los archivos del juego, en español y en inglés,
 * leídos con `scripts/lib/gameFiles.ts`. No se interpreta nada: se copia el
 * texto tal cual, sin las marcas de palabra clave. Antes salía de poe2db; ese
 * script sigue en `refresh-game-texts.poe2db.ts` (`npm run data:texts:poe2db`)
 * por si el día de un parche el esquema de tablas aún no está al día.
 *
 * Uso: npm run data:texts                     → escribe server/data/gameTexts.json
 *      npm run data:texts -- --patch 0.5.5.10 → con una versión concreta
 * Repetirlo el día de un parche (docs/DIA-DE-LA-1.0.md): si una moneda o una
 * palabra clave deja de existir, el script falla y lo dice.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compareEntries, describeChanges, readPrevious } from "./lib/dataDiff";
import { exportGame, plainGameText, resolvePatch, rowBy, type GameLang } from "./lib/gameFiles";

/** Monedas básicas que se encuentra un novato en la campaña: clave de la web → identificador del juego. */
const CURRENCIES: Record<string, string> = {
  Scroll_of_Wisdom: "Metadata/Items/Currency/CurrencyIdentification",
  Orb_of_Transmutation: "Metadata/Items/Currency/CurrencyUpgradeToMagic",
  Orb_of_Augmentation: "Metadata/Items/Currency/CurrencyAddModToMagic",
  Regal_Orb: "Metadata/Items/Currency/CurrencyUpgradeMagicToRare",
  Orb_of_Alchemy: "Metadata/Items/Currency/CurrencyUpgradeToRare",
  Exalted_Orb: "Metadata/Items/Currency/CurrencyAddModToRare",
  Chaos_Orb: "Metadata/Items/Currency/CurrencyRerollRare",
  Vaal_Orb: "Metadata/Items/Currency/CurrencyCorrupt",
  Divine_Orb: "Metadata/Items/Currency/CurrencyModValues",
  Orb_of_Annulment: "Metadata/Items/Currency/CurrencyRemoveMod",
  Orb_of_Chance: "Metadata/Items/Currency/CurrencyUpgradeRandomly",
  Artificers_Orb: "Metadata/Items/Currency/CurrencyAddEquipmentSocket",
  Armourers_Scrap: "Metadata/Items/Currency/CurrencyArmourQuality",
  Blacksmiths_Whetstone: "Metadata/Items/Currency/CurrencyWeaponQuality",
  Arcanists_Etcher: "Metadata/Items/Currency/CurrencyMagicQuality",
  Gemcutters_Prism: "Metadata/Items/Currency/CurrencyGemQuality",
  Glassblowers_Bauble: "Metadata/Items/Currency/CurrencyFlaskQuality",
  Gold: "Metadata/Items/Currency/GoldCoin",
};

/** Palabras clave del juego (su identificador en la tabla `KeywordPopups`). */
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
  // 4-12-2026: «¿qué arco busco?» con una build de veneno y «me quedo sin maná».
  "Poison",
  "LowMana",
  "Efficiency",
] as const;

interface CurrencyText {
  name: string;
  /** Lo que hace, con las palabras del juego. */
  effect: string;
  /** Cómo se usa (la letra cursiva de la ficha). */
  use: string;
}

const LANGS: Array<[GameLang, "es" | "en"]> = [
  ["Spanish", "es"],
  ["English", "en"],
];

const game = exportGame(await resolvePatch(), [
  { name: "BaseItemTypes", columns: ["Id", "Name"] },
  { name: "CurrencyItems", columns: ["BaseItemType", "Directions", "Description"] },
  { name: "KeywordPopups", columns: ["Id", "Term", "Definition"] },
  { name: "GoldRespecPrices", columns: ["Level", "Cost"] },
  { name: "GameConstants", columns: ["Id", "Value", "Divisor"] },
]);
console.log(`${game.source}\n`);

const currencies: Record<string, { source: string; es: CurrencyText; en: CurrencyText }> = {};
for (const [slug, id] of Object.entries(CURRENCIES)) {
  const text = {} as { es: CurrencyText; en: CurrencyText };
  for (const [lang, key] of LANGS) {
    const base = rowBy(game.table(lang, "BaseItemTypes"), "Id", id, `Moneda ${slug}`);
    const row = game.table(lang, "CurrencyItems").find((entry) => entry.BaseItemType === base._index);
    if (!row) throw new Error(`Moneda ${slug}: «${id}» ya no está entre las monedas del juego.`);
    const name = plainGameText(String(base.Name));
    const effect = plainGameText(String(row.Description ?? ""));
    const use = plainGameText(String(row.Directions ?? ""));
    if (!name || (!effect && !use)) throw new Error(`Moneda ${slug}: ficha vacía en ${lang}.`);
    text[key] = { name, effect, use };
  }
  currencies[slug] = { source: id, ...text };
  console.log(`moneda  ${text.es.name} / ${text.en.name}`);
}

const keywords: Record<string, { es: { title: string; text: string }; en: { title: string; text: string } }> = {};
for (const id of KEYWORDS) {
  const entry = {} as { es: { title: string; text: string }; en: { title: string; text: string } };
  for (const [lang, key] of LANGS) {
    const row = rowBy(game.table(lang, "KeywordPopups"), "Id", id, "Palabra clave");
    const title = plainGameText(String(row.Term));
    const text = plainGameText(String(row.Definition));
    if (!title || text.length < 10) throw new Error(`Palabra clave ${id}: definición vacía en ${lang}.`);
    entry[key] = { title, text };
  }
  keywords[id] = entry;
  console.log(`palabra ${id}: ${entry.es.text.slice(0, 60)}…`);
}

/**
 * Cuánto oro cuesta devolver una pasiva, por nivel del personaje (tabla
 * `GoldRespecPrices`), y por cuánto se multiplica para un punto de ascendencia
 * (constante `AscendancyRespecCost`).
 */
const respecRows = game.table("English", "GoldRespecPrices");
if (respecRows.length < 90) throw new Error(`La tabla del oro por devolver pasivas trae ${respecRows.length} niveles (se esperaban 90 o más).`);
respecRows.forEach((row, index) => {
  if (row.Level !== index + 1 || !Number.isInteger(row.Cost) || (row.Cost as number) <= 0) {
    throw new Error(`La tabla del oro por devolver pasivas está desordenada en la fila ${index + 1}.`);
  }
});
const ascendancy = rowBy(game.table("English", "GameConstants"), "Id", "AscendancyRespecCost", "Constante del juego");
const ascendancyTimes = (ascendancy.Value as number) / ((ascendancy.Divisor as number) || 1);
if (!(ascendancyTimes > 0)) throw new Error("La constante AscendancyRespecCost no trae un número válido.");
const goldRespec = {
  source: `${game.source}: tabla GoldRespecPrices y constante AscendancyRespecCost`,
  byLevel: respecRows.map((row) => row.Cost as number),
  ascendancyTimes,
};
console.log(`devolver pasivas: ${goldRespec.byLevel.length} niveles (nivel 1 = ${goldRespec.byLevel[0]} de oro), ascendencia ×${ascendancyTimes}`);

const target = fileURLToPath(new URL("../server/data/gameTexts.json", import.meta.url));
type Stored = { currencies?: Record<string, unknown>; keywords?: Record<string, unknown>; goldRespec?: { byLevel?: unknown; ascendancyTimes?: unknown } };
const previous = readPrevious<Stored>(target);
const flatten = (data: Stored | null): Map<string, string> => {
  const entries = new Map<string, string>();
  for (const [key, value] of Object.entries(data?.currencies ?? {})) {
    const { es, en } = value as { es: CurrencyText; en: CurrencyText };
    entries.set(`moneda ${key}`, JSON.stringify({ es, en }));
  }
  for (const [key, value] of Object.entries(data?.keywords ?? {})) entries.set(`palabra ${key}`, JSON.stringify(value));
  if (data?.goldRespec) entries.set("oro por devolver pasivas", JSON.stringify([data.goldRespec.byLevel, data.goldRespec.ascendancyTimes]));
  return entries;
};

const out = {
  source: game.source,
  patch: game.patch,
  fetchedAt: new Date().toISOString().slice(0, 10),
  currencies,
  keywords,
  goldRespec,
};
writeFileSync(target, `${JSON.stringify(out, null, 2)}\n`);
console.log(`\nEscrito ${target}: ${Object.keys(currencies).length} monedas, ${Object.keys(keywords).length} palabras clave.`);
if (previous) for (const line of describeChanges("textos del juego", compareEntries(flatten(previous), flatten(out)))) console.log(line);
