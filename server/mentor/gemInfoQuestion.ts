/**
 * «¿Qué me puedes decir sobre las trampas de metralla?» (13-12-2026, Luis
 * jugando con la web publicada): preguntar qué es o qué hace una gema.
 *
 * Antes no había regla y salía «Esto aún no lo sé», también con gemas que
 * existen. Ahora:
 * - si la pregunta nombra una gema, se dice qué es con su descripción del juego;
 * - si el nombre no existe pero empieza como otras gemas («trampa…»), se dice
 *   que no hay ninguna con ese nombre y se propone la más parecida: la que
 *   tiene en su nombre o en su descripción lo demás que dice el jugador
 *   («metralla» → Trampa de racimo, que «empala con metralla»).
 * - si el nombre es de una habilidad que el juego tiene pero que no se talla ni
 *   sabemos quién la da (`server/data/gemsLeftOut.json`; «Trampa de metralla»,
 *   14-12-2026), se cuenta su texto del juego y se dice eso, sin inventar de
 *   dónde sale; y se propone la parecida que sí se consigue.
 * Sin IA: todo sale de los textos de las gemas.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeGemText, type AdviceLang, type GemSkill, type GemSupport } from "../../shared/supportGemAdvice.js";
import { localizeSkill, localizeSupport } from "../advice/gemLocale.js";
import { skillInQuestion, type GemKnowledge } from "./gemQuestion.js";

/** «¿Qué me puedes decir sobre X?», «¿qué hace X?», «háblame de X», «what does X do?». Lo que va detrás, X. */
const ASKS: RegExp[] = [
  /^(?:y )?que me (?:puedes|podrias|sabes) (?:decir|contar) (?:sobre|de|acerca de) (.+)$/,
  /^(?:y )?que (?:sabes|me cuentas) (?:sobre|de|acerca de) (.+)$/,
  /^(?:y )?hablame (?:sobre|de|acerca de) (.+)$/,
  /^(?:y )?(?:que|como) (?:hace|hacen|funciona|funcionan) (.+)$/,
  /^(?:y )?para que (?:sirve|sirven) (.+)$/,
  /^(?:y )?que (?:es|son) (.+)$/,
  /^(?:what can you tell me|tell me) about (.+)$/,
  /^what (?:does|do) (.+?) do$/,
  /^how (?:does|do) (.+?) work$/,
  /^what (?:is|are) (.+)$/,
];
const ARTICLES = /^(?:(?:la|las|el|los|una|unas|un|unos|esa|esas|ese|esos|esta|estas|este|estos|the|a|an)\s+)+/;
const GEM_WORDS = /^(?:(?:gemas?|habilidad(?:es)?|asistencias?|gems?|skills?|supports?)\s+(?:de\s+)?)+/;

type Gem = { gem: GemSkill | GemSupport; support: boolean };

const LeftOutTextSchema = z.object({ name: z.string().min(1), description: z.string().min(1) });
const LeftOutSchema = z.object({
  patch: z.string(),
  skills: z.array(z.object({ slug: z.string(), es: LeftOutTextSchema, en: LeftOutTextSchema })),
});
type LeftOutSkill = z.infer<typeof LeftOutSchema>["skills"][number];
let leftOutCache: LeftOutSkill[] | undefined;

/** Habilidades del juego que no se tallan y que la web no ofrece (`npm run data:gems` las escribe). Vacío si el archivo falta. */
function leftOutSkills(): LeftOutSkill[] {
  if (leftOutCache !== undefined) return leftOutCache;
  try {
    const raw = readFileSync(fileURLToPath(new URL("../data/gemsLeftOut.json", import.meta.url)), "utf8");
    leftOutCache = LeftOutSchema.parse(JSON.parse(raw) as unknown).skills;
  } catch {
    leftOutCache = [];
  }
  return leftOutCache;
}

/**
 * Plural a singular, lo justo para nombres de gemas: «trampas» → «trampa»,
 * «explosiones» → «explosion», «traps» → «trap». Se aplica a la pregunta y a
 * los nombres por igual, así que basta con que los dos acaben igual.
 */
function singular(word: string): string {
  if (word.length > 6 && word.endsWith("iones")) return word.slice(0, -2);
  if (word.length > 4 && /[aeo]s$/.test(word)) return word.slice(0, -1);
  // Inglés: «traps», «arrows», «blades» (este ya entra arriba).
  if (word.length > 3 && /[^aeious]s$/.test(word)) return word.slice(0, -1);
  return word;
}
const singularAll = (text: string) => text.split(" ").map(singular).join(" ");

function allGems(gems: GemKnowledge): Gem[] {
  return [
    ...gems.data.skills.map((gem) => ({ gem, support: false })),
    ...gems.data.supports.map((gem) => ({ gem, support: true })),
  ];
}

function namesOf(entry: Gem, gems: GemKnowledge): string[] {
  const english = entry.support ? localizeSupport(entry.gem as GemSupport, "en", gems.locale).name : localizeSkill(entry.gem, "en", gems.locale).name;
  return [entry.gem.name, english].map(normalizeQuestion).filter((name) => name.length > 0);
}

const bareName = (text: string) => text.replace(ARTICLES, "").replace(GEM_WORDS, "").replace(ARTICLES, "").trim();

/** Lo que pregunta, sin «la», «las», «gema de»: «trampas de metralla». null si no es «qué es X». */
function askedName(normalizedQuestion: string): string | null {
  for (const pattern of ASKS) {
    const match = pattern.exec(normalizedQuestion);
    if (!match) continue;
    const name = bareName(match[1]!);
    return name.length > 0 ? name : null;
  }
  return null;
}

/** Palabras que cuentan para parecerse: sin «de», «del», «la»… */
const STOP = new Set(["de", "del", "la", "las", "el", "los", "y", "con", "en", "of", "the", "and", "with", "a"]);
const contentWords = (text: string) => text.split(" ").filter((word) => word.length > 2 && !STOP.has(word)).map(singular);

function describe(entry: Gem, gems: GemKnowledge, lang: AdviceLang): { name: string; text: string } {
  const shown = entry.support ? localizeSupport(entry.gem as GemSupport, lang, gems.locale) : localizeSkill(entry.gem, lang, gems.locale);
  return { name: shown.name, text: shown.description.trim() };
}

/**
 * `exactOnly`: solo si la pregunta nombra justo una gema (o una habilidad del
 * juego que no se talla), sin buscar parecidas. Esa versión va antes que las
 * reglas generales: «¿qué es la trampa de metralla?» no es «¿qué son las
 * trampas?». Solo con nombres de dos palabras o más, y entonces vale también el
 * nombre solo («trampas de metralla»): una palabra («Parada», «Conducto») puede
 * ser otra cosa, y de eso ya hablan otras reglas.
 */
export function answerGemInfoQuestion(
  gems: GemKnowledge,
  question: string,
  lang: AdviceLang,
  { exactOnly = false }: { exactOnly?: boolean } = {},
): string | null {
  const normalized = normalizeQuestion(question);
  const bare = bareName(normalized);
  const asked = askedName(normalized) ?? (exactOnly ? bare : null);
  if (asked === null || asked.split(" ").length > 6) return null;
  if (exactOnly && asked.split(" ").length < 2) return null;
  const en = lang === "en";
  const entries = allGems(gems);
  const source = en ? "Where this comes from: the gem texts of the game. No AI." : "De dónde sale: los textos de las gemas del juego. Sin IA.";

  // 1) La pregunta es el nombre de una gema, tal cual o en plural.
  const wanted = new Set([asked, singularAll(asked)]);
  // Si no, una habilidad que va dentro, también como la dicen los jugadores («marca del
  // francotirador» es Señal del tirador): «¿qué hace la flecha de rayo con mi arco?».
  // Antes que las demás reglas (`exactOnly`) solo vale el nombre exacto: «ayúdame a mejorar drenar
  // esencia» nombra una habilidad, pero pide otra cosa.
  const named = exactOnly ? null : skillInQuestion(gems, asked, null);
  const exact =
    entries.find((entry) => namesOf(entry, gems).some((name) => wanted.has(name) || wanted.has(singularAll(name)))) ??
    (named?.how === "named" ? { gem: named.skill, support: false } : undefined);
  if (exact) {
    const { name, text } = describe(exact, gems, lang);
    const kind = exact.support ? (en ? "a support gem" : "una gema de asistencia") : en ? "a skill gem" : "una gema de habilidad";
    const tags = exact.gem.tags.length > 0 ? (en ? ` Tags: ${exact.gem.tags.join(", ")}.` : ` Etiquetas: ${exact.gem.tags.join(", ")}.`) : "";
    const lead = en ? `${name} is ${kind}. ${text}` : `${name} es ${kind}. ${text}`;
    return foldedMentorAnswer(lead, `${tags.trim()}\n${source}`, lang);
  }

  // 2) Una habilidad que el juego tiene pero no se consigue tallando ni sabemos quién la da.
  const leftOut = leftOutSkills().find((skill) =>
    [skill.es.name, skill.en.name].map(normalizeQuestion).some((name) => wanted.has(name) || wanted.has(singularAll(name))),
  );

  if (exactOnly && !leftOut) return null;

  // 3) No existe, pero empieza como otras gemas («trampa…»): la más parecida.
  // Si dentro va el nombre de una gema y algo más («la flecha de rayo con mi arco»), no es esto.
  const padded = ` ${singularAll(asked)} `;
  if (!leftOut && entries.some((entry) => namesOf(entry, gems).some((name) => padded.includes(` ${singularAll(name)} `)))) return null;
  const words = asked.split(" ");
  const head = singular(words[0]!);
  const sameHead = entries.filter((entry) => namesOf(entry, gems).some((name) => singular(name.split(" ")[0]!) === head));
  const rest = contentWords(words.slice(1).join(" "));
  const scored = sameHead
    .map((entry) => {
      const text = ` ${singularAll(normalizeGemText([...namesOf(entry, gems), entry.gem.description].join(" ")))} `;
      return { entry, score: rest.filter((word) => text.includes(` ${word}`)).length };
    })
    .sort((a, b) => b.score - a.score);
  const best = scored[0];
  const clearBest = best !== undefined && best.score > 0 && (scored[1]?.score ?? 0) < best.score ? best : null;
  if (leftOut) {
    const own = leftOut[lang];
    const similar = clearBest ? describe(clearBest.entry, gems, lang).name : null;
    const lead = en
      ? `${own.name} is a skill in the game files: “${own.description}” It isn't cut from an uncut gem: it comes from something else (a unique item, an ascendancy…) or can't be obtained yet, and I don't know which yet.${similar ? ` A similar one you can cut: ${similar}.` : ""}`
      : `${own.name} es una habilidad que está en los archivos del juego: «${own.description}» No se talla con una gema sin tallar: la da otra cosa (un objeto único, una ascendencia…) o aún no se consigue, y de dónde sale todavía no lo sé.${similar ? ` Una parecida que sí se talla: ${similar}.` : ""}`;
    return foldedMentorAnswer(lead, source, lang);
  }
  if (!best) return null;
  const shownAsked = asked.charAt(0).toUpperCase() + asked.slice(1);
  if (clearBest) {
    const { name, text } = describe(clearBest.entry, gems, lang);
    const lead = en
      ? `There is no gem called “${shownAsked}”. Do you mean ${name}? ${text}`
      : `No hay ninguna gema que se llame «${shownAsked}». ¿Quieres decir ${name}? ${text}`;
    return foldedMentorAnswer(lead, source, lang);
  }
  const names = sameHead.slice(0, 8).map((entry) => describe(entry, gems, lang).name);
  const lead = en
    ? `There is no gem called “${shownAsked}”. Ones with a similar name: ${names.join(", ")}.`
    : `No hay ninguna gema que se llame «${shownAsked}». Con un nombre parecido: ${names.join(", ")}.`;
  return foldedMentorAnswer(lead, source, lang);
}
