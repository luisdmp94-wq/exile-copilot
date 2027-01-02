/**
 * «¿Me pongo esta pieza?» (31-12-2026): Alt+A con el cursor sobre una pieza.
 *
 * Luis pidió llevar al overlay lo que hace una herramienta de otro jugador: medir
 * una pieza con Path of Building sin salir del juego. En noviembre se descartó
 * comparar piezas porque había que copiar antes cada una de las que llevas; ahora
 * el overlay tiene el personaje entero (`shared/overlayBuild.ts`) y no hace falta.
 *
 * Aquí está solo la cuenta y el texto, sin ventanas ni procesos: qué se le manda al
 * motor (`gearWorker.ts`) y qué dice el cartelito con lo que contesta. Los números
 * son de PoB2 para el personaje con esa pieza puesta: ninguno se inventa.
 */
import { parseItemText } from "../../shared/itemTextParser";
import type { Item } from "../../shared/domain";
import { englishBase, itemToEnglish, normaliseGameLine, spanishRareName, type ItemTranslations } from "../../shared/itemTranslation";
import { isSpanishItemText } from "../../shared/pobBuild";
import type { OverlayLink } from "../../shared/overlayLink";
import type { PobGearSlot, PobGearSummary, PobGearTried } from "../../src/pob/pobTypes";
import { isWaystoneItem, tipForWaystone } from "./waystoneCheck";

export interface TipLine {
  text: string;
  /** Sube o baja respecto a lo que lleva; neutro si solo informa. */
  tone: "sube" | "baja" | "neutro";
}

export interface Tip {
  tone: "mejor" | "peor" | "igual" | "aviso";
  title: string;
  /** Qué dos piezas se comparan. */
  subtitle: string | null;
  lines: TipLine[];
  hint: string | null;
}

const notice = (title: string, hint: string | null = null): Tip => ({ tone: "aviso", title, subtitle: null, lines: [], hint });

export const TIPS = {
  nothing: notice("No veo ninguna pieza", "Pon el cursor encima de una y pulsa la tecla otra vez."),
  noCharacter: notice("Aún no sé qué llevas puesto", "En el overlay, pulsa «Traer mi personaje». Si no lo ves, está en ⚙."),
  starting: notice("Arrancando Path of Building…", "Solo la primera vez: unos segundos."),
  measuring: notice("Midiendo la pieza…"),
  failed: notice("No he podido medirla", "Prueba otra vez. Si sigue igual, actualiza tu personaje en la web."),
} as const;

/** Una pieza lista para el motor, o el cartelito que dice por qué no se mide. */
export type ReadPiece = { item: Item; english: string; untranslated: number } | { tip: Tip };

/** Lo que PoB2 sabe cambiar en un personaje: equipo y joyas. Frascos, amuletos de carga, gemas y monedas, no. */
const MEASURED: ReadonlySet<Item["slot"]> = new Set(["weapon", "offhand", "helmet", "body", "gloves", "boots", "belt", "amulet", "ring1", "ring2"]);
/** Una joya no tiene hueco propio en la web («other»): se reconoce por su clase o por su base. */
const JEWEL_CLASS = /^(?:clase de objeto|item class)\s*:\s*(?:joyas?|jewels?)\s*$/im;
const JEWEL_BASE = /^(?:Time-Lost )?(?:Ruby|Emerald|Sapphire|Diamond)$/;
const isJewel = (text: string, item: Item, translations: ItemTranslations) =>
  item.slot === "other" && (JEWEL_CLASS.test(text) || JEWEL_BASE.test(englishBase(item, translations) ?? item.baseType));

/** Las tablas para pasar una pieza al inglés de PoB2. */
export interface PieceTables {
  translations: ItemTranslations;
  spanishGems: Record<string, string>;
  /** Pasivas notables que dan los amuletos ungidos: nombre en español (minúsculas) → inglés. */
  notables: Record<string, string>;
}

export const notablesOf = (recipes: Array<{ es: string; en: string }>): Record<string, string> =>
  Object.fromEntries(recipes.map(({ es, en }) => [es.toLocaleLowerCase("es"), en]));

/** «Asigna Baile de sombras» → «Allocates …»: el nombre es de una pasiva, no está en la tabla de modificadores. */
function allocatesToEnglish(text: string, notables: Record<string, string>): { text: string; found: number } {
  let found = 0;
  const lines = text.split("\n").map((line) => {
    const read = /^(\{\w+\})?Asigna\s+(.+)$/iu.exec(line);
    const english = read ? notables[normaliseGameLine(read[2]!).toLocaleLowerCase("es")] : undefined;
    if (!english) return line;
    found += 1;
    return `${read![1] ?? ""}Allocates ${english}`;
  });
  return { text: lines.join("\n"), found };
}

export function readPiece(text: string, { translations, spanishGems, notables }: PieceTables, linked?: OverlayLink | null): ReadPiece {
  const parsed = parseItemText(text);
  if (text.trim() === "" || !parsed.recognized) return { tip: TIPS.nothing };
  const { item } = parsed;
  if (isWaystoneItem(text, item)) return { tip: tipForWaystone(text, item, linked ?? null) };
  if (!MEASURED.has(item.slot) && !isJewel(text, item, translations)) return { tip: notice("Eso no lo sé medir", "Mido armas, armaduras, anillos, amuletos, cinturones, joyas y piedras guía.") };
  if (item.craftingState?.unidentified) return { tip: notice("Está sin identificar", "Identifícala y vuelve a pulsar la tecla.") };
  if (!isSpanishItemText(text)) return { item, english: text.trim(), untranslated: 0 };
  const english = itemToEnglish(item, translations, spanishGems);
  // Solo el nombre de una pieza mágica esconde la base entre los afijos: en una rara o única, si no es exacta es otra.
  const exact = item.rarity !== "rare" && item.rarity !== "unique" ? !english.unknownBase : item.baseType in translations.bases;
  if (!exact) return { tip: notice("No conozco esa base", "Puede ser de un parche más nuevo que el overlay.") };
  const allocates = allocatesToEnglish(english.text, notables);
  return { item, english: allocates.text, untranslated: english.untranslated - allocates.found };
}

// ---------------------------------------------------------------------------
// El cartelito
// ---------------------------------------------------------------------------

export interface TipContext {
  item: Item;
  untranslated: number;
  /** Con qué habilidad se mide el daño, en español; null si ninguna hace daño. */
  skill: string | null;
  /** El nivel del personaje que juega. */
  level: number | null;
  /** De qué día es el equipo que se tiene («AAAA-MM-DD»). */
  day: string | null;
  translations: ItemTranslations;
}

/** Menos de esto no se nota jugando: no decide nada. */
const MATTERS = 1;

const change = (from: number, to: number): number => (from > 0 ? (to / from - 1) * 100 : 0);
const whole = (value: number) => Math.round(value).toLocaleString("es-ES");
function percent(value: number): string {
  const size = Math.abs(value);
  const text = size < 10 ? (Math.round(size * 10) / 10).toString().replace(".", ",") : Math.round(size).toString();
  return text === "0" ? "igual" : `${value > 0 ? "+" : "−"}${text} %`;
}
const toneOf = (value: number, matters = MATTERS): TipLine["tone"] => (value >= matters ? "sube" : value <= -matters ? "baja" : "neutro");

/** El golpe más fuerte que se aguanta del tipo que peor se lleva. El caos se queda fuera: casi nadie lo cubre y lo taparía todo. */
const worstHit = (summary: PobGearSummary) =>
  Math.min(summary.maxHit.physical, summary.maxHit.fire, summary.maxHit.cold, summary.maxHit.lightning);

const RESISTS = [
  ["fire", "Fuego"],
  ["cold", "Hielo"],
  ["lightning", "Rayo"],
  ["chaos", "Caos"],
] as const;
const ATTRIBUTES = [
  ["str", "fuerza"],
  ["dex", "destreza"],
  ["int", "inteligencia"],
] as const;

interface Measured {
  slot: PobGearSlot;
  damage: number;
  toughness: number;
}

function measure(main: PobGearSummary, slot: PobGearSlot): Measured {
  return { slot, damage: change(main.dps, slot.after.dps), toughness: change(main.ehp, slot.after.ehp) };
}

const isRing = (slot: string) => slot.startsWith("Ring");

/** El nombre de la pieza que lleva, como lo escribe el juego en español. */
export function wornName(worn: NonNullable<PobGearSlot["worn"]>, translations: ItemTranslations): string {
  const find = (table: Record<string, string>, english: string) =>
    Object.entries(table).find(([, value]) => value.toLowerCase() === english.toLowerCase())?.[0] ?? null;
  return spanishRareName(worn.name, translations) ?? find(translations.uniques, worn.name) ?? find(translations.bases, worn.base) ?? worn.name;
}

function verdict({ damage, toughness }: Measured): { tone: Tip["tone"]; title: string } {
  const up = (value: number) => value >= MATTERS;
  const down = (value: number) => value <= -MATTERS;
  if (up(damage) && down(toughness)) return { tone: "igual", title: "⇄ Ganas daño, pierdes aguante" };
  if (down(damage) && up(toughness)) return { tone: "igual", title: "⇄ Ganas aguante, pierdes daño" };
  if (up(damage) || up(toughness)) return { tone: "mejor", title: "▲ Mejor que la tuya" };
  if (down(damage) || down(toughness)) return { tone: "peor", title: "▼ Peor que la tuya" };
  return { tone: "igual", title: "≈ Te da lo mismo" };
}

function linesOf(main: PobGearSummary, best: Measured, context: TipContext): TipLine[] {
  const { after } = best.slot;
  const lines: TipLine[] = [];
  const needs = context.item.requirements?.level;
  if (typeof needs === "number" && context.level !== null && needs > context.level) {
    lines.push({ text: `Pide nivel ${needs} y eres ${context.level}: aún no puedes ponértela.`, tone: "baja" });
  }
  const lacking = ATTRIBUTES.filter(([key]) => after.lacks[key] > 0 && after.lacks[key] > main.lacks[key]);
  if (lacking.length > 0) {
    lines.push({ text: `Te faltaría: ${lacking.map(([key, name]) => `${whole(after.lacks[key])} de ${name}`).join(", ")}.`, tone: "baja" });
  }
  if (main.dps > 0) lines.push({ text: `Daño: ${percent(best.damage)}`, tone: toneOf(best.damage) });
  lines.push({ text: `Aguante: ${percent(best.toughness)}`, tone: toneOf(best.toughness) });
  const hit = change(worstHit(main), worstHit(after));
  if (Math.abs(hit) >= MATTERS) {
    lines.push({ text: `Golpe que aguantas: ${whole(worstHit(main))} → ${whole(worstHit(after))}`, tone: toneOf(hit) });
  }
  if (main.life !== after.life) lines.push({ text: `Vida: ${whole(main.life)} → ${whole(after.life)}`, tone: after.life > main.life ? "sube" : "baja" });
  if (main.energyShield !== after.energyShield) {
    lines.push({ text: `Escudo: ${whole(main.energyShield)} → ${whole(after.energyShield)}`, tone: after.energyShield > main.energyShield ? "sube" : "baja" });
  }
  for (const [key, name] of RESISTS) {
    const [before, now] = [main.resists[key].value, after.resists[key].value];
    if (before !== now) {
      lines.push({ text: `${name}: ${before} → ${now} %`, tone: now > before ? "sube" : "baja" });
    } else if (before >= main.resists[key].max && now >= after.resists[key].max && main.resists[key].total - after.resists[key].total >= 15) {
      lines.push({
        text: `${name}: sigues al ${now} %, pero baja el colchón (${main.resists[key].total} → ${after.resists[key].total} %)`,
        tone: "neutro",
      });
    }
  }
  return lines;
}

/** Lo que dice el cartelito de una pieza ya medida. */
export function tipFor(tried: PobGearTried, context: TipContext): Tip {
  if (tried.unknown) return notice("No conozco esa base", "Puede ser de un parche más nuevo que el overlay.");
  const { main } = tried;
  const measured = tried.slots.map((slot) => measure(main, slot)).sort((a, b) => b.damage + b.toughness - (a.damage + a.toughness));
  const best = measured[0];
  if (!best) return notice("No cabe en tu personaje", "Con lo que llevas ahora no hay hueco para esta pieza.");

  const { worn } = best.slot;
  const nameOf = (slot: PobGearSlot) => (slot.worn ? `«${wornName(slot.worn, context.translations)}»` : "hueco vacío");
  const tooHighLevel = typeof context.item.requirements?.level === "number" && context.level !== null && context.item.requirements.level > context.level;
  const lackingAttrs = ATTRIBUTES.some(([key]) => best.slot.after.lacks[key] > 0 && best.slot.after.lacks[key] > main.lacks[key]);
  const initial = worn || (best.damage < MATTERS && best.toughness < MATTERS) ? verdict(best) : { tone: "mejor" as const, title: "▲ Ese hueco lo tienes vacío" };
  const { tone, title } =
    (tooHighLevel || lackingAttrs) && initial.tone === "mejor"
      ? { tone: "igual" as const, title: worn ? "⚠ Mejora, pero aún no puedes ponértela" : "⚠ Hueco vacío, pero aún no puedes ponértela" }
      : initial;
  const lines = linesOf(main, best, context);

  // El otro anillo: se dice corto, por si prefiere cambiar ese.
  const other = isRing(best.slot.slot) ? measured.find((entry) => entry !== best && isRing(entry.slot.slot)) : undefined;
  if (other) {
    const damage = main.dps > 0 ? `daño ${percent(other.damage)}, ` : "";
    lines.push({ text: `Si cambias ${nameOf(other.slot)}: ${damage}aguante ${percent(other.toughness)}`, tone: "neutro" });
  }
  if (worn && worn.runes > tried.runes) {
    lines.push({ text: `La tuya lleva ${worn.runes === 1 ? "una runa" : `${worn.runes} runas`}; esta, ${tried.runes === 0 ? "ninguna" : tried.runes}. Con runas subiría.`, tone: "neutro" });
  }
  const unread = context.untranslated + tried.unsupported.length;
  if (unread > 0) lines.push({ text: unread === 1 ? "Una de sus líneas no cuenta: Path of Building no la entiende." : `${unread} de sus líneas no cuentan: Path of Building no las entiende.`, tone: "neutro" });

  const day = context.day ? /^\d{4}-(\d{2})-(\d{2})$/.exec(context.day) : null;
  const from = [
    context.skill && main.dps > 0 ? `Daño de ${context.skill}` : null,
    day ? `tu equipo del ${Number(day[2])}-${Number(day[1])}` : null,
  ].filter(Boolean);
  return {
    tone,
    title,
    subtitle: worn ? `En vez de ${nameOf(best.slot)}` : null,
    lines,
    hint: from.length > 0 ? from.join(" · ").replace(/^./, (letter) => letter.toUpperCase()) : null,
  };
}

// ---------------------------------------------------------------------------
// La build que se le abre al motor
// ---------------------------------------------------------------------------

/** El XML con la habilidad a medir y la penalización de resistencias del acto en que está. */
export function xmlFor(xml: string, group: number, penalty: number | null): string {
  const main = xml.replace(/(<Build\b[^>]*\bmainSocketGroup=")\d+/, `$1${group}`);
  if (penalty === null) return main;
  if (/<Input\b[^>]*\bname="resistancePenalty"/.test(main)) {
    return main.replace(/<Input\b[^>]*\bname="resistancePenalty"[^>]*>/, (tag) => tag.replace(/(\bnumber=")-?\d+/, `$1${-penalty}`));
  }
  const input = `<Input name="resistancePenalty" number="${-penalty}"/>`;
  // Con varias configuraciones, la que PoB2 usa es la activa: en otra no haría nada.
  const active = /<Config\b[^>]*\bactiveConfigSet="([^"]+)"/.exec(main)?.[1];
  const sets = [...main.matchAll(/<ConfigSet\b([^>]*?)(?:\/>|>[\s\S]*?<\/ConfigSet>)/g)];
  const used = sets.length > 1 ? sets.find((set) => set[1]!.includes(`id="${active}"`)) : undefined;
  if (used) {
    const tag = used[0];
    const filled = tag.endsWith("</ConfigSet>")
      ? tag.replace(/<\/ConfigSet>$/, `${input}</ConfigSet>`)
      : tag.replace(/\s*\/>$/, `>${input}</ConfigSet>`);
    return main.slice(0, used.index) + filled + main.slice(used.index + tag.length);
  }
  if (/<ConfigSet\b[^>]*\/>/.test(main)) {
    return main.replace(/<ConfigSet\b([^>]*)\/>/, `<ConfigSet$1>${input}</ConfigSet>`);
  }
  if (/<\/ConfigSet>/.test(main)) {
    return main.replace(/<\/ConfigSet>/, `${input}</ConfigSet>`);
  }
  if (/<Config\b[^>]*\/>/.test(main)) {
    return main.replace(/<Config\b([^>]*)\/>/, `<Config$1>${input}</Config>`);
  }
  if (/<\/Config>/.test(main)) {
    return main.replace(/<\/Config>/, `${input}</Config>`);
  }
  return main.replace(
    /<\/PathOfBuilding2>/,
    `<Config activeConfigSet="1"><ConfigSet id="1" title="Default">${input}</ConfigSet></Config>\n</PathOfBuilding2>`,
  );
}
