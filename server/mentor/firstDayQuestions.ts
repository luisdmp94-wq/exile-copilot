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
 *  - textos del propio juego (`server/data/gameTexts.json`, de poe2db);
 *  - las guías por acto de la web (`server/data/guideKnowledge.json`);
 *  - el árbol oficial de pasivas y los datos de gemas;
 *  - el personaje del jugador.
 * Lo que ninguna trae se dice claro: «esto aún no lo sé», y a dónde ir.
 */
import type { CharacterProfile } from "../../shared/domain.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { ascendanciesOfClass } from "../registry/passiveRegistry.js";
import { CLASS_NAMES, GUIDE_RESISTANCES, ascendancyInSpanish, isExaltedOrbQuestion } from "./basicsQuestions.js";
import { keywordLead, keywordSentence, loadGameTexts, type GameTexts } from "./gameTexts.js";
import type { GuideKnowledge } from "./guideKnowledge.js";

export interface FirstDayContext {
  guides: GuideKnowledge | null;
  profile: CharacterProfile | null;
  lang: AdviceLang;
  /** El parche de los datos de la web («0.5.5»). */
  patch: string;
  /** Solo para las pruebas: otros textos del juego (o ninguno). */
  texts?: GameTexts | null;
}

/** Notas de la ficha del oro en poe2db (apartado de su comunidad, en inglés), leídas el 30-11-2026. */
export const POE2DB_GOLD_NOTES = {
  source: "https://poe2db.tw/us/Gold",
  fetchedAt: "2026-11-30",
  uses: "Gold can be used at vendors for NPC trading or gambling, passive respect, currency trade spot.",
  notTradable: "Gold is not tradable",
} as const;

/** La web oficial del juego: donde Grinding Gear Games publica noticias y notas de parche. */
export const OFFICIAL_SITE = "pathofexile2.com";

const join = (parts: Array<string | null | undefined | false>) => parts.filter(Boolean).join("\n\n");
const quote = (text: string, lang: AdviceLang) => (lang === "en" ? `“${text}”` : `«${text}»`);
const textsOf = (ctx: FirstDayContext) => (ctx.texts !== undefined ? ctx.texts : loadGameTexts());
const visitorOf = (ctx: FirstDayContext) => ctx.profile === null || isVisitorProfile(ctx.profile);

function gameSource(texts: GameTexts, lang: AdviceLang, plural = true): string {
  return lang === "en"
    ? `The quote${plural ? "s are" : " is"} the game's own text as published by poe2db (read on ${texts.fetchedAt}), no AI.`
    : plural
      ? `Las citas son el texto del propio juego, tal como lo publica poe2db (leído el ${texts.fetchedAt}), sin IA.`
      : `La cita es el texto del propio juego, tal como lo publica poe2db (leído el ${texts.fetchedAt}), sin IA.`;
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
    "\\bque (?:ha )?cambi(?:a|o|ado) (?:en|con) (?:el|la) (?:parche|version|lanzamiento)\\b",
    "\\bpatch notes\\b|\\bnew patch\\b|\\blatest patch\\b|\\bwhat s new\\b|\\bwhats new\\b",
    "\\bnew (?:class|classes|ascendancy|ascendancies|skills|acts?|league|content)\\b",
  ].join("|"),
);

export function isPatchNewsQuestion(q: string): boolean {
  return NEWS.test(q);
}

function answerPatchNews(q: string, ctx: FirstDayContext): string | null {
  if (!isPatchNewsQuestion(q)) return null;
  return ctx.lang === "en"
    ? join([
        "I don't know this yet: what a patch brings isn't in my data, and I won't make it up.",
        `What I have is the game as it is in patch ${ctx.patch}: gems, the passive tree and the act guides. When a patch comes out, the site's data is brought up to date.`,
        `Where to look: Grinding Gear Games publishes news and patch notes on ${OFFICIAL_SITE}.`,
      ])
    : join([
        "Esto aún no lo sé: qué trae de nuevo un parche no está en mis datos, y no me lo invento.",
        `Lo que tengo es el juego tal como está en el parche ${ctx.patch}: gemas, árbol de pasivas y guías de los actos. Cuando sale un parche, los datos de la web se ponen al día.`,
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
  const next = en
    ? "To choose, think about the weapon you fancy and ask me “What build should I make to start?” or “Which bow skills are there?”."
    : "Para elegir, piensa qué arma te apetece y pregúntame «¿Qué build me hago para empezar?» o «¿Qué habilidades hay de arco?».";
  const source = en
    ? "This comes from the official passive tree and the game's gem data, no AI."
    : "Sale del árbol oficial de pasivas y de los datos de gemas del juego, sin IA.";
  return join([`${honest}\n${decides}`, classes, next, source]);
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
      ? "This comes from the game's own text (poe2db) and the site's act guides, no AI."
      : "Sale del texto del propio juego (poe2db) y de las guías por acto de la web, sin IA.",
  ]);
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
  const tree = /\b(?:pasivas?|puntos|arbol|talentos|passives?|points|tree)\b/.test(q);
  if (!tree) return false;
  return (
    /\b(?:cambiar(?:l[oa]s?)?|cambio|reasign\w*|resete\w*|reinici\w*|rehacer|rehago|deshacer|deshago|quitar(?:l[oa]s?)?|quito|devolver|devuelvo|recuperar|recupero|reembols\w*|respec\w*|redistribu\w*|borrar)\b/.test(q) ||
    /\bme (?:he )?equivo\w+/.test(q) ||
    /\b(?:refund\w*|reset\w*|undo|reallocat\w*|respec\w*|take back|change my)\b/.test(q)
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
  return join([
    en
      ? "Yes, they can be changed: taking back passive points costs gold."
      : "Sí, se pueden cambiar: devolver puntos de pasiva cuesta oro.",
    en
      ? `It comes from poe2db's gold page, which lists passive respec among the uses of gold (read on ${POE2DB_GOLD_NOTES.fetchedAt}).`
      : `Sale de la ficha del oro en poe2db, que pone devolver pasivas («passive respec») entre los usos del oro (leída el ${POE2DB_GOLD_NOTES.fetchedAt}).`,
    en
      ? "Which character in town does it, from when and how much each point costs: I don't know yet, and I won't make it up."
      : "Con qué personaje del pueblo se hace, desde cuándo y cuánto cuesta cada punto: esto aún no lo sé, y no me lo invento.",
    ascendancy ? `${en ? "The ascendancy, in the game's own words:" : "La ascendencia, con las palabras del juego:"} ${quote(ascendancy, ctx.lang)}` : "",
    en
      ? "Before undoing anything: ask me “Where do I put my passive points?” and I'll tell you where to go next."
      : "Antes de deshacer nada: pregúntame «¿Dónde pongo los puntos de pasiva?» y te digo por dónde seguir.",
  ]);
}

// ---------------------------------------------------------------------------
// «¿Qué hago cuando acabe la campaña?»
// ---------------------------------------------------------------------------

export function isAfterCampaignQuestion(q: string): boolean {
  return (
    /\b(?:acab[eo]|acabar|acabe|termin[eo]|terminar|termine|paso|pase|pasar|complet[eo]|completar|despues de|al final de|tras|cuando acabe) (?:con )?(?:la |el |los )?(?:campana|historia|juego|actos|ultimo acto|acto 4)\b/.test(q) ||
    /\bendgame\b|\bend game\b|\bfinal del juego\b|\bpost ?game\b|\bque hay despues\b|\bdespues de los actos\b/.test(q) ||
    /\b(?:que|como) (?:son|funcionan|van|se juegan) los mapas\b|\bcuantos actos\b|\bhow many acts\b/.test(q) ||
    /\b(?:after|finish|finished|beat|completed?) (?:the )?(?:campaign|story|acts|act 4)\b/.test(q)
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
    ? `Resistances drop further: ${later.map((entry) => `${entry.en} ${entry.value.replace(" a ", " to ").replace(/ %/g, "%")}`).join(", ")}. Raise them before you leave act ${last.act}.`
    : `Las resistencias bajan más: ${later.map((entry) => `${entry.es} ${entry.value}`).join(", ")}. Súbelas antes de salir del acto ${last.act}.`;
  return join([
    `${
      en
        ? `From the site's act ${last.act} guide${last.draft ? " (still a draft)" : ""}:`
        : `De la guía del acto ${last.act} de la web${last.draft ? " (aún en borrador)" : ""}:`
    } ${quote(line, ctx.lang)}`,
    penalties,
    waystone ? `${en ? "Maps are opened with waystones. In the game's own words:" : "Los mapas se abren con piedras guía. Con las palabras del juego:"} ${quote(waystone, ctx.lang)}` : "",
    en
      ? `How the Interludes and the maps are played I don't know yet: the site has guides for acts 1 to ${last.act} only, and I won't make it up. The Exile Copilot overlay (in testing, Windows, Spanish only) does follow the three Interludes step by step.`
      : `Cómo se juegan los interludios y los mapas, esto aún no lo sé: la web solo tiene guía de los actos 1 a ${last.act}, y no me lo invento. El overlay de Exile Copilot (en pruebas, solo Windows) sí sigue los tres interludios paso a paso.`,
    en ? "This comes from the site's guides and the game's own text (poe2db), no AI." : "Sale de las guías de la web y del texto del propio juego (poe2db), sin IA.",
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
  { slug: "Regal_Orb", asks: /\bregios?\b|\bregal(?:es)?\b/, tipEs: /orbes? regios?/i, tipEn: /regal orbs?/i },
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
  return ctx.lang === "en"
    ? join([
        "I don't know this yet: I have no data on how trading between players works, and I won't make it up.",
        "The little I do have: gold can't be traded between players (a note on poe2db), and what each currency does (“What is a Regal Orb for?”).",
        `Where to look: the game's official site, ${OFFICIAL_SITE}.`,
      ])
    : join([
        "Esto aún no lo sé: de cómo se comercia entre jugadores no tengo datos, y no me lo invento.",
        "Lo poco que sí tengo: el oro no se puede comerciar entre jugadores (nota de poe2db), y qué hace cada moneda («¿Para qué sirve un Orbe regio?»).",
        `Dónde mirar: la web oficial del juego, ${OFFICIAL_SITE}.`,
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
        "• Read “The essentials” in your act's guide: it's short and says what not to skip and how the boss fights. It's in Guides.",
        "• For your main skill, ask me “Which support gem should I use?”.",
      ].join("\n")
    : [
        "Bienvenido. Con tu personaje delante, por este orden:",
        "• Pregúntame «¿Qué mejoro ahora?»: te digo una sola cosa, la que más te frena.",
        "• Lee «Lo esencial» de la guía de tu acto: es corto y dice qué no saltarte y cómo pelea el jefe. Está en Guías.",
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
    ? `From the site's guides, each act takes more away: ${GUIDE_RESISTANCES.penalties.map((entry) => `${entry.en} ${entry.value.replace(" a ", " to ").replace(/ %/g, "%")}`).join(", ")}.`
    : `De las guías de la web, cada acto te quita más: ${GUIDE_RESISTANCES.penalties.map((entry) => `${entry.es} ${entry.value}`).join(", ")}.`;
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
// Todas, por orden
// ---------------------------------------------------------------------------

/**
 * La primera regla del primer día que reconozca la pregunta (ya normalizada),
 * o null. Cambiar las pasivas no está aquí: va antes que la regla del árbol.
 */
export function answerFirstDayQuestion(normalizedQuestion: string, ctx: FirstDayContext): string | null {
  const q = ` ${normalizedQuestion} `;
  return (
    answerPatchNews(q, ctx) ??
    answerClassChoice(q, ctx) ??
    answerRaiseResistances(q, ctx) ??
    answerDefences(q, ctx) ??
    answerFlasks(q, ctx) ??
    answerAfterCampaign(q, ctx) ??
    answerCurrency(q, ctx) ??
    answerGold(q, ctx) ??
    answerTrade(q, ctx)
  );
}
