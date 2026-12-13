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
 * Sin IA: todo sale de los textos de las gemas.
 */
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

/** Plural a singular, lo justo para nombres de gemas: «trampas» → «trampa». */
const singular = (word: string) => (word.length > 4 && /[aeo]s$/.test(word) ? word.slice(0, -1) : word);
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

/** Lo que pregunta, sin «la», «las», «gema de»: «trampas de metralla». null si no es «qué es X». */
function askedName(normalizedQuestion: string): string | null {
  for (const pattern of ASKS) {
    const match = pattern.exec(normalizedQuestion);
    if (!match) continue;
    const name = match[1]!.replace(ARTICLES, "").replace(GEM_WORDS, "").replace(ARTICLES, "").trim();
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

export function answerGemInfoQuestion(gems: GemKnowledge, question: string, lang: AdviceLang): string | null {
  const asked = askedName(normalizeQuestion(question));
  if (asked === null || asked.split(" ").length > 6) return null;
  const en = lang === "en";
  const entries = allGems(gems);
  const source = en ? "Where this comes from: the gem texts of the game. No AI." : "De dónde sale: los textos de las gemas del juego. Sin IA.";

  // 1) La pregunta es el nombre de una gema, tal cual o en plural.
  const wanted = new Set([asked, singularAll(asked)]);
  // Si no, una habilidad que va dentro, también como la dicen los jugadores («marca del
  // francotirador» es Señal del tirador): «¿qué hace la flecha de rayo con mi arco?».
  const named = skillInQuestion(gems, asked, null);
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

  // 2) No existe, pero empieza como otras gemas («trampa…»): la más parecida.
  // Si dentro va el nombre de una gema y algo más («la flecha de rayo con mi arco»), no es esto.
  const padded = ` ${singularAll(asked)} `;
  if (entries.some((entry) => namesOf(entry, gems).some((name) => padded.includes(` ${singularAll(name)} `)))) return null;
  const words = asked.split(" ");
  const head = singular(words[0]!);
  const sameHead = entries.filter((entry) => namesOf(entry, gems).some((name) => singular(name.split(" ")[0]!) === head));
  if (sameHead.length === 0) return null;
  const rest = contentWords(words.slice(1).join(" "));
  const scored = sameHead
    .map((entry) => {
      const text = ` ${singularAll(normalizeGemText([...namesOf(entry, gems), entry.gem.description].join(" ")))} `;
      return { entry, score: rest.filter((word) => text.includes(` ${word}`)).length };
    })
    .sort((a, b) => b.score - a.score);
  const shownAsked = asked.charAt(0).toUpperCase() + asked.slice(1);
  const best = scored[0]!;
  if (best.score > 0 && (scored[1]?.score ?? 0) < best.score) {
    const { name, text } = describe(best.entry, gems, lang);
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
