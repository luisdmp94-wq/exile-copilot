/**
 * «¿Disparo limpio es mejor que heridas viles para mi exploradora de venenos?»
 * (12-12-2026, Luis jugando con la web publicada): comparar notables del árbol
 * para las habilidades con las que pega el personaje.
 *
 * Antes no había regla: «Esto aún no lo sé», o el resumen de la 1.0 si la
 * pregunta la nombraba. Sin IA y sin calcular daño: con los textos del árbol y
 * de las gemas del juego se mira si cada línea del notable le llega a la
 * habilidad. «Daño con impactos» no le llega a una habilidad que «No impacta»
 * (Flecha de estallido venenoso); perforar, sí, y a una flecha que crea un
 * estallido al impactar le da otro estallido por cada enemigo que atraviesa
 * (Luis lo comprobó jugando; sale de la descripción de la gema).
 */
import type { CharacterProfile } from "../../shared/domain.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { cleanSpanishStat, nodeName, treeForClass, type PassiveTreeData, type TreeNodeData } from "../../shared/passiveTree.js";
import { neverHits, normalizeGemText, type AdviceLang, type GemSkill } from "../../shared/supportGemAdvice.js";
import { localizeSkill } from "../advice/gemLocale.js";
import { damageSkillsOf } from "./damageSkills.js";
import { skillInQuestion, type GemKnowledge } from "./gemQuestion.js";

/** Lo que una línea del notable pide a la habilidad para llegarle. */
type Need = "hit" | "projectile" | "pierce" | "attack" | "spell" | "area" | "minion" | "chaos" | "poison" | "crit" | "duration";

/** «Mejor», «o», «entre», «cuál»: pide comparar. */
const COMPARES = /\b(?:mejor|mejores|peor|o|vs|versus|entre|compar\w*|cual|cuales|or|better|worse|which|than)\b/;
/** Dice que habla del árbol: con nombres de una sola palabra («Aguante», «Vacío») no basta el nombre. */
const TREE_WORD = /\b(?:notables?|pasivas?|nodos?|nodes?|passives?|keystones?|claves?|arbol|tree)\b/;

/** Líneas del árbol sin traducir en los datos del juego (Disparo limpio, 12-12-2026). Mismo giro que las gemas: «perforen a un objetivo». */
const SPANISH_BY_HAND: Readonly<Record<string, string>> = {
  "#% chance to Pierce an Enemy": "#% de probabilidad de perforar a un enemigo",
};

interface Hit {
  node: TreeNodeData;
  start: number;
  end: number;
  words: number;
}

/** Los notables (y claves) que nombra la pregunta, en el orden en que los dice. */
function notablesIn(tree: PassiveTreeData, gems: GemKnowledge, q: string): Hit[] {
  const padded = ` ${q} `;
  // Lo que es nombre de una gema («Flecha de estallido venenoso») no es un notable.
  const gemSpans: Array<[number, number]> = [];
  for (const skill of [...gems.data.skills, ...gems.data.supports]) {
    for (const raw of [skill.name, localizeSkill(skill, "en", gems.locale).name]) {
      const name = normalizeQuestion(raw);
      const at = name.length > 0 ? padded.indexOf(` ${name} `) : -1;
      if (at >= 0) gemSpans.push([at, at + name.length + 1]);
    }
  }
  const hits: Hit[] = [];
  for (const node of Object.values(tree.nodes)) {
    if (node.kind !== "notable" && node.kind !== "keystone") continue;
    for (const raw of [node.nameEs, node.nameEn]) {
      if (!raw) continue;
      const name = normalizeQuestion(raw);
      if (name.length < 4) continue;
      const at = padded.indexOf(` ${name} `);
      if (at < 0) continue;
      const end = at + name.length + 1;
      if (gemSpans.some(([from, to]) => at < to && from < end)) continue;
      hits.push({ node, start: at, end, words: name.split(" ").length });
    }
  }
  // El nombre más largo gana; un nombre dentro de otro no cuenta, ni el mismo notable dos veces.
  hits.sort((a, b) => b.end - b.start - (a.end - a.start));
  const kept: Hit[] = [];
  for (const hit of hits) {
    if (kept.some((other) => hit.start < other.end && other.start < hit.end)) continue;
    if (kept.some((other) => other.node.nameEn === hit.node.nameEn)) continue;
    kept.push(hit);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** Qué pide cada línea a la habilidad; null si no lo sé leer. [] si vale para todo daño. */
function needsOf(line: string): Need[] | null {
  const needs: Need[] = [];
  if (/\bpierce/i.test(line)) needs.push("pierce");
  else if (/\bprojectiles?\b/i.test(line)) needs.push("projectile");
  if (/\bhits?\b/i.test(line)) needs.push("hit");
  if (/\bcritical\b/i.test(line)) needs.push("crit");
  if (/\battacks?\b/i.test(line)) needs.push("attack");
  if (/\bspells?\b/i.test(line)) needs.push("spell");
  if (/\barea\b/i.test(line)) needs.push("area");
  if (/\bminions?\b/i.test(line)) needs.push("minion");
  if (/\bchaos damage\b/i.test(line)) needs.push("chaos");
  if (/\bpoison/i.test(line) && !/\bpoisoned\b/i.test(line)) needs.push("poison");
  if (/\bskill effect duration\b/i.test(line)) needs.push("duration");
  if (needs.length > 0) return needs;
  return /^\d+% increased damage$/i.test(line.trim()) ? [] : null;
}

const textOf = (skill: GemSkill) => normalizeGemText([skill.description, ...skill.effects].join(" | "));
const poisons = (skill: GemSkill) => /envenen|veneno/.test(textOf(skill));
/** «Crea un estallido de veneno al impactar»: cada impacto, otro estallido. */
const burstsOnImpact = (skill: GemSkill) =>
  /(?:estallido|explosion|explota)[^|.]*al impactar|al impactar[^|.]*(?:estallido|explosion|explota)/.test(textOf(skill));

function meets(need: Need, skill: GemSkill): boolean {
  switch (need) {
    case "hit":
    case "crit":
      return !neverHits(skill);
    case "projectile":
      return skill.tags.includes("Proyectil");
    case "pierce":
      return skill.tags.includes("Proyectil") && !/no pueden? perforar/.test(textOf(skill));
    case "attack":
      return skill.tags.includes("Ataque");
    case "spell":
      return skill.tags.includes("Hechizo");
    case "area":
      return skill.tags.includes("AdE");
    case "minion":
      return skill.tags.includes("Esbirro");
    case "chaos":
      return skill.tags.includes("Caos");
    case "poison":
      return poisons(skill);
    case "duration":
      return skill.tags.includes("Duración");
  }
}

/** Plantilla de una línea: los números, «#». */
const template = (line: string) => line.replace(/\d+(?:\.\d+)?/g, "#");

/** Del inglés al español del juego, con las líneas iguales de otros nodos que sí vienen traducidas. */
const spanishTemplates = new WeakMap<PassiveTreeData, Map<string, string>>();
function spanishTemplatesOf(tree: PassiveTreeData): Map<string, string> {
  const known = spanishTemplates.get(tree);
  if (known) return known;
  const map = new Map<string, string>(Object.entries(SPANISH_BY_HAND));
  for (const node of Object.values(tree.nodes)) {
    if (!node.statsEs || node.statsEs.length !== node.statsEn.length) continue;
    node.statsEn.forEach((line, index) => {
      const es = cleanSpanishStat(node.statsEs![index]!);
      if (es && !map.has(template(line))) map.set(template(line), template(es));
    });
  }
  spanishTemplates.set(tree, map);
  return map;
}

function shownLine(tree: PassiveTreeData, node: TreeNodeData, index: number, lang: AdviceLang): string {
  const en = node.statsEn[index]!;
  if (lang === "en") return en;
  const own = node.statsEs && node.statsEs.length === node.statsEn.length ? cleanSpanishStat(node.statsEs[index]!) : null;
  if (own) return own;
  const es = spanishTemplatesOf(tree).get(template(en));
  if (!es) return `«${en}»`;
  const numbers = en.match(/\d+(?:\.\d+)?/g) ?? [];
  let at = 0;
  return es.replace(/#/g, () => numbers[at++] ?? "#");
}

interface LineFit {
  text: string;
  /** true le llega, false no, null no lo sé. */
  reaches: boolean | null;
  /** Lo primero que le falta, si no le llega. */
  missing: Need | null;
  /** Pide enemigos con estados alterados o envenenados. */
  ailing: boolean;
  pierce: boolean;
}

function fitLine(line: string, text: string, skill: GemSkill): LineFit {
  const needs = needsOf(line);
  const missing = needs?.find((need) => !meets(need, skill)) ?? null;
  return {
    text,
    reaches: needs === null ? null : missing === null,
    missing,
    ailing: /\bailments?\b|\bpoisoned\b/i.test(line),
    pierce: needs?.includes("pierce") ?? false,
  };
}

type Verdict = "all" | "some" | "none" | "unknown";
function verdictOf(lines: readonly LineFit[]): Verdict {
  const reach = lines.filter((line) => line.reaches === true).length;
  const miss = lines.filter((line) => line.reaches === false).length;
  if (reach === 0) return miss > 0 && miss === lines.length ? "none" : "unknown";
  return miss === 0 && reach === lines.length ? "all" : "some";
}

const WHY_NOT: Record<Need, { es: string; en: string }> = {
  hit: { es: "no impacta", en: "doesn't hit" },
  crit: { es: "no impacta, y sin impacto no hay crítico", en: "doesn't hit, and without a hit there's no critical" },
  projectile: { es: "no es un proyectil", en: "isn't a projectile" },
  pierce: { es: "no perfora", en: "can't pierce" },
  attack: { es: "no es un ataque", en: "isn't an attack" },
  spell: { es: "no es un hechizo", en: "isn't a spell" },
  area: { es: "no tiene área", en: "has no area" },
  minion: { es: "no es de esbirros", en: "isn't a minion skill" },
  chaos: { es: "no hace daño de caos", en: "doesn't deal chaos damage" },
  poison: { es: "no envenena", en: "doesn't poison" },
  duration: { es: "no tiene duración", en: "has no duration" },
};

/** «No impacta, pero envenena a los objetivos como si los impactara», tal cual lo dice la gema. */
function noHitQuote(skill: GemSkill, lang: AdviceLang, gems: GemKnowledge): string {
  const effects = localizeSkill(skill, lang, gems.locale).effects;
  const line = effects.find((effect) => /^(?:no impacta|does not hit)/.test(normalizeGemText(effect)));
  return line ? (lang === "en" ? ` (the gem says “${line}”)` : ` (la gema dice «${line}»)`) : "";
}

interface SkillFit {
  name: string;
  skill: GemSkill;
  notables: Array<{ name: string; lines: LineFit[]; verdict: Verdict }>;
}

/** Lo que le falta a la habilidad para que el notable le llegue: «Flecha de estallido venenoso no impacta (la gema dice «…»)». */
function missReason(fit: SkillFit, notable: SkillFit["notables"][number], lang: AdviceLang, gems: GemKnowledge): string {
  const missed = notable.lines.find((line) => line.reaches === false)?.missing;
  if (!missed) return "";
  const quote = missed === "hit" || missed === "crit" ? noHitQuote(fit.skill, lang, gems) : "";
  return `${fit.name} ${WHY_NOT[missed][lang === "en" ? "en" : "es"]}${quote}`;
}

/** Perforar con una habilidad que crea un estallido al impactar: otro estallido por cada enemigo atravesado. */
function piercesIntoBursts(fit: SkillFit, notable: SkillFit["notables"][number]): boolean {
  return notable.lines.some((line) => line.pierce && line.reaches === true) && burstsOnImpact(fit.skill);
}
const BURST_PIERCE = {
  es: "crea el estallido al impactar, y cada vez que perfora sigue y suelta otro en el siguiente enemigo",
  en: "it creates its burst on impact, and each time it pierces it keeps going and releases another one on the next enemy",
};

/** Una línea del detalle: si le llega, y por qué. */
function reasonFor(fit: SkillFit, notable: SkillFit["notables"][number], lang: AdviceLang, gems: GemKnowledge): string {
  const en = lang === "en";
  const parts: string[] = [];
  const miss = missReason(fit, notable, lang, gems);
  if (notable.verdict === "none") parts.push(en ? `doesn't reach it: ${miss}` : `no le llega: ${miss}`);
  else if (notable.verdict === "some") parts.push(en ? `only part of it reaches it: ${miss}` : `le llega solo en parte: ${miss}`);
  else if (notable.verdict === "all") parts.push(en ? "reaches it" : "le llega");
  else parts.push(en ? "I can't tell from the game texts whether it reaches it" : "no sé leer en los textos del juego si le llega");
  if (notable.verdict !== "none" && piercesIntoBursts(fit, notable)) parts.push(BURST_PIERCE[en ? "en" : "es"]);
  if (notable.lines.some((line) => line.ailing && line.reaches === true) && poisons(fit.skill)) {
    parts.push(en ? "it poisons, so the enemy already has an ailment" : "envenena, así que el enemigo ya lleva un estado alterado");
  }
  return parts.map(capital).join(". ");
}

/** ¿Hay uno que le llega y los demás no? */
function winnerOf(fit: SkillFit): SkillFit["notables"][number] | null {
  const reaching = fit.notables.filter((notable) => notable.verdict === "all" || notable.verdict === "some");
  const none = fit.notables.filter((notable) => notable.verdict === "none");
  return reaching.length === 1 && none.length === fit.notables.length - 1 ? reaching[0]! : null;
}

/** «Para Flecha de estallido venenoso, mejor Disparo limpio. Heridas viles no le llega: …». */
function leadFor(fit: SkillFit, lang: AdviceLang, gems: GemKnowledge): string {
  const en = lang === "en";
  const best = winnerOf(fit);
  if (best) {
    const losers = fit.notables
      .filter((notable) => notable !== best)
      .map((notable) => (en ? `${notable.name} doesn't reach it: ${missReason(fit, notable, lang, gems)}.` : `${notable.name} no le llega: ${missReason(fit, notable, lang, gems)}.`));
    const bonus = piercesIntoBursts(fit, best)
      ? en
        ? ` Piercing suits ${fit.name} very well: ${BURST_PIERCE.en}.`
        : ` A ${fit.name} le va muy bien perforar: ${BURST_PIERCE.es}.`
      : "";
    return en
      ? `For ${fit.name}, ${best.name} is better. ${losers.join(" ")}${bonus}`
      : `Para ${fit.name}, mejor ${best.name}. ${losers.join(" ")}${bonus}`;
  }
  const verdicts = fit.notables.map((notable) => notable.verdict);
  if (verdicts.every((verdict) => verdict === "none")) {
    return en ? `None of them reaches ${fit.name}.` : `A ${fit.name} no le llega ninguno.`;
  }
  if (verdicts.every((verdict) => verdict === "all" || verdict === "some")) {
    return en
      ? `For ${fit.name}, ${both(fit, lang)} reach it. Which gives more depends on your numbers, and I don't calculate that.`
      : `Para ${fit.name}, ${both(fit, lang)} le llegan. Cuál da más depende de tus números, y eso no lo calculo.`;
  }
  return en
    ? `For ${fit.name} I can't tell which one is better from the game texts, and I won't make it up.`
    : `Para ${fit.name} no sé decir cuál es mejor con los textos del juego, y no me lo invento.`;
}

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const both = (fit: SkillFit, lang: AdviceLang) =>
  fit.notables.length === 2 ? (lang === "en" ? "both" : "los dos") : lang === "en" ? "all of them" : "todos";

export function answerNotableComparison(
  gems: GemKnowledge,
  tree: PassiveTreeData,
  question: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  const q = normalizeQuestion(question);
  if (!COMPARES.test(q)) return null;
  const classTree = treeForClass(tree, profile?.characterClass);
  const named = notablesIn(classTree, gems, q);
  if (named.length < 2) return null;
  if (!named.some((hit) => hit.words > 1) && !TREE_WORD.test(q)) return null;
  const en = lang === "en";

  // La habilidad que nombra la pregunta; si no nombra ninguna, con las que pega.
  const asked = skillInQuestion(gems, q, profile);
  const skills =
    asked?.how === "named" ? [asked.skill] : damageSkillsOf(gems, profile, lang).slice(0, 2).map((entry) => entry.skill);

  const notables = named.slice(0, 3).map((hit) => ({
    node: hit.node,
    name: nodeName(hit.node, lang),
    shown: hit.node.statsEn.map((_, index) => shownLine(classTree, hit.node, index, lang)),
  }));
  const whatEach = notables.map((notable) => `• ${notable.name}: ${notable.shown.join("; ")}.`);
  const source = en
    ? "Where this comes from: the passive tree and the gem texts of the game. I don't calculate damage. No AI."
    : "De dónde sale: los textos del árbol de pasivas y de las gemas del juego. No calculo el daño. Sin IA.";

  if (skills.length === 0) {
    const ask = en
      ? "Tell me which skill you hit with (“…for Poisonburst Arrow?”) and I'll tell you which one reaches it. What each one gives:"
      : "Dime con qué habilidad pegas («…para Flecha de estallido venenoso?») y te digo cuál le llega. Lo que da cada uno:";
    return foldedMentorAnswer([ask, ...whatEach].join("\n"), source, lang);
  }

  const fits: SkillFit[] = skills.map((skill) => {
    const name = localizeSkill(skill, lang, gems.locale).name;
    return {
      name,
      skill,
      notables: notables.map((notable) => {
        const lines = notable.node.statsEn.map((line, index) => fitLine(line, notable.shown[index]!, skill));
        return { name: notable.name, lines, verdict: verdictOf(lines) };
      }),
    };
  });

  // Primero la habilidad para la que hay un ganador claro.
  const main = [...fits]
    .sort((a, b) => Number(winnerOf(b) !== null) - Number(winnerOf(a) !== null))
    .map((fit) => leadFor(fit, lang, gems))
    .join("\n");
  const detail = [
    en ? "What each one gives, from the tree:" : "Lo que da cada uno, según el árbol:",
    ...notables.flatMap((_, index) => [
      whatEach[index]!,
      ...fits.map((fit) => `  – ${fit.name}: ${reasonFor(fit, fit.notables[index]!, lang, gems)}.`),
    ]),
    source,
  ].join("\n");
  return foldedMentorAnswer(main, detail, lang);
}
