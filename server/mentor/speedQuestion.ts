/**
 * «Me falta velocidad de ataque» / «¿para lanzar mis habilidades más rápido
 * necesito velocidad de ataque?» (21-12-2026).
 *
 * Caso real: la Exploradora de Luis llevaba cuatro flechas (Ataque) y Contagio
 * (Hechizo). Sin esta regla el Mentor caía en «Entiendo que te falta daño» y le
 * hablaba solo del nivel del arma y de las gemas.
 *
 * Todo con reglas y datos del juego, sin IA:
 *  - separa sus habilidades reales en ataques (velocidad de ataque o de
 *    habilidades) y hechizos (velocidad de lanzamiento o de habilidades);
 *  - lee de `server/data/itemModPool.json` qué piezas pueden llevar cada línea
 *    y hasta cuánto da un objeto raro;
 *  - recuerda las asistencias (`Ataques rápidos I/II`, `Lanzamiento rápido I/II`)
 *    y avisa si ya lleva alguna engarzada;
 *  - enseña los notables cercanos en el árbol de pasivas (hasta 5 puntos) y las
 *    líneas de velocidad que ya lleva equipadas.
 */
import type { CharacterProfile } from "../../shared/domain.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { nodeName, nodeStats, pathTo, reachFrom, readAllocated, type PassiveTreeData } from "../../shared/passiveTree.js";
import type { AdviceLang, GemSkill } from "../../shared/supportGemAdvice.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { findSkillAnyLang, localizeSkill } from "../advice/gemLocale.js";
import { treeGraphFor } from "../advice/passiveTreeAdvisor.js";
import { damageSkillsOf, readableLines } from "./damageSkills.js";
import type { GemKnowledge } from "./gemQuestion.js";
import { loadItemModPool, poolClassByBase, poolMod, type ItemModPool } from "./itemModPool.js";

const ATTACK_MOD_KEY = "#% increased attack speed";
const CAST_MOD_KEY = "#% increased cast speed";

/** Guardas negativas: no quitar preguntas de movimiento, recarga de escudo, regeneración de maná, comparar piezas ni compras por hueco. */
const NOT_SPEED_QUESTION: readonly RegExp[] = [
  /\bvelocidad de movimiento\b|\bmovement speed\b|\b(?:correr|moverme|moverse|andar|caminar) mas rapid[oa]\b|\b(?:move|run|walk) faster\b/,
  /\bvelocidad de recarga\b|\brecharge rate\b/,
  /\bregeneracion de mana\b|\bmana regeneration\b/,
  /\bes mejor\b.*\bque\b|\bcual es mejor\b|\bcompare\b|\bbetter than\b/,
  /\bque (?:guantes|arco|ballesta|anillos?|amuleto|varita|baculo|baston|carcaj|foco|arma|espada|daga|maza|lanza)\b.*\b(?:busco|compro|pido|me pongo)\b/,
];

const SPEED_PATTERNS: readonly RegExp[] = [
  /\bvelocidad de (?:ataque|lanzamiento|casteo|habilidad(?:es)?)\b/,
  /\b(?:attack|cast|casting|skill) speed\b/,
  /\b(?:atacar|ataco|pegar|pego|disparar|disparo|lanzar|lanzo|lanzarlas|lanzarlos|tirar|tiro|tirarlas|castear|casteo|usar|uso)\b.*\bmas rapid[oa]\b/,
  /\bhabilidad(?:es)?\b.*\b(?:mas rapid[oa]|muy lent[oa]s?|lenta|lento)\b/,
  /\b(?:ataco|pego|disparo|lanzo|casteo)\s+(?:muy\s+)?lent[oa]\b/,
  /\b(?:attack|cast|shoot|fire|swing|use (?:my )?skills?)\s+(?:\w+\s+){0,3}faster\b/,
  /\b(?:skills?|attacks?|spells?)\s+(?:feel|are)\s+(?:too\s+)?slow\b/,
];

const ASKS_ATTACK_SPEED = /\bvelocidad de ataque\b|\battack speed\b/;
const ASKS_CAST_SPEED = /\bvelocidad de lanzamiento\b|\bvelocidad de casteo\b|\bcast(?:ing)? speed\b/;

/** ¿La pregunta (ya normalizada) va de velocidad de ataque, lanzamiento o habilidades? */
export function isSpeedQuestion(normalizedQuestion: string): boolean {
  if (NOT_SPEED_QUESTION.some((pattern) => pattern.test(normalizedQuestion))) return false;
  return SPEED_PATTERNS.some((pattern) => pattern.test(normalizedQuestion));
}

const present = <T>(values: ReadonlyArray<T | false | null | undefined | "">): T[] =>
  values.filter((value): value is T => value !== false && value !== null && value !== undefined && value !== "");

const listOf = (parts: readonly string[], en: boolean): string =>
  parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${en ? "and" : "y"} ${parts[parts.length - 1]}`;

const quote = (text: string, en: boolean) => (en ? `“${text}”` : `«${text}»`);

function folded(
  main: ReadonlyArray<string | false | null | undefined>,
  detail: ReadonlyArray<string | false | null | undefined>,
  lang: AdviceLang,
): string {
  const [lead, ...rest] = present(main);
  const top = [lead ?? "", ...rest.map((line) => `• ${line}`)].filter(Boolean).join("\n");
  return foldedMentorAnswer(top, present(detail).join("\n\n"), lang);
}

function rangeOf(pool: ItemModPool | null, className: string, key: string): string | null {
  const mod = poolMod(pool, className, key);
  if (!mod) return null;
  const match = /\(([\d.]+—[\d.]+)\)/.exec(mod.en);
  return match ? `${match[1]}%` : null;
}

function formatRange(range: string | null, en: boolean): string {
  if (!range) return "";
  return en ? ` (up to ${range})` : ` (hasta ${range.replace("%", " %")})`;
}

// ---------------------------------------------------------------------------
// Habilidades del personaje separadas en ataques y hechizos
// ---------------------------------------------------------------------------

interface ClassifiedSkills {
  attacks: string[];
  spells: string[];
  hasRapidAttacks: boolean;
  hasRapidCasting: boolean;
}

function classifyCharacterSkills(gems: GemKnowledge | null, profile: CharacterProfile, lang: AdviceLang): ClassifiedSkills {
  const attacks: string[] = [];
  const spells: string[] = [];
  const seen = new Set<string>();
  const addSkill = (skill: GemSkill, name: string) => {
    if (seen.has(skill.slug)) return;
    seen.add(skill.slug);
    if (skill.tags.includes("Ataque")) attacks.push(name);
    else if (skill.tags.includes("Hechizo")) spells.push(name);
  };

  if (gems) {
    const damage = damageSkillsOf(gems, profile, lang);
    for (const entry of damage) addSkill(entry.skill, entry.name);
    if (attacks.length === 0 && spells.length === 0) {
      for (const setup of profile.skills) {
        const skill = findSkillAnyLang(gems.data, gems.locale, setup.mainSkill || setup.label);
        if (!skill || skill.tags.includes("Persistente")) continue;
        addSkill(skill, localizeSkill(skill, lang, gems.locale).name);
      }
    }
  }

  let hasRapidAttacks = false;
  let hasRapidCasting = false;
  for (const setup of profile.skills) {
    for (const support of setup.supports) {
      const normalized = `${support.name}`.toLowerCase();
      if (/ataques r[aá]pidos|rapid attacks/.test(normalized)) hasRapidAttacks = true;
      if (/lanzamiento r[aá]pido|rapid casting/.test(normalized)) hasRapidCasting = true;
    }
  }

  return { attacks, spells, hasRapidAttacks, hasRapidCasting };
}

// ---------------------------------------------------------------------------
// Equipo actual: qué líneas de velocidad ya lleva
// ---------------------------------------------------------------------------

const SPEED_GEAR_SLOTS = new Set(["weapon", "offhand", "gloves", "ring1", "ring2", "ring", "amulet"]);
const WORN_SPEED_LINE = /attack speed|cast speed|skill speed|velocidad de ataque|velocidad de lanzamiento|velocidad de habilidad/i;

function wornSpeedLines(profile: CharacterProfile, en: boolean): string[] {
  const out: string[] = [];
  for (const item of profile.items) {
    if (!item.slot || !SPEED_GEAR_SLOTS.has(item.slot)) continue;
    for (const line of readableLines(item)) {
      if (!WORN_SPEED_LINE.test(line)) continue;
      const where = item.name || item.baseType;
      out.push(where ? `${quote(line, en)} ${en ? "on" : "en"} ${quote(where, en)}` : quote(line, en));
    }
  }
  return out.slice(0, 6);
}

function hasBowOrQuiver(profile: CharacterProfile, pool: ItemModPool | null): boolean {
  return profile.items.some((item) => {
    const cls = poolClassByBase(pool, item);
    if (cls === "Bow" || cls === "Quiver") return true;
    return /\bbow\b|\bquiver\b|\barco\b|\bcarcaj\b/i.test(`${item.baseType ?? ""} ${item.name ?? ""}`);
  });
}

function weaponClassOf(profile: CharacterProfile, pool: ItemModPool | null): string | null {
  const weapon = profile.items.find((item) => item.slot === "weapon");
  return weapon ? poolClassByBase(pool, weapon) : null;
}

// ---------------------------------------------------------------------------
// Notables cercanos en el árbol de pasivas
// ---------------------------------------------------------------------------

const NEAR_POINTS = 5;
interface NearSpeedNotable {
  name: string;
  points: number;
  stats: string[];
}

function nearSpeedNotables(
  tree: PassiveTreeData | null,
  profile: CharacterProfile,
  kind: "attack" | "cast" | "both",
  lang: AdviceLang,
): NearSpeedNotable[] {
  if (!tree || profile.passives.allocated.length === 0) return [];
  const graph = treeGraphFor(tree, profile.characterClass);
  const read = readAllocated(graph, profile.passives.allocated.map((passive) => passive.ref), profile.characterClass);
  if (read.allocated.size === 0) return [];
  const reach = reachFrom(graph, read.allocated, read.start);

  const matchLine =
    kind === "attack"
      ? /attack speed|skill speed/i
      : kind === "cast"
        ? /cast speed|skill speed/i
        : /attack speed|cast speed|skill speed/i;
  const excludeLine =
    kind === "attack"
      ? /\bminions?\b|\btotems?\b|\bspells?\b/i
      : kind === "cast"
        ? /\bminions?\b|\btotems?\b|\battacks?\b/i
        : /\bminions?\b|\btotems?\b/i;

  const found: NearSpeedNotable[] = [];
  for (const [key, node] of Object.entries(graph.data.nodes)) {
    if (node.kind !== "notable" || node.locked || read.allocated.has(key) || graph.ascendancy.has(key)) continue;
    if (!node.statsEn.some((line) => matchLine.test(line) && !excludeLine.test(line))) continue;
    const points = reach.dist.get(key);
    if (points === undefined || points < 1 || points > NEAR_POINTS || pathTo(reach, key).length !== points) continue;
    found.push({ name: nodeName(node, lang), points, stats: nodeStats(node, lang) });
  }
  return found.sort((a, b) => a.points - b.points || a.name.localeCompare(b.name)).slice(0, 3);
}

// ---------------------------------------------------------------------------
// Textos de detalle (rangos, filtros de comercio y fuente)
// ---------------------------------------------------------------------------

function attackSupportText(hasIt: boolean, en: boolean): string {
  if (en) {
    return hasIt
      ? "You already have Rapid Attacks socketed; if you can, upgrade it from tier I to II (tier 4 support)."
      : "Support gem: Rapid Attacks I (tier 1) or Rapid Attacks II (tier 4) on your main attack.";
  }
  return hasIt
    ? "Ya llevas engarzada Ataques rápidos; cuando puedas, súbela a Ataques rápidos II (grado 4)."
    : "Gema de asistencia: Ataques rápidos I (grado 1) o Ataques rápidos II (grado 4) en tu ataque principal.";
}

function castSupportText(hasIt: boolean, en: boolean): string {
  if (en) {
    return hasIt
      ? "You already have Rapid Casting socketed; if you can, upgrade it from tier I to II (tier 4 support)."
      : "Support gem: Rapid Casting I (tier 1) or Rapid Casting II (tier 4) on your spell.";
  }
  return hasIt
    ? "Ya llevas engarzada Lanzamiento rápido; cuando puedas, súbela a Lanzamiento rápido II (grado 4)."
    : "Gema de asistencia: Lanzamiento rápido I (grado 1) o Lanzamiento rápido II (grado 4) en tu hechizo.";
}

function attackGearSummary(pool: ItemModPool | null, profile: CharacterProfile | null, en: boolean): string {
  const bow = profile ? hasBowOrQuiver(profile, pool) : false;
  const wClass = profile ? weaponClassOf(profile, pool) : null;
  const weaponRange = wClass
    ? rangeOf(pool, wClass, ATTACK_MOD_KEY)
    : rangeOf(pool, "Bow", ATTACK_MOD_KEY);
  const glovesRange = rangeOf(pool, "Gloves", ATTACK_MOD_KEY);
  const quiverRange = rangeOf(pool, "Quiver", ATTACK_MOD_KEY);
  if (en) {
    const pieces = bow
      ? `bow${formatRange(weaponRange, true)}, quiver${formatRange(quiverRange, true)} and gloves${formatRange(glovesRange, true)}`
      : `weapon${formatRange(weaponRange, true)}, gloves${formatRange(glovesRange, true)} (and quiver${formatRange(quiverRange, true)} with a bow)`;
    return `Gear with Attack Speed: ${pieces}. Rings and amulets cannot roll Attack Speed in PoE2.`;
  }
  const pieces = bow
    ? `arco${formatRange(weaponRange, false)}, carcaj${formatRange(quiverRange, false)} y guantes${formatRange(glovesRange, false)}`
    : `arma${formatRange(weaponRange, false)}, guantes${formatRange(glovesRange, false)} (y carcaj${formatRange(quiverRange, false)} si usas arco)`;
  return `Piezas con velocidad de ataque: ${pieces}. En PoE2 ni los anillos ni el amuleto sacan velocidad de ataque.`;
}

function castGearSummary(pool: ItemModPool | null, en: boolean): string {
  const wand = formatRange(rangeOf(pool, "Wand", CAST_MOD_KEY), en);
  const staff = formatRange(rangeOf(pool, "Staff", CAST_MOD_KEY), en);
  const focus = formatRange(rangeOf(pool, "Focus", CAST_MOD_KEY), en);
  const amulet = formatRange(rangeOf(pool, "Amulet", CAST_MOD_KEY), en);
  const ring = formatRange(rangeOf(pool, "Ring", CAST_MOD_KEY), en);
  if (en) {
    return `Gear with Cast Speed: wand${wand}, staff${staff}, focus${focus}, amulet${amulet} and rings${ring}.`;
  }
  return `Piezas con velocidad de lanzamiento: varita${wand}, báculo${staff}, foco${focus}, amuleto${amulet} y anillos${ring}.`;
}

function tradeFilters(kind: "attack" | "cast" | "both", en: boolean): string {
  const head = en
    ? "On the official trade site (pathofexile.com → “Trade”; filters are in English):"
    : "En la web oficial de comercio (pathofexile.com → «Trade»; los filtros van en inglés):";
  const lines = present([
    (kind === "attack" || kind === "both") &&
      (en
        ? `Attack weapon: ${quote("#% increased Attack Speed (Local)", true)}.`
        : `Arma de ataque: ${quote("#% increased Attack Speed (Local)", false)}.`),
    (kind === "attack" || kind === "both") &&
      (en
        ? `Gloves or quiver: ${quote("#% increased Attack Speed", true)}.`
        : `Guantes o carcaj: ${quote("#% increased Attack Speed", false)}.`),
    (kind === "cast" || kind === "both") &&
      (en
        ? `Wand, staff, focus, ring or amulet: ${quote("#% increased Cast Speed", true)}.`
        : `Varita, báculo, foco, anillo o amuleto: ${quote("#% increased Cast Speed", false)}.`),
  ]);
  return `${head}\n${lines.map((line) => `• ${line}`).join("\n")}`;
}

function notablesBlock(notables: readonly NearSpeedNotable[], en: boolean): string | null {
  if (notables.length === 0) return null;
  const head = en ? "Nearby passives on your tree:" : "Notables cercanos en tu árbol:";
  const lines = notables.map((node) => {
    const pts = en ? `${node.points} pt${node.points === 1 ? "" : "s"}` : `${node.points} punto${node.points === 1 ? "" : "s"}`;
    const effect = node.stats.length > 0 ? `: ${node.stats.join("; ")}` : "";
    return `• ${node.name} (${pts})${effect}`;
  });
  return `${head}\n${lines.join("\n")}`;
}

function sourceLine(pool: ItemModPool | null, hasTree: boolean, hasMine: boolean, en: boolean): string {
  const parts = present([
    hasMine && (en ? "your character's skills and gear" : "las habilidades y el equipo de tu personaje"),
    hasTree && (en ? "the passive tree" : "el árbol de pasivas"),
    pool
      ? en
        ? `the game's item mod tables (version ${pool.patch})`
        : `los archivos de propiedades del juego (versión ${pool.patch})`
      : null,
    en ? "the game's gem data" : "los datos de gemas del juego",
  ]);
  return en ? `Where this comes from: ${listOf(parts, true)}. No AI.` : `De dónde sale: ${listOf(parts, false)}. Sin IA.`;
}

function generalAnswer(pool: ItemModPool | null, lang: AdviceLang): string {
  const en = lang === "en";
  return folded(
    [
      en
        ? "Attacks and spells use different speed stats in Path of Exile 2:"
        : "En Path of Exile 2, los ataques y los hechizos no usan la misma velocidad:",
      en
        ? "Attacks need Attack Speed or Skill Speed (weapon, gloves, quiver with a bow, Rapid Attacks I/II and the passive tree). Rings and amulets cannot roll Attack Speed."
        : "Los ataques necesitan velocidad de ataque o velocidad de habilidades (arma, guantes, carcaj con arco, Ataques rápidos I/II y árbol de pasivas). Ni los anillos ni el amuleto sacan velocidad de ataque.",
      en
        ? "Spells need Cast Speed or Skill Speed (wand, staff, focus, rings, amulet, Rapid Casting I/II and the passive tree)."
        : "Los hechizos necesitan velocidad de lanzamiento o velocidad de habilidades (varita, báculo, foco, anillos, amuleto, Lanzamiento rápido I/II y árbol de pasivas).",
      en
        ? "Attack Speed never speeds up spells and Cast Speed never speeds up attacks; Skill Speed speeds up both."
        : "La velocidad de ataque no acelera hechizos y la de lanzamiento no acelera ataques; la velocidad de habilidades acelera ambos.",
    ],
    [
      attackGearSummary(pool, null, en),
      castGearSummary(pool, en),
      tradeFilters("both", en),
      en
        ? "Load your character (your Path of Building 2 code) and I'll separate your exact attacks and spells and show nearby speed passives."
        : "Con tu personaje cargado (tu código de Path of Building 2) te separo cuáles de tus habilidades son ataques y cuáles hechizos y te digo qué notables de velocidad tienes cerca.",
      sourceLine(pool, false, false, en),
    ],
    lang,
  );
}

/**
 * Contesta preguntas sobre velocidad de ataque, de lanzamiento o de habilidades,
 * usando las habilidades reales del personaje cargado. Devuelve null si la
 * pregunta no va de eso.
 */
export function answerSpeedQuestion(
  gems: GemKnowledge | null,
  tree: PassiveTreeData | null,
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  if (!isSpeedQuestion(normalizedQuestion)) return null;
  const pool = loadItemModPool();
  if (!profile || isVisitorProfile(profile)) return generalAnswer(pool, lang);

  const en = lang === "en";
  const askedAttack = ASKS_ATTACK_SPEED.test(normalizedQuestion);
  const askedCast = ASKS_CAST_SPEED.test(normalizedQuestion);
  const { attacks, spells, hasRapidAttacks, hasRapidCasting } = classifyCharacterSkills(gems, profile, lang);

  if (attacks.length === 0 && spells.length === 0) return generalAnswer(pool, lang);

  const worn = wornSpeedLines(profile, en);
  const wornText =
    worn.length > 0
      ? `${en ? "Speed lines currently on your gear:" : "Velocidad que ya llevas en tu equipo:"}\n${worn.map((line) => `• ${line}`).join("\n")}`
      : en
        ? "You currently have no Attack Speed, Cast Speed or Skill Speed lines on your equipped weapon, offhand, gloves, rings or amulet."
        : "Ahora mismo no llevas líneas de velocidad de ataque, de lanzamiento ni de habilidades en tu arma, mano secundaria, guantes, anillos ni amuleto.";

  if (attacks.length > 0 && spells.length > 0) {
    const notables = nearSpeedNotables(tree, profile, "both", lang);
    const atkList = listOf(attacks, en);
    const spList = listOf(spells, en);
    const spellLabel = spells.length === 1
      ? en ? `Your spell (${spList})` : `Tu hechizo (${spList})`
      : en ? `Your spells (${spList})` : `Tus hechizos (${spList})`;
    const lead = askedAttack
      ? en ? "Yes for your attacks, but not for your spells." : "Sí para tus ataques, pero no para tus hechizos."
      : askedCast
        ? en ? "Yes for your spells, but not for your attacks." : "Sí para tus hechizos, pero no para tus ataques."
        : en
          ? "To use your skills faster, attacks and spells need different stats:"
          : "Para usar tus habilidades más rápido, ataques y hechizos piden cosas distintas:";
    const bow = hasBowOrQuiver(profile, pool);
    const whereSummary = en
      ? `Where to get it: for attacks use ${bow ? "bow, quiver, gloves" : "weapon, gloves"}, ${hasRapidAttacks ? "Rapid Attacks (already socketed)" : "Rapid Attacks I/II"} and the passive tree; for spells use rings, amulet, wand/focus, ${hasRapidCasting ? "Rapid Casting (already socketed)" : "Rapid Casting I/II"} and the passive tree.`
      : `Dónde buscarla: para ataques, en ${bow ? "arco, carcaj, guantes" : "arma, guantes"}, ${hasRapidAttacks ? "Ataques rápidos (ya la llevas)" : "Ataques rápidos I/II"} y el árbol de pasivas; para hechizos, en anillos, amuleto, varita/foco, ${hasRapidCasting ? "Lanzamiento rápido (ya la llevas)" : "Lanzamiento rápido I/II"} y el árbol de pasivas.`;
    return folded(
      [
        lead,
        en
          ? `Your attacks (${atkList}) scale with Attack Speed and Skill Speed.`
          : `Tus ataques (${atkList}) van más rápido con velocidad de ataque y velocidad de habilidades.`,
        en
          ? `${spellLabel} won't benefit from Attack Speed: ${spells.length === 1 ? "it needs" : "they need"} Cast Speed or Skill Speed.`
          : `${spellLabel} no aprovecha${spells.length === 1 ? "" : "n"} la velocidad de ataque: necesita${spells.length === 1 ? "" : "n"} velocidad de lanzamiento o velocidad de habilidades.`,
        whereSummary,
      ],
      [
        wornText,
        attackGearSummary(pool, profile, en),
        castGearSummary(pool, en),
        attackSupportText(hasRapidAttacks, en),
        castSupportText(hasRapidCasting, en),
        notablesBlock(notables, en),
        tradeFilters("both", en),
        sourceLine(pool, notables.length > 0, true, en),
      ],
      lang,
    );
  }

  if (attacks.length > 0) {
    const notables = nearSpeedNotables(tree, profile, "attack", lang);
    const atkList = listOf(attacks, en);
    const lead = askedCast
      ? en
        ? `You don't need Cast Speed: your skills (${atkList}) are attacks, so they use Attack Speed or Skill Speed.`
        : `No necesitas velocidad de lanzamiento: tus habilidades (${atkList}) son ataques, así que piden velocidad de ataque o velocidad de habilidades.`
      : en
        ? `Yes: your skills (${atkList}) are attacks and scale with Attack Speed and Skill Speed.`
        : `Sí: tus habilidades (${atkList}) son ataques y van más rápido con velocidad de ataque y velocidad de habilidades.`;
    const firstNotable = notables[0];
    const treeBullet = firstNotable
      ? en
        ? `Passive tree: look for Attack Speed or Skill Speed nodes; closest is ${firstNotable.name} (${firstNotable.points} pt${firstNotable.points === 1 ? "" : "s"}).`
        : `Árbol de pasivas: busca nodos de velocidad de ataque o de habilidades; el más cercano es ${firstNotable.name} (${firstNotable.points} punto${firstNotable.points === 1 ? "" : "s"}).`
      : en
        ? "Passive tree: look for Attack Speed or Skill Speed nodes near your path."
        : "Árbol de pasivas: busca nodos de velocidad de ataque o de habilidades cerca de tu camino.";
    return folded(
      [
        lead,
        attackGearSummary(pool, profile, en),
        attackSupportText(hasRapidAttacks, en),
        treeBullet,
      ],
      [
        wornText,
        notablesBlock(notables, en),
        tradeFilters("attack", en),
        sourceLine(pool, notables.length > 0, true, en),
      ],
      lang,
    );
  }

  const notables = nearSpeedNotables(tree, profile, "cast", lang);
  const spList = listOf(spells, en);
  const lead = askedAttack
    ? en
      ? `You don't need Attack Speed: your skills (${spList}) are spells, so they use Cast Speed or Skill Speed.`
      : `No necesitas velocidad de ataque: tus habilidades (${spList}) son hechizos, así que piden velocidad de lanzamiento o velocidad de habilidades.`
    : en
      ? `Your skills (${spList}) are spells and scale with Cast Speed and Skill Speed.`
      : `Tus habilidades (${spList}) son hechizos y van más rápido con velocidad de lanzamiento y velocidad de habilidades.`;
  const firstNotable = notables[0];
  const treeBullet = firstNotable
    ? en
      ? `Passive tree: look for Cast Speed or Skill Speed nodes; closest is ${firstNotable.name} (${firstNotable.points} pt${firstNotable.points === 1 ? "" : "s"}).`
      : `Árbol de pasivas: busca nodos de velocidad de lanzamiento o de habilidades; el más cercano es ${firstNotable.name} (${firstNotable.points} punto${firstNotable.points === 1 ? "" : "s"}).`
    : en
      ? "Passive tree: look for Cast Speed or Skill Speed nodes near your path."
      : "Árbol de pasivas: busca nodos de velocidad de lanzamiento o de habilidades cerca de tu camino.";
  return folded(
    [
      lead,
      castGearSummary(pool, en),
      castSupportText(hasRapidCasting, en),
      treeBullet,
    ],
    [
      wornText,
      notablesBlock(notables, en),
      tradeFilters("cast", en),
      sourceLine(pool, notables.length > 0, true, en),
    ],
    lang,
  );
}
