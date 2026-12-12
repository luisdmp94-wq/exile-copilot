/**
 * Las preguntas del primer día (plan de lanzamiento, paso 3, 30-11-2026).
 *
 * Lo que preguntará alguien nuevo el día de la 1.0 y el Mentor no sabía:
 * qué clase coger, cómo subir las resistencias, armadura o evasión, los
 * frascos, cambiar las pasivas, qué hay tras la campaña, qué hace una moneda,
 * en qué se gasta el oro, cómo se comercia y qué trae un parche.
 *
 * Ni IA ni conocimiento de memoria. Cada frase sale de una de estas fuentes,
 * y la respuesta lo dice:
 *  - textos del propio juego (`server/data/gameTexts.json`, de los archivos del juego);
 *  - las guías por acto de la web (`server/data/guideKnowledge.json`);
 *  - el árbol oficial de pasivas y los datos de gemas;
 *  - el personaje del jugador.
 * Lo que ninguna trae se dice claro: «esto aún no lo sé», y a dónde ir.
 */
import { readCharacterLevel, type CharacterProfile } from "../../shared/domain.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { isNewcomerProfile } from "../../shared/newcomer.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { ascendanciesOfClass } from "../registry/passiveRegistry.js";
import { CLASS_NAMES, GUIDE_RESISTANCES, ascendancyInSpanish, isExaltedOrbQuestion, penaltyLine } from "./basicsQuestions.js";
import { RESISTANCE_RUNES, resistanceStatus } from "./gearAdvice.js";
import { goldRespecAt, keywordLead, keywordSentence, loadGameTexts, type GameTexts } from "./gameTexts.js";
import { guideInQuestion, type GuideKnowledge } from "./guideKnowledge.js";
import { answerAscendancyChanges } from "./ascendancyOneZero.js";
import { answerLeagueOneZero } from "./leagueOneZero.js";
import { answerLootFilter } from "./lootFilter.js";
import { answerOneZeroChanges } from "./oneZeroChanges.js";
import { answerOneZeroMechanics, answerOneZeroPreview } from "./oneZeroPreview.js";
import { answerOneZeroSummary } from "./oneZeroSummary.js";
import {
  GROUP_PLAY,
  HOODED_ONE_QUEST,
  MORE_VS_INCREASED,
  OFFICIAL_FORUM,
  RESPEC_PATCH_NOTES,
  TRADE_FAQ,
  TRADE_PATCH_NOTES,
} from "./officialSources.js";

export interface FirstDayContext {
  guides: GuideKnowledge | null;
  profile: CharacterProfile | null;
  lang: AdviceLang;
  /** El parche de los datos de la web («0.5.5»). */
  patch: string;
  /** Solo para las pruebas: otros textos del juego (o ninguno). */
  texts?: GameTexts | null;
  /** Solo para las pruebas: qué día es hoy. */
  now?: Date;
}

/** Notas de la ficha del oro en poe2db (apartado de su comunidad, en inglés), leídas el 30-11-2026 y otra vez, iguales, con la 1.0 (12-12-2026). */
export const POE2DB_GOLD_NOTES = {
  source: "https://poe2db.tw/us/Gold",
  fetchedAt: "2026-12-12",
  uses: "Gold can be used at vendors for NPC trading or gambling, passive respect, currency trade spot.",
  notTradable: "Gold is not tradable",
} as const;

/** La web oficial del juego: donde Grinding Gear Games publica noticias y notas de parche. */
export const OFFICIAL_SITE = "pathofexile2.com";

const join = (parts: Array<string | null | undefined | false>) => parts.filter(Boolean).join("\n\n");
const quote = (text: string, lang: AdviceLang) => (lang === "en" ? `“${text}”` : `«${text}»`);
const textsOf = (ctx: FirstDayContext) => (ctx.texts !== undefined ? ctx.texts : loadGameTexts());
const visitorOf = (ctx: FirstDayContext) => ctx.profile === null || isVisitorProfile(ctx.profile);
/** «2026-11-06» → «6-11-2026» en español; en inglés se deja como está. */
const shownDate = (iso: string, lang: AdviceLang) => {
  const [year, month, day] = iso.split("-").map(Number);
  return lang === "en" ? iso : `${day}-${month}-${year}`;
};

/** De dónde salen las citas: los archivos del juego y su versión (o la fecha, si el archivo no la trae). */
function gameSource(texts: GameTexts, lang: AdviceLang, plural = true): string {
  const en = lang === "en";
  const from = texts.patch
    ? en
      ? `game files, version ${texts.patch}`
      : `archivos del juego, versión ${texts.patch}`
    : en
      ? `read on ${texts.fetchedAt}`
      : `leído el ${texts.fetchedAt}`;
  return en
    ? `The quote${plural ? "s are" : " is"} the game's own text (${from}), no AI.`
    : plural
      ? `Las citas son el texto del propio juego (${from}), sin IA.`
      : `La cita es el texto del propio juego (${from}), sin IA.`;
}

// ---------------------------------------------------------------------------
// Frases de las guías
// ---------------------------------------------------------------------------

interface GuideLine {
  act: number;
  /** La guía de ese acto aún está en borrador: se dice. */
  draft: boolean;
  text: string;
}

const sentencesOf = (text: string): string[] => text.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.length > 0);

/**
 * Frases de las guías que casan con el patrón, tal cual están escritas. De una
 * línea larga se coge solo la frase que casa. `perAct` limita cuántas por acto.
 */
export function guideLinesAbout(
  guides: GuideKnowledge | null,
  lang: AdviceLang,
  pattern: RegExp,
  options: { blocks?: readonly string[]; perAct?: number; max?: number; route?: boolean } = {},
): GuideLine[] {
  const found: GuideLine[] = [];
  for (const guide of guides?.[lang] ?? []) {
    const lines = [
      ...guide.blocks.filter((block) => !options.blocks || options.blocks.includes(block.id)).flatMap((block) => block.lines),
      ...(options.route === false ? [] : guide.route.map((step) => step.text)),
    ];
    const seen = new Set<string>();
    for (const line of lines) {
      if (!pattern.test(line)) continue;
      const text = line.length <= 170 ? line : (sentencesOf(line).find((sentence) => pattern.test(sentence)) ?? line);
      if (seen.has(text)) continue;
      seen.add(text);
      if (seen.size > (options.perAct ?? 1)) break;
      found.push({ act: guide.act, draft: guide.draft, text });
    }
  }
  return found.slice(0, options.max ?? 4);
}

const actTag = (act: number, draft: boolean, lang: AdviceLang) =>
  lang === "en" ? `(act ${act}${draft ? ", draft guide" : ""})` : `(acto ${act}${draft ? ", guía en borrador" : ""})`;
const bullets = (lines: GuideLine[], lang: AdviceLang) =>
  lines.map((line) => `• ${actTag(line.act, line.draft, lang)} ${line.text}`).join("\n");

// ---------------------------------------------------------------------------
// «¿Qué clases nuevas trae la 1.0?»
// ---------------------------------------------------------------------------

const THING = "(?:clases?|ascendencias?|habilidades|gemas|actos?|ligas?|armas?|jefes?|contenido|cosas)";
const NEWS = new RegExp(
  [
    "\\b1 0\\b",
    "\\bversion 1\\b",
    "\\bparche nuevo\\b|\\bnuevo parche\\b|\\bultimo parche\\b|\\bnotas del? parche\\b|\\bnovedades\\b",
    "\\bacceso anticipado\\b|\\bearly access\\b",
    `\\bnuev[oa]s? ${THING}\\b.*\\b(?:trae|traen|hay|vienen|salen|sale|mete|meten|tiene)\\b`,
    `\\b${THING} nuev[oa]s? (?:trae|traen|hay|vienen|salen|sale|mete|meten|tiene|del? (?:parche|lanzamiento))\\b`,
    // «¿Hay clases nuevas?»: el verbo delante. Solo con lo que no se confunde con «nuevo para mí».
    "\\b(?:hay|habra|trae|traen|vienen|salen|meten|meter|sacar)\\b.*\\b(?:clases?|ascendencias?|actos?|ligas?|contenido) nuev[oa]s?\\b",
    "\\bque (?:ha )?cambi(?:a|o|ado) (?:en|con) (?:el|la) (?:parche|version|lanzamiento)\\b",
    "\\bpatch notes\\b|\\bnew patch\\b|\\blatest patch\\b|\\bwhat s new\\b|\\bwhats new\\b",
    "\\bnew (?:class|classes|ascendancy|ascendancies|skills|acts?|league|content)\\b",
  ].join("|"),
);

export function isPatchNewsQuestion(q: string): boolean {
  return NEWS.test(q);
}

/** Nombra la 1.0 o el lanzamiento. */
const NAMES_1_0 = /\b1 0\b|\bversion 1\b|\blanzamiento\b|\bacceso anticipado\b|\bearly access\b|\bfull release\b|\blaunch\b/;
/** Pregunta por un parche que ya ha salido: de esos no hay notas en los datos. */
const PAST_PATCH = /\bultimo parche\b|\bnotas del? parche\b|\bpatch notes\b|\blatest patch\b|\bque (?:ha )?cambi(?:a|o|ado)\b/;

/**
 * Las palabras de una pregunta por la 1.0 en sí: «¿qué trae la 1.0?», «¿cuándo
 * sale?», «cuéntame las novedades de la 1.0», «¿hay clases nuevas?».
 */
const ABOUT_1_0 = new Set(
  (
    "que cual cuales como cuando donde cuanto trae traen trajo traera traeran hay habra habia de del la el los las lo le " +
    "en con para por a al y o u un una unos unas nuevo nueva nuevos nuevas novedad novedades novedoso es son sera seran fue " +
    "sale salen salio saldra salido salir sacan sacaron cambia cambian cambio cambios cambiado ha han me nos te tu cuentas " +
    "cuenta cuentame cuentas dime explica explicame explicas resumen resume resumeme sobre info informacion version parche " +
    "lanzamiento mas tal pasa paso sabes saber se sabe quiero queria puedes podrias juego poe poe2 path exile 2 oficial " +
    "oficialmente contenido cosas cosa todo hora dia fecha gratis ya esta esto eso va vienen viene mete meten tiene tienen " +
    "hola oye hey mentor porfa favor gracias entonces acceso anticipado clase clases ascendencia ascendencias habilidades " +
    "gemas acto actos campana liga ligas arma armas jefe jefes unicos interludios mapas " +
    "the what s whats new in does do did bring brings brought is are was when about tell me changes change changed " +
    "release released full launch out it of a an game news patch notes early access class classes ascendancy " +
    "ascendancies skills act acts campaign league uniques comes come coming"
  ).split(" "),
);

/**
 * ¿Nombra la 1.0 solo de paso? «¿Disparo limpio es mejor que heridas viles en
 * la 1.0?» pregunta por dos notables, no por la 1.0: el resumen se comía la
 * pregunta (12-12-2026, Luis jugando con la web publicada). Quitada la 1.0, si
 * queda algo que no es de preguntar por la 1.0, se contesta lo que pregunta.
 */
function namesOneZeroInPassing(q: string): boolean {
  if (!NAMES_1_0.test(q)) return false;
  const rest = q.replace(new RegExp(NAMES_1_0.source, "g"), " ");
  // «¿Qué habilidades nuevas trae la 1.0 para mi exploradora?»: sigue preguntando qué trae.
  if (NEWS.test(rest)) return false;
  return rest.split(" ").some((word) => word !== "" && !ABOUT_1_0.has(word));
}

/** Pide elegir clase («¿qué clase me recomiendas para la 1.0?»), no saber cuáles trae. */
const CHOOSES_CLASS =
  /\b(?:mejor|mejores|empezar|empiezo|elijo|elegir|escojo|escoger|cojo|coger|pillo|hago|recomiendas?|recomendable|facil|faciles|principiantes?|novatos?|fuerte|fuertes)\b|\b(?:best|start|pick|choose|beginners?|easiest|easy|strongest|recommend)\b/;

function answerPatchNews(q: string, ctx: FirstDayContext): string | null {
  if (!isPatchNewsQuestion(q)) return null;
  if (namesOneZeroInPassing(q)) return null;
  // «¿Qué clase me recomiendas para la 1.0?» es elegir clase; la respuesta de clases avisa de las nuevas.
  if (isClassChoiceQuestion(q) && CHOOSES_CLASS.test(q)) return null;
  const en = ctx.lang === "en";
  const patch = ctx.patch.trim();
  const before10 = /^0[.]/.test(patch);
  const on10 = /^1[.]0(?:[.]|$)/.test(patch);
  // «¿Qué trae la 1.0?», «¿hay clases nuevas?»: el resumen de la 1.0, antes y después de que salga.
  // «¿Qué cambió en el último parche?» solo es eso cuando el último parche es la 1.0.
  if (NAMES_1_0.test(q) || on10 || (before10 && !PAST_PATCH.test(q))) return answerOneZeroSummary(q, ctx);
  const next = before10
    ? en
      ? "What comes next is announced, though: 1.0, on December 11. Ask me “What does 1.0 bring?”."
      : "Lo próximo sí está anunciado: la 1.0, el 11 de diciembre. Pregúntame «¿Qué trae la 1.0?»."
    : "";
  return en
    ? join([
        "I don't know this yet: what a patch brings isn't in my data, and I won't make it up.",
        `What I have is the game as it is in patch ${ctx.patch}: gems, the passive tree and the act guides. When a patch comes out, the site's data is brought up to date.`,
        next,
        `Where to look: Grinding Gear Games publishes news and patch notes on ${OFFICIAL_SITE}.`,
      ])
    : join([
        "Esto aún no lo sé: qué trae de nuevo un parche no está en mis datos, y no me lo invento.",
        `Lo que tengo es el juego tal como está en el parche ${ctx.patch}: gemas, árbol de pasivas y guías de los actos. Cuando sale un parche, los datos de la web se ponen al día.`,
        next,
        `Dónde mirar: Grinding Gear Games publica las noticias y las notas del parche en ${OFFICIAL_SITE}.`,
      ]);
}

// ---------------------------------------------------------------------------
// «¿Qué clase es mejor para empezar?»
// ---------------------------------------------------------------------------

export function isClassChoiceQuestion(q: string): boolean {
  if (/\bascendencias?\b|\bascendanc/.test(q)) return false;
  // «Clase de objeto» es de una pieza, no del personaje.
  if (/\bclases? de (?:objeto|arma|pieza)\b|\bitem class\b/.test(q)) return false;
  const asksClass =
    /\bclases?\b|\bclass(?:es)?\b/.test(q) ||
    /\b(?:que|cual) personaje (?:me (?:hago|cojo|pillo|creo)|elijo|escojo|es mejor|recomiendas)\b/.test(q) ||
    /\b(?:which|what) character (?:should|do) i\b/.test(q);
  if (!asksClass) return false;
  return (
    /\b(?:mejor|mejores|empezar|empiezo|elijo|elegir|escojo|escoger|cojo|coger|pillo|hago|recomiendas?|recomendable|facil|faciles|principiantes?|novatos?|nuev[oa]s?|fuerte|fuertes|hay|existen|cuales|cuantas|diferencias?)\b/.test(q) ||
    /\b(?:best|start|pick|choose|play|beginners?|easiest|easy|strongest|recommend|are there|which|differences?)\b/.test(q)
  );
}

function classList(lang: AdviceLang): string[] {
  const en = lang === "en";
  return CLASS_NAMES.flatMap((entry) => {
    let options: Array<{ name: string }> = [];
    try {
      options = ascendanciesOfClass(entry.exportName);
    } catch {
      options = [];
    }
    if (options.length === 0) return [];
    return [`• ${en ? entry.en : entry.es}: ${options.map((option) => (en ? option.name : ascendancyInSpanish(option.name))).join(", ")}.`];
  });
}

function answerClassChoice(q: string, ctx: FirstDayContext): string | null {
  if (!isClassChoiceQuestion(q)) return null;
  const en = ctx.lang === "en";
  const list = classList(ctx.lang);
  const honest = en
    ? "Which class is best I can't tell you with data, and I won't make it up. What I do know:"
    : "Cuál es la mejor no lo sé con datos, y no me lo invento. Lo que sí sé:";
  const decides = en
    ? "• The class decides where you start on the passive tree and which ascendancies you can pick.\n• It doesn't decide your skills: in the game's gem data no skill asks for a class. Attacks ask for a weapon type; spells for none in particular."
    : "• La clase decide dónde empiezas en el árbol de pasivas y qué ascendencias puedes elegir.\n• No decide tus habilidades: en los datos de gemas del juego ninguna pide una clase. Los ataques piden un tipo de arma; los hechizos, ninguna en concreto.";
  const classes =
    list.length > 0
      ? `${en ? "The classes and their ascendancies, from the official tree:" : "Las clases y sus ascendencias, según el árbol oficial:"}\n${list.join("\n")}`
      : "";
  // Nombra la 1.0 y la lista de ascendencias aún no trae sus clases nuevas (el árbol dibujado sí, desde el 11-12): se dice, para que no parezca que no existen.
  const missing = NAMES_1_0.test(q)
    ? CLASS_NAMES.filter((entry) => {
        try {
          return ascendanciesOfClass(entry.exportName).length === 0;
        } catch {
          return true;
        }
      }).map((entry) => (en ? entry.en : entry.es))
    : [];
  const newClasses =
    missing.length === 0
      ? ""
      : en
        ? `1.0 brings new classes: ${missing.join(" and ")}. Their ascendancies aren't in this list yet; ask me “What new classes does 1.0 bring?”.`
        : `La 1.0 trae clases nuevas: ${missing.join(" y ")}. Sus ascendencias aún no están en esta lista; pregúntame «¿Qué clases nuevas trae la 1.0?».`;
  const next = en
    ? "To choose, think about the weapon you fancy and ask me “What build should I make to start?” or “Which bow skills are there?”."
    : "Para elegir, piensa qué arma te apetece y pregúntame «¿Qué build me hago para empezar?» o «¿Qué habilidades hay de arco?».";
  const source = en
    ? "This comes from the official passive tree and the game's gem data, no AI."
    : "Sale del árbol oficial de pasivas y de los datos de gemas del juego, sin IA.";
  return join([`${honest}\n${decides}`, classes, newClasses, next, source]);
}

// ---------------------------------------------------------------------------
// «¿Cómo subo las resistencias?»
// ---------------------------------------------------------------------------

const RESIST_WORD = /\bresistencias?\b|\bresis\b|\bresistances?\b|\bres\b/;

export function isRaiseResistanceQuestion(q: string): boolean {
  if (!RESIST_WORD.test(q)) return false;
  return (
    /\b(?:como|donde|con que|de donde)\b.*\b(?:subo|subir|sube|suben|consigo|conseguir|mejoro|mejorar|aumento|aumentar|gano|ganar|saco|sacar|tapo|tapar|arreglo|arreglar|capeo|capear)\b/.test(q) ||
    /\b(?:subir|mejorar|aumentar|conseguir|tapar|capear)\b.*\bresis/.test(q) ||
    /\bme faltan? resis|\bresistencias? (?:muy )?bajas?\b|\bmas resis|\bpocas? resis/.test(q) ||
    /\bhow (?:do|can|to)\b.*\b(?:get|raise|increase|improve|fix|cap)\b|\bmore resist|\blow resist|\b(?:raise|increase|improve|cap) (?:my )?resist/.test(q)
  );
}

const ELEMENT_NAMES = [
  { key: "fire" as const, es: "fuego", en: "fire" },
  { key: "cold" as const, es: "hielo", en: "cold" },
  { key: "lightning" as const, es: "rayo", en: "lightning" },
];

function answerRaiseResistances(q: string, ctx: FirstDayContext): string | null {
  if (!isRaiseResistanceQuestion(q)) return null;
  const en = ctx.lang === "en";
  const texts = textsOf(ctx);
  const how = keywordSentence(texts, "Resistances", ctx.lang, en ? /can be improved|improved|increased/i : /se pueden mejorar|mejorar/i);
  const gear = guideLinesAbout(ctx.guides, ctx.lang, en ? /\b(?:rings?|runes?)\b/i : /\b(?:anillos?|runas?)\b/i, {
    blocks: ["resistencias", "mejoras"],
    route: false,
    perAct: 2,
    max: 4,
  });
  const forever = (ctx.guides?.[ctx.lang] ?? [])
    .flatMap((guide) =>
      guide.route
        .filter((step) => step.reward !== null && /resistenc|resistance/i.test(step.reward))
        .map((step) =>
          en
            ? `act ${guide.act}${guide.draft ? " (draft guide)" : ""}, ${step.zone} (${step.reward})`
            : `acto ${guide.act}${guide.draft ? " (guía en borrador)" : ""}, ${step.zone} (${step.reward})`,
        ),
    );
  if (!how && gear.length === 0 && forever.length === 0) return null;

  const have = ctx.profile?.resistances ?? null;
  const known = ELEMENT_NAMES.flatMap((element) => {
    const value = have?.[element.key];
    return typeof value === "number" ? [{ ...element, value }] : [];
  });
  let mine = "";
  if (known.length > 0) {
    const lowest = [...known].sort((a, b) => a.value - b.value)[0]!;
    const shown = known.map((element) => `${en ? element.en : element.es} ${element.value}${en ? "%" : " %"}`).join(", ");
    mine = en
      ? `Your character has: ${shown}. The lowest is ${lowest.en}: start there.`
      : `Tu personaje tiene: ${shown}. La más baja es ${lowest.es}: empieza por esa.`;
  }

  return join([
    how ? `${en ? "In the game's own words:" : "Con las palabras del juego:"} ${quote(how, ctx.lang)}` : "",
    gear.length > 0 ? `${en ? "With gear, from the site's guides:" : "Con el equipo, según las guías de la web:"}\n${bullets(gear, ctx.lang)}` : "",
    forever.length > 0 ? `${en ? "For good, along the way:" : "Para siempre, por el camino:"} ${forever.join("; ")}.` : "",
    mine,
    en ? "How much you need: ask me “How much resistance do I need?”." : "Cuánta te hace falta: pregúntame «¿Cuánta resistencia necesito?».",
    en
      ? "This comes from the game's own text and the site's act guides, no AI."
      : "Sale del texto del propio juego y de las guías por acto de la web, sin IA.",
  ]);
}

// ---------------------------------------------------------------------------
// «¿Qué hago con las runas?»
// ---------------------------------------------------------------------------

/**
 * 8-12-2026: «qué hago con las runas» acababa en «necesito tu equipo». «Runas
 * de Aldur» es la liga, el «círculo de runas» es de un jefe, y quien pregunta
 * el precio no pregunta para qué sirven.
 */
export function isRuneQuestion(q: string): boolean {
  if (!/\brunas?\b|\brunes?\b/.test(q)) return false;
  if (/\baldur\b|\bcirculo\b|\bcircle\b|\bescarcha\b|\bfrost\b|\bliga\b|\bleague\b/.test(q)) return false;
  return !/\b(?:cuanto|precio|vale|valen|cuesta|cuestan|comprar?|vender?|vendo|price|worth|cost|costs|buy|sell)\b/.test(q);
}

function answerRunes(q: string, ctx: FirstDayContext): string | null {
  if (!isRuneQuestion(q)) return null;
  const en = ctx.lang === "en";
  const texts = textsOf(ctx);
  // La cifra (+10, +14, +18) es la de la guía del acto 2: si la guía deja de decirla, la respuesta también.
  const figures = guideLinesAbout(ctx.guides, ctx.lang, en ? /\brune\b.*\+10%, \+14% or \+18%/i : /\bruna\b.*\+10 %, \+14 % o \+18 %/i, {
    blocks: ["resistencias"],
    route: false,
    max: 1,
  });
  const socket = texts?.currencies["Artificers_Orb"]?.[ctx.lang] ?? null;
  // Sin la frase de las guías ni el texto del juego no hay de dónde sacarlo: mejor callar.
  if (figures.length === 0 && !socket) return null;

  const capital = (word: string) => `${word[0]!.toUpperCase()}${word.slice(1)}`;
  const runes = RESISTANCE_RUNES.map((rune) =>
    en ? `• ${capital(rune.en)}: ${rune.rune}.` : `• ${capital(rune.es)}: ${rune.runeEs} («${rune.rune}»).`,
  );
  const visitor = visitorOf(ctx);
  const status = visitor ? null : resistanceStatus(ctx.profile);
  const worst =
    status && status.totalMissing > 0 ? [...RESISTANCE_RUNES].sort((a, b) => status.missing[b.key] - status.missing[a.key])[0]! : null;
  const mine = worst
    ? en
      ? `The one your character is shortest on is ${worst.en}: start with the ${worst.rune}.`
      : `A tu personaje la que más le falta es ${worst.es}: empieza por la ${worst.runeEs}.`
    : "";
  // Solo se sabe con un código de PoB2, que escribe «Rune: None» en la pieza.
  const empty = visitor
    ? []
    : (ctx.profile?.items ?? []).filter((item) => (item.rawText ?? "").split(/\r\n?|\n/).some((line) => /^rune:\s*none$/i.test(line.trim())));
  const emptyLine =
    empty.length === 0
      ? ""
      : en
        ? `With an empty rune socket right now: ${empty.map((item) => quote(item.name, ctx.lang)).join(", ")}.`
        : `Con un hueco de runa vacío ahora mismo: ${empty.map((item) => quote(item.name, ctx.lang)).join(", ")}.`;

  const main = [
    en
      ? "Runes go into the sockets of your gear: weapons and armour. Early on, the one you notice most is a resistance rune in a piece of armour, to cover whichever one you're short on:"
      : "Las runas se engarzan en los huecos de tu equipo: armas y armaduras. Al empezar, la que más se nota es una runa de resistencia en una armadura, para tapar la que te falte:",
    ...runes,
    mine,
  ].filter(Boolean);
  const detail = [
    figures.length > 0
      ? en
        ? "Each one gives +10%, +14% or +18% of its resistance, from lesser to greater."
        : "Cada una da +10 %, +14 % o +18 % de su resistencia, de menor a mayor."
      : "",
    emptyLine,
    socket
      ? `${en ? "No socket on the piece?" : "¿La pieza no tiene hueco?"} ${socket.name}, ${en ? "in the game's own words:" : "con las palabras del juego:"} ${quote(socket.effect, ctx.lang)}.`
      : "",
    en
      ? "Which rune suits your weapon best, and what the other runes give, I don't have."
      : "Qué runa le conviene a tu arma, y qué dan las demás runas, no lo tengo.",
    en
      ? "This comes from the game's own text and the site's act guides, no AI."
      : "Sale del texto del propio juego y de las guías por acto de la web, sin IA.",
  ];
  return foldedMentorAnswer(main.join("\n"), detail.filter(Boolean).join("\n\n"), ctx.lang);
}

// ---------------------------------------------------------------------------
// «¿Qué es mejor, armadura, evasión o escudo de energía?»
// ---------------------------------------------------------------------------

const DEFENCES = [
  { id: "Armour", asks: /\barmadura\b|\barmou?r\b/, es: "Armadura", en: "Armour", stat: "armour" as const },
  { id: "Evasion", asks: /\bevasion\b/, es: "Evasión", en: "Evasion", stat: "evasion" as const },
  { id: "EnergyShield", asks: /\bescudo de energia\b|\benergy shield\b/, es: "Escudo de energía", en: "Energy shield", stat: "energyShield" as const },
] as const;

const WHAT_IS = /\b(?:que es|que son|para que|como funciona|como funcionan|que hace|que hacen|what is|what are|what does|how does|how do)\b/;

export function isDefenceQuestion(q: string): boolean {
  const named = DEFENCES.filter((defence) => defence.asks.test(q));
  if (named.length >= 2) return true;
  if (named.length === 1 && WHAT_IS.test(q)) return true;
  return (
    /\b(?:que|cual|cuales|tipos? de) defensas?\b|\bdefensas?\b.*\b(?:mejor|elijo|conviene|hay|tipos)\b/.test(q) ||
    /\b(?:which|what) defen[cs]es?\b|\bdefen[cs]es?\b.*\b(?:best|better|types)\b/.test(q)
  );
}

function answerDefences(q: string, ctx: FirstDayContext): string | null {
  if (!isDefenceQuestion(q)) return null;
  const texts = textsOf(ctx);
  if (!texts) return null;
  const en = ctx.lang === "en";
  const named = DEFENCES.filter((defence) => defence.asks.test(q));
  const shown = named.length > 0 ? named : [...DEFENCES];
  const lines = shown.flatMap((defence) => {
    const lead = keywordLead(texts, defence.id, ctx.lang, 2);
    return lead ? [`• ${en ? defence.en : defence.es}: ${quote(lead, ctx.lang)}`] : [];
  });
  if (lines.length === 0) return null;
  const compares = shown.length > 1;

  const mine = ctx.profile
    ? shown
        .flatMap((defence) => {
          const value = ctx.profile?.[defence.stat];
          return typeof value === "number" && value > 0 ? [`${(en ? defence.en : defence.es).toLowerCase()} ${value}`] : [];
        })
        .join(", ")
    : "";
  const resist = keywordSentence(texts, "Resistances", ctx.lang, en ? /first things|struggling to survive/i : /primeras cosas|dificultades para sobrevivir/i);

  return join([
    compares
      ? en
        ? "Which is best I can't decide: I have no data to compare them. Each one does something different. In the game's own words:"
        : "Cuál es mejor no lo decido: no tengo datos para compararlas. Cada una hace una cosa distinta. Con las palabras del juego:"
      : en
        ? "In the game's own words:"
        : "Con las palabras del juego:",
    lines.join("\n"),
    mine ? (en ? `Your character has: ${mine}.` : `Tu personaje tiene: ${mine}.`) : "",
    compares && resist
      ? `${en ? "If the problem is that you die, the game itself points at resistances first:" : "Si lo que te pasa es que mueres, el propio juego manda mirar antes las resistencias:"} ${quote(resist, ctx.lang)}`
      : "",
    gameSource(texts, ctx.lang),
  ]);
}

// ---------------------------------------------------------------------------
// «Me quedo sin frascos en los jefes»
// ---------------------------------------------------------------------------

export function isFlaskQuestion(q: string): boolean {
  if (!/\bfrascos?\b|\bpociones?\b|\bpotis?\b|\bflasks?\b|\bpotions?\b/.test(q)) return false;
  // «Baratija de vidrio» y demás monedas tienen su regla.
  return (
    /\b(?:como|que hago|por que|para que|cuando|donde|recarg\w*|rellen\w*|gast\w*|acab\w*|quedo sin|me quedo|sin frascos|sin cargas|cargas|funcionan?|no me llegan|no llegan|pocos?|mejores?|mas)\b/.test(q) ||
    /\b(?:how|why|when|where|what|refill\w*|recharg\w*|run out|out of|charges|work|better|more)\b/.test(q)
  );
}

function answerFlasks(q: string, ctx: FirstDayContext): string | null {
  if (!isFlaskQuestion(q)) return null;
  const texts = textsOf(ctx);
  if (!texts) return null;
  const en = ctx.lang === "en";
  const charges = keywordSentence(texts, "Flask", ctx.lang, en ? /charges/i : /cargas/i);
  const refill = keywordSentence(texts, "Flask", ctx.lang, en ? /checkpoints?|wells?/i : /puntos de control|pozos/i);
  if (!charges && !refill) return null;
  const before = keywordSentence(texts, "Checkpoint", ctx.lang, en ? /boss/i : /jefes/i);
  const restores = keywordSentence(texts, "Checkpoint", ctx.lang, en ? /flasks/i : /frascos/i);
  const tips = guideLinesAbout(ctx.guides, ctx.lang, en ? /\bflasks?\b/i : /\bfrascos?\b/i, { perAct: 1, max: 4 });

  return join([
    `${en ? "In the game's own words:" : "Con las palabras del juego:"} ${[charges, refill].filter(Boolean).map((text) => quote(text!, ctx.lang)).join(" ")}`,
    before
      ? `${en ? "Before a boss:" : "Antes de un jefe:"} ${quote(before, ctx.lang)}${
          restores ? ` ${en ? "Touch it before going in:" : "Tócalo antes de entrar:"} ${quote(restores, ctx.lang)}` : ""
        }`
      : "",
    tips.length > 0 ? `${en ? "From the site's guides:" : "De las guías de la web:"}\n${bullets(tips, ctx.lang)}` : "",
    en
      ? "How much each flask heals isn't in my data: the flask itself says it."
      : "Cuánto cura cada frasco no lo tengo en mis datos: lo pone el propio frasco.",
    gameSource(texts, ctx.lang),
  ]);
}

// ---------------------------------------------------------------------------
// «Me he equivocado con las pasivas, ¿puedo cambiarlas?»
// ---------------------------------------------------------------------------

export function isRespecQuestion(normalizedQuestion: string): boolean {
  const q = ` ${normalizedQuestion} `;
  // «Can I respec?» a secas: en este juego «respec» son las pasivas. La ascendencia tiene su regla.
  if (/\brespec\w*\b/.test(q) && !/\bascend\w*\b/.test(q)) return true;
  const tree = /\b(?:pasivas?|puntos|arbol|talentos|passives?|points|tree)\b/.test(q);
  if (!tree) return false;
  return (
    /\b(?:cambiar(?:l[oa]s?)?|cambio|reasign\w*|resete\w*|reinici\w*|rehacer|rehago|deshacer|deshago|quitar(?:l[oa]s?)?|quito|devolver|devuelvo|recuperar|recupero|reembols\w*|respec\w*|redistribu\w*|borrar)\b/.test(q) ||
    /\bme (?:he )?equivo\w+/.test(q) ||
    /\b(?:refund\w*|reset\w*|undo|reallocat\w*|respec\w*|take back|change (?:my|them|it)|messed up|mistake)\b/.test(q)
  );
}

export function answerRespecQuestion(question: string, ctx: FirstDayContext): string | null {
  const q = ` ${question} `;
  if (!isRespecQuestion(question)) return null;
  const en = ctx.lang === "en";
  const texts = textsOf(ctx);
  const ascendancy = /\bascendencias?\b|\bascendanc/.test(q)
    ? keywordSentence(texts, "AscendancyPoints", ctx.lang, en ? /change your ascendancy|change ascendanc/i : /cambiar de ascendencia/i)
    : null;
  const quest = HOODED_ONE_QUEST[ctx.lang];
  const who = en
    ? `• Who: ${quest.npc}. The official 0.3.0 patch notes name his two options: identifying items and refunding passives (“Refund Passive”).`
    : `• Con quién: con ${quest.npc}. Las notas oficiales del parche 0.3.0 nombran sus dos opciones: identificar objetos y devolver pasivas («Refund Passive»).`;
  const since = en
    ? `• From when: he is in the towns once you revive him, in act ${HOODED_ONE_QUEST.act}. It's the quest “${quest.quest}”; in the game's own words: ${quote(quest.step, "en")}`
    : `• Desde cuándo: lo tienes en los pueblos desde que lo revives, en el acto ${HOODED_ONE_QUEST.act}. Es la misión «${quest.quest}»; con las palabras del juego: ${quote(quest.step, "es")}`;

  // Cuánto: la tabla del juego, con cuatro niveles de muestra y el del personaje si se sabe.
  const table = texts?.goldRespec ?? null;
  const reading = ctx.profile && !visitorOf(ctx) ? readCharacterLevel(ctx.profile) : null;
  const mine = reading?.known ? goldRespecAt(texts, reading.level) : null;
  const samples = [10, 30, 60, 90].flatMap((level) => {
    const gold = goldRespecAt(texts, level);
    return gold === null ? [] : [{ level, gold }];
  });
  let cost: string;
  if (table && samples.length > 0) {
    const shown = samples.map((entry, index) =>
      en
        ? `${entry.gold} gold at level ${entry.level}`
        : index === 0
          ? `${entry.gold} de oro a nivel ${entry.level}`
          : `${entry.gold} a nivel ${entry.level}`,
    );
    const listed = en
      ? `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`
      : `${shown.slice(0, -1).join(", ")} y ${shown.at(-1)}`;
    const yours = mine !== null && reading?.known ? (en ? ` At your level (${reading.level}): ${mine}.` : ` A tu nivel (${reading.level}): ${mine}.`) : "";
    cost = en
      ? `• How much: it goes up with your level. The game's own price table lists ${listed}.${yours} Ascendancy points, ${table.ascendancyTimes} times as much.`
      : `• Cuánto: sube con tu nivel. La tabla de precios del juego pone ${listed}.${yours} Los puntos de ascendencia, ${table.ascendancyTimes} veces más.`;
  } else {
    cost = en
      ? "• How much: it goes up with your level (official 0.1.0e patch notes). The exact figure I don't know yet, and I won't make it up."
      : "• Cuánto: sube con tu nivel (notas oficiales del parche 0.1.0e). La cifra, esto aún no lo sé, y no me lo invento.";
  }
  const perPoint =
    table && samples.length > 0
      ? en
        ? "The table doesn't say in so many words that the price is per point: that's how I read it, and I can't check it."
        : "La tabla no dice con esas palabras que el precio sea por cada punto: yo la leo así, y no lo puedo comprobar."
      : "";

  return join([
    en ? "Yes, they can be changed: taking back a passive point costs gold." : "Sí, se pueden cambiar: devolver un punto de pasiva cuesta oro.",
    [who, since, cost].join("\n"),
    perPoint,
    ascendancy ? `${en ? "The ascendancy, in the game's own words:" : "La ascendencia, con las palabras del juego:"} ${quote(ascendancy, ctx.lang)}` : "",
    en
      ? "Before undoing anything: ask me “Where do I put my passive points?” and I'll tell you where to go next."
      : "Antes de deshacer nada: pregúntame «¿Dónde pongo los puntos de pasiva?» y te digo por dónde seguir.",
    en
      ? `Source: the official patch notes for ${RESPEC_PATCH_NOTES.who.patch} and ${RESPEC_PATCH_NOTES.cost.patch} (${OFFICIAL_FORUM}), the price table in the game files and poe2db's page for the quest, read on ${HOODED_ONE_QUEST.fetchedAt}. No AI.`
      : `Fuente: las notas oficiales de los parches ${RESPEC_PATCH_NOTES.who.patch} y ${RESPEC_PATCH_NOTES.cost.patch} (${OFFICIAL_FORUM}), la tabla de precios de los archivos del juego y la ficha de la misión en poe2db, leída el ${shownDate(HOODED_ONE_QUEST.fetchedAt, "es")}. Sin IA.`,
  ]);
}

// ---------------------------------------------------------------------------
// «¿Qué hago cuando acabe la campaña?»
// ---------------------------------------------------------------------------

export function isAfterCampaignQuestion(q: string): boolean {
  return (
    /\b(?:acab[eo]|acabar|acabe|termin[eo]|terminar|termine|paso|pase|pasar|complet[eo]|completar|despues de|al final de|tras|cuando acabe) (?:con )?(?:la |el |los )?(?:campana|historia|juego|actos|ultimo acto|acto 6)\b/.test(q) ||
    /\bendgame\b|\bend game\b|\bfinal del juego\b|\bpost ?game\b|\bque hay despues\b|\bdespues de los actos\b/.test(q) ||
    /\b(?:que|como) (?:son|funcionan|van|se juegan) los mapas\b|\bcuantos actos\b|\bhow many acts\b/.test(q) ||
    /\b(?:after|finish|finished|beat|completed?) (?:the )?(?:campaign|story|acts|act 6)\b/.test(q) ||
    // «¿Cómo desbloqueo el atlas?», «how do I get to maps?» (5-12-2026): es lo que hay tras la campaña.
    /\b(?:desbloque\w+|lleg\w+|entr\w+|accedo|acceder|empiez\w+|empezar) (?:a |al |el |los |en el |a los |en los )?(?:atlas|mapas)\b|\bcuando (?:empiezan|salen|llegan|tocan) los mapas\b/.test(q) ||
    /\b(?:unlock|reach|get to|access|start|open) (?:the )?(?:atlas|maps|mapping)\b|\bwhen do (?:i get (?:to )?|the )?maps\b/.test(q)
  );
}

function answerAfterCampaign(q: string, ctx: FirstDayContext): string | null {
  if (!isAfterCampaignQuestion(q)) return null;
  const en = ctx.lang === "en";
  const acts = ctx.guides?.[ctx.lang] ?? [];
  const last = [...acts].sort((a, b) => b.act - a.act)[0] ?? null;
  const pattern = en ? /\bafter act\b.*\bmaps\b/i : /\bdespués del acto\b.*\bmapas\b/i;
  const line = last?.blocks.flatMap((block) => block.lines).find((text) => pattern.test(text)) ?? null;
  if (!last || !line) return null;
  const texts = textsOf(ctx);
  const waystone = keywordLead(texts, "Waystone", ctx.lang, 1);
  const later = GUIDE_RESISTANCES.penalties.slice(-2);
  const penalties = en
    ? `Resistances drop further: ${later.map((entry) => penaltyLine(entry, "en")).join(", ")}. Raise them before you leave act ${last.act}.`
    : `Las resistencias bajan más: ${later.map((entry) => penaltyLine(entry, "es")).join(", ")}. Súbelas antes de salir del acto ${last.act}.`;
  return join([
    `${
      en
        ? `From the site's act ${last.act} guide${last.draft ? " (still a draft)" : ""}:`
        : `De la guía del acto ${last.act} de la web${last.draft ? " (aún en borrador)" : ""}:`
    } ${quote(line, ctx.lang)}`,
    penalties,
    waystone ? `${en ? "Maps are opened with waystones. In the game's own words:" : "Los mapas se abren con piedras guía. Con las palabras del juego:"} ${quote(waystone, ctx.lang)}` : "",
    en
      ? `How the maps are played step by step I don't know yet: the site's guides cover the campaign, acts 1 to ${last.act}, and I won't make it up. In maps, the Exile Copilot overlay (in testing, Windows, Spanish only) tells you each map's boss and your next atlas step.`
      : `Cómo se juegan los mapas paso a paso, esto aún no lo sé: las guías de la web cubren la campaña, actos 1 a ${last.act}, y no me lo invento. En mapas, el overlay de Exile Copilot (en pruebas, solo Windows) te dice el jefe de cada mapa y tu siguiente paso del atlas.`,
    en ? "This comes from the site's guides and the game's own text, no AI." : "Sale de las guías de la web y del texto del propio juego, sin IA.",
  ]);
}

// ---------------------------------------------------------------------------
// «¿Para qué sirve un Orbe regio?»
// ---------------------------------------------------------------------------

/** Cómo se nombra cada moneda en una pregunta, y qué frase de las guías habla de ella. */
const CURRENCY_ASKS: ReadonlyArray<{ slug: string; asks: RegExp; tipEs?: RegExp; tipEn?: RegExp }> = [
  { slug: "Scroll_of_Wisdom", asks: /\bpergaminos?\b|\bscrolls? of wisdom\b|\bwisdom scrolls?\b/ },
  { slug: "Orb_of_Transmutation", asks: /\btransmutacion\b|\btransmutation\b|\btransmutes?\b/, tipEs: /transmutaci[oó]n/i, tipEn: /transmutation/i },
  { slug: "Orb_of_Augmentation", asks: /\borbes? de aumento\b|\baugmentation\b|\baugment orbs?\b/, tipEs: /orbe de aumento/i, tipEn: /augmentation/i },
  // «Orbe de regalía» (9-12-2026): así lo llaman muchos jugadores, por el inglés «Regal».
  { slug: "Regal_Orb", asks: /\bregios?\b|\bregal(?:es)?\b|\bregalias?\b/, tipEs: /orbes? regios?/i, tipEn: /regal orbs?/i },
  { slug: "Orb_of_Alchemy", asks: /\balquimia\b|\balchemy\b|\balchs?\b/ },
  { slug: "Chaos_Orb", asks: /\borbes? del? caos\b|\bchaos orbs?\b/ },
  { slug: "Vaal_Orb", asks: /\borbes? vaal\b|\bvaal orbs?\b/ },
  { slug: "Divine_Orb", asks: /\borbes? divinos?\b|\bdivine orbs?\b|\bdivines?\b/ },
  { slug: "Orb_of_Annulment", asks: /\banulacion\b|\bannulment\b|\bannuls?\b/ },
  { slug: "Orb_of_Chance", asks: /\borbes? del? azar\b|\borbs? of chance\b|\bchance orbs?\b/ },
  { slug: "Artificers_Orb", asks: /\borbes? del? artesano\b|\bartificers? s? ?orbs?\b/ },
  { slug: "Armourers_Scrap", asks: /\brestos de armaduras?\b|\barmou?rers? s? ?scraps?\b/ },
  { slug: "Blacksmiths_Whetstone", asks: /\bpiedras? de afilar\b|\bwhetstones?\b/ },
  { slug: "Arcanists_Etcher", asks: /\bburil(?:es)?\b|\betchers?\b/ },
  { slug: "Gemcutters_Prism", asks: /\bprismas?\b|\bgemcutters? s? ?prisms?\b/ },
  { slug: "Glassblowers_Bauble", asks: /\bbaratijas?\b|\bbaubles?\b/ },
];

/** Las que se encuentra antes un novato: es lo que se enseña a «¿para qué sirven los orbes?». */
const STARTER_CURRENCIES = ["Orb_of_Transmutation", "Orb_of_Augmentation", "Regal_Orb", "Orb_of_Alchemy", "Exalted_Orb", "Chaos_Orb"] as const;

export function isCurrencyOverviewQuestion(q: string): boolean {
  // «Las monedas doradas que meten una línea» describe UNA moneda: no se contesta con la lista.
  if (
    /\b(?:orbes|monedas|orbs|coins) (?:doradas?|dorados?|amarill[oa]s|roj[oa]s|azules|verdes|blanc[oa]s|golden|yellow|red|blue)\b/.test(q) ||
    /\b(?:orbes|monedas) que (?:met\w+|anad\w+|dan|da|pon\w+|sub\w+|cambi\w+|quit\w+)\b|\b(?:orbs|coins) that\b/.test(q)
  ) {
    return false;
  }
  return (
    /\b(?:orbes|monedas|currency|currencies|orbs)\b/.test(q) &&
    (/\b(?:para que|que hago|que hacen|que hace|gasto|gastar|guardo|guardar|uso|usar|sirven|cuales|que son)\b/.test(q) ||
      /\b(?:what (?:do|are|should)|should i (?:use|keep|save|spend)|which)\b/.test(q))
  );
}

function answerCurrency(q: string, ctx: FirstDayContext): string | null {
  // El orbe exaltado tiene su regla, que además mira las piezas del personaje.
  if (isExaltedOrbQuestion(q.trim())) return null;
  const texts = textsOf(ctx);
  if (!texts) return null;
  const en = ctx.lang === "en";
  const colours = keywordLead(texts, "ItemRarity", ctx.lang, 1);
  const noPrice = en
    ? "What it's worth in trade I can't tell you: I have no prices here."
    : "Cuánto vale para comerciar no te lo sé decir: aquí no tengo precios.";

  const asked = CURRENCY_ASKS.find((entry) => entry.asks.test(q) && texts.currencies[entry.slug]);
  if (asked) {
    const currency = texts.currencies[asked.slug]![ctx.lang];
    const tipPattern = en ? asked.tipEn : asked.tipEs;
    const tips = tipPattern
      ? (ctx.guides?.[ctx.lang] ?? [])
          .flatMap((guide) => guide.blocks.flatMap((block) => block.lines))
          .flatMap((line) => sentencesOf(line).filter((sentence) => tipPattern.test(sentence)))
          .slice(0, 2)
      : [];
    const namesRarity = /m[aá]gico|raro|normal|magic|rare/i.test(`${currency.effect} ${currency.use}`);
    return join([
      `${currency.name}, ${en ? "in the game's own words:" : "con las palabras del juego:"} ${quote(currency.effect, ctx.lang)}.${
        currency.use ? ` ${en ? "How to use it:" : "Cómo se usa:"} ${quote(currency.use, ctx.lang)}` : ""
      }`,
      namesRarity && colours ? `${en ? "The colours, as the game puts it:" : "Los colores, según el juego:"} ${quote(colours, ctx.lang)}` : "",
      tips.length > 0 ? `${en ? "From the site's guides:" : "De las guías de la web:"} ${tips.map((tip) => quote(tip, ctx.lang)).join(" ")}` : "",
      noPrice,
      gameSource(texts, ctx.lang),
    ]);
  }

  if (!isCurrencyOverviewQuestion(q)) return null;
  const lines = STARTER_CURRENCIES.flatMap((slug) => {
    const currency = texts.currencies[slug]?.[ctx.lang];
    return currency ? [`• ${currency.name}: ${quote(currency.effect, ctx.lang)}.`] : [];
  });
  if (lines.length === 0) return null;
  return join([
    `${en ? "The ones you'll find first, in the game's own words:" : "Las que antes te vas a encontrar, con las palabras del juego:"}\n${lines.join("\n")}`,
    colours ? `${en ? "The colours, as the game puts it:" : "Los colores, según el juego:"} ${quote(colours, ctx.lang)}` : "",
    en
      ? "Ask me about one in particular (“What is a Regal Orb for?”) and I'll tell you how it's used."
      : "Pregúntame por una en concreto («¿Para qué sirve un Orbe regio?») y te digo cómo se usa.",
    noPrice,
    gameSource(texts, ctx.lang),
  ]);
}

// ---------------------------------------------------------------------------
// «¿En qué gasto el oro?»
// ---------------------------------------------------------------------------

export function isGoldQuestion(q: string): boolean {
  const gold = (/\boro\b/.test(q) && !/\boro fundido\b/.test(q)) || /\bgold\b/.test(q);
  if (!gold) return false;
  // Para qué sirve o en qué gastarlo. «¿Dónde farmeo oro?» no se sabe, y no se contesta con otra cosa.
  return (
    /\b(?:gasto|gastar|gasta|gastarlo|para que|sirve|que hago|que se hace|uso|usar|usarlo|invierto|invertir|compro|comprar|guardo|guardar|ahorro|ahorrar|vale la pena|que es)\b/.test(q) ||
    /\b(?:spend|use|used|for|buy|save|worth|what is)\b/.test(q)
  );
}

function answerGold(q: string, ctx: FirstDayContext): string | null {
  if (!isGoldQuestion(q)) return null;
  const texts = textsOf(ctx);
  const gold = texts?.currencies.Gold?.[ctx.lang] ?? null;
  if (!texts || !gold) return null;
  const en = ctx.lang === "en";
  const said = gold.effect || gold.use;
  const vendors = guideLinesAbout(ctx.guides, ctx.lang, en ? /\bvendors?\b/i : /\bvendedor(?:es)?\b/i, { route: false, perAct: 1, max: 3 });
  return join([
    `${gold.name}, ${en ? "in the game's own words:" : "con las palabras del juego:"} ${quote(said.replace(/\.$/, ""), ctx.lang)}.`,
    en
      ? "poe2db's notes add that it also pays for gambling, taking back passive points and the currency exchange, and that gold can't be traded between players."
      : "Las notas de poe2db añaden (en inglés) que también paga las apuestas, devolver puntos de pasiva y el intercambio de monedas, y que el oro no se puede comerciar entre jugadores.",
    vendors.length > 0 ? `${en ? "While you level, from the site's guides:" : "Mientras subes, de las guías de la web:"}\n${bullets(vendors, ctx.lang)}` : "",
    en
      ? "What each thing costs and how much to keep, I don't know yet."
      : "Cuánto cuesta cada cosa y cuánto conviene guardar, esto aún no lo sé.",
    en
      ? `The quote is the game's text; the notes are from the gold page on poe2db (read on ${POE2DB_GOLD_NOTES.fetchedAt}). No AI.`
      : `La cita es el texto del juego; las notas son de la ficha del oro en poe2db (leída el ${POE2DB_GOLD_NOTES.fetchedAt}). Sin IA.`,
  ]);
}

// ---------------------------------------------------------------------------
// «¿Qué diferencia hay entre more e increased?»
// ---------------------------------------------------------------------------

/**
 * Lo preguntó un visitante el 2-12-2026 y el Mentor no supo. Vale con las dos
 * palabras en la frase, con «aditivo» o «multiplicativo», o con un «¿qué es
 * increased?» a secas. «¿Qué es increased item rarity?» pregunta otra cosa.
 */
export function isMoreVsIncreasedQuestion(q: string): boolean {
  if (/\bmore\b/.test(q) && /\bincreased\b/.test(q)) return true;
  if (/\b(?:multiplicativ[oa]s?|aditiv[oa]s?|multiplicative|additive)\b/.test(q)) return true;
  if (/\baumentad[oa]s?\b/.test(q) && /\bmas\b/.test(q) && /\b(?:diferencia|difference)\b/.test(q)) return true;
  return /^(?:que es|que significa|que quiere decir|what is|whats|what does)(?: eso de| lo de| el| un)? (?:increased|more|aumentad[oa])(?: mean| means)?(?: en (?:el juego|poe|poe2)| in (?:the game|poe|poe2))?$/.test(
    q.trim(),
  );
}

function answerMoreVsIncreased(q: string, ctx: FirstDayContext): string | null {
  if (!isMoreVsIncreasedQuestion(q)) return null;
  const en = ctx.lang === "en";
  const texts = textsOf(ctx);
  // Cómo escribe cada uno el juego en español: dos frases de la misma definición.
  const increasedEs = keywordSentence(texts, "Quality", "es", /aumentad[oa]/);
  const moreEs = keywordSentence(texts, "Quality", "es", /% más de recuperación/);
  const official = MORE_VS_INCREASED;
  if (en) {
    return join([
      "“Increased” adds up. “More” multiplies.",
      "• “Increased”: all of them for the same thing are added together.\n• “More”: each one multiplies on its own.",
      "With numbers (my own sum): two “30% increased” give +60%. Two “30% more” give ×1.3 × 1.3 = ×1.69, that is +69%. So once you already have a lot of “increased”, a “more” of the same size raises more.",
      `Grinding Gear Games puts it this way in the ${official.patch} patch notes (${official.postedAt}): ${quote(official.quotes.terms, "en")}. No AI.`,
    ]);
  }
  return join([
    "«Increased» suma. «More» multiplica.",
    [
      `• «Increased»: todos los de una misma cosa se suman entre sí.${increasedEs ? ` En español el juego escribe «aumentado»: ${quote(increasedEs.replace(/\.$/, ""), "es")}.` : ""}`,
      `• «More»: cada uno multiplica por separado.${moreEs ? ` En español es «más»: ${quote(moreEs.replace(/\.$/, ""), "es")}.` : ""}`,
    ].join("\n"),
    "Con números (la cuenta es mía): dos «30 % increased» dan +60 %. Dos «30 % more» dan ×1,3 × 1,3 = ×1,69, o sea +69 %. Por eso, cuando ya llevas mucho «increased», un «more» del mismo tamaño sube más.",
    `Lo dice Grinding Gear Games en las notas del parche ${official.patch} (${shownDate(official.postedAt, "es")}, en inglés): ${quote(official.quotes.terms, "es")}.${increasedEs || moreEs ? " Las frases en español son texto del juego." : ""} Sin IA.`,
  ]);
}

// ---------------------------------------------------------------------------
// «¿Cómo comercio con otros jugadores?»
// ---------------------------------------------------------------------------

export function isTradeQuestion(q: string): boolean {
  return (
    // «¿Cuánto vale mi arma en el mercado?» pregunta un precio, no cómo se comercia: «mercado» solo no basta.
    /\b(?:comerci\w*|vender|vendo|vendes|venderl[oa]s?|intercambi\w*|tradeo|tradear|trade[oa]r?|casa de subastas)\b/.test(q) ||
    /\bcompr(?:o|ar|as) (?:a|de) otros\b|\bcomprar (?:cosas|objetos|piezas|equipo) a\b/.test(q) ||
    /\b(?:trade|trading|sell|selling|auction|marketplace)\b/.test(q)
  );
}

function answerTrade(q: string, ctx: FirstDayContext): string | null {
  if (!isTradeQuestion(q)) return null;
  const en = ctx.lang === "en";
  const faq = shownDate(TRADE_FAQ.postedAt, ctx.lang);
  const { search, both } = TRADE_PATCH_NOTES;
  return en
    ? join([
        "There are two places, going by the game's official forum: items go through the trade market, and currency (orbs) through the Currency Exchange.",
        [
          "• Buying an item: search for it in the in-game trade market or on the official trade website (pathofexile.com, “Trade”). You also pay a gold cost.",
          "• Selling an item: you need a Merchant's Tab, bought in the game's shop (40 points; none is given for free). You price each item and collect what you earn by talking to Ange in your hideout (“Manage Shop”).",
          "• Seeing prices: Shift + Alt + click on an item of yours fills in the market search with it.",
        ].join("\n"),
        "What I don't know yet: where you open the market from inside the game, and what your item is worth. I have no prices here.",
        `Source: Grinding Gear Games' trade FAQ (${faq}) and the patch notes for ${search.patch} and ${both.patch}, on ${OFFICIAL_FORUM}. No AI.`,
      ])
    : join([
        "Hay dos sitios, según el foro oficial del juego: las piezas van por el mercado y las monedas (orbes) por el «Currency Exchange».",
        [
          "• Comprar una pieza: búscala en el mercado del propio juego o en la web oficial de comercio (pathofexile.com, apartado «Trade»). Pagas además un coste en oro.",
          "• Vender una pieza: hace falta una pestaña de mercader («Merchant's Tab»), que se compra en la tienda del juego (40 puntos; gratis no dan ninguna). Pones precio a cada pieza y cobras hablando con Ange en tu guarida («Manage Shop»).",
          "• Ver precios: Mayús + Alt + clic sobre una pieza tuya rellena la búsqueda del mercado con ella.",
        ].join("\n"),
        "Lo que aún no sé: desde dónde se abre el mercado dentro del juego, ni cuánto vale tu pieza. Aquí no tengo precios. Los nombres van en inglés, como los escribe GGG.",
        `Fuente: las preguntas frecuentes del comercio de Grinding Gear Games (${faq}) y las notas de los parches ${search.patch} y ${both.patch}, en ${OFFICIAL_FORUM}. Sin IA.`,
      ]);
}

// ---------------------------------------------------------------------------
// «Soy nuevo, ¿por dónde empiezo?», ya con personaje
// ---------------------------------------------------------------------------

export function answerNewcomerWithCharacter(lang: AdviceLang): string {
  return lang === "en"
    ? [
        "Welcome. With your character in front of me, in this order:",
        "• Ask me “What should I improve now?”: I give you one thing, the one holding you back most.",
        "• Read “The essentials” in your act's guide: it's short and says what not to skip and how the boss fights. It's in Acts.",
        "• For your main skill, ask me “Which support gem should I use?”.",
      ].join("\n")
    : [
        "Bienvenido. Con tu personaje delante, por este orden:",
        "• Pregúntame «¿Qué mejoro ahora?»: te digo una sola cosa, la que más te frena.",
        "• Lee «Lo esencial» de la guía de tu acto: es corto y dice qué no saltarte y cómo pelea el jefe. Está en Actos.",
        "• Para tu habilidad principal, pregúntame «¿Qué gema de asistencia pongo?».",
      ].join("\n");
}

// ---------------------------------------------------------------------------
// «¿Por qué muero tanto?», sin personaje
// ---------------------------------------------------------------------------

/** Lo que el juego y las guías dicen a cualquiera que muere, antes de ver su personaje. */
export function answerDyingWithoutCharacter(ctx: FirstDayContext): string | null {
  if (!visitorOf(ctx)) return null;
  const texts = textsOf(ctx);
  const en = ctx.lang === "en";
  const resist = keywordSentence(texts, "Resistances", ctx.lang, en ? /first things|struggling to survive/i : /primeras cosas|dificultades para sobrevivir/i);
  const drops = keywordSentence(texts, "Resistances", ctx.lang, en ? /decrease|reduced as you/i : /van disminuyendo/i);
  if (!texts || !resist) return null;
  const penalties = en
    ? `From the site's guides, each act takes more away: ${GUIDE_RESISTANCES.penalties.map((entry) => penaltyLine(entry, "en")).join(", ")}.`
    : `De las guías de la web, cada acto te quita más: ${GUIDE_RESISTANCES.penalties.map((entry) => penaltyLine(entry, "es")).join(", ")}.`;
  const restores = keywordSentence(texts, "Checkpoint", ctx.lang, en ? /flasks/i : /frascos/i);
  return join([
    en
      ? "Without seeing your character I can't tell why you die. What the game itself says to check first:"
      : "Sin ver tu personaje no sé por qué mueres tú. Lo que el propio juego manda mirar primero:",
    [resist, drops].filter(Boolean).map((text) => quote(text!, ctx.lang)).join(" "),
    penalties,
    restores ? `${en ? "And before a boss, touch the checkpoint:" : "Y antes de un jefe, toca el punto de control:"} ${quote(restores, ctx.lang)}` : "",
    en
      ? "Show me your character (“Show it my character”) and I'll tell you what you in particular are missing. Meanwhile: “How do I raise my resistances?”."
      : "Enséñame tu personaje («Enseñarle mi personaje») y te digo qué te falta a ti. Mientras tanto: «¿Cómo subo las resistencias?».",
  ]);
}

// ---------------------------------------------------------------------------
// «¿Por qué muero tanto?», con un personaje recién creado
// ---------------------------------------------------------------------------

/**
 * 7-12-2026, recorrido como el hermano de Luis: un guerrero de nivel 3 tocaba
 * «¿Por qué muero tanto?», que la web le propone, y recibía «dime tus
 * resistencias, el acto y el nivel de tu gema». A ese nivel no hay nada de eso
 * que mirar. Ahora le contesta lo que el juego y la guía del acto 1 dicen a
 * quien empieza, y qué preguntar después.
 */
export function answerDyingAsNewcomer(ctx: FirstDayContext): string | null {
  const profile = ctx.profile;
  if (profile === null || visitorOf(ctx) || !isNewcomerProfile(profile)) return null;
  const level = readCharacterLevel(profile);
  const texts = textsOf(ctx);
  const en = ctx.lang === "en";
  const refill = keywordSentence(texts, "Checkpoint", ctx.lang, en ? /flasks/i : /frascos/i);
  if (!texts || !refill || !level.known) return null;
  const revive = keywordSentence(texts, "Checkpoint", ctx.lang, en ? /on death/i : /si mueres/i);
  const first = GUIDE_RESISTANCES.penalties[0];
  const actOne = (en ? ctx.guides?.en : ctx.guides?.es)?.find((guide) => guide.act === 1) ?? null;
  const wall = actOne?.essentials[0] ?? null;
  const main = en
    ? [
        `At level ${level.level} you're in act 1, and there the game hasn't taken any resistances from you yet: the first cut comes on entering ${first.en} (${first.value.replace(/ %/g, "%")}). Check this, in order:`,
        `• Full flasks before every boss: touch the checkpoint. ${quote(refill, "en")}`,
        "• If it's a boss that kills you, tell me which and I'll tell you how it fights: “How do I kill the act 1 boss?”.",
        "• In your passive tree, on this page, open “If you die a lot”: the nearest nodes that make you tougher.",
      ]
    : [
        `Con nivel ${level.level} estás en el acto 1, y ahí el juego aún no te ha quitado resistencias: el primer recorte llega al entrar en el ${first.es} (${first.value}). Mira esto, por orden:`,
        `• Frascos llenos antes de cada jefe: toca el punto de control. ${quote(refill, "es")}`,
        "• Si te mata un jefe, dime cuál y te cuento cómo pelea: «¿Cómo mato al jefe del acto 1?».",
        "• En tu árbol de pasivas, en esta página, abre «Si mueres mucho»: los nodos cercanos que te dan más aguante.",
      ];
  const detail = [
    revive ? `${en ? "Dying costs you little:" : "Morir te cuesta poco:"} ${quote(revive, ctx.lang)}` : "",
    wall ? `${en ? "The first wall, from the act 1 guide:" : "El primer muro, de la guía del acto 1:"} ${quote(wall, ctx.lang)}` : "",
    en
      ? "Once you know your resistances, put them in the quick review, further down, and I'll tell you which one to raise."
      : "Cuando sepas tus resistencias, ponlas en la revisión rápida, más abajo, y te digo cuál subir.",
    gameSource(texts, ctx.lang),
  ];
  return foldedMentorAnswer(main.join("\n"), detail.filter(Boolean).join("\n\n"), ctx.lang);
}

// ---------------------------------------------------------------------------
// «¿Cómo mato a <un jefe que no está en las guías>?»
// ---------------------------------------------------------------------------

const KILL_ASK =
  /\b(?:como (?:mato|matar|se mata|derroto|derrotar|venzo|vencer|le gano|gano)|how (?:do|can|to) (?:i |you )?(?:kill|beat|defeat))\s+(?:a la |a los |a las |al |a |el |la |the )?(.+)$/;
/** «…a Inocencio en el acto 5»: el nombre acaba donde empieza el sitio. */
const AFTER_NAME = /\s(?:en|del|de la|de los|con|que|in|of|with|from|at)\s.*$/;
/** «¿Cómo mato a los enemigos más rápido?» no nombra a nadie. */
const NOT_A_NAME =
  /\b(?:jefes?|boss(?:es)?|enemigos?|monstruos?|bichos?|mobs?|enemies|monsters?|todo|todos|esto|eso|este|ese|esta|esa|this|that|it|him|her|them|mas|rapido|faster|mejor|better|gente|jugadores|players)\b/;

/**
 * Salió de la lista de preguntas sin respuesta («Como mato a inocencio»,
 * 7-12-2026): el Mentor soltaba el «esto aún no lo sé» de todo. Ahora dice
 * que ese jefe no está, cuáles sí y lo único que vale para cualquiera.
 *
 * Solo se llama cuando ninguna regla reconoció la pregunta. Empieza por «No
 * encuentro ningún…» para que siga contando como pregunta sin datos
 * (`server/mentorUnanswered.ts`): así se sabe qué jefe falta.
 */
export function answerUnknownBossQuestion(q: string, ctx: FirstDayContext): string | null {
  if (!ctx.guides) return null;
  const asked = KILL_ASK.exec(q.trim());
  if (!asked) return null;
  const name = asked[1]!.replace(AFTER_NAME, "").trim();
  if (name.length < 3 || name.split(" ").length > 4 || NOT_A_NAME.test(name)) return null;
  if ((guideInQuestion(ctx.guides, q, ctx.lang)?.named.length ?? 0) > 0) return null;
  const en = ctx.lang === "en";
  const acts = (en ? ctx.guides.en : ctx.guides.es).map((guide) => guide.act).sort((a, b) => a - b);
  if (acts.length === 0) return null;
  const range = acts.length === 1 ? `${acts[0]}` : `${acts[0]} ${en ? "to" : "a"} ${acts[acts.length - 1]}`;
  const restores = keywordSentence(textsOf(ctx), "Checkpoint", ctx.lang, en ? /flasks/i : /frascos/i);
  return [
    en
      ? `I can't find any boss called ${quote(name, ctx.lang)} in this site's guides, and I won't make it up.`
      : `No encuentro ningún jefe llamado ${quote(name, ctx.lang)} en las guías de la web, y no me lo voy a inventar.`,
    en
      ? `The ones I do have are from acts ${range}. Ask by name or by act: “How do I kill the act ${acts[0]} boss?”.`
      : `Los que sí tengo son los de los actos ${range}. Pregúntame por su nombre o por el acto: «¿Cómo mato al jefe del acto ${acts[0]}?».`,
    restores ? `${en ? "For any boss, touch the checkpoint first:" : "Para cualquier jefe, toca antes el punto de control:"} ${quote(restores, ctx.lang)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

// ---------------------------------------------------------------------------
// «¿Cómo juego con amigos?», «¿se puede jugar solo?»
// ---------------------------------------------------------------------------

const GROUP_WORDS =
  /\b(?:co op|coop|cooperativo|multijugador|multiplayer|couch|cross ?play|crossplay|juego cruzado|pantalla dividida|split ?screen)\b/;
const WITH_PEOPLE =
  /\b(?:jug\w+|jueg\w+|play\w*|invit\w+|unir\w*|join\w*)\b.*\b(?:amig[oa]s?|friends?|grupo|party|pareja|novi[oa]|herman[oa]s?|hij[oa]s?|otra gente|otros jugadores|other players|together|junt[oa]s|with (?:my|a|another) \w+)\b/;
/** «Jugar solo»: «solo con arco» o «solo a mapas» es «solamente», y no cuenta. */
const ALONE =
  /\b(?:jug\w+|jueg\w+) (?:yo |todo |el juego |la campana )?sol[oa]\b(?! (?:con|a|al|de|del|en|el|la|los|las|un|una|para|por|hasta|mapas)\b)|\ben solitario\b|\bplay\w* (?:it |this |the game |the campaign |through (?:it )?)?(?:solo|alone|single ?player|by myself|on my own)\b|\bsingle ?player\b|\bsolo (?:friendly|player|game)\b/;

export function isAloneQuestion(q: string): boolean {
  return ALONE.test(q) && !/\bbuilds?\b/.test(q);
}

export function isGroupPlayQuestion(q: string): boolean {
  // «¿Cuál es la mejor build para co-op?» pregunta por una build: tiene su regla.
  if (/\bbuilds?\b/.test(q)) return false;
  // «Juego con un amigo y morimos mucho» pregunta por qué mueren, no cómo se juega en grupo.
  if (/\bmor\w+|\bmuer\w+|\bmatan?\b|\bdie[sd]?\b|\bdying\b|\bdano\b|\bdamage\b/.test(q)) return false;
  return GROUP_WORDS.test(q) || WITH_PEOPLE.test(q) || isAloneQuestion(q);
}

function answerGroupPlay(q: string, ctx: FirstDayContext): string | null {
  if (!isGroupPlayQuestion(q)) return null;
  const en = ctx.lang === "en";
  const { couch, crossPlay, parties, solo } = GROUP_PLAY;
  const day = (iso: string) => shownDate(iso, ctx.lang);
  const source = en
    ? `Source: Grinding Gear Games on ${OFFICIAL_FORUM}: the Early Access FAQ (${day(couch.postedAt)}), the consoles announcement (${day(crossPlay.postedAt)}) and the patch notes for ${parties.spectate.patch} and ${parties.revive.patch}. No AI.`
    : `Fuente: Grinding Gear Games en ${OFFICIAL_FORUM}: las preguntas frecuentes del acceso anticipado (${day(couch.postedAt)}), el anuncio de consolas (${day(crossPlay.postedAt)}) y las notas de los parches ${parties.spectate.patch} y ${parties.revive.patch}. Sin IA.`;

  if (isAloneQuestion(q) && !GROUP_WORDS.test(q) && !WITH_PEOPLE.test(q)) {
    const acts = (ctx.guides?.[ctx.lang] ?? []).map((guide) => guide.act).sort((a, b) => a - b);
    const range = acts.length > 0 ? `${acts[0]}${acts.length > 1 ? (en ? ` to ${acts.at(-1)}` : ` a ${acts.at(-1)}`) : ""}` : null;
    return en
      ? join([
          range
            ? `Yes, you can play alone: this site's guides (acts ${range}) don't ask for a party at any step.`
            : "I have no line from Grinding Gear Games that says it in so many words, and I won't make it up.",
          [
            `• There is also a “Solo Self-Found” league variation. The ${solo.patch} patch notes name it next to Standard and Hardcore: ${quote(solo.quote, ctx.lang)} What changes in it, I don't have.`,
            "• If one day you want company, ask me “How do I play with friends?”.",
          ].join("\n"),
          `Source: this site's act guides and the ${solo.patch} patch notes by Grinding Gear Games (${OFFICIAL_FORUM}, ${day(solo.postedAt)}). No AI.`,
        ])
      : join([
          range
            ? `Sí, se puede jugar solo: las guías de esta web (actos ${range}) no piden grupo en ningún paso.`
            : "No tengo una frase de Grinding Gear Games que lo diga con esas palabras, y no me lo invento.",
          [
            `• Hay además una variante de liga «Solo Self-Found». La nombran las notas del parche ${solo.patch} junto a Estándar y Hardcore. Qué cambia en ella, no lo tengo.`,
            "• Si un día quieres compañía, pregúntame «¿Cómo juego con amigos?».",
          ].join("\n"),
          `Fuente: las guías por acto de esta web y las notas del parche ${solo.patch} de Grinding Gear Games (${OFFICIAL_FORUM}, ${day(solo.postedAt)}). Sin IA.`,
        ]);
  }

  return en
    ? join([
        "Yes, you can play with other people. What Grinding Gear Games has written on its forum:",
        [
          `• On the same screen (couch co-op): ${quote(couch.quote, ctx.lang)}`,
          `• Across platforms: ${quote(crossPlay.quote, ctx.lang)}`,
          `• In a party: there is a list of public parties; ${quote(parties.spectate.quote, ctx.lang)} ${quote(parties.revive.quote, ctx.lang)}`,
        ].join("\n"),
        "What I don't know yet: how you invite a friend inside the game, how many fit in a party, or whether monsters change when you play in one. I won't make it up.",
        source,
      ])
    : join([
        "Sí, se puede jugar con más gente. Lo que Grinding Gear Games ha escrito en su foro:",
        [
          "• En la misma pantalla (couch co-op): dos jugadores con una sola cuenta desde el principio; el segundo crea su personaje en esa cuenta.",
          "• Entre plataformas: hay juego cruzado y progreso cruzado en todas las plataformas. Puedes jugar con amigos de otra plataforma o pasar de consola a PC sin perder nada.",
          `• En grupo: hay lista de grupos públicos; si mueres puedes mirar a tus compañeros (parche ${parties.spectate.patch}) y, tras matar al jefe, se revive rápido a los caídos (parche ${parties.revive.patch}).`,
        ].join("\n"),
        "Lo que aún no sé: cómo se invita a un amigo dentro del juego, cuántos caben en un grupo ni si los monstruos cambian al ir en grupo. No me lo invento.",
        source,
      ]);
}

// ---------------------------------------------------------------------------
// «¿Cuál es el nivel máximo?»
// ---------------------------------------------------------------------------

export function isMaxLevelQuestion(q: string): boolean {
  // El nivel máximo de una gema, de un mapa o de una piedra guía es otra pregunta, y esa no se sabe.
  if (/\b(?:gemas?|gems?|habilidad(?:es)?|skills?|asistencias?|supports?|mapas?|maps?|piedras?|waystones?|zonas?|areas?|objetos?|items?)\b/.test(q)) return false;
  return (
    /\bnivel maximo\b|\bmaximo nivel\b|\btope de nivel\b|\bhasta que nivel\b|\bcuantos niveles (?:hay|tiene)\b|\bultimo nivel\b/.test(q) ||
    /\bmax(?:imum)? level\b|\blevel cap\b|\bhighest level\b|\bhow many levels\b|\bmax lvl\b/.test(q)
  );
}

function answerMaxLevel(q: string, ctx: FirstDayContext): string | null {
  if (!isMaxLevelQuestion(q)) return null;
  const texts = textsOf(ctx);
  const levels = texts?.goldRespec?.byLevel.length ?? 0;
  if (!texts || levels === 0) return null;
  const en = ctx.lang === "en";
  return en
    ? join([
        "I have no line from Grinding Gear Games that states the maximum level, and I won't make it up.",
        `What I can see in the game files: the table of what it costs to take back a passive point has a price for ${levels} levels, from 1 to ${levels}.`,
        `This comes from the price table in the game files (${texts.patch ? `version ${texts.patch}` : `read on ${texts.fetchedAt}`}), no AI.`,
      ])
    : join([
        "No tengo una frase de Grinding Gear Games que diga el nivel máximo, y no me lo invento.",
        `Lo que sí veo en los archivos del juego: la tabla de lo que cuesta devolver una pasiva tiene precio para ${levels} niveles, del 1 al ${levels}.`,
        `Sale de la tabla de precios de los archivos del juego (${texts.patch ? `versión ${texts.patch}` : `leída el ${texts.fetchedAt}`}), sin IA.`,
      ]);
}

// ---------------------------------------------------------------------------
// «¿Cómo se craftea?»
// ---------------------------------------------------------------------------

/** Las monedas con las que se empieza a craftear, en el orden en que se usan sobre una pieza. */
const CRAFT_BASICS = ["Orb_of_Transmutation", "Orb_of_Augmentation", "Regal_Orb", "Exalted_Orb", "Orb_of_Alchemy"] as const;

/**
 * «¿Hay una guía de crafteo?», «is there a crafting guide like a workflow map»
 * (7-12-2026, de la lista de preguntas sin respuesta): pregunta por la guía,
 * no por las monedas. La web la tiene, en la pestaña «Crafting».
 */
const CRAFT_GUIDE =
  // «¿Me enseñas a craftear?» (9-12-2026) también pide la guía: «ñ» ya plegada a «n».
  /\b(?:guias?|tutorial(?:es)?|lecciones|curso|paso a paso|ensen(?:a|as|ame|ar|arme|ais)|guides?|lessons?|course|step by step|workflow|roadmap|flowchart|walkthrough|teach(?:es)?)\b/;

export function isCraftBasicsQuestion(q: string): boolean {
  if (!/\bcraft\w*\b/.test(q)) return false;
  return (
    CRAFT_GUIDE.test(q) ||
    /\b(?:como|que es|que son|empiezo|empezar|aprendo|aprender|funciona|explicame|how|what is|what s|whats|start|learn|works?|explain)\b/.test(q)
  );
}

function answerCraftBasics(q: string, ctx: FirstDayContext): string | null {
  if (!isCraftBasicsQuestion(q)) return null;
  const texts = textsOf(ctx);
  if (!texts) return null;
  const en = ctx.lang === "en";
  const lines = CRAFT_BASICS.flatMap((slug) => {
    const currency = texts.currencies[slug]?.[ctx.lang];
    return currency ? [`• ${currency.name}: ${quote(currency.effect, ctx.lang)}.`] : [];
  });
  if (lines.length === 0) return null;
  const caps = [
    keywordSentence(texts, "ItemRarity", ctx.lang, en ? /magic items can/i : /mágicos pueden/i),
    keywordSentence(texts, "ItemRarity", ctx.lang, en ? /rare items can/i : /raros pueden/i),
  ].filter((sentence): sentence is string => sentence !== null);
  // Quien pregunta por la guía la quiere lo primero: dónde está y qué tiene dentro.
  const asksForGuide = CRAFT_GUIDE.test(q);
  const guide = en
    ? "Yes: the “Crafting” tab of this site. “Learn crafting” has lessons and challenges for each step, and “Live help” tells you what to do with your own item in front of you, one step at a time."
    : "Sí: la pestaña «Crafting» de la web. «Aprender crafting» son lecciones y desafíos para entender cada etapa, y «Ayuda en vivo» te dice qué hacer con tu pieza delante, paso a paso.";
  return join([
    asksForGuide ? guide : "",
    `${en ? "The basics of crafting, in the game's own words:" : "Lo básico para craftear, con las palabras del juego:"}\n${lines.join("\n")}`,
    caps.length > 0 ? `${en ? "The limits, as the game puts it:" : "Los topes, según el juego:"} ${caps.map((cap) => quote(cap, ctx.lang)).join(" ")}` : "",
    asksForGuide
      ? ""
      : en
        ? "Step by step, with your own item in front of you: the “Crafting” tab of this site."
        : "Paso a paso y con tu pieza delante: la pestaña «Crafting» de la web.",
    gameSource(texts, ctx.lang),
  ]);
}

// ---------------------------------------------------------------------------
// «¿Qué son las resistencias?», «what are charms?»: la definición del juego
// ---------------------------------------------------------------------------

interface KeywordTopic {
  /** La palabra clave en `gameTexts.json`. */
  id: string;
  /** Cómo la nombra el jugador (pregunta ya normalizada: sin tildes, en minúscula). */
  asks: RegExp;
  /** Cuántas frases del principio se enseñan. */
  lead: number;
  /** Frases de más, de esta u otra palabra clave: la primera que case con el patrón. */
  also?: ReadonlyArray<{ id?: string; es: RegExp; en: RegExp; when?: RegExp }>;
  /** Por dónde seguir preguntando, si el Mentor sabe más del tema. */
  next?: { es: string; en: string };
}

/**
 * Palabras del juego que un novato pregunta tal cual y que solo se usaban
 * dentro de otras respuestas (4-12-2026: «how do resistances work», «what are
 * charms», «how do waystones work» y «what is a unique item» se quedaban sin
 * contestar con el texto ya en casa). Armadura, evasión, escudo de energía y
 * frascos tienen su regla más arriba.
 */
const KEYWORD_TOPICS: readonly KeywordTopic[] = [
  {
    id: "Resistances",
    asks: /\bresistencias?\b|\bresis\b|\bresistances?\b/,
    lead: 2,
    also: [
      { id: "MaximumResistances", es: /por defecto/i, en: /default maximum/i },
      { es: /van disminuyendo/i, en: /lowered as you progress/i },
    ],
    next: {
      es: "Pregúntame «¿Cuánta resistencia necesito?» o «¿Cómo subo las resistencias?».",
      en: "Ask me “How much resistance do I need?” or “How do I raise my resistances?”.",
    },
  },
  {
    id: "Charm",
    asks: /\bviales?\b|\bcharms?\b/,
    lead: 2,
    also: [
      { es: /puntos de control|pozos/i, en: /checkpoints|wells/i },
      { es: /cantidad maxima|cantidad máxima/i, en: /maximum number/i },
    ],
  },
  { id: "Waystone", asks: /\bpiedras? (?:guia|de camino)\b|\bwaystones?\b/, lead: 3 },
  {
    id: "ItemRarity",
    asks: /\b(?:objetos?|items?|piezas?) (?:unic[oa]s?|rar[oa]s?|magic[oa]s?|normales)\b|\b(?:unique|rare|magic|normal)s? (?:items?|gear)\b|\buniques?\b|\bunicos?\b|\brareza\b|\brarity\b/,
    lead: 1,
    also: [
      { es: /magicos pueden|mágicos pueden/i, en: /magic items can/i },
      { es: /raros pueden/i, en: /rare items can/i },
    ],
  },
  { id: "Block", asks: /\bbloqueo\b|\bbloquear\b|\bblock(?:ing)?\b/, lead: 2, also: [{ es: /de los jefes/i, en: /used by bosses/i }] },
  {
    id: "Quality",
    asks: /\bcalidad\b|\bquality\b/,
    lead: 1,
    // «¿Para qué sirve la calidad de una gema?»: la frase de lo que nombra; si no nombra nada, armas y armaduras.
    also: [
      { when: /\bgemas?\b|\bgems?\b|\bhabilidad(?:es)?\b|\bskills?\b/, es: /gemas de habilidad/i, en: /skill gems/i },
      { when: /\bfrascos?\b|\bflasks?\b/, es: /los frascos ganan/i, en: /flasks gain/i },
      { when: /\bviales?\b|\bcharms?\b/, es: /los viales ganan/i, en: /charms gain/i },
      { when: /\banillos?\b|\bamuletos?\b|\brings?\b|\bamulets?\b/, es: /anillos y los amuletos/i, en: /rings and amulets/i },
      { when: /^(?!.*\b(?:gemas?|gems?|habilidad(?:es)?|skills?|frascos?|flasks?|viales?|charms?|anillos?|amuletos?|rings?|amulets?)\b)/, es: /armas marciales/i, en: /martial weapons/i },
      { when: /^(?!.*\b(?:gemas?|gems?|habilidad(?:es)?|skills?|frascos?|flasks?|viales?|charms?|anillos?|amuletos?|rings?|amulets?)\b)/, es: /las armaduras ganan/i, en: /armours gain/i },
    ],
  },
  { id: "Poison", asks: /\bveneno\b|\bpoison\b/, lead: 3 },
  { id: "Checkpoint", asks: /\bpuntos? de control\b|\bcheckpoints?\b/, lead: 3 },
  { id: "LowMana", asks: /\bmana bajo\b|\blow mana\b/, lead: 1 },
];

/** «¿Qué es…?», «¿cómo funciona…?». «How do I get…» no es pedir una definición: «how do … work» sí. */
const DEFINE =
  /\b(?:que es|que son|que significa|para que sirven?|como funcionan?|que hacen?|explicame)\b|\b(?:what is|what are|what s|whats|what does|what do|explain)\b|\bhow (?:do|does)\b.*\bworks?\b/;
/**
 * «¿Cuál es mi resistencia?» pregunta por su hoja, no por la definición.
 * «¿Cuáles son los mejores únicos?» pide comparar, y «penetración de
 * resistencia» es otra cosa que el juego no define aquí.
 */
const ABOUT_MINE = /\b(?:mi|mis|my|tengo|llevo|necesito|need|mejor|mejores|best|better|vs|versus|penetra\w*)\b/;

export function keywordTopicsAsked(q: string): readonly KeywordTopic[] {
  if (!DEFINE.test(q) || ABOUT_MINE.test(q)) return [];
  return KEYWORD_TOPICS.filter((topic) => topic.asks.test(q)).slice(0, 2);
}

function answerKeywordDefinition(q: string, ctx: FirstDayContext): string | null {
  const topics = keywordTopicsAsked(q);
  if (topics.length === 0) return null;
  const texts = textsOf(ctx);
  if (!texts) return null;
  const en = ctx.lang === "en";
  const blocks = topics.flatMap((topic) => {
    const lead = keywordLead(texts, topic.id, ctx.lang, topic.lead);
    if (!lead) return [];
    const more = (topic.also ?? []).flatMap((extra) => {
      if (extra.when && !extra.when.test(q)) return [];
      const sentence = keywordSentence(texts, extra.id ?? topic.id, ctx.lang, en ? extra.en : extra.es);
      return sentence && !lead.includes(sentence) ? [sentence] : [];
    });
    const title = texts.keywords[topic.id]?.[ctx.lang].title ?? "";
    const head = topics.length > 1 && title ? `${title}: ` : "";
    return [[`${head}${quote(lead, ctx.lang)}`, ...more.map((sentence) => `• ${quote(sentence, ctx.lang)}`)].join("\n")];
  });
  if (blocks.length === 0) return null;
  const next = topics.length === 1 ? topics[0]!.next : undefined;
  return join([en ? "In the game's own words:" : "Con las palabras del juego:", ...blocks, next ? (en ? next.en : next.es) : "", gameSource(texts, ctx.lang)]);
}

// ---------------------------------------------------------------------------
// Todas, por orden
// ---------------------------------------------------------------------------

/**
 * La primera regla del primer día que reconozca la pregunta (ya normalizada),
 * o null. Cambiar las pasivas no está aquí: va antes que la regla del árbol.
 */
export function answerFirstDayQuestion(normalizedQuestion: string, ctx: FirstDayContext): string | null {
  const q = ` ${normalizedQuestion} `;
  return (
    answerMoreVsIncreased(q, ctx) ??
    // Antes que las novedades: «¿qué liga nueva trae la 1.0?» pregunta por la liga, no por el anuncio entero.
    answerLeagueOneZero(q, ctx) ??
    // «¿Qué cambia en mi clase?», «¿qué cambia en el liche?»: nodo a nodo, de las notas. Antes que el resumen entero.
    answerAscendancyChanges(q, ctx) ??
    // Lo nuevo de la 1.0 con nombre propio (ascendencias, monedas, únicos, la hora): antes que el resumen entero.
    answerOneZeroPreview(q, ctx) ??
    // Lo que cambia con la 1.0 en lo que ya había (escudos, frascos, crítico…): antes que el resumen entero.
    answerOneZeroChanges(q, ctx) ??
    answerPatchNews(q, ctx) ??
    answerClassChoice(q, ctx) ??
    answerRaiseResistances(q, ctx) ??
    // Detrás de las resistencias: «¿subo las resis con runas?» ya está contestada.
    answerRunes(q, ctx) ??
    answerDefences(q, ctx) ??
    answerFlasks(q, ctx) ??
    answerAfterCampaign(q, ctx) ??
    answerCurrency(q, ctx) ??
    answerGold(q, ctx) ??
    answerTrade(q, ctx) ??
    // «¿Qué es un filtro de botín?», «no veo lo que cae»: detrás del comercio, que tiene sus propios filtros.
    answerLootFilter(q, ctx) ??
    answerGroupPlay(q, ctx) ??
    answerMaxLevel(q, ctx) ??
    answerCraftBasics(q, ctx) ??
    // Al final: cualquier regla más concreta de arriba gana a la definición a secas.
    answerKeywordDefinition(q, ctx) ??
    // Y detrás de la definición del juego: el sigilo, las posturas y los actos 5 y 6, con lo que GGG ha contado.
    answerOneZeroMechanics(q, ctx)
  );
}
