/**
 * «¿Cómo hago daño explosivo con caos?», «¿hay alguna habilidad de fuego que
 * explote?» (7-12-2026).
 *
 * Salió de la lista de preguntas sin respuesta: a la primera el Mentor
 * contestaba «mejorar el arma», y a la segunda, «esto aún no lo sé». Los datos
 * del juego sí lo dicen: son las habilidades de ese tipo de daño cuyo propio
 * texto habla de explotar o detonar. Se enseña esa frase, no una opinión.
 *
 * Reglas y datos de gemas, sin IA. Lo esencial en cuatro líneas (cómo se
 * consigue cada una) y, plegado, la frase del juego de cada habilidad. No
 * dice cuál pega más: eso no se calcula.
 */
import type { CharacterProfile } from "../../shared/domain.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { GROUP_LABEL, SPIRIT_GROUP, isWeaponGroup } from "../../shared/skillChoice.js";
import type { AdviceLang, GemSkill } from "../../shared/supportGemAdvice.js";
import { localizeSkill } from "../advice/gemLocale.js";
import { ELEMENTS, firstSentence, ownSkills, sourceNote } from "./gameQuestions.js";
import { isSupportGemQuestion, type GemKnowledge } from "./gemQuestion.js";

/** «Explota», «explosivo», «detonar», «explode», «detonate». Sobre texto sin tildes ni mayúsculas. */
const EXPLODES = /\bexplo\w*|\bdeton\w*/;

/** Cuántos nombres caben en una línea de lo esencial. */
const NAMES_PER_LINE = 4;
/** Cuántos grupos caben en lo esencial: con la primera línea son cuatro. */
const GROUPS_IN_MAIN = 3;

/** La pregunta sin los nombres de habilidad que traiga: «Transmutación explosiva» no pregunta por explosiones. */
function withoutSkillNames(gems: GemKnowledge, q: string): string {
  let rest = ` ${q} `;
  for (const skill of gems.data.skills) {
    for (const name of [skill.name, gems.locale.entries.get(skill.slug)?.name ?? ""]) {
      const normalized = normalizeQuestion(name);
      if (normalized.length >= 5) rest = rest.replace(` ${normalized} `, " ");
    }
  }
  return rest;
}

export function isExplodingSkillsQuestion(gems: GemKnowledge, normalizedQuestion: string): boolean {
  if (isSupportGemQuestion(normalizedQuestion)) return false;
  const rest = withoutSkillNames(gems, normalizedQuestion);
  return EXPLODES.test(rest) && ELEMENTS.some((element) => element.asks.test(rest));
}

/** «Se puede quemar con habilidades detonadoras» habla de otra habilidad, no de que esta explote. */
const OTHER_DETONATORS = /\bhabilidad(?:es)? detonadoras?\b|\bdetonator skills?\b/g;

/** Los nombres de todas las habilidades, en los dos idiomas, sin tildes ni mayúsculas. */
function skillNames(gems: GemKnowledge): Map<string, string[]> {
  const names = new Map<string, string[]>();
  for (const skill of gems.data.skills) {
    names.set(
      skill.slug,
      [skill.name, gems.locale.entries.get(skill.slug)?.name ?? ""].map(normalizeQuestion).filter((name) => name.length >= 5),
    );
  }
  return names;
}

/**
 * ¿El texto dice que ESTA habilidad explota o detona? Antes de mirar se quitan
 * los nombres de las demás («Orbe solar» nombra a «Explosión de llamas») y las
 * «habilidades detonadoras» que la hacen arder («Granada de aceite»).
 */
function saysItExplodes(text: string, slug: string, names: Map<string, string[]>): boolean {
  let rest = ` ${normalizeQuestion(text)} `.replace(OTHER_DETONATORS, " ");
  if (!EXPLODES.test(rest)) return false;
  for (const [other, otherNames] of names) {
    if (other === slug) continue;
    for (const name of otherNames) rest = rest.split(` ${name} `).join(" ");
  }
  return EXPLODES.test(rest);
}

/** La frase del propio juego que lo dice; si no la encuentra, la primera. */
function explodingSentence(skill: { slug: string; description: string; effects: readonly string[] }, names: Map<string, string[]>): string {
  const sentences = [skill.description, ...skill.effects].flatMap((text) => text.split(/(?<=[.!?])\s+/));
  const found = sentences.find((sentence) => saysItExplodes(sentence, skill.slug, names));
  return (found ?? firstSentence(skill.description)).trim().replace(/[.\s]+$/, "");
}

/** Cuántas frases del juego caben en el detalle: con fuego salen más de treinta habilidades. */
const EVIDENCE_LINES = 10;

export function answerExplodingSkillsQuestion(
  gems: GemKnowledge,
  question: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  const q = normalizeQuestion(question);
  if (!isExplodingSkillsQuestion(gems, q)) return null;
  const en = lang === "en";
  const rest = withoutSkillNames(gems, q);
  const element = ELEMENTS.find((entry) => entry.asks.test(rest));
  if (!element) return null;
  const word = en ? element.en : element.es;

  const allNames = skillNames(gems);
  const matching = gems.data.skills.filter(
    (skill) =>
      skill.tags.includes(element.tag) &&
      [skill.description, ...skill.effects]
        .flatMap((text) => text.split(/(?<=[.!?])\s+/))
        .some((sentence) => saysItExplodes(sentence, skill.slug, allNames)),
  );
  if (matching.length === 0) return null;
  const name = (skill: GemSkill) => localizeSkill(skill, lang, gems.locale).name;

  // Las que se tallan, por cómo se consiguen: el arma que piden o, si no piden ninguna, su escuela.
  const groupOf = (skill: GemSkill) => {
    const groups = skill.cutGroups ?? [];
    return groups.find((group) => group !== SPIRIT_GROUP) ?? groups[0] ?? null;
  };
  const byGroup = new Map<string, GemSkill[]>();
  const notCut: GemSkill[] = [];
  for (const skill of matching) {
    const group = groupOf(skill);
    if (group === null) notCut.push(skill);
    else byGroup.set(group, [...(byGroup.get(group) ?? []), skill]);
  }
  const own = ownSkills(gems, profile);
  const ownGroups = new Set(own.map(groupOf));
  const ownMatching = own.filter((skill) => matching.some((entry) => entry.slug === skill.slug));
  // Primero lo que el jugador ya puede usar; después, donde más hay.
  const groups = [...byGroup.entries()].sort(
    (a, b) => Number(ownGroups.has(b[0])) - Number(ownGroups.has(a[0])) || b[1].length - a[1].length || a[0].localeCompare(b[0], "es"),
  );

  const groupLabel = (group: string) => {
    const label = GROUP_LABEL[lang][group] ?? group.toLowerCase();
    if (isWeaponGroup(group)) return en ? `With a ${label}` : `Con ${label}`;
    if (group === SPIRIT_GROUP) return en ? "Spirit gems" : "De espíritu";
    return en ? `No particular weapon (${label})` : `Sin arma concreta (${label})`;
  };
  const names = (skills: GemSkill[]) => {
    const shown = skills.slice(0, NAMES_PER_LINE).map(name).join(", ");
    const more = skills.length - NAMES_PER_LINE;
    return more > 0 ? `${shown} ${en ? `and ${more} more` : `y ${more} más`}` : shown;
  };

  const lead = en
    ? `With ${word}, ${matching.length === 1 ? "one skill explodes or detonates" : `${matching.length} skills explode or detonate`}. How you get them:`
    : `Con ${word} ${matching.length === 1 ? "explota o detona una habilidad" : `explotan o detonan ${matching.length} habilidades`}. Cómo se consiguen:`;
  const groupLines = groups.map(([group, skills]) => `• ${groupLabel(group)}: ${names(skills)}.`);
  const notCutLine =
    notCut.length > 0
      ? en
        ? `• Not cut from a gem (a weapon, an item or an ascendancy grants them): ${names(notCut)}.`
        : `• No se tallan (las da un arma, un objeto o una ascendencia): ${names(notCut)}.`
      : "";
  const allLines = [...groupLines, notCutLine].filter(Boolean);
  const main = [lead, ...allLines.slice(0, GROUPS_IN_MAIN)].join("\n");

  const mine =
    ownMatching.length > 0
      ? en
        ? `You already use: ${ownMatching.map(name).join(", ")}.`
        : `Ya llevas: ${ownMatching.map(name).join(", ")}.`
      : "";
  const ordered = [...groups.flatMap(([, skills]) => skills), ...notCut];
  const evidence = ordered.slice(0, EVIDENCE_LINES).map((skill) => {
    const shown = { ...localizeSkill(skill, lang, gems.locale), slug: skill.slug };
    return en ? `• ${shown.name}: “${explodingSentence(shown, allNames)}.”` : `• ${shown.name}: «${explodingSentence(shown, allNames)}.»`;
  });
  const unshown = ordered.length - evidence.length;
  if (unshown > 0) {
    evidence.push(
      en
        ? `• …and ${unshown} more. All of them, with their text: Guides, “Build your own”.`
        : `• …y ${unshown} más. Todas, con su texto: en Actos, «Monta tu build».`,
    );
  }
  const first = (groups[0]?.[1] ?? notCut)[0]!;
  const next = en
    ? `To tune one: “Which support gem do I put on ${name(first)}?”.`
    : `Para afinar una: «¿Qué asistencia le pongo a ${name(first)}?».`;
  const noDamage = en ? "Which one hits harder I don't work out." : "Cuál pega más no lo calculo.";
  const detail = [
    mine,
    ...allLines.slice(GROUPS_IN_MAIN),
    en ? "What the game says of each one:" : "Lo que dice el juego de cada una:",
    ...evidence,
    next,
    `${noDamage} ${sourceNote(lang)}`,
  ].filter(Boolean);
  return foldedMentorAnswer(main, detail.join("\n"), lang);
}
