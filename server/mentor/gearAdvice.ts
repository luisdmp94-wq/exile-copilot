/**
 * «¿Qué anillos busco?», «¿qué cambio de mi equipo?» y «me faltan
 * resistencias» cuando ya se está en mapas (2-12-2026).
 *
 * Caso real: la Liche de Luis, nivel 65, en mapas. A las dos primeras el
 * Mentor decía «esto aún no lo sé»; a la tercera, consejos de los actos
 * («anillo de zafiro hacia el nivel 15») sin usar sus números.
 *
 * Todo con reglas y datos, sin IA:
 *  - las resistencias y las piezas salen del personaje (código de PoB2 o lo
 *    que apuntó a mano);
 *  - qué líneas puede traer cada tipo de pieza sale de las tablas de
 *    modificadores de poe2db (leídas el 2-12-2026);
 *  - los nombres de los filtros son los del buscador oficial de comercio
 *    (pathofexile.com/api/trade2/data/stats y /filters, leídos el 2-12-2026).
 * No hay precios ni se calcula daño: se dice.
 */
import type { CharacterProfile, Item } from "../../shared/domain.js";
import { resistancesFromItems } from "../../shared/itemResistances.js";
import { isItemSwapQuestion } from "../../shared/mentorIntent.js";
import { resistancePenaltyFor } from "../../shared/pobBuild.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { GUIDE_RESISTANCES, SLOT_WORDS } from "./basicsQuestions.js";
import { damageSkillsOf, playStyleOf, readableLines, wastedReason, type PlayStyle, type WastedReason } from "./damageSkills.js";
import type { GemKnowledge } from "./gemQuestion.js";

type Element = "fire" | "cold" | "lightning";

const ELEMENTS: ReadonlyArray<{ key: Element; es: string; en: string; filter: string; rune: string; runeEs: string }> = [
  { key: "fire", es: "fuego", en: "fire", filter: "+#% total to Fire Resistance", rune: "Desert Rune", runeEs: "runa desértica" },
  { key: "cold", es: "hielo", en: "cold", filter: "+#% total to Cold Resistance", rune: "Glacial Rune", runeEs: "runa glacial" },
  { key: "lightning", es: "rayo", en: "lightning", filter: "+#% total to Lightning Resistance", rune: "Storm Rune", runeEs: "runa de tormenta" },
];

const CAP = GUIDE_RESISTANCES.cap;
/** Lo que quitan los mapas, de la misma tarjeta «Resistencias» de las guías que usa el overlay («−60 %»). */
const MAPS_PENALTY = -Number(/\d+/.exec(GUIDE_RESISTANCES.penalties[GUIDE_RESISTANCES.penalties.length - 1]!.value)![0]);
/** PoB2 sin tocar aplica la penalización del final del juego (ConfigOptions.lua, `resistancePenalty`, defaultIndex 7). */
const POB_DEFAULT_PENALTY = -60;

/** Un anillo de rubí, zafiro o topacio (20–30 % de base) con dos líneas de resistencia: unos 70 %. */
const RING_CAP = 70;
/** Dos líneas de resistencia en cualquier otra pieza: unos 50 %. */
const PIECE_CAP = 50;

const pct = (value: number, en: boolean) => `${value}${en ? "%" : " %"}`;
const quote = (text: string, en: boolean) => (en ? `“${text}”` : `«${text}»`);
const listOf = (parts: readonly string[], en: boolean, or = false): string =>
  parts.length <= 1
    ? parts.join("")
    : `${parts.slice(0, -1).join(", ")} ${or ? (en ? "or" : "o") : en ? "and" : "y"} ${parts[parts.length - 1]}`;

// ---------------------------------------------------------------------------
// Resistencias del personaje, puestas en mapas
// ---------------------------------------------------------------------------

/** La penalización que lleva puesta el código de PoB2, o null si el personaje no viene de PoB2. */
export function pobPenaltyOf(profile: Pick<CharacterProfile, "pobImport">): number | null {
  const xml = profile.pobImport?.xml;
  if (!xml) return null;
  const input = /<Input\b[^>]*\bname="resistancePenalty"[^>]*>/.exec(xml)?.[0];
  const value = input ? /\bnumber="(-?\d+)"/.exec(input)?.[1] : undefined;
  return value !== undefined ? Number(value) : POB_DEFAULT_PENALTY;
}

/** ¿La pregunta o el nivel dicen que ya está en mapas? */
export function isInMaps(normalizedQuestion: string, profile: Pick<CharacterProfile, "level" | "levelSource"> | null): boolean {
  if (/\bmapas?\b|\bmaps?\b|\bendgame\b|\batlas\b|\bpiedras? de camino\b|\bwaystones?\b/.test(` ${normalizedQuestion} `)) return true;
  if (!profile || profile.levelSource === "placeholder") return false;
  // El mismo corte que usa la web al montar un PoB2 sin código: desde el nivel 65, final del juego.
  return resistancePenaltyFor(profile.level) <= MAPS_PENALTY;
}

export interface ResistanceStatus {
  /** Lo que tendrá en mapas cada una que se conoce. */
  inMaps: Partial<Record<Element, number>>;
  /** Cuánto le falta a cada una para el tope. */
  missing: Record<Element, number>;
  totalMissing: number;
  /** De dónde salen los números. */
  source: "pob" | "sheet";
  /** La penalización del código de PoB2 (solo con `source: "pob"`). */
  pobPenalty: number | null;
  unknown: Element[];
}

/** Las resistencias del personaje llevadas a mapas, o null si no se sabe ninguna. */
export function resistanceStatus(profile: CharacterProfile | null): ResistanceStatus | null {
  if (!profile) return null;
  const sheet = profile.resistances;
  const known = ELEMENTS.filter((element) => typeof sheet[element.key] === "number");
  if (known.length === 0) return null;
  const pobPenalty = pobPenaltyOf(profile);
  // Si el código lleva la penalización de un acto, en mapas el juego quita la diferencia.
  const shift = pobPenalty === null ? 0 : MAPS_PENALTY - pobPenalty;
  const inMaps: Partial<Record<Element, number>> = {};
  const missing: Record<Element, number> = { fire: 0, cold: 0, lightning: 0 };
  for (const element of known) {
    const value = (sheet[element.key] as number) + shift;
    inMaps[element.key] = value;
    missing[element.key] = Math.max(0, CAP - value);
  }
  return {
    inMaps,
    missing,
    totalMissing: missing.fire + missing.cold + missing.lightning,
    source: pobPenalty === null ? "sheet" : "pob",
    pobPenalty,
    unknown: ELEMENTS.filter((element) => !known.includes(element)).map((element) => element.key),
  };
}

// ---------------------------------------------------------------------------
// Las piezas que lleva
// ---------------------------------------------------------------------------

type SlotKind = "ring" | "amulet" | "belt" | "helmet" | "body" | "gloves" | "boots" | "offhand" | "weapon";

const SLOT_KIND: Partial<Record<Item["slot"], SlotKind>> = {
  ring1: "ring",
  ring2: "ring",
  amulet: "amulet",
  belt: "belt",
  helmet: "helmet",
  body: "body",
  gloves: "gloves",
  boots: "boots",
  offhand: "offhand",
  weapon: "weapon",
};

const SLOT_NAME: Record<SlotKind, { es: string; en: string; esPlural: string; enPlural: string; feminine: boolean }> = {
  ring: { es: "anillo", en: "ring", esPlural: "anillos", enPlural: "rings", feminine: false },
  amulet: { es: "amuleto", en: "amulet", esPlural: "amuletos", enPlural: "amulets", feminine: false },
  belt: { es: "cinturón", en: "belt", esPlural: "cinturones", enPlural: "belts", feminine: false },
  helmet: { es: "casco", en: "helmet", esPlural: "cascos", enPlural: "helmets", feminine: false },
  body: { es: "armadura", en: "body armour", esPlural: "armaduras", enPlural: "body armours", feminine: true },
  gloves: { es: "guantes", en: "gloves", esPlural: "guantes", enPlural: "gloves", feminine: false },
  boots: { es: "botas", en: "boots", esPlural: "botas", enPlural: "boots", feminine: true },
  offhand: { es: "mano secundaria", en: "off hand", esPlural: "manos secundarias", enPlural: "off hands", feminine: true },
  weapon: { es: "arma", en: "weapon", esPlural: "armas", enPlural: "weapons", feminine: true },
};

interface Piece {
  item: Item;
  kind: SlotKind;
  res: Record<Element, number>;
  /** Resistencia elemental que da entre todas sus líneas (runas incluidas). */
  elemental: number;
  life: number;
  wasted: Array<{ line: string; reason: WastedReason }>;
  /** Huecos de runa vacíos (solo se sabe con piezas que vienen de PoB2: «Rune: None»). */
  emptySockets: number;
}

const LIFE_LINE = /^\+?(\d+)(?:\([^)]*\))?\s+(?:to maximum life|a la vida máxima)$/i;

function readPiece(item: Item, kind: SlotKind, style: PlayStyle): Piece {
  const lines = readableLines(item);
  const totals = resistancesFromItems([item]);
  const res = { fire: totals.fire ?? 0, cold: totals.cold ?? 0, lightning: totals.lightning ?? 0 };
  let life = 0;
  for (const line of lines) {
    const match = LIFE_LINE.exec(line);
    if (match) life += Number(match[1]);
  }
  const wasted = lines.flatMap((line) => {
    const reason = wastedReason(line, style);
    return reason === null ? [] : [{ line, reason }];
  });
  const emptySockets = (item.rawText ?? "").split(/\r\n?|\n/).filter((line) => /^rune:\s*none$/i.test(line.trim())).length;
  return { item, kind, res, elemental: res.fire + res.cold + res.lightning, life, wasted, emptySockets };
}

function piecesOf(profile: CharacterProfile | null, style: PlayStyle): Piece[] {
  return (profile?.items ?? []).flatMap((item) => {
    const kind = SLOT_KIND[item.slot];
    return kind ? [readPiece(item, kind, style)] : [];
  });
}

/**
 * Cuánto da una pieza de lo que protege, para ordenarlas. Una buena línea de
 * vida (unos 100) vale lo que una buena de resistencia (unos 30), según los
 * tramos de poe2db: por eso la vida entra dividida entre tres.
 */
const defenceValue = (piece: Piece) => piece.elemental + piece.life / 3;

// ---------------------------------------------------------------------------
// Qué pedirle a cada hueco
// ---------------------------------------------------------------------------

interface Wish {
  es: string;
  en: string;
  /** Nombre del filtro en el buscador oficial. */
  filter: string;
}

const LIFE: Wish = { es: "vida", en: "life", filter: "+# total maximum Life" };
const MOVE: Wish = { es: "velocidad de movimiento", en: "movement speed", filter: "#% increased Movement Speed" };
const CAST: Wish = { es: "velocidad de lanzamiento", en: "cast speed", filter: "#% increased Cast Speed" };
const INT: Wish = { es: "inteligencia", en: "Intelligence", filter: "+# total to Intelligence" };
const SPELL_DAMAGE: Wish = { es: "daño de hechizos", en: "spell damage", filter: "#% increased Spell Damage" };
const SPELL_LEVEL: Wish = { es: "nivel de las habilidades de hechizo", en: "levels to spell skills", filter: "# to Level of all Spell Skills" };
const MINION_LEVEL: Wish = { es: "nivel de las habilidades de esbirro", en: "levels to minion skills", filter: "# to Level of all Minion Skills" };
const MELEE_LEVEL: Wish = { es: "nivel de las habilidades cuerpo a cuerpo", en: "levels to melee skills", filter: "# to Level of all Melee Skills" };
const PROJECTILE_LEVEL: Wish = { es: "nivel de las habilidades de proyectil", en: "levels to projectile skills", filter: "# to Level of all Projectile Skills" };
const SPIRIT: Wish = { es: "espíritu", en: "Spirit", filter: "# to Spirit" };
const ATTACK_SPEED: Wish = { es: "velocidad de ataque", en: "attack speed", filter: "#% increased Attack Speed" };
const ADDED_ATTACK: Wish = { es: "daño añadido a los ataques", en: "added damage to attacks", filter: "Adds # to # Physical Damage to Attacks" };
const ACCURACY: Wish = { es: "precisión", en: "accuracy", filter: "# to Accuracy Rating" };

/** «Daño de caos aumentado» y sus hermanos: en anillos, focos, varitas y bastones (poe2db). */
const ELEMENT_DAMAGE: Partial<Record<NonNullable<PlayStyle["element"]>, Wish>> = {
  Caos: { es: "daño de caos", en: "chaos damage", filter: "#% increased Chaos Damage" },
  Fuego: { es: "daño de fuego", en: "fire damage", filter: "#% increased Fire Damage" },
  Hielo: { es: "daño de hielo", en: "cold damage", filter: "#% increased Cold Damage" },
  Rayo: { es: "daño de rayo", en: "lightning damage", filter: "#% increased Lightning Damage" },
};
/** «+ al nivel de las habilidades de hechizo de caos»: en varitas y bastones (poe2db). */
const ELEMENT_SPELL_LEVEL: Partial<Record<NonNullable<PlayStyle["element"]>, Wish>> = {
  Caos: { es: "nivel de los hechizos de caos", en: "levels to chaos spell skills", filter: "# to Level of all Chaos Spell Skills" },
  Fuego: { es: "nivel de los hechizos de fuego", en: "levels to fire spell skills", filter: "# to Level of all Fire Spell Skills" },
  Hielo: { es: "nivel de los hechizos de hielo", en: "levels to cold spell skills", filter: "# to Level of all Cold Spell Skills" },
  Rayo: { es: "nivel de los hechizos de rayo", en: "levels to lightning spell skills", filter: "# to Level of all Lightning Spell Skills" },
  Físico: { es: "nivel de los hechizos físicos", en: "levels to physical spell skills", filter: "# to Level of all Physical Spell Skills" },
};

interface SlotPlan {
  /** Opción de «Item Category» en el buscador. */
  category: string;
  /** Lo más que es razonable pedirle de resistencia elemental entre todas sus líneas; 0: ese tipo de pieza no trae. */
  resCap: number;
  /** Lo primero que se le pide, antes que la resistencia (la velocidad en las botas). */
  first: Wish[];
  /** «Y, si puede ser, una de estas». */
  extras: Wish[];
}

const present = <T>(values: Array<T | null | undefined | false>): T[] => values.filter(Boolean) as T[];

/** La pieza de la mano secundaria o el arma, por su clase («Foci», «Wands», «Varitas»…). */
function categoryOf(item: Item | null): "Focus" | "Wand" | "Staff" | "Sceptre" | null {
  const text = `${item?.itemClass ?? ""} ${item?.baseType ?? ""}`.toLowerCase();
  if (/\bfoc(?:us|i|os?)\b/.test(text)) return "Focus";
  if (/\bwands?\b|\bvaritas?\b/.test(text)) return "Wand";
  if (/\bscept(?:re|er)s?\b|\bcetros?\b/.test(text)) return "Sceptre";
  if (/\bstaves\b|\bstaff\b|\bbast[oó]n(?:es)?\b/.test(text) && !/quarterstaff|quarterstaves|combate/.test(text)) return "Staff";
  return null;
}

/**
 * Qué puede traer cada hueco que le sirva a este personaje. Solo entran líneas
 * comprobadas en las tablas de poe2db para ese tipo de pieza; null si de esa
 * pieza no hay tabla comprobada (un arma de ataque, un escudo, un carcaj).
 */
function planFor(kind: SlotKind, worn: Item | null, style: PlayStyle): SlotPlan | null {
  const caster = style.spells && !style.attacks;
  const attacker = style.attacks && !style.spells;
  const element = style.element ? ELEMENT_DAMAGE[style.element] : undefined;
  // Los esbirros de apoyo (unos espectros junto a un hechizo) no deciden qué pedirle a una pieza.
  const summoner = style.minions && !style.spells && !style.attacks;
  switch (kind) {
    case "ring":
      return {
        category: "Ring",
        resCap: RING_CAP,
        first: [],
        extras: caster ? present([CAST, INT, element, LIFE]) : attacker ? [ADDED_ATTACK, ACCURACY, LIFE] : [LIFE],
      };
    case "amulet":
      return {
        category: "Amulet",
        resCap: PIECE_CAP,
        first: [],
        extras: caster
          ? [SPELL_LEVEL, SPELL_DAMAGE, CAST, LIFE]
          : attacker
            ? [MELEE_LEVEL, PROJECTILE_LEVEL, LIFE]
            : present([summoner && MINION_LEVEL, SPIRIT, LIFE]),
      };
    case "belt":
      return { category: "Belt", resCap: PIECE_CAP, first: [LIFE], extras: [] };
    case "helmet":
      return { category: "Helmet", resCap: PIECE_CAP, first: [LIFE], extras: present([summoner && MINION_LEVEL]) };
    case "body":
      return { category: "Body Armour", resCap: PIECE_CAP, first: [LIFE], extras: [SPIRIT] };
    case "gloves":
      return { category: "Gloves", resCap: PIECE_CAP, first: [LIFE], extras: attacker ? [ATTACK_SPEED, ADDED_ATTACK] : [] };
    case "boots":
      return { category: "Boots", resCap: PIECE_CAP, first: [MOVE, LIFE], extras: [] };
    case "offhand":
      return categoryOf(worn) === "Focus"
        ? { category: "Focus", resCap: PIECE_CAP, first: [], extras: present([SPELL_DAMAGE, CAST, element, SPELL_LEVEL]) }
        : null;
    case "weapon": {
      const category = categoryOf(worn);
      if ((category === "Wand" || category === "Staff") && style.spells) {
        const level = style.element ? ELEMENT_SPELL_LEVEL[style.element] : undefined;
        return { category, resCap: 0, first: present([level ?? SPELL_LEVEL]), extras: present([SPELL_DAMAGE, CAST, element]) };
      }
      if (category === "Sceptre" && style.minions) return { category, resCap: 0, first: [MINION_LEVEL], extras: [] };
      return null;
    }
  }
}

/**
 * Las tres piezas por las que empezar. Si faltan resistencias, las que menos
 * dan entre resistencia y vida; si no, las que más líneas desaprovechan. El
 * arma no entra: no trae resistencias y se juzga por el daño.
 */
function weakestPieces(pieces: readonly Piece[], style: PlayStyle, short: boolean): Piece[] {
  return pieces
    .filter((piece) => piece.kind !== "weapon" && planFor(piece.kind, piece.item, style) !== null)
    .sort((a, b) => (short ? defenceValue(a) - defenceValue(b) : b.wasted.length - a.wasted.length || defenceValue(a) - defenceValue(b)))
    .slice(0, 3);
}

const roundUp = (value: number, step: number) => Math.ceil(value / step) * step;

interface ResistanceAsk {
  /** Resistencia elemental que pedirle a cada pieza nueva, entre todas sus líneas; 0: nada. */
  target: number;
  /** Lo que hará falta de cada elemento al quitar las piezas, de más a menos. */
  need: Array<{ key: Element; value: number }>;
}

/**
 * Cuánta resistencia pedirle a la pieza nueva: lo que falta más lo que se va
 * con la que se quita, sin pasar de lo razonable para ese hueco. Con los dos
 * anillos, a medias entre los dos.
 */
function resistanceAsk(status: ResistanceStatus | null, plan: SlotPlan, worn: readonly Piece[]): ResistanceAsk {
  if (!status || status.totalMissing === 0 || plan.resCap === 0) return { target: 0, need: [] };
  const leaving = worn.reduce((total, piece) => total + piece.elemental, 0);
  const share = (status.totalMissing + leaving) / Math.max(1, worn.length);
  const need = ELEMENTS.map((element) => ({
    key: element.key,
    value: status.missing[element.key] + worn.reduce((total, piece) => total + piece.res[element.key], 0),
  }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
  // Nunca menos de lo que ya da la que lleva: cambiar unas botas de 56 % por unas de 50 % es perder.
  const keep = roundUp(Math.max(0, ...worn.map((piece) => piece.elemental)), 10);
  return { target: Math.max(Math.min(plan.resCap, roundUp(share, 10)), keep), need };
}

const elementName = (key: Element, en: boolean) => {
  const element = ELEMENTS.find((entry) => entry.key === key)!;
  return en ? element.en : element.es;
};

// ---------------------------------------------------------------------------
// Frases
// ---------------------------------------------------------------------------

function missingLine(status: ResistanceStatus, en: boolean): string {
  const parts = ELEMENTS.filter((element) => status.missing[element.key] > 0).map((element) =>
    en ? `${status.missing[element.key]} ${element.en}` : `${status.missing[element.key]} de ${element.es}`,
  );
  return listOf(parts, en);
}

/** «21 % de resistencia (fuego), sin vida», «8 % de resistencia (hielo) y 46 de vida». */
function givesText(piece: Piece, en: boolean): string {
  const by = ELEMENTS.filter((element) => piece.res[element.key] > 0).map((element) =>
    by1(piece.res[element.key], en ? element.en : element.es, piece.elemental === piece.res[element.key]),
  );
  const res =
    piece.elemental === 0
      ? en
        ? "no resistance"
        : "nada de resistencia"
      : `${pct(piece.elemental, en)} ${en ? "resistance" : "de resistencia"} (${by.join(", ")})`;
  if (piece.life > 0) return `${res} ${en ? "and" : "y"} ${piece.life} ${en ? "life" : "de vida"}`;
  return piece.elemental === 0 ? `${res} ${en ? "and no life" : "ni de vida"}` : `${res}, ${en ? "no life" : "sin vida"}`;
}

/** «13 fuego» cuando hay varias; «fuego» a secas cuando toda la resistencia es de un elemento. */
function by1(value: number, name: string, alone: boolean): string {
  return alone ? name : `${value} ${name}`;
}

const wishNames = (wishes: readonly Wish[], en: boolean) => wishes.map((wish) => (en ? wish.en : wish.es));

const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** Lo que se le pide a una pieza, línea a línea: lo imprescindible y, aparte, lo que estaría bien. */
function askLines(plan: SlotPlan, ask: ResistanceAsk, en: boolean, each = false): string[] {
  const res =
    ask.target === 0
      ? ""
      : en
        ? `about ${pct(ask.target, en)} elemental resistance${each ? " on each" : ""}, across all its lines`
        : `unos ${pct(ask.target, en)} de resistencia elemental${each ? " en cada uno" : ""}, entre todas sus líneas`;
  const must = present([...wishNames(plan.first, en), res]);
  const extras = wishNames(plan.extras, en);
  return present([
    must.length > 0 && `${capital(listOf(must, en))}.`,
    extras.length > 0 &&
      (must.length === 0
        ? `${capital(listOf(extras, en, true))}.`
        : en
          ? `If you can, also: ${listOf(extras, en, true)}.`
          : `Si puede ser, además: ${listOf(extras, en, true)}.`),
  ]);
}

/** Lo mismo, corto, para la lista de piezas: «Pide vida y unos 50 % de resistencia.» */
function shortAsk(plan: SlotPlan, ask: ResistanceAsk, en: boolean): string {
  const res = ask.target === 0 ? "" : en ? `about ${pct(ask.target, en)} resistance` : `unos ${pct(ask.target, en)} de resistencia`;
  const must = present([...wishNames(plan.first, en), res]);
  const extras = wishNames(plan.extras, en);
  const parts = must.length > 0 ? listOf(must, en) : "";
  if (!parts && extras.length === 0) return "";
  if (!parts) return en ? `Ask for ${listOf(extras, en, true)}.` : `Pide ${listOf(extras, en, true)}.`;
  // En la lista, los extras solo donde deciden el daño: anillos, amuleto y foco.
  const more = extras.length > 0 && ["Ring", "Amulet", "Focus"].includes(plan.category) ? (en ? `, plus ${listOf(extras, en, true)}` : `, y ${listOf(extras, en, true)}`) : "";
  return en ? `Ask for ${parts}${more}.` : `Pide ${parts}${more}.`;
}

/** «No te sirven: «…» y «…».» */
function wastedShort(piece: Piece, en: boolean): string {
  if (piece.wasted.length === 0) return "";
  const shown = piece.wasted.slice(0, 2).map((entry) => quote(entry.line, en));
  const more = piece.wasted.length - shown.length;
  const tail = more > 0 ? (en ? ` and ${more} more` : ` y ${more} más`) : "";
  return en
    ? `No use to you: ${listOf(shown, en)}${tail}.`
    : `${piece.wasted.length === 1 ? "No te sirve" : "No te sirven"}: ${listOf(shown, en)}${tail}.`;
}

/** Por qué no le sirven esas líneas, dicho una sola vez. */
function wastedWhy(pieces: readonly Piece[], en: boolean): string {
  const reasons = new Set(pieces.flatMap((piece) => piece.wasted.map((entry) => entry.reason)));
  const parts = present([
    reasons.has("attack") &&
      (en ? "lines for attacks and accuracy are no use because you cast spells" : "las líneas de ataques y la precisión no te sirven porque lanzas hechizos"),
    reasons.has("spell") &&
      (en ? "lines for spells are no use because you hit with attacks" : "las líneas de hechizos no te sirven porque pegas con ataques"),
    reasons.has("minion") && (en ? "minion lines are no use because you have no minions" : "las de esbirros no te sirven porque no llevas"),
    reasons.has("rarity") && (en ? "rarity doesn't make you stronger" : "la rareza no te hace más fuerte"),
  ]);
  if (parts.length === 0) return "";
  const text = parts.join("; ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/** «Que no gaste líneas en daño a los ataques, precisión ni rareza: tú lanzas hechizos.» */
function avoidSentence(style: PlayStyle, worn: readonly Piece[], en: boolean): string {
  const count = worn.reduce((total, piece) => total + piece.wasted.length, 0);
  const rule =
    style.spells && !style.attacks
      ? en
        ? "It shouldn't spend lines on damage to attacks, accuracy or rarity: you cast spells."
        : "Que no gaste líneas en daño a los ataques, precisión ni rareza: tú lanzas hechizos."
      : style.attacks && !style.spells
        ? en
          ? "It shouldn't spend lines on spell damage, cast speed or rarity: you hit with attacks."
          : "Que no gaste líneas en daño de hechizos, velocidad de lanzamiento ni rareza: tú pegas con ataques."
        : "";
  if (!rule) return "";
  const have =
    count === 0
      ? ""
      : en
        ? ` What you wear has ${count === 1 ? "one line" : `${count} lines`} like that.`
        : ` Lo que llevas tiene ${count === 1 ? "una línea" : `${count} líneas`} así.`;
  return `${rule}${have}`;
}

/** El hueco de runa vacío de una armadura: puntos sin cambiar de pieza. */
function emptySocketLine(pieces: readonly Piece[], status: ResistanceStatus | null, en: boolean): string {
  if (!status || status.totalMissing === 0) return "";
  const piece = pieces.find((entry) => entry.emptySockets > 0 && ["helmet", "body", "gloves", "boots", "offhand"].includes(entry.kind));
  if (!piece) return "";
  const worst = [...ELEMENTS].sort((a, b) => status.missing[b.key] - status.missing[a.key])[0]!;
  return en
    ? `“${piece.item.name}” has an empty rune socket. A ${worst.en} rune there (${worst.rune}: +10%, +14% or +18%, from lesser to greater) gives you points without swapping the item.`
    : `«${piece.item.name}» tiene un hueco de runa vacío. Una runa de ${worst.es} ahí (${worst.runeEs}, «${worst.rune}»: +10 %, +14 % o +18 %, de menor a mayor) te da puntos sin cambiar de pieza.`;
}

const SOURCE = {
  es: "Sale de tu personaje, de las líneas que puede traer cada pieza (poe2db) y de los filtros del buscador oficial, sin IA.",
  en: "This comes from your character, the lines each item type can roll (poe2db) and the official trade search filters, no AI.",
};

const NO_STYLE: PlayStyle = { spells: false, attacks: false, minions: false, element: null, known: false };
const minus = (text: string) => text.replace("-", "−");

// ---------------------------------------------------------------------------
// «Me faltan resistencias», ya en mapas
// ---------------------------------------------------------------------------

/** «Me faltan resistencias», «voy corto de resistencias», "I'm missing resistances": las suyas, no las de todos. */
export function isMyResistanceQuestion(q: string): boolean {
  if (!/resis/.test(q)) return false;
  return /me faltan?|voy (?:corto|corta|justo|justa|mal)|ando (?:corto|corta|mal)|tengo (?:pocas?|bajas?)|missing|lacking|i lack|short (?:on|of)|not enough|too low/.test(q);
}

/**
 * Con los números del personaje: cuánto le falta a cada una para el 75 % en
 * mapas y por dónde empezar. null si no está en mapas o no se sabe ninguna:
 * entonces contestan las reglas de siempre, con las guías por acto.
 */
export function answerMyResistances(
  gems: GemKnowledge | null,
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  if (!profile || !isInMaps(normalizedQuestion, profile)) return null;
  const status = resistanceStatus(profile);
  if (!status) return null;
  const en = lang === "en";
  const shown = ELEMENTS.map((element) => {
    const value = status.inMaps[element.key];
    return `${en ? element.en : element.es} ${value === undefined ? "?" : pct(value, en)}`;
  }).join(", ");
  const have = en
    ? `Your resistances in maps: ${shown}. The cap is ${pct(CAP, en)}.`
    : `Tus resistencias en mapas: ${shown}. El tope es el ${pct(CAP, en)}.`;
  const several = ELEMENTS.filter((element) => status.missing[element.key] > 0).length > 1;
  const verdict =
    status.totalMissing === 0
      ? en
        ? "The ones I know are capped: nothing to fix here."
        : "Las que sé están en el tope: aquí no hay nada que arreglar."
      : en
        ? `You're short by ${missingLine(status, en)}${several ? `: ${status.totalMissing} points in all` : ""}.`
        : `Te faltan ${missingLine(status, en)}${several ? `: ${status.totalMissing} puntos en total` : ""}.`;
  const unknown =
    status.unknown.length === 0
      ? ""
      : en
        ? `I don't know your ${listOf(status.unknown.map((key) => elementName(key, en)), en)} resistance: add it to your character.`
        : `No sé tu resistencia al ${listOf(status.unknown.map((key) => elementName(key, en)), en)}: apúntala en tu personaje.`;
  // Pregunta por el caos: se dice lo que lleva y que aquí solo se cuentan las tres elementales.
  const chaosValue = profile.resistances.chaos;
  const chaos = !/caos|chaos/.test(normalizedQuestion)
    ? ""
    : en
      ? `${chaosValue === null ? "I don't know your chaos resistance" : `Your chaos resistance is ${pct(chaosValue, en)}`}. Here I only count fire, cold and lightning, the three the guides ask you to cap first.`
      : `${chaosValue === null ? "Tu resistencia al caos no la sé" : `De caos llevas ${pct(chaosValue, en)}`}. Aquí solo cuento fuego, hielo y rayo, las tres que las guías piden llenar primero.`;
  const maps = minus(pct(MAPS_PENALTY, en));
  const where =
    status.source === "pob"
      ? status.pobPenalty === MAPS_PENALTY
        ? en
          ? `The numbers come from your PoB2 code, which already takes off what maps remove (${maps}).`
          : `Los números salen de tu código de PoB2, que ya descuenta lo que quitan los mapas (${maps}).`
        : en
          ? `Your PoB2 code has a ${minus(pct(status.pobPenalty ?? 0, en))} penalty set; maps take off ${maps}, and I've done that sum for you.`
          : `Tu código de PoB2 lleva puesta una penalización de ${minus(pct(status.pobPenalty ?? 0, en))}; los mapas quitan ${maps}, y esa cuenta ya te la he hecho.`
      : en
        ? `These are the numbers on your character. If you wrote them down before reaching maps, check your sheet again: maps take off ${maps}.`
        : `Son los números que hay en tu personaje. Si los apuntaste antes de llegar a mapas, vuelve a mirar tu hoja: los mapas quitan ${maps}.`;

  const style = gems ? playStyleOf(gems, profile, damageSkillsOf(gems, profile, lang)) : NO_STYLE;
  const pieces = piecesOf(profile, style);
  const steps: string[] = [];
  if (status.totalMissing > 0 && pieces.length > 0) {
    const socket = emptySocketLine(pieces, status, en);
    if (socket) steps.push(socket);
    // Las mismas tres, y en el mismo orden, que en «¿qué cambio de mi equipo?».
    const weakest = weakestPieces(pieces, style, true);
    if (weakest.length > 0) {
      const names = weakest.map((piece) => `${quote(piece.item.name, en)} (${en ? SLOT_NAME[piece.kind].en : SLOT_NAME[piece.kind].es}, ${pct(piece.elemental, en)})`);
      steps.push(
        en
          ? `The items that give you the least, between resistance and life: ${listOf(names, en)}.`
          : `Las piezas que menos te dan, entre resistencia y vida: ${listOf(names, en)}.`,
      );
    }
    const rings = pieces.filter((piece) => piece.kind === "ring");
    if (rings.length > 0 && rings.some((piece) => piece.elemental < RING_CAP)) {
      const give = listOf(rings.map((piece) => pct(piece.elemental, en)), en);
      steps.push(
        en
          ? `Your ${rings.length === 1 ? "ring gives" : "rings give"} ${give}: a ring can give about ${pct(RING_CAP, en)}.`
          : `${rings.length === 1 ? "Tu anillo da" : "Tus anillos dan"} ${give}: un anillo puede dar unos ${pct(RING_CAP, en)}.`,
      );
    }
  }
  const stepsBlock = steps.length > 0 ? `${en ? "Where to start:" : "Por dónde empezar:"}\n${steps.map((step) => `• ${step}`).join("\n")}` : "";
  const next =
    status.totalMissing === 0
      ? ""
      : pieces.length > 0
        ? en
          ? "What to ask of each item and how to search for it on the market: “What should I change in my gear?” or “Which rings should I look for?”."
          : "Qué pedir en cada pieza y cómo buscarla en el mercado: «¿Qué cambio de mi equipo?» o «¿Qué anillos busco?»."
        : en
          ? "I can't see your gear: paste your PoB2 code and I'll tell you which item to change."
          : "No veo tu equipo: pega tu código de PoB2 y te digo qué pieza cambiar.";
  const source = en ? "This comes from your character and the site's guides, no AI." : "Sale de tu personaje y de las guías de la web, sin IA.";
  return [`${have} ${verdict}`, unknown, chaos, where, stepsBlock, next, source].filter(Boolean).join("\n\n");
}

// ---------------------------------------------------------------------------
// «¿Qué anillos busco?», «¿qué cambio de mi equipo?»
// ---------------------------------------------------------------------------

const GEAR_WORD = /\b(?:equipo|equipamiento|piezas?|gear|equipment)\b/;
/** Buscar, comprar, cambiar o mejorar: verbos que solos ya piden una pieza. */
const SEARCH_VERB =
  /\b(?:busco|buscar|buscando|buscaria|compro|comprar|compraria|cambio|cambiar|cambiaria|mejoro|mejorar|mejoraria|pido|pedir|pedirle|upgrade|upgrades|replace|change|buy|look for|looking for|search for)\b/;
/** «¿Qué botas me pongo?», «¿qué casco me conviene?»: solo valen con el hueco dicho. */
const WHICH_TO_WEAR =
  /\b(?:que|cual|cuales|which|what)\b.{0,40}\b(?:pongo|llevo|llevar|necesito|conviene|convienen|uso|usar|wear|use|need|get)\b/;
const NOT_GEAR =
  /\b(?:gemas?|asistencias?|habilidad(?:es)?|hechizos?|pasivas?|arbol|joyas?|frascos?|runas?|gems?|supports?|skills?|spells?|passives?|tree|jewels?|flasks?|runes?)\b/;

/** El hueco por el que pregunta, o null si pregunta por el equipo entero. */
function askedSlot(q: string): SlotKind | null {
  const entry = SLOT_WORDS.find((candidate) => candidate.asks.test(q));
  if (!entry) return null;
  return SLOT_KIND[entry.slots[0] as Item["slot"]] ?? null;
}

export function isGearSearchQuestion(normalizedQuestion: string): boolean {
  const q = ` ${normalizedQuestion} `;
  if (NOT_GEAR.test(q) || isItemSwapQuestion(normalizedQuestion)) return false;
  const slot = askedSlot(q) !== null;
  return ((slot || GEAR_WORD.test(q)) && SEARCH_VERB.test(q)) || (slot && WHICH_TO_WEAR.test(q));
}

/** Los pasos de la búsqueda en el buscador oficial, con los filtros por su nombre. */
function marketSteps(plan: SlotPlan, ask: ResistanceAsk, level: number | null, en: boolean): string {
  const stat = present([
    ask.target > 0 &&
      (en
        ? `${quote("+#% total Elemental Resistance", en)} with a minimum of ${ask.target}`
        : `${quote("+#% total Elemental Resistance", en)} con mínimo ${ask.target}`),
    ...plan.first.map((wish) => quote(wish.filter, en)),
  ]);
  const top = ask.target > 0 ? ask.need[0] : undefined;
  const lines = present([
    `${quote("Type Filters", en)} → ${quote("Item Category", en)}: ${plan.category}.`,
    stat.length > 0 && `${quote("Stat Filters", en)}: ${listOf(stat, en)}.`,
    plan.extras.length > 0 &&
      (en
        ? `To narrow it down, add one: ${listOf(plan.extras.map((wish) => quote(wish.filter, en)), en, true)}.`
        : `Para afinar, añade uno: ${listOf(plan.extras.map((wish) => quote(wish.filter, en)), en, true)}.`),
    top !== undefined &&
      (en
        ? `For ${elementName(top.key, en)} alone, the one you need most: ${quote(ELEMENTS.find((element) => element.key === top.key)!.filter, en)}.`
        : `Solo para ${elementName(top.key, en)}, la que más necesitas: ${quote(ELEMENTS.find((element) => element.key === top.key)!.filter, en)}.`),
    level !== null &&
      (en
        ? `${quote("Requirements", en)} → ${quote("Level", en)}: maximum ${level}, your level, so you can wear it.`
        : `${quote("Requirements", en)} → ${quote("Level", en)}: máximo ${level}, tu nivel, para que te la puedas poner.`),
  ]);
  const head = en
    ? "On the official trade site (pathofexile.com → “Trade”; the filters are in English):"
    : "En la web oficial de comercio (pathofexile.com → «Trade»; los filtros van en inglés):";
  return `${head}\n${lines.map((line) => `• ${line}`).join("\n")}`;
}

const NO_PRICES = {
  es: "No sé precios ni qué hay hoy a la venta: aquí no tengo el mercado.",
  en: "I don't know prices or what's for sale today: I don't have the market here.",
};

function generalGearAnswer(kind: SlotKind | null, en: boolean): string {
  const what =
    kind === "boots"
      ? en
        ? "On boots: movement speed first, then life and the resistances you lack."
        : "En unas botas: primero velocidad de movimiento, luego vida y las resistencias que te falten."
      : kind === "ring"
        ? en
          ? "On a ring: the resistances you lack and life, plus one line for your damage (cast speed if you cast spells, added damage to attacks if you hit with a weapon)."
          : "En un anillo: las resistencias que te falten y vida, y una línea para tu daño (velocidad de lanzamiento si lanzas hechizos, daño añadido a los ataques si pegas con arma)."
        : en
          ? "On almost every item: life and the resistances you lack to reach 75% in fire, cold and lightning. On boots, movement speed too."
          : "En casi todas las piezas: vida y las resistencias que te falten para el 75 % en fuego, hielo y rayo. En las botas, además, velocidad de movimiento.";
  const depends = en
    ? "The rest depends on your character: how much resistance you lack and what you deal damage with. Show me your character with your PoB2 code and I'll tell you what to ask of each item and which filters to use on the market."
    : "Lo demás depende de tu personaje: cuánta resistencia te falta y con qué pegas. Enséñame tu personaje con tu código de PoB2 y te digo qué pedir en cada pieza y qué filtros poner en el mercado.";
  const source = en
    ? "This comes from the lines each item type can roll (poe2db), no AI."
    : "Sale de las líneas que puede traer cada pieza (poe2db), sin IA.";
  return [what, depends, source].join("\n\n");
}

/** «Entre los dos necesitas 72 de fuego, 55 de rayo y 31 de hielo…»: la cuenta al cambiar varias piezas del mismo hueco. */
function sharedNeedSentence(ask: ResistanceAsk, worn: readonly Piece[], en: boolean): string {
  if (ask.target === 0 || worn.length < 2) return "";
  const parts = ask.need.map((entry) => (en ? `${entry.value} ${elementName(entry.key, en)}` : `${entry.value} de ${elementName(entry.key, en)}`));
  const short = ask.need.reduce((total, entry) => total + entry.value, 0) - ask.target * worn.length;
  const rest =
    short > 0
      ? en
        ? ` With ${worn.length === 2 ? "two" : worn.length} at ${pct(ask.target, en)} you're still ${short} points short: the rest comes from another item or a rune.`
        : ` Con ${worn.length === 2 ? "dos" : worn.length} de ${pct(ask.target, en)} te quedas a ${short} puntos: el resto, con otra pieza o una runa.`
      : "";
  return en
    ? `Between them you need ${listOf(parts, en)}: what you lack plus what you lose by taking these off.${rest}`
    : `Entre ${worn.length === 2 ? "los dos" : "todos"} necesitas ${listOf(parts, en)}: lo que te falta más lo que pierdes al quitarte estos.${rest}`;
}

/** «Con eso cubres 32 de los 97 puntos que te faltan»: una sola pieza. */
function coverSentence(ask: ResistanceAsk, status: ResistanceStatus | null, worn: readonly Piece[], en: boolean): string {
  if (ask.target === 0 || !status || worn.length !== 1) return "";
  const gain = ask.target - worn[0]!.elemental;
  if (gain <= 0) return "";
  const top = ask.need.slice(0, 2).map((entry) => elementName(entry.key, en));
  const which = top.length === 0 ? "" : en ? ` Look for ${listOf(top, en)} above all.` : ` Que sea sobre todo de ${listOf(top, en)}.`;
  if (gain >= status.totalMissing) return which.trim();
  return en
    ? `That covers ${gain} of the ${status.totalMissing} points you lack.${which}`
    : `Con eso cubres ${gain} de los ${status.totalMissing} puntos que te faltan.${which}`;
}

/**
 * Qué buscar en un hueco, o qué piezas cambiar primero, con los números del
 * personaje. null si la pregunta no va de eso.
 */
export function answerGearSearchQuestion(
  gems: GemKnowledge | null,
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  if (!isGearSearchQuestion(normalizedQuestion)) return null;
  const en = lang === "en";
  const kind = askedSlot(` ${normalizedQuestion} `);
  const style = gems ? playStyleOf(gems, profile, damageSkillsOf(gems, profile, lang)) : NO_STYLE;
  const pieces = piecesOf(profile, style);
  const status = resistanceStatus(profile);
  if (!profile || (pieces.length === 0 && status === null)) return generalGearAnswer(kind, en);

  const level = profile.levelSource === "placeholder" || profile.level <= 0 ? null : profile.level;
  const needLine =
    status === null
      ? en
        ? "I don't know your resistances: add them to your character and I'll tell you how much to ask for."
        : "No sé tus resistencias: apúntalas en tu personaje y te digo cuánta pedir."
      : status.totalMissing === 0
        ? en
          ? `Your resistances are at the ${pct(CAP, en)} cap for maps: with the new item, don't let them drop.`
          : `Tus resistencias están en el tope del ${pct(CAP, en)} para mapas: con la pieza nueva, que no bajen.`
        : en
          ? `For the ${pct(CAP, en)} cap in maps you're short by ${missingLine(status, en)} (${status.totalMissing} points).`
          : `Para el ${pct(CAP, en)} en mapas te faltan ${missingLine(status, en)} (${status.totalMissing} puntos).`;
  const styleLine = style.known
    ? ""
    : en
      ? "I don't know what you deal damage with, so I'm only asking for defence here."
      : "No sé con qué pegas, así que aquí solo pido defensa.";

  // Un hueco concreto: qué da lo que lleva, qué pedir y cómo buscarlo.
  if (kind !== null) {
    const worn = pieces.filter((piece) => piece.kind === kind);
    const plan = planFor(kind, worn[0]?.item ?? null, style);
    const name = en ? SLOT_NAME[kind].en : SLOT_NAME[kind].es;
    if (!plan) {
      const wearing = worn.length > 0 ? (en ? `You wear ${quote(worn[0]!.item.name, en)}. ` : `Llevas ${quote(worn[0]!.item.name, en)}. `) : "";
      return [
        en
          ? `${wearing}I don't have the list of lines for that kind of ${name} yet, and I won't make one up.`
          : `${wearing}De ese tipo de ${name} aún no tengo la lista de líneas, y no me la voy a inventar.`,
        en
          ? "What I can do: compare two of them. Guides → open your act → “Gems and items” → “Compare an item”."
          : "Lo que sí puedo: comparar dos. Guías → abre tu acto → «Gemas y piezas» → «Compara una pieza».",
      ].join("\n\n");
    }
    const ask = resistanceAsk(status, plan, worn);
    const slotNames = SLOT_NAME[kind];
    const now =
      worn.length === 0
        ? en
          ? `I can't see what you wear as your ${name}.`
          : `No veo qué llevas de ${name}.`
        : worn.length === 1
          ? `${en ? "You wear" : "Llevas"} ${quote(worn[0]!.item.name, en)}${plan.resCap > 0 ? `: ${givesText(worn[0]!, en)}` : ""}.`
          : `${en ? `Your ${slotNames.enPlural}:` : `Tus ${slotNames.esPlural}:`}\n${worn.map((piece) => `• ${quote(piece.item.name, en)}: ${givesText(piece, en)}.`).join("\n")}`;
    const noRes =
      plan.resCap === 0
        ? en
          ? "This kind of weapon doesn't roll resistances: those go on other items."
          : "Este tipo de arma no trae resistencias: esas van en otras piezas."
        : "";
    // «Que no gaste líneas en…» solo donde esas líneas pueden salir (poe2db) o si ya lleva alguna.
    const canWaste = ["ring", "amulet", "gloves", "helmet"].includes(kind) || worn.some((piece) => piece.wasted.length > 0);
    // Una pieza que ya da tanta resistencia como cabe pedirle no es por la que empezar.
    const alreadyGood =
      worn.length === 1 && plan.resCap > 0 && worn[0]!.elemental >= plan.resCap && status !== null && status.totalMissing > 0
        ? en
          ? "It already gives a lot of resistance: it isn't the item to start with."
          : "Ya te da mucha resistencia: no es la pieza por la que empezar."
        : "";
    const asking = present([...askLines(plan, ask, en, worn.length > 1), canWaste && avoidSentence(style, worn, en), noRes]);
    const sums = [sharedNeedSentence(ask, worn, en), coverSentence(ask, status, worn, en)].filter(Boolean).join(" ");
    return [
      worn.length > 1 ? now : [now, alreadyGood, plan.resCap > 0 ? needLine : ""].filter(Boolean).join(" "),
      worn.length > 1 && plan.resCap > 0 ? needLine : "",
      asking.length > 0 ? `${en ? "What to ask for:" : "Qué pedir:"}\n${asking.map((line) => `• ${line}`).join("\n")}` : "",
      sums,
      styleLine,
      marketSteps(plan, ask, level, en),
      `${NO_PRICES[lang]} ${SOURCE[lang]}`,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  // El equipo entero: las tres piezas que menos dan, y qué pedirle a cada una.
  const short = status !== null && status.totalMissing > 0;
  const ranked = weakestPieces(pieces, style, short);
  if (ranked.length === 0) return generalGearAnswer(null, en);
  const lines = ranked.map((piece, index) => {
    const plan = planFor(piece.kind, piece.item, style)!;
    const ask = resistanceAsk(status, plan, [piece]);
    const slot = en ? SLOT_NAME[piece.kind].en : SLOT_NAME[piece.kind].es;
    return `${index + 1}. ${quote(piece.item.name, en)} (${slot}): ${givesText(piece, en)}. ${[shortAsk(plan, ask, en), wastedShort(piece, en)].filter(Boolean).join(" ")}`;
  });
  const lead = short
    ? en
      ? `${needLine} Start with the items that give you the least:`
      : `${needLine} Empieza por las piezas que menos te dan:`
    : en
      ? `${needLine} These are the items with the most room to improve:`
      : `${needLine} Estas son las piezas con más margen:`;
  const socket = emptySocketLine(pieces, status, en);
  const firstSlot = SLOT_NAME[ranked.find((piece) => piece.kind !== "ring")?.kind ?? "helmet"];
  const next = en
    ? `For the market search of one of them, ask me about it: “Which rings should I look for?”, “Which ${firstSlot.en} should I look for?”.`
    : `Para la búsqueda en el mercado de una, pregúntame por ella: «¿Qué anillos busco?», «¿Qué ${firstSlot.es} busco?».`;
  const limits = en
    ? "I sort them by the resistance and life they give; I don't look at prices or work out your damage."
    : "Las ordeno por la resistencia y la vida que dan; no miro precios ni calculo tu daño.";
  return [
    `${lead}\n${lines.join("\n")}`,
    wastedWhy(ranked, en),
    socket ? `${en ? "Before you buy:" : "Antes de comprar:"} ${socket}` : "",
    styleLine,
    next,
    `${limits} ${SOURCE[lang]}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// Lo mismo, en frases sueltas de una línea (para el overlay)
// ---------------------------------------------------------------------------

const IN_SLOT: Partial<Record<SlotKind, string>> = {
  helmet: "en el casco",
  body: "en la armadura",
  gloves: "en los guantes",
  boots: "en las botas",
  offhand: "en la mano secundaria",
};

export interface GearShortItem {
  /** Estable mientras la pieza y lo que se le pide no cambien. */
  id: string;
  kind: "equipo" | "runa";
  /** Una línea en español: «Guantes: vida y unos 10 % de resistencia». */
  text: string;
}

/**
 * Lo que «¿qué cambio de mi equipo?» aconseja, sin prosa: el hueco de runa
 * vacío y las piezas por las que empezar, una línea cada cosa. Mismas piezas y
 * mismo orden que la respuesta larga; aquí no se decide nada nuevo.
 *
 * La línea es más corta que allí, porque tiene que caber en el overlay: lo
 * imprescindible del hueco (vida, velocidad, la resistencia que falta) y, de
 * lo demás, solo la vida cuando va corto de ella (`lowLife`). Donde no hay
 * nada imprescindible, las dos primeras cosas que le sirven.
 */
export function gearShortList(gems: GemKnowledge | null, profile: CharacterProfile, lowLife = false): GearShortItem[] {
  const style = gems ? playStyleOf(gems, profile, damageSkillsOf(gems, profile, "es")) : NO_STYLE;
  const pieces = piecesOf(profile, style);
  const status = resistanceStatus(profile);
  const short = status !== null && status.totalMissing > 0;
  const list: GearShortItem[] = [];
  const socket = pieces.find((entry) => entry.emptySockets > 0 && IN_SLOT[entry.kind] !== undefined);
  if (socket) {
    // Con resistencias por llenar se dice qué runa; sin eso, solo que el hueco está vacío: qué runa conviene no se sabe.
    const worst = short ? [...ELEMENTS].sort((a, b) => status.missing[b.key] - status.missing[a.key])[0]! : null;
    list.push({
      id: `runa:${socket.kind}:${worst?.key ?? "vacio"}`,
      kind: "runa",
      text: worst ? `Runa de ${worst.es} ${IN_SLOT[socket.kind]} (tiene un hueco vacío)` : `Hueco de runa vacío ${IN_SLOT[socket.kind]}`,
    });
  }
  for (const piece of weakestPieces(pieces, style, short)) {
    const plan = planFor(piece.kind, piece.item, style)!;
    const ask = resistanceAsk(status, plan, [piece]);
    const must = present([...wishNames(plan.first, false), ask.target > 0 && `unos ${pct(ask.target, false)} de resistencia`]);
    const extras = wishNames(plan.extras, false);
    const life = lowLife && extras.includes(LIFE.es) && !must.includes(LIFE.es) ? [LIFE.es] : [];
    const want = must.length > 0 || life.length > 0 ? listOf([...must, ...life], false) : listOf(extras.slice(0, 2), false, true);
    if (!want) continue;
    // Anillos hay dos: con el nombre se sabe cuál.
    const which = piece.kind === "ring" ? ` ${quote(piece.item.name, false)}` : "";
    list.push({ id: `equipo:${piece.item.slot}:${want}`, kind: "equipo", text: `${capital(SLOT_NAME[piece.kind].es)}${which}: ${want}` });
  }
  return list;
}
