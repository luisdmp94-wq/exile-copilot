/**
 * «Me quedo sin maná» (4-12-2026).
 *
 * Caso real: la arquera de veneno de Luis (Rastreadora, nivel 75). El Mentor
 * le soltaba el texto de frascos para novatos, y su frasco de maná es un único
 * que ni se pulsa. Lo que le sirvió, dicho a mano: un frasco de maná normal,
 * dos notables de maná que tiene cerca en el árbol y regeneración de maná en un
 * anillo.
 *
 * Todo con reglas y datos, sin IA:
 *  - el maná, lo que regenera y lo que gasta su habilidad salen del código de
 *    PoB2 (`profile.mana`); si el personaje no los trae, se dice;
 *  - el frasco y las líneas de maná que ya lleva salen de su equipo;
 *  - los notables cercanos, del árbol de pasivas, con los puntos que cuestan;
 *  - lo que puede traer un anillo o un amuleto, de la tabla de líneas del juego
 *    (`server/data/itemModPool.json`).
 * Lo que no hay: cuánto sube el coste de una gema por nivel. Se dice.
 */
import type { CharacterProfile, Item } from "../../shared/domain.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { nodeName, nodeStats, pathTo, reachFrom, readAllocated, type PassiveTreeData } from "../../shared/passiveTree.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { findSkillAnyLang, localizeSkill } from "../advice/gemLocale.js";
import { treeGraphFor } from "../advice/passiveTreeAdvisor.js";
import { readableLines } from "./damageSkills.js";
import { keywordSentence, keywordText, loadGameTexts } from "./gameTexts.js";
import type { GemKnowledge } from "./gemQuestion.js";
import { loadItemModPool, poolMod, wornLineOf, type ItemModPool } from "./itemModPool.js";

/** La pregunta ya viene sin tildes ni signos (`normalizeQuestion`). */
const OUT_OF_MANA: readonly RegExp[] = [
  /\b(?:sin|poco|poca|falta|faltan|faltando|corto de|corta de|justo de|justa de|escaso de|mal de) mana\b/,
  /\bse me (?:acaba|gasta|agota|va|termina|vacia) (?:todo )?el mana\b/,
  // «¿Qué es el maná y por qué se me acaba?» (9-12-2026): el maná va delante.
  /\bmana\b.*\bse (?:me )?(?:acaba|gasta|agota|termina|vacia)\b/,
  /\bno (?:tengo|me llega|me da|me alcanza|me dura|recupero|regenero) (?:el |suficiente |nada de |casi )*mana\b/,
  /\bmana no me (?:llega|da|alcanza|dura)\b/,
  /\bcomo (?:recupero|regenero|consigo|gano|tengo|saco|subo|sostengo|recuperar|regenerar|conseguir|ganar|tener|subir|sostener) (?:mas |el |mi |mucho )*mana\b/,
  /\b(?:mas|problemas? de|problemas? con el|problema del) mana\b/,
  /\b(?:out of|low on|not enough|no|more|sustain|sustaining|regen|regenerate|recover) mana\b/,
  /\bmana (?:problems?|issues?|sustain|regen)\b/,
];

/** «Me quedo sin maná», «se me acaba el maná», «¿cómo recupero maná?», "I keep running out of mana". */
export function isManaQuestion(normalizedQuestion: string): boolean {
  return OUT_OF_MANA.some((pattern) => pattern.test(normalizedQuestion));
}

const quote = (text: string, en: boolean) => (en ? `“${text}”` : `«${text}»`);
const present = <T>(values: ReadonlyArray<T | false | null | undefined | "">): T[] =>
  values.filter((value): value is T => value !== false && value !== null && value !== undefined && value !== "");
const listOf = (parts: readonly string[], en: boolean): string =>
  parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} ${en ? "and" : "y"} ${parts[parts.length - 1]}`;
const round = (value: number) => String(Math.round(value));

// ---------------------------------------------------------------------------
// El frasco de maná que lleva
// ---------------------------------------------------------------------------

// Sin «\b» detrás de «maná»: para JavaScript la «á» no es letra de palabra.
const MANA_FLASK = /\bmana flask\b|\bfrasco de man[aá](?![a-zñ])/i;
/** «This Flask cannot be Used but applies its Effect constantly» (Lavianga's Spirits). */
const NEVER_USED = /cannot be used|no (?:se )?puede (?:usar|utilizar)/i;
const LESS_RECOVERED = /reduced amount recovered|cantidad recuperada reducida|reducid[ao].*cantidad recuperada/i;

interface ManaFlask {
  item: Item;
  /** No se pulsa: da su efecto todo el rato. */
  constant: boolean;
  /** Su línea de «cantidad recuperada reducida», si la trae. */
  less: string | null;
}

function manaFlaskOf(profile: CharacterProfile): { known: boolean; flask: ManaFlask | null } {
  const flasks = profile.items.filter((item) => item.slot === "flask");
  const item = flasks.find((flask) => MANA_FLASK.test(`${flask.baseType ?? ""} ${flask.name ?? ""}`)) ?? null;
  if (!item) return { known: flasks.length > 0, flask: null };
  const lines = readableLines(item);
  return {
    known: true,
    flask: { item, constant: lines.some((line) => NEVER_USED.test(line)), less: lines.find((line) => LESS_RECOVERED.test(line)) ?? null },
  };
}

// ---------------------------------------------------------------------------
// Los notables de maná que tiene cerca en el árbol
// ---------------------------------------------------------------------------

/** Lo que arregla quedarse sin maná: regenerar más, gastar menos o recuperar al matar. */
const MANA_NODE_LINE = /mana regeneration rate|mana cost efficiency|maximum mana on kill|mana on kill|mana per enemy killed/i;
/** Líneas que solo valen para otra forma de jugar o para los frascos. */
const NOT_FOR_ALL = /\bminions?\b|\bspells?\b|\bcurses?\b|\bflasks?\b|\bcharms?\b|\breserv/i;
/** Más lejos que esto ya no es «cerca». */
const NEAR_POINTS = 5;

interface NearNotable {
  name: string;
  points: number;
  stats: string[];
  lowMana: boolean;
}

function nearManaNotables(tree: PassiveTreeData | null, profile: CharacterProfile, lang: AdviceLang): NearNotable[] {
  if (!tree || profile.passives.allocated.length === 0) return [];
  const graph = treeGraphFor(tree, profile.characterClass);
  const read = readAllocated(graph, profile.passives.allocated.map((passive) => passive.ref), profile.characterClass);
  if (read.allocated.size === 0) return [];
  const reach = reachFrom(graph, read.allocated, read.start);
  const found: NearNotable[] = [];
  for (const [key, node] of Object.entries(graph.data.nodes)) {
    if (node.kind !== "notable" || node.locked || read.allocated.has(key) || graph.ascendancy.has(key)) continue;
    if (!node.statsEn.some((line) => MANA_NODE_LINE.test(line) && !NOT_FOR_ALL.test(line))) continue;
    const points = reach.dist.get(key);
    if (points === undefined || points < 1 || points > NEAR_POINTS || pathTo(reach, key).length !== points) continue;
    found.push({ name: nodeName(node, lang), points, stats: nodeStats(node, lang), lowMana: node.statsEn.some((line) => /low mana/i.test(line)) });
  }
  return found.sort((a, b) => a.points - b.points || a.name.localeCompare(b.name)).slice(0, 2);
}

// ---------------------------------------------------------------------------
// Lo que ya lleva de maná y lo que puede pedir
// ---------------------------------------------------------------------------

const REGEN = "#% increased mana regeneration rate";
const REGEN_FILTER = "#% increased Mana Regeneration Rate";
const MANA_LINE = /\bman[aá](?![a-zñ])/i;

/** Las líneas de maná de su equipo (sin los frascos): «Gain 18 Mana per enemy killed» en «Hate Impaler». */
function wornManaLines(profile: CharacterProfile, en: boolean): string[] {
  const out: string[] = [];
  for (const item of profile.items) {
    if (item.slot === "flask" || item.slot === "charm" || item.slot === "weapon2" || item.slot === "offhand2") continue;
    for (const line of readableLines(item)) {
      if (!MANA_LINE.test(line)) continue;
      const where = item.name || item.baseType;
      out.push(where ? (en ? `${quote(line, en)} on ${quote(where, en)}` : `${quote(line, en)} en ${quote(where, en)}`) : quote(line, en));
    }
  }
  return out.slice(0, 5);
}

/** «60—69»: lo más que da el juego de regeneración de maná en un anillo raro. */
function regenTop(pool: ItemModPool | null): string | null {
  const mod = poolMod(pool, "Ring", REGEN);
  return mod ? (/\(([\d.]+—[\d.]+)\)/.exec(mod.en)?.[1] ?? null) : null;
}

/** ¿Lleva ya regeneración de maná en un anillo o en el amuleto? La línea, o null. */
function wornRegen(profile: CharacterProfile, pool: ItemModPool | null): { line: string; item: Item } | null {
  const mod = poolMod(pool, "Ring", REGEN);
  if (!mod) return null;
  for (const item of profile.items) {
    if (!/^(?:ring\d?|amulet)$/.test(item.slot ?? "")) continue;
    const line = wornLineOf(readableLines(item), mod);
    if (line) return { line, item };
  }
  return null;
}

// ---------------------------------------------------------------------------
// La respuesta
// ---------------------------------------------------------------------------

function folded(main: ReadonlyArray<string | false | null | undefined>, detail: ReadonlyArray<string | false | null | undefined>, lang: AdviceLang): string {
  const [lead, ...rest] = present(main);
  const top = [lead ?? "", ...rest.map((line) => `• ${line}`)].filter(Boolean).join("\n");
  return foldedMentorAnswer(top, present(detail).join("\n\n"), lang);
}

/** Subir una gema sube su coste: se dice, y también que la cifra por nivel no la hay. */
const GEM_LEVEL_NOTE = {
  es: "Subir de nivel una gema de habilidad le sube también el coste de maná. Cuánto por nivel no lo tengo: míralo en la propia gema antes de subirla y, si ya vas justo, espera a arreglar el maná.",
  en: "Levelling a skill gem also raises its mana cost. I don't have how much per level: check it on the gem itself before levelling it and, if mana is already tight, fix mana first.",
};

function regenAsk(top: string | null, en: boolean, when: boolean): string {
  const upTo = top ? (en ? `: the game gives up to ${top}% on a rare one` : `: el juego da hasta un ${top} % en una pieza rara`) : "";
  const what = en ? quote("increased Mana Regeneration Rate", en) : quote("velocidad de regeneración de maná", en);
  if (en) return `${when ? "When you change a ring or your amulet, also ask for" : "On a ring or an amulet, ask for"} ${what}${upTo}.`;
  return `${when ? "Cuando cambies un anillo o el amuleto, pide además" : "En un anillo o en un amuleto, pide"} ${what}${upTo}.`;
}

function marketLines(needFlask: boolean, en: boolean): string {
  const head = en
    ? "On the official trade site (pathofexile.com → “Trade”; the filters are in English):"
    : "En la web oficial de comercio (pathofexile.com → «Trade»; los filtros van en inglés):";
  const lines = present([
    en
      ? `Ring or amulet: ${quote("Type Filters", en)} → ${quote("Item Category", en)}: Ring (or Amulet), and in ${quote("Stat Filters", en)}, ${quote(REGEN_FILTER, en)}.`
      : `Anillo o amuleto: ${quote("Type Filters", en)} → ${quote("Item Category", en)}: Ring (o Amulet), y en ${quote("Stat Filters", en)}, ${quote(REGEN_FILTER, en)}.`,
    needFlask &&
      (en
        ? `Flask: ${quote("Item Category", en)}: Mana Flask.`
        : `Frasco: ${quote("Item Category", en)}: Mana Flask.`),
  ]);
  return `${head}\n${lines.map((line) => `• ${line}`).join("\n")}`;
}

function sourceLine(pool: ItemModPool | null, tree: boolean, mine: boolean, en: boolean): string {
  const parts = present([
    mine && (en ? "your character" : "tu personaje"),
    tree && (en ? "the passive tree" : "el árbol de pasivas"),
    pool
      ? en
        ? `the lines the game itself gives each item type (its files, version ${pool.patch})`
        : `las líneas que el propio juego da a cada tipo de pieza (sus archivos, versión ${pool.patch})`
      : null,
    en ? "the game's own texts" : "los textos del propio juego",
  ]);
  return en ? `Where this comes from: ${listOf(parts, en)}. No AI.` : `De dónde sale: ${listOf(parts, en)}. Sin IA.`;
}

/** Lo que vale para cualquiera, cuando del personaje no se sabe el frasco o el árbol. */
const GENERAL_FLASK = { es: "Un frasco de maná: púlsalo en plena pelea.", en: "A mana flask: press it mid-fight." };
const generalTree = (en: boolean): string =>
  en
    ? `The passive tree: the ${quote("Mana Regeneration", en)} and ${quote("Mana Cost Efficiency", en)} nodes you have close.`
    : `El árbol de pasivas: los nodos de ${quote("Regeneración de maná", en)} y ${quote("Eficiencia del costo de maná", en)} que tengas cerca.`;

/** Sin personaje: los tres sitios donde se arregla, sin números de nadie. */
function generalAnswer(pool: ItemModPool | null, lang: AdviceLang): string {
  const en = lang === "en";
  const flaskRule = keywordSentence(loadGameTexts(), "Flask", lang, /cargas para poder usarse|require charges/i);
  return folded(
    [
      en
        ? "You run out of mana when your skills spend more than you get back. Three places fix it:"
        : "Te quedas sin maná cuando tus habilidades gastan más de lo que recuperas. Se arregla en tres sitios:",
      GENERAL_FLASK[lang],
      generalTree(en),
      regenAsk(regenTop(pool), en, false),
    ],
    [
      flaskRule && (en ? `The game on flasks: ${quote(flaskRule, en)}` : `El juego, de los frascos: ${quote(flaskRule, en)}`),
      GEM_LEVEL_NOTE[lang],
      en
        ? "With your character loaded (your Path of Building 2 code) I tell you which mana notables you have close on the tree and do the sums with your numbers."
        : "Con tu personaje puesto (tu código de Path of Building 2) te digo qué notables de maná tienes cerca en el árbol y te hago la cuenta con tus números.",
      sourceLine(pool, false, false, en),
    ],
    lang,
  );
}

/**
 * Qué hacer cuando el maná no llega, con el frasco, el árbol, el equipo y los
 * números del personaje. null si la pregunta no va de eso.
 */
export function answerManaQuestion(
  gems: GemKnowledge | null,
  tree: PassiveTreeData | null,
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  if (!isManaQuestion(normalizedQuestion)) return null;
  const en = lang === "en";
  const pool = loadItemModPool();
  if (!profile || isVisitorProfile(profile)) return generalAnswer(pool, lang);

  const { known: flaskKnown, flask } = manaFlaskOf(profile);
  const near = nearManaNotables(tree, profile, lang);
  const regen = wornRegen(profile, pool);
  const worn = wornManaLines(profile, en);
  const mana = profile.mana ?? null;

  // La cuenta, con los números que trae su código de PoB2.
  const skillName = (() => {
    if (!mana?.skill) return null;
    const skill = gems ? findSkillAnyLang(gems.data, gems.locale, mana.skill) : null;
    return skill && gems ? localizeSkill(skill, lang, gems.locale).name : mana.skill;
  })();
  let lead: string;
  let sums: string | null = null;
  if (mana && mana.cost !== null && mana.perSecond !== null && mana.regen !== null && skillName) {
    const net = mana.perSecond - mana.regen;
    if (net > 0) {
      const seconds = mana.max / net;
      const lasts = seconds < 10 ? String(Math.round(seconds)) : String(Math.round(seconds / 5) * 5);
      lead = en
        ? `Used non-stop, ${quote(skillName, en)} spends ${round(mana.perSecond)} mana per second and you regenerate ${round(mana.regen)}: your ${mana.max} mana lasts about ${lasts} seconds.`
        : `Usada sin parar, ${quote(skillName, en)} gasta ${round(mana.perSecond)} de maná por segundo y tú regeneras ${round(mana.regen)}: tus ${mana.max} de maná duran unos ${lasts} segundos.`;
      sums = en
        ? `The sums, with the numbers in your Path of Building 2 code: ${quote(skillName, en)} costs ${round(mana.cost)} mana each use, ${round(mana.perSecond)} per second without stopping. You regenerate ${round(mana.regen)} per second and have ${mana.max}. It leaves out your flask and what you gain on kill, so in a pack it lasts longer; against a boss, it doesn't.`
        : `La cuenta, con los números de tu código de Path of Building 2: ${quote(skillName, en)} cuesta ${round(mana.cost)} de maná cada vez, ${round(mana.perSecond)} por segundo si no paras. Regeneras ${round(mana.regen)} por segundo y tienes ${mana.max}. No cuenta el frasco ni lo que ganas al matar: entre muchos enemigos te dura más; contra un jefe, no.`;
    } else {
      lead = en
        ? `By your Path of Building 2 code, ${quote(skillName, en)} spends ${round(mana.perSecond)} mana per second and you regenerate ${round(mana.regen)}: that one alone shouldn't empty you. Look at the other skills you use.`
        : `Según tu código de Path of Building 2, ${quote(skillName, en)} gasta ${round(mana.perSecond)} de maná por segundo y tú regeneras ${round(mana.regen)}: ella sola no debería dejarte sin maná. Mira las otras habilidades que usas.`;
    }
  } else if (mana && mana.regen !== null) {
    lead = en
      ? `You have ${mana.max} mana and regenerate ${round(mana.regen)} per second. What your skill spends isn't in your code, so I can't do the sums; this is what helps:`
      : `Tienes ${mana.max} de maná y regeneras ${round(mana.regen)} por segundo. Lo que gasta tu habilidad no viene en tu código, así que la cuenta no te la hago; esto es lo que ayuda:`;
  } else if (profile.pobImport) {
    lead = en
      ? "This is what helps you. For the sums with your numbers, paste your Path of Building 2 code again: the one I have saved doesn't carry your mana."
      : "Esto es lo que te ayuda. Para hacerte la cuenta con tus números, vuelve a pegar tu código de Path of Building 2: el que tengo guardado no trae tu maná.";
  } else {
    lead = en
      ? "I don't have your mana numbers (they come with a Path of Building 2 code), but this is what helps:"
      : "No tengo tus números de maná (vienen con un código de Path of Building 2), pero esto es lo que ayuda:";
  }

  // El frasco.
  const flaskName = flask ? quote(flask.item.name || flask.item.baseType || "", en) : "";
  const flaskLine = flask?.constant
    ? en
      ? `Your mana flask, ${flaskName}, can't be pressed: it works all the time${flask.less ? `, with ${quote(flask.less, en)}` : ""}. Swap it for a normal mana flask: that one you press when you run dry.`
      : `Tu frasco de maná, ${flaskName}, no se pulsa: actúa todo el rato${flask.less ? `, con ${quote(flask.less, en)}` : ""}. Cámbialo por un frasco de maná normal: ese lo pulsas cuando te quedas seco.`
    : flaskKnown && !flask
      ? en
        ? "You carry no mana flask. Put one on: you press it when you run dry."
        : "No llevas frasco de maná. Ponte uno: lo pulsas cuando te quedas seco."
      : flaskKnown
        ? null
        : GENERAL_FLASK[lang];
  const needFlask = flask?.constant === true || (flaskKnown && !flask);

  // El árbol.
  const treeLine =
    near.length > 0
      ? en
        ? `On the tree you have ${listOf(near.map((node) => `${quote(node.name, en)} (${node.points} ${node.points === 1 ? "point" : "points"} away)`), en)} close by.`
        : `En el árbol tienes cerca ${listOf(near.map((node) => `${quote(node.name, en)} (a ${node.points} ${node.points === 1 ? "punto" : "puntos"})`), en)}.`
      : generalTree(en);
  const treeDetail =
    near.length > 0
      ? [
          en ? "What those notables give:" : "Lo que dan esos notables:",
          ...near.map((node) => `• ${quote(node.name, en)}: ${node.stats.join(en ? "; " : "; ")}.`),
          near.some((node) => node.lowMana) &&
            (() => {
              const low = keywordText(loadGameTexts(), "LowMana", lang);
              return low ? (en ? `The game: ${quote(low, en)}` : `El juego: ${quote(low, en)}`) : null;
            })(),
        ]
          .filter(Boolean)
          .join("\n")
      : tree && profile.passives.allocated.length === 0
        ? en
          ? "I don't have your passive tree, so I can't tell you which mana notables you have close."
          : "No tengo tu árbol de pasivas, así que no sé qué notables de maná tienes cerca."
        : null;

  // El equipo.
  const gearLine = regen
    ? en
      ? `You already have ${quote(regen.line, en)} on ${quote(regen.item.name || regen.item.baseType || "", en)}. ${regenAsk(regenTop(pool), en, true)}`
      : `Ya llevas ${quote(regen.line, en)} en ${quote(regen.item.name || regen.item.baseType || "", en)}. ${regenAsk(regenTop(pool), en, true)}`
    : regenAsk(regenTop(pool), en, true);

  return folded(
    [lead, flaskLine, treeLine, gearLine],
    [
      sums,
      treeDetail,
      worn.length > 0 && (en ? `Mana lines you already wear: ${listOf(worn, en)}.` : `De maná ya llevas: ${listOf(worn, en)}.`),
      GEM_LEVEL_NOTE[lang],
      marketLines(needFlask, en),
      sourceLine(pool, near.length > 0, true, en),
    ],
    lang,
  );
}
