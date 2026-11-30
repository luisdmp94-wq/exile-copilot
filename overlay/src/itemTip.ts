/**
 * «¿Esta pieza es mejor que la que llevo?», dentro del juego (30-11-2026).
 *
 * El jugador pone el cursor sobre una pieza y pulsa Ctrl+C: es la tecla del
 * propio juego, que copia el texto de la pieza. La ventanita lee ese texto
 * UNA vez (una tecla del jugador, una lectura) y lo compara con la pieza que
 * tiene apuntada para ese hueco. No lee la pantalla, no manda teclas y no
 * toca el juego.
 *
 * Todo se hace con esa misma tecla (`copyOutcome`): la primera pieza que se
 * copia de un hueco queda apuntada como la que lleva; las siguientes se
 * comparan con ella; y copiar dos veces seguidas la misma la apunta como la
 * nueva. Antes hacía falta otra tecla (Inicio) y Luis no la encontró.
 *
 * Aquí está solo la cuenta, sin ventanas: leer la pieza, compararla con el
 * comparador de la web (`shared/itemCompare.ts`) y escribir el cartelito.
 * Los porcentajes salen de los números de las dos piezas (daño por segundo
 * del arma, armadura, evasión, escudo de energía). Nunca se da un «tanto por
 * ciento mejor» de la pieza entera: eso no se puede calcular con dos textos.
 */
import { parseItemText } from "../../server/importers/itemTextParser";
import type { Item } from "../../shared/domain";
import { isWearable } from "../../shared/foundItem";
import { compareItems, type CompareResult, type CompareStyle } from "../../shared/itemCompare";
import { weaponInText } from "../../shared/skillChoice";

export const WORN_SLOTS = ["weapon", "offhand", "helmet", "body", "gloves", "boots", "belt", "amulet", "ring1", "ring2"] as const;
export type WornSlot = (typeof WORN_SLOTS)[number];
/** Lo que el jugador lleva puesto: el texto copiado de cada pieza, por hueco. */
export type Worn = Partial<Record<WornSlot, string>>;

export type StyleChoice = "auto" | CompareStyle;

const ITEM_START = /^(?:clase de objeto|item class)\s*:/i;
/** Un texto copiado del juego nunca pasa de unos pocos miles de letras. */
const MAX_ITEM_TEXT = 12_000;

/** ¿Es el texto de un objeto copiado del juego (en español o en inglés)? */
export function looksLikeItem(text: string): boolean {
  if (text.length === 0 || text.length > MAX_ITEM_TEXT) return false;
  return ITEM_START.test(text.trimStart().split(/\r\n?|\n/, 1)[0] ?? "");
}

/** La pieza copiada, si es de las que se llevan puestas (arma, armadura o joyería). */
export function readCopied(text: string): Item | null {
  if (!looksLikeItem(text)) return null;
  const parsed = parseItemText(text);
  if (!parsed.recognized || !isWearable(parsed.item)) return null;
  return parsed.item;
}

export function sanitizeWorn(value: unknown): Worn {
  const raw = (value ?? {}) as Record<string, unknown>;
  const worn: Worn = {};
  for (const slot of WORN_SLOTS) {
    const text = raw[slot];
    if (typeof text === "string" && looksLikeItem(text)) worn[slot] = text;
  }
  return worn;
}

const SLOT_NAME: Record<WornSlot, string> = {
  weapon: "tu arma",
  offhand: "tu mano secundaria",
  helmet: "tu casco",
  body: "tu armadura",
  gloves: "tus guantes",
  boots: "tus botas",
  belt: "tu cinturón",
  amulet: "tu amuleto",
  ring1: "tu anillo",
  ring2: "tu anillo",
};
const SLOT_ASKED: Record<WornSlot, string> = {
  weapon: "de arma",
  offhand: "en la mano secundaria",
  helmet: "de casco",
  body: "de armadura",
  gloves: "de guantes",
  boots: "de botas",
  belt: "de cinturón",
  amulet: "de amuleto",
  ring1: "de anillos",
  ring2: "de anillos",
};

const isRing = (slot: Item["slot"]) => slot === "ring1" || slot === "ring2";
const slotsFor = (item: Item): WornSlot[] => (isRing(item.slot) ? ["ring1", "ring2"] : [item.slot as WornSlot]);

// ---------------------------------------------------------------------------
// Números de la propia pieza
// ---------------------------------------------------------------------------

const DAMAGE_LINE =
  /^(?:daño físico|daño elemental|daño de fuego|daño de hielo|daño de rayo|daño de caos|physical damage|elemental damage|fire damage|cold damage|lightning damage|chaos damage)\s*:/i;
const SPEED_LINE = /^(?:ataques por segundo|attacks per second)\s*:\s*(\d+(?:[.,]\d+)?)/i;

/**
 * Daño por segundo del arma: la media de cada línea de daño de su cabecera
 * por sus ataques por segundo. Es el número de la pieza sola, sin críticos,
 * árbol ni gemas. null si no es un arma de pegar (una varita no trae daño).
 */
export function weaponDps(rawText: string | undefined): number | null {
  let perHit = 0;
  let speed: number | null = null;
  for (const raw of (rawText ?? "").split(/\r\n?|\n/)) {
    const line = raw.trim();
    const fast = SPEED_LINE.exec(line);
    if (fast) speed = Number(fast[1]!.replace(",", "."));
    if (!DAMAGE_LINE.test(line)) continue;
    // «Daño elemental: 4-9 (fuego), 2-5 (hielo)»: cada tramo «a-b» suma.
    for (const range of line.slice(line.indexOf(":") + 1).matchAll(/(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)/g)) {
      perHit += (Number(range[1]!.replace(",", ".")) + Number(range[2]!.replace(",", "."))) / 2;
    }
  }
  if (speed === null || speed <= 0 || perHit <= 0) return null;
  return perHit * speed;
}

const DEFENCES = [
  { id: "armour", label: "Armadura", line: /^(?:armadura|armour)\s*:\s*(\d+)/i },
  { id: "evasion", label: "Evasión", line: /^(?:evasión|evasion(?: rating)?)\s*:\s*(\d+)/i },
  { id: "es", label: "Escudo de energía", line: /^(?:escudo de energía|energy shield)\s*:\s*(\d+)/i },
] as const;

function baseNumber(rawText: string | undefined, line: RegExp): number {
  for (const raw of (rawText ?? "").split(/\r\n?|\n/)) {
    const match = line.exec(raw.trim());
    if (match) return Number(match[1]);
  }
  return 0;
}

const round = (value: number) => (value >= 100 ? Math.round(value).toString() : (Math.round(value * 10) / 10).toString().replace(".", ","));
/** «+55 %», «−12 %». null si no hay de dónde partir. */
function percent(from: number, to: number): string | null {
  if (from <= 0) return null;
  const change = Math.round((to / from - 1) * 100);
  return `${change >= 0 ? "+" : "−"}${Math.abs(change)} %`;
}

// ---------------------------------------------------------------------------
// El cartelito
// ---------------------------------------------------------------------------

export interface TipLine {
  text: string;
  /** Sube o baja respecto a la que lleva; neutro si solo informa. */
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

export interface CopiedRead {
  tip: Tip;
  item: Item;
  /** Qué ha pasado: es la apuntada, no había ninguna en ese hueco, o se ha comparado. */
  kind: "misma" | "sin-apuntar" | "comparada";
  /** El hueco de la pieza puesta con la que se ha comparado, o donde iría. */
  target: WornSlot;
}

/** Para qué estilo se mira: el elegido, o el que diga el arma apuntada. */
export function styleFor(worn: Worn, chosen: StyleChoice): CompareStyle {
  if (chosen !== "auto") return chosen;
  const weapon = worn.weapon ? readCopied(worn.weapon) : null;
  if (!weapon) return "caster";
  const header = (weapon.rawText ?? "").split(/\r\n?|\n/, 1)[0] ?? "";
  const read = weaponInText(`${header} ${weapon.name} ${weapon.baseType}`);
  if (!read) return weaponDps(weapon.rawText) === null ? "caster" : "melee";
  if (read.caster) return "caster";
  return read.group === "Arco" || read.group === "Ballesta" ? "ranged" : "melee";
}

const MAX_LINES = 5;
/** Menos de esto en el daño del arma no decide nada: se mira el resto. */
const DPS_DECIDES = 5;

interface Against {
  slot: WornSlot;
  wornItem: Item;
  result: CompareResult;
  dpsWorn: number | null;
  dpsFound: number | null;
  /** Positivo si la encontrada gana. */
  edge: number;
}

function against(slot: WornSlot, wornText: string, found: Item, style: CompareStyle): Against | null {
  const wornItem = readCopied(wornText);
  if (!wornItem) return null;
  const result = compareItems(wornItem, found, style, "es");
  return {
    slot,
    wornItem,
    result,
    dpsWorn: weaponDps(wornItem.rawText),
    dpsFound: weaponDps(found.rawText),
    edge: result.scoreB - result.scoreA,
  };
}

function verdictOf(match: Against, style: CompareStyle): { tone: Tip["tone"]; dpsChange: number | null } {
  const { dpsWorn, dpsFound, result } = match;
  const dpsChange = dpsWorn !== null && dpsFound !== null ? Math.round((dpsFound / dpsWorn - 1) * 100) : null;
  // Con un arma de pegar manda su daño por segundo; con hechizos, lo que diga el comparador.
  if (dpsChange !== null && style !== "caster" && Math.abs(dpsChange) >= DPS_DECIDES) {
    return { tone: dpsChange > 0 ? "mejor" : "peor", dpsChange };
  }
  return { tone: result.winner === "b" ? "mejor" : result.winner === "a" ? "peor" : "igual", dpsChange };
}

function linesOf(match: Against, found: Item, charLevel: number | null): TipLine[] {
  const lines: TipLine[] = [];
  const needs = found.requirements?.level;
  if (typeof needs === "number" && charLevel !== null && needs > charLevel) {
    lines.push({ text: `Pide nivel ${needs} y eres ${charLevel}: aún no puedes ponértela.`, tone: "baja" });
  }
  if (match.dpsWorn !== null && match.dpsFound !== null) {
    const change = percent(match.dpsWorn, match.dpsFound);
    lines.push({
      text: `Daño por segundo del arma: ${round(match.dpsWorn)} → ${round(match.dpsFound)}${change ? ` (${change})` : ""}`,
      tone: match.dpsFound > match.dpsWorn ? "sube" : match.dpsFound < match.dpsWorn ? "baja" : "neutro",
    });
  }
  for (const defence of DEFENCES) {
    const before = baseNumber(match.wornItem.rawText, defence.line);
    const after = baseNumber(found.rawText, defence.line);
    if (before === after) continue;
    const change = percent(before, after);
    lines.push({
      text: `${defence.label}: ${before} → ${after}${change ? ` (${change})` : ""}`,
      tone: after > before ? "sube" : "baja",
    });
  }
  // El resto, de las filas del comparador de la web: primero lo que se gana.
  const skip = new Set<string>(["armour", "evasion", "es", ...(match.dpsWorn !== null && match.dpsFound !== null ? ["damage"] : [])]);
  const rows = match.result.rows
    .filter((row) => row.weight > 0 && row.winner !== "tie" && !skip.has(row.id))
    .sort((a, b) => Number(b.winner === "b") - Number(a.winner === "b") || b.weight * b.margin - a.weight * a.margin);
  for (const row of rows) {
    lines.push({ text: `${row.label}: ${row.a} → ${row.b}`, tone: row.winner === "b" ? "sube" : "baja" });
  }
  return lines.slice(0, MAX_LINES);
}

/**
 * Lee lo copiado y escribe el cartelito. null si no es una pieza de equipo:
 * una gema, una moneda o un trozo de chat no dicen nada.
 */
export function readAndCompare(text: string, worn: Worn, chosen: StyleChoice, charLevel: number | null = null): CopiedRead | null {
  const found = readCopied(text);
  if (!found) return null;
  const slots = slotsFor(found);
  const known = slots.filter((slot) => worn[slot] !== undefined);
  const first = slots[0]!;

  // La misma pieza que ya está apuntada: no se compara consigo misma.
  const same = slots.find((slot) => worn[slot] !== undefined && worn[slot]!.trim() === text.trim());
  if (same) {
    return {
      item: found,
      target: same,
      kind: "misma",
      tip: {
        tone: "aviso",
        title: `Es la que tengo apuntada como ${SLOT_NAME[same]}`,
        subtitle: `«${found.name}»`,
        lines: [],
        hint: "Copia otra del mismo tipo (Ctrl+C) y te digo si es mejor.",
      },
    };
  }

  if (known.length === 0) {
    return {
      item: found,
      target: first,
      kind: "sin-apuntar",
      tip: {
        tone: "aviso",
        title: `Aún no sé qué llevas ${SLOT_ASKED[first]}`,
        subtitle: `«${found.name}»`,
        lines: [],
        hint: "La primera que copies de este tipo la apunto como la tuya.",
      },
    };
  }

  const style = styleFor(worn, chosen);
  const matches = known.flatMap((slot) => against(slot, worn[slot]!, found, style) ?? []);
  if (matches.length === 0) return null;
  // Con dos anillos se compara con el que sale peor parado: es el que cambiarías.
  const match = [...matches].sort((a, b) => b.edge - a.edge)[0]!;
  const { tone, dpsChange } = verdictOf(match, style);
  const name = SLOT_NAME[match.slot];
  const title =
    tone === "mejor"
      ? dpsChange !== null && dpsChange > 0 && style !== "caster"
        ? `▲ Mejor que ${name}: +${dpsChange} % de daño`
        : `▲ Mejor que ${name}`
      : tone === "peor"
        ? dpsChange !== null && dpsChange < 0 && style !== "caster"
          ? `▼ Peor que ${name}: −${Math.abs(dpsChange)} % de daño`
          : `▼ Peor que ${name}`
        : `≈ Pareja con ${name}`;
  const freeRing = isRing(found.slot) && known.length === 1;
  return {
    item: found,
    target: match.slot,
    kind: "comparada",
    tip: {
      tone,
      title,
      subtitle: `«${found.name}» frente a «${match.wornItem.name}»`,
      lines: linesOf(match, found, charLevel),
      hint: freeRing
        ? "Solo tengo apuntado uno de tus anillos. Si este es el otro, cópialo otra vez (Ctrl+C)."
        : tone === "mejor"
          ? "Si te la pones, cópiala otra vez (Ctrl+C) y la apunto como la tuya."
          : null,
    },
  };
}

/** Apunta la pieza copiada como la que lleva puesta. Un anillo va al hueco libre, o sustituye al comparado. */
export function wear(worn: Worn, read: Pick<CopiedRead, "item" | "target">, text: string): { worn: Worn; slot: WornSlot } {
  let slot = read.target;
  if (isRing(read.item.slot)) {
    if (worn.ring1 === undefined) slot = "ring1";
    else if (worn.ring2 === undefined) slot = "ring2";
  }
  return { worn: { ...worn, [slot]: text }, slot };
}

/**
 * Lo que dice el cartelito tras apuntar una pieza. `first`: se ha apuntado
 * sola por ser la primera copiada de ese hueco, y puede no ser la que lleva.
 */
export function wornTip(item: Item, slot: WornSlot, first = false): Tip {
  return {
    tone: "aviso",
    title: `Apuntada como ${SLOT_NAME[slot]}`,
    subtitle: `«${item.name}»`,
    lines: [],
    hint: first
      ? "Ahora copia otra del mismo tipo (Ctrl+C) y te digo si es mejor. Si esta no es la que llevas, copia la tuya dos veces seguidas."
      : "Desde ahora comparo con ella lo que copies de ese tipo.",
  };
}

/** Dos copias de la misma pieza en menos de esto son «esta es la que llevo». */
export const DOUBLE_COPY_MS = 8000;

export interface CopyOutcome {
  tip: Tip;
  /** Lo apuntado después de esta copia. */
  worn: Worn;
  /** Ha cambiado lo apuntado: hay que guardarlo. */
  changed: boolean;
}

/**
 * Lo que pasa al copiar una pieza, solo con Ctrl+C:
 * - la primera de su hueco queda apuntada como la que lleva;
 * - si es otra, se compara con la apuntada;
 * - copiada dos veces seguidas (`previous`: la copia anterior y cuándo fue),
 *   pasa a ser la apuntada.
 * null si lo copiado no es una pieza de equipo.
 */
export function copyOutcome(
  text: string,
  worn: Worn,
  chosen: StyleChoice,
  charLevel: number | null,
  previous: { text: string; at: number } | null,
  now: number,
): CopyOutcome | null {
  const read = readAndCompare(text, worn, chosen, charLevel);
  if (!read) return null;
  const again = previous !== null && previous.text.trim() === text.trim() && now - previous.at <= DOUBLE_COPY_MS;
  if (read.kind === "sin-apuntar" || (read.kind === "comparada" && again)) {
    const noted = wear(worn, read, text);
    return { tip: wornTip(read.item, noted.slot, read.kind === "sin-apuntar"), worn: noted.worn, changed: true };
  }
  return { tip: read.tip, worn, changed: false };
}
