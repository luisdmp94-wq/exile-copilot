/**
 * «Me matan mucho», «no aguanto nada», ya en mapas (5-12-2026).
 *
 * Caso real: la arquera de veneno de Luis (Rastreadora, nivel 78). El Mentor
 * contestaba una línea con jerga: «La heurística de 30 de vida por nivel
 * sugiere que estás por debajo de lo sostenible para tu nivel». Lo que le
 * sirvió, dicho a mano: qué pieza admite más vida de la que lleva (y cuál no
 * lleva resistencias, que es la fácil de cambiar), que tiene mucha evasión y
 * ninguna pieza con desvío, la resistencia al caos y un frasco de vida muy por
 * detrás de su nivel.
 *
 * Todo con reglas y datos, sin IA:
 *  - la vida, las defensas, las resistencias y las piezas salen del personaje;
 *  - lo más que da el juego en cada tipo de pieza sale de la tabla de líneas
 *    del juego (`server/data/itemModPool.json`).
 * Lo que no hay: qué le mata (qué jefe, qué golpe), cuánto daño recibe ni qué
 * le quita exactamente a un golpe el desvío. Se dice.
 *
 * Solo en mapas: lo más que da el juego en una pieza pide nivel de objeto alto,
 * y a un personaje de los actos esos topes no le valen.
 */
import type { CharacterProfile, Item } from "../../shared/domain.js";
import { resistancesFromItems } from "../../shared/itemResistances.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { GUIDE_RESISTANCES } from "./basicsQuestions.js";
import { readableLines } from "./damageSkills.js";
import { isInMaps, resistanceStatus } from "./gearAdvice.js";
import { loadItemModPool, poolMod, type ItemModPool, type PoolMod } from "./itemModPool.js";

const CAP = GUIDE_RESISTANCES.cap;
/** La referencia de vida de la web (`LIFE_PER_LEVEL` del motor): no es un dato del juego y se dice. */
const LIFE_PER_LEVEL = 30;

const quote = (text: string, en: boolean) => (en ? `“${text}”` : `«${text}»`);
const pct = (value: number | string, en: boolean) => `${value}${en ? "%" : " %"}`;
const present = <T>(values: ReadonlyArray<T | false | null | undefined | "">): T[] =>
  values.filter((value): value is T => value !== false && value !== null && value !== undefined && value !== "");
const listOf = (parts: readonly string[], en: boolean): string =>
  parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${en ? "and" : "y"} ${parts[parts.length - 1]}`;

// ---------------------------------------------------------------------------
// Las piezas que lleva y lo que da cada una
// ---------------------------------------------------------------------------

type Kind = "ring" | "amulet" | "belt" | "helmet" | "body" | "gloves" | "boots";

const KIND_OF: Partial<Record<Item["slot"], Kind>> = {
  ring1: "ring",
  ring2: "ring",
  amulet: "amulet",
  belt: "belt",
  helmet: "helmet",
  body: "body",
  gloves: "gloves",
  boots: "boots",
};

const KIND: Record<Kind, { es: string; en: string; pool: string; esThe: string; enThe: string; esPlural: string; enPlural: string }> = {
  ring: { es: "anillo", en: "ring", pool: "Ring", esThe: "El anillo", enThe: "The ring", esPlural: "anillos", enPlural: "rings" },
  amulet: { es: "amuleto", en: "amulet", pool: "Amulet", esThe: "El amuleto", enThe: "The amulet", esPlural: "amuletos", enPlural: "amulets" },
  belt: { es: "cinturón", en: "belt", pool: "Belt", esThe: "El cinturón", enThe: "The belt", esPlural: "cinturones", enPlural: "belts" },
  helmet: { es: "casco", en: "helmet", pool: "Helmet", esThe: "El casco", enThe: "The helmet", esPlural: "cascos", enPlural: "helmets" },
  body: { es: "armadura", en: "body armour", pool: "Body Armour", esThe: "La armadura", enThe: "The body armour", esPlural: "armaduras", enPlural: "body armours" },
  gloves: { es: "guantes", en: "gloves", pool: "Gloves", esThe: "Los guantes", enThe: "The gloves", esPlural: "guantes", enPlural: "gloves" },
  boots: { es: "botas", en: "boots", pool: "Boots", esThe: "Las botas", enThe: "The boots", esPlural: "botas", enPlural: "boots" },
};

const LIFE_KEY = "+# to maximum life";
const LIFE_FILTER = "+# to maximum Life";
const CHAOS_KEY = "+#% to chaos resistance";
const CHAOS_FILTER = "+#% to Chaos Resistance";
const LIFE_LINE = /^\+?(\d+)(?:\([^)]*\))?\s+(?:to maximum life|a la vida máxima)$/i;
/** «Gain Deflection Rating equal to (24—26)% of Evasion Rating». */
const DEFLECTION_MOD = /deflection rating equal to/i;
const DEFLECTION_LINE = /\bdeflection\b|desv[ií]o/i;
/** Las piezas en las que el juego da la línea de desvío, en el orden en que se nombran. */
const DEFLECTION_KINDS: readonly Kind[] = ["body", "helmet", "boots", "gloves"];

/** «(150—174)» → 174: lo más alto del mejor tramo de una línea. */
function topOf(mod: PoolMod | null): number | null {
  const range = mod ? /\((\d+)—(\d+)\)/.exec(mod.en) : null;
  return range ? Number(range[2]) : null;
}
/** «(24—26)» de una línea, tal cual, para enseñarlo. */
const rangeOf = (mod: PoolMod): string | null => /\(([\d.]+—[\d.]+)\)/.exec(mod.en)?.[1] ?? null;

interface Piece {
  item: Item;
  kind: Kind;
  name: string;
  life: number;
  /** Lo más que da el juego de vida en ese tipo de pieza; null si no hay tabla. */
  lifeTop: number | null;
  /** Resistencia elemental que da entre todas sus líneas. */
  elemental: number;
  res: { fire: number; cold: number; lightning: number };
  unique: boolean;
}

function piecesOf(profile: CharacterProfile, pool: ItemModPool | null): Piece[] {
  return profile.items.flatMap((item) => {
    const kind = KIND_OF[item.slot];
    if (!kind) return [];
    let life = 0;
    for (const line of readableLines(item)) {
      const match = LIFE_LINE.exec(line);
      if (match) life += Number(match[1]);
    }
    const totals = resistancesFromItems([item]);
    const res = { fire: totals.fire ?? 0, cold: totals.cold ?? 0, lightning: totals.lightning ?? 0 };
    return [
      {
        item,
        kind,
        name: item.name || item.baseType || "",
        life,
        lifeTop: topOf(poolMod(pool, KIND[kind].pool, LIFE_KEY)),
        elemental: res.fire + res.cold + res.lightning,
        res,
        unique: item.rarity === "unique",
      },
    ];
  });
}

/** Menos que esto no merece cambiar una pieza. */
const MIN_LIFE_GAP = 30;
/**
 * Por cuál empezar: la que más vida puede ganar y menos resistencia se lleva al
 * quitarla. Cada dos puntos de resistencia que da pesan como uno de vida que
 * falta: reponerlos en otra pieza cuesta.
 */
const swapScore = (piece: Piece) => (piece.lifeTop ?? 0) - piece.life - piece.elemental / 2;

function lifeCandidates(pieces: readonly Piece[]): Piece[] {
  return pieces
    .filter((piece) => !piece.unique && piece.lifeTop !== null && piece.lifeTop - piece.life >= MIN_LIFE_GAP)
    .sort((a, b) => swapScore(b) - swapScore(a));
}

// ---------------------------------------------------------------------------
// El frasco de vida
// ---------------------------------------------------------------------------

const LIFE_FLASK = /\blife flask\b|\bfrasco de vida\b/i;
/** La base más alta de frasco de vida del juego (nombres de `server/data/pob/item-translations.json`). */
const TOP_FLASK = { en: "Ultimate Life Flask", es: "Frasco de vida definitivo" };
const TOP_FLASK_NAME = /\bultimate life flask\b|\bfrasco de vida definitivo\b/i;
/** Tantos niveles por detrás ya es un frasco viejo. */
const OLD_FLASK = 15;

function oldLifeFlask(profile: CharacterProfile, level: number): Item | null {
  for (const item of profile.items) {
    if (item.slot !== "flask") continue;
    const text = `${item.baseType ?? ""} ${item.name ?? ""}`;
    if (!LIFE_FLASK.test(text) || TOP_FLASK_NAME.test(text)) continue;
    if (item.rarity === "unique" || typeof item.itemLevel !== "number") continue;
    if (level - item.itemLevel >= OLD_FLASK) return item;
  }
  return null;
}

// ---------------------------------------------------------------------------
// La respuesta
// ---------------------------------------------------------------------------

const ELEMENT_NAME = { fire: { es: "fuego", en: "fire" }, cold: { es: "hielo", en: "cold" }, lightning: { es: "rayo", en: "lightning" } } as const;

function resistanceText(res: Piece["res"], en: boolean): string {
  const parts = (Object.keys(ELEMENT_NAME) as Array<keyof typeof ELEMENT_NAME>)
    .filter((key) => res[key] > 0)
    .map((key) => (en ? `${res[key]}% ${ELEMENT_NAME[key].en}` : `${res[key]} % de ${ELEMENT_NAME[key].es}`));
  return parts.length === 0 ? (en ? "no resistances" : "sin resistencias") : listOf(parts, en);
}

function sourceLine(pool: ItemModPool | null, en: boolean): string {
  const lines = pool
    ? en
      ? `the lines the game itself gives each item type (its files, version ${pool.patch})`
      : `las líneas que el propio juego da a cada tipo de pieza (sus archivos, versión ${pool.patch})`
    : en
      ? "the lines each item type can roll"
      : "las líneas que puede traer cada tipo de pieza";
  return en ? `This comes from your character and ${lines}. No AI.` : `Sale de tu personaje y de ${lines}. Sin IA.`;
}

/**
 * Qué hacer para aguantar más, con las piezas y los números del personaje.
 * null si no hay personaje con equipo, si aún no está en mapas o si no se ve
 * nada que decirle: entonces contesta lo de siempre.
 */
export function answerSurvivalQuestion(
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  if (!profile || isVisitorProfile(profile) || profile.items.length === 0) return null;
  if (profile.levelSource === "placeholder" || !isInMaps(normalizedQuestion, profile)) return null;
  const en = lang === "en";
  const pool = loadItemModPool();
  const level = profile.level;
  const pieces = piecesOf(profile, pool);
  if (pieces.length === 0) return null;

  // 1. Resistencias elementales por debajo del tope: lo primero, y ya tiene su respuesta.
  const status = resistanceStatus(profile);
  const missing = status
    ? (Object.keys(ELEMENT_NAME) as Array<keyof typeof ELEMENT_NAME>)
        .filter((key) => status.missing[key] > 0)
        .map((key) => (en ? `${status.missing[key]} ${ELEMENT_NAME[key].en}` : `${status.missing[key]} de ${ELEMENT_NAME[key].es}`))
    : [];
  const resistanceLine =
    missing.length > 0
      ? en
        ? `Resistances first: you're ${listOf(missing, en)} short of ${pct(CAP, en)}. Ask me “What should I buy?”.`
        : `Primero las resistencias: te faltan ${listOf(missing, en)} para el ${pct(CAP, en)}. Pregúntame «¿Qué me compro?».`
      : null;

  // 2. La vida, pieza a pieza.
  const candidates = lifeCandidates(pieces);
  const lifeLine = (() => {
    const first = candidates[0];
    if (!first) return null;
    const easy = first.elemental === 0;
    const gives = first.life > 0 ? (en ? `gives ${first.life}` : `da ${first.life}`) : en ? "gives none" : "no da nada";
    const text = en
      ? `${quote(first.name, en)} (${KIND[first.kind].en}) ${gives} and the game gives up to ${first.lifeTop}.${easy ? " It carries no resistances: it's the easiest one to swap." : ""}`
      : `${quote(first.name, en)} (${KIND[first.kind].es}) ${gives} y el juego da hasta ${first.lifeTop}.${easy ? " No lleva resistencias: es la más fácil de cambiar." : ""}`;
    return `${en ? "Life" : "Vida"}: ${text}`;
  })();

  // 3. Mucha evasión y ninguna pieza con desvío.
  const evasion = profile.evasion ?? 0;
  const deflectionMods = DEFLECTION_KINDS.flatMap((kind) => {
    const mod = pool?.classes[KIND[kind].pool]?.mods.find((entry) => DEFLECTION_MOD.test(entry.en)) ?? null;
    return mod ? [{ kind, mod }] : [];
  });
  const wearsDeflection = profile.items.some(
    (item) => item.slot !== "weapon2" && item.slot !== "offhand2" && readableLines(item).some((line) => DEFLECTION_LINE.test(line)),
  );
  const evasionBuild = evasion >= 1000 && evasion > (profile.armour ?? 0);
  const deflection = evasionBuild && !wearsDeflection && deflectionMods.length > 0 ? deflectionMods : [];
  /** El nombre del filtro del buscador: la línea en inglés con «#» en vez del tramo. */
  const deflectionFilter = deflection[0] ? deflection[0].mod.en.replace(/\([^)]*\)/, "#") : "";
  const deflectionName = deflection[0] ? (en ? deflectionFilter : capitalise(deflection[0].mod.keyEs)) : "";
  const deflectionLine =
    deflection.length > 0
      ? en
        ? `Deflection: you have ${evasion} evasion and no item with deflection. ${capitalise(listOf(deflection.map((entry) => KIND[entry.kind].enPlural), en))} can roll it.`
        : `Desvío: tienes ${evasion} de evasión y ninguna pieza con desvío. Lo traen ${listOf(deflection.map((entry) => KIND[entry.kind].esPlural), en)}.`
      : null;

  // 4. La resistencia al caos.
  const chaos = profile.resistances.chaos;
  const chaosTop = topOf(poolMod(pool, "Ring", CHAOS_KEY));
  const chaosLine =
    typeof chaos === "number" && CAP - chaos >= 15
      ? en
        ? `Chaos: ${pct(chaos, en)} resistance and the cap is ${pct(CAP, en)}.${chaosTop ? ` A rare item rolls up to +${pct(chaosTop, en)}.` : ""}`
        : `Caos: ${pct(chaos, en)} de resistencia y el tope es ${pct(CAP, en)}.${chaosTop ? ` Una pieza rara da hasta +${pct(chaosTop, en)}.` : ""}`
      : null;

  // 5. El frasco de vida, si se quedó atrás.
  const flask = oldLifeFlask(profile, level);
  const flaskLine = flask
    ? en
      ? `Life flask: it's item level ${flask.itemLevel} and you're level ${level}. The highest base is ${quote(TOP_FLASK.en, en)}.`
      : `Frasco de vida: es de nivel de objeto ${flask.itemLevel} y vas por el ${level}. La base más alta es ${quote(TOP_FLASK.es, en)} (${quote(TOP_FLASK.en, en)}).`
    : null;

  const life = typeof profile.life === "number" ? profile.life : null;
  // Con la vida por encima de la referencia de la web, la vida no es lo primero: va al final.
  const lifeFine = life !== null && life >= level * LIFE_PER_LEVEL;
  const steps = lifeFine
    ? present([resistanceLine, deflectionLine, chaosLine, flaskLine, lifeLine])
    : present([resistanceLine, lifeLine, deflectionLine, chaosLine, flaskLine]);
  if (steps.length === 0) return null;
  const shown = steps.slice(0, 4);
  const later = steps.slice(4);

  const lead = lifeFine
    ? en
      ? `You have ${life} life at level ${level}: life is fine. Where you can still get tankier, in order:`
      : `Tienes ${life} de vida a nivel ${level}: de vida vas bien. Donde aún puedes ganar aguante, por orden:`
    : life !== null
      ? en
        ? `You have ${life} life at level ${level}. To take more punishment, in order:`
        : `Tienes ${life} de vida a nivel ${level}. Para aguantar más, por orden:`
      : en
        ? "To take more punishment, in order:"
        : "Para aguantar más, por orden:";

  // --- El detalle plegado ---
  const pieceLines = [...pieces]
    // Las únicas, al final: no entran en la cuenta.
    .sort((a, b) => Number(a.unique) - Number(b.unique) || swapScore(b) - swapScore(a))
    .map((piece) => {
      const top = piece.lifeTop !== null ? (en ? ` (the game gives up to ${piece.lifeTop})` : ` (el juego da hasta ${piece.lifeTop})`) : "";
      const lifeText = piece.life > 0 ? (en ? `${piece.life} life${top}` : `${piece.life} de vida${top}`) : en ? `no life${top}` : `sin vida${top}`;
      const unique = piece.unique ? (en ? " It's unique: I can't judge what makes it special, so I leave it out." : " Es única: lo que la hace especial no lo sé valorar, así que no la cuento.") : "";
      return `• ${en ? KIND[piece.kind].enThe : KIND[piece.kind].esThe}, ${quote(piece.name, en)}: ${lifeText}; ${resistanceText(piece.res, en)}.${unique}`;
    });
  const pieceDetail = [en ? "Your items, from the one I'd swap first:" : "Tus piezas, de la que antes cambiaría a la que menos:", ...pieceLines].join("\n");

  const swapNote = pieces.some((piece) => piece.elemental > 0)
    ? en
      ? "When you swap an item that carries resistances, the new one has to bring them too, or you drop below the cap."
      : "Al cambiar una pieza que lleva resistencias, la nueva tiene que traerlas también o bajas del tope."
    : null;

  const deflectionDetail =
    deflection.length > 0
      ? [
          en
            ? `Deflection: the line is ${quote(deflectionName, en)}. The most each item type rolls:`
            : `Desvío: la línea se llama ${quote(deflectionName, en)}. Lo más que da cada tipo de pieza:`,
          ...deflection.map((entry) => {
            const range = rangeOf(entry.mod);
            return `• ${en ? KIND[entry.kind].enThe : KIND[entry.kind].esThe}: ${range ? pct(range, en) : en ? entry.mod.en : entry.mod.es}.`;
          }),
          en
            ? "What exactly a deflected hit loses isn't in my data: hover over “deflection” in the game."
            : "Qué le quita exactamente a un golpe el desvío no lo tengo en mis datos: pasa el ratón por «desvío» en el juego.",
        ].join("\n")
      : null;

  const defences = present([
    typeof profile.evasion === "number" && (en ? `${profile.evasion} evasion` : `${profile.evasion} de evasión`),
    typeof profile.armour === "number" && (en ? `${profile.armour} armour` : `${profile.armour} de armadura`),
    typeof profile.energyShield === "number" && (en ? `${profile.energyShield} energy shield` : `${profile.energyShield} de escudo de energía`),
  ]);
  const defenceLine = defences.length > 0 ? (en ? `Your defences: ${listOf(defences, en)}.` : `Tus defensas: ${listOf(defences, en)}.`) : null;

  const reference =
    life !== null
      ? en
        ? `As a reference I use about ${LIFE_PER_LEVEL} life per level (${level * LIFE_PER_LEVEL} at yours). It's this site's rule of thumb, not a number from the game.`
        : `De referencia uso unas ${LIFE_PER_LEVEL} de vida por nivel (${level * LIFE_PER_LEVEL} al tuyo). Es una regla de esta web, no un dato del juego.`
      : null;

  const filters = present([
    lifeLine && quote(LIFE_FILTER, en),
    chaosLine && quote(CHAOS_FILTER, en),
    deflection[0] && quote(deflectionFilter, en),
  ]);
  const market =
    filters.length > 0
      ? en
        ? `On the official trade site (pathofexile.com → “Trade”; the filters are in English), in ${quote("Stat Filters", en)}: ${listOf(filters, en)}. In ${quote("Requirements", en)} → ${quote("Level", en)}, maximum ${level}, so you can wear it.`
        : `En la web oficial de comercio (pathofexile.com → «Trade»; los filtros van en inglés), en ${quote("Stat Filters", en)}: ${listOf(filters, en)}. En ${quote("Requirements", en)} → ${quote("Level", en)}, máximo ${level}, para que te la puedas poner.`
      : null;

  const unknown = en
    ? "What I don't know: what kills you (which boss, which hit) or how much damage you take. I don't have prices either."
    : "Lo que no sé: qué te mata (qué jefe, qué golpe) ni cuánto daño recibes. Tampoco tengo precios.";

  const top = [lead, ...shown.map((line) => `• ${line}`)].join("\n");
  const detail = present([
    later.length > 0 && [en ? "Also:" : "Además:", ...later.map((line) => `• ${line}`)].join("\n"),
    pieceDetail,
    swapNote,
    deflectionDetail,
    defenceLine,
    reference,
    market,
    unknown,
    sourceLine(pool, en),
  ]).join("\n\n");
  return foldedMentorAnswer(top, detail, lang);
}

function capitalise(text: string): string {
  return text.length === 0 ? text : text[0]!.toUpperCase() + text.slice(1);
}

// ---------------------------------------------------------------------------
// «¿Cómo subo la resistencia al caos?»
// ---------------------------------------------------------------------------

/**
 * La resistencia al caos, pieza a pieza (5-12-2026). Antes, con las tres
 * elementales al tope, contestaba «aquí no hay nada que arreglar» y que solo
 * contaba fuego, hielo y rayo: a la arquera de Luis, con 46 % de caos.
 *
 * Con datos: lo que lleva, qué piezas suyas ya la dan, en qué tipos de pieza
 * la pone el juego y hasta cuánto (tabla de líneas del juego). null si no hay
 * personaje con equipo en mapas, si no se sabe su caos o si ya está al tope.
 */
export function answerChaosQuestion(
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  if (!profile || isVisitorProfile(profile) || profile.items.length === 0) return null;
  if (!isInMaps(normalizedQuestion, profile)) return null;
  const chaos = profile.resistances.chaos;
  if (typeof chaos !== "number" || chaos >= CAP) return null;
  const en = lang === "en";
  const pool = loadItemModPool();
  const pieces = piecesOf(profile, pool);
  const chaosOf = (piece: Piece) => resistancesFromItems([piece.item]).chaos ?? 0;

  // Dónde la pone el juego y hasta cuánto.
  const kinds = (Object.keys(KIND) as Kind[])
    .map((kind) => ({ kind, top: topOf(poolMod(pool, KIND[kind].pool, CHAOS_KEY)) }))
    .filter((entry): entry is { kind: Kind; top: number } => entry.top !== null)
    .sort((a, b) => b.top - a.top);
  if (kinds.length === 0) return null;
  const topAll = kinds[0]!.top;

  const giving = pieces.filter((piece) => chaosOf(piece) > 0);
  // Las suyas que podrían traerla y no la traen, de la que menos da a la que más.
  const canTake = new Set(kinds.map((entry) => entry.kind));
  const swap = pieces
    .filter((piece) => !piece.unique && canTake.has(piece.kind) && chaosOf(piece) === 0)
    .sort((a, b) => a.elemental + a.life / 2 - (b.elemental + b.life / 2))
    .slice(0, 2);

  const missing = CAP - chaos;
  const lead = en
    ? `Your chaos resistance is ${pct(chaos, en)} and the cap is ${pct(CAP, en)}: you're ${missing} short.`
    : `De caos llevas ${pct(chaos, en)} y el tope es el ${pct(CAP, en)}: te faltan ${missing}.`;
  const sameTop = kinds.every((entry) => entry.top === topAll);
  const whereKinds =
    kinds.length === Object.keys(KIND).length
      ? en
        ? "any piece of gear (rings, amulet, belt, helmet, body armour, gloves and boots)"
        : "cualquier pieza de equipo (anillos, amuleto, cinturón, casco, armadura, guantes y botas)"
      : listOf(kinds.map((entry) => (en ? KIND[entry.kind].enPlural : KIND[entry.kind].esPlural)), en);
  const where = en
    ? `• The game puts it on ${whereKinds}: a rare item rolls up to +${pct(topAll, en)}.`
    : `• El juego la pone en ${whereKinds}: una pieza rara da hasta +${pct(topAll, en)}.`;
  const have =
    giving.length === 0
      ? en
        ? "• None of your items gives chaos resistance right now."
        : "• Ahora ninguna de tus piezas da resistencia al caos."
      : en
        ? `• It comes from ${listOf(giving.map((piece) => `${quote(piece.name, en)} (+${pct(chaosOf(piece), en)})`), en)}.`
        : `• Te la ${giving.length === 1 ? "da" : "dan"} ${listOf(giving.map((piece) => `${quote(piece.name, en)} (+${pct(chaosOf(piece), en)})`), en)}.`;
  const swapLine =
    swap.length === 0
      ? ""
      : en
        ? `• To change first, they don't carry it and give you the least: ${listOf(swap.map((piece) => `${quote(piece.name, en)} (${KIND[piece.kind].en})`), en)}. Look for the same item with chaos resistance as well.`
        : `• Para cambiar primero, no la llevan y son las que menos te dan: ${listOf(swap.map((piece) => `${quote(piece.name, en)} (${KIND[piece.kind].es})`), en)}. Busca la misma pieza con resistencia al caos además.`;

  const detail = [
    // Si todas dan lo mismo, la lista no dice nada nuevo.
    ...(sameTop
      ? []
      : [
          en ? "What the game gives on each item type:" : "Lo más que da el juego en cada tipo de pieza:",
          ...kinds.map((entry) => `• ${capitalise(en ? KIND[entry.kind].enPlural : KIND[entry.kind].esPlural)}: +${pct(entry.top, en)}.`),
          "",
        ]),
    en
      ? `On the official trade site (pathofexile.com → “Trade”), add the filter ${quote(CHAOS_FILTER, en)}.`
      : `En la web oficial de comercio (pathofexile.com → «Trade»), añade el filtro ${quote(CHAOS_FILTER, en)}.`,
    en
      ? "The number comes from your PoB2 code or your character sheet. I don't know prices or what's on sale today."
      : "El número sale de tu código de PoB2 o de tu hoja de personaje. No sé precios ni qué hay hoy a la venta.",
    sourceLine(pool, en),
  ].join("\n");

  return foldedMentorAnswer(present([lead, have, where, swapLine]).join("\n"), detail, lang);
}
