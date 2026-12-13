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
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { CharacterProfile } from "../../shared/domain.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { cleanSpanishStat, nodeName, treeForClass, type PassiveTreeData, type TreeNodeData } from "../../shared/passiveTree.js";
import { neverHits, normalizeGemText, type AdviceLang, type GemSkill } from "../../shared/supportGemAdvice.js";
import { localizeSkill } from "../advice/gemLocale.js";
import { damageSkillsOf } from "./damageSkills.js";
import { skillInQuestion, type GemKnowledge } from "./gemQuestion.js";

/** Lo que una línea del notable pide a la habilidad para llegarle. */
type Need =
  | "hit"
  | "projectile"
  | "pierce"
  | "attack"
  | "spell"
  | "area"
  | "minion"
  | "chaos"
  | "poison"
  | "crit"
  | "duration"
  | "necrotic"
  | "impale"
  | "ignite"
  | "bleed";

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
  // Lo que hacen los esbirros o los compañeros («Los compañeros tienen un 10% de probabilidad de
  // envenenar al impactar»): el impacto es suyo, solo pide que la habilidad sea de esbirros (13-12-2026).
  if (/\bminions?\b|\bcompanions?\b/i.test(line)) return ["minion"];
  const needs: Need[] = [];
  if (/\bpierce/i.test(line)) needs.push("pierce");
  else if (/\bprojectiles?\b/i.test(line)) needs.push("projectile");
  if (/\bhits?\b/i.test(line)) needs.push("hit");
  if (/\bcritical\b/i.test(line)) needs.push("crit");
  if (/\battacks?\b/i.test(line)) needs.push("attack");
  if (/\bspells?\b/i.test(line)) needs.push("spell");
  if (/\barea\b/i.test(line)) needs.push("area");
  if (/\bchaos damage\b/i.test(line)) needs.push("chaos");
  // El veneno necrótico es otro: lo aplican solo algunas habilidades (13-12-2026, notables nuevos de la 1.0).
  if (/\bnecrotic poison/i.test(line)) needs.push("necrotic");
  else if (/\bpoison/i.test(line) && !/\bpoisoned\b/i.test(line)) needs.push("poison");
  if (/\bimpale/i.test(line)) needs.push("impale");
  if (/\bignite/i.test(line)) needs.push("ignite");
  if (/\bbleed/i.test(line)) needs.push("bleed");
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
    case "necrotic":
      return /necrotic/.test(textOf(skill));
    case "impale":
      return /empal/.test(textOf(skill));
    case "ignite":
      return /quemadura|quema |quemar|ignicion|ignit/.test(textOf(skill));
    case "bleed":
      return /sangr/.test(textOf(skill));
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
  necrotic: { es: "no aplica veneno necrótico", en: "doesn't apply necrotic poison" },
  impale: { es: "no empala", en: "doesn't impale" },
  ignite: { es: "no quema", en: "doesn't ignite" },
  bleed: { es: "no hace sangrar", en: "doesn't cause bleeding" },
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

/**
 * «¿De las nuevas pasivas de la 1.0 qué estaría interesante probar con veneno?»
 * (13-12-2026, Luis con su exploradora de veneno): los notables de una
 * mecánica, cuáles son nuevos en la 1.0 y cuáles le llegan a su habilidad.
 * Antes se la quedaba «por dónde sigo en el árbol» y contestaba con «Si mueres
 * mucho: Velocidad de huida…». Los nuevos de veneno (Veneno instilado, Filo
 * infundido, Heridas infectadas, Necrosectomía) piden veneno necrótico o
 * empalamiento: a una flecha que solo envenena le llega, como mucho, la duración.
 */
interface Mechanic {
  asks: RegExp;
  /** Una línea del árbol que habla de la mecánica, en inglés. */
  line: RegExp;
  /** Líneas que hablan de la mecánica sobre ti (inmune, quitártela): no son para pegar con ella. */
  onYou: RegExp;
  /** El enemigo ya la lleva («against Poisoned Enemies»): le llega si la habilidad la aplica. */
  afflicted: RegExp;
  applies: (skill: GemSkill) => boolean;
  name: { es: string; en: string };
}
const MECHANICS: readonly Mechanic[] = [
  {
    asks: /\b(?:venenos?|envenen\w*|toxic\w*|poisons?|poisoning)\b/,
    line: /poison/i,
    onYou: /immune to poison|removes? (?:all )?poison|poison (?:duration )?on you/i,
    afflicted: /\bpoisoned\b/i,
    applies: poisons,
    name: { es: "veneno", en: "poison" },
  },
  {
    asks: /\b(?:sangrados?|sangrar|bleed\w*)\b/,
    line: /bleed/i,
    onYou: /immune to bleed|removes? bleed|bleeding on you/i,
    afflicted: /\bbleeding\b/i,
    applies: (skill) => meets("bleed", skill),
    name: { es: "sangrado", en: "bleeding" },
  },
  {
    asks: /\b(?:quemaduras?|ignicion|ignites?|quemar)\b/,
    line: /ignite/i,
    onYou: /immune to ignite|removes? ignite|ignited? on you/i,
    afflicted: /\bignited\b/i,
    applies: (skill) => meets("ignite", skill),
    name: { es: "quemadura", en: "ignite" },
  },
];
/** «nuevas», «1.0»: pregunta por lo nuevo. */
const ASKS_NEW = /\b(?:nuev[oa]s?|new|1 0|uno cero)\b/;

let newNotables: Set<string> | null = null;
function newInOneZero(): Set<string> {
  if (newNotables) return newNotables;
  const file = JSON.parse(readFileSync(fileURLToPath(new URL("../data/passives/newNotables.json", import.meta.url)), "utf8")) as { added: string[] };
  newNotables = new Set(file.added);
  return newNotables;
}

/** Cómo le llega un notable a una habilidad: entero, en parte (y qué le falta) o nada. */
interface Reach {
  verdict: Verdict;
  missing: Need | null;
}
interface MechanicFit {
  node: TreeNodeData;
  name: string;
  isNew: boolean;
  shown: string[];
  /** Una por habilidad, en el orden de `skills`. */
  reach: Reach[];
  /** «+1 de tus venenos a la vez»: se dice junto al nombre, es lo que más cambia una build de veneno. */
  stacks: boolean;
}
type Group = "full" | "part" | "none" | "unknown";
const groupOf = (reach: Reach): Group =>
  reach.verdict === "all" || (reach.verdict === "some" && reach.missing === null)
    ? "full"
    : reach.verdict === "some"
      ? "part"
      : reach.verdict === "none"
        ? "none"
        : "unknown";

export function answerMechanicNotables(
  gems: GemKnowledge,
  tree: PassiveTreeData,
  question: string,
  profile: CharacterProfile | null,
  lang: AdviceLang,
): string | null {
  const q = normalizeQuestion(question);
  if (!TREE_WORD.test(q)) return null;
  const mechanic = MECHANICS.find((entry) => entry.asks.test(` ${q} `));
  if (!mechanic) return null;
  const classTree = treeForClass(tree, profile?.characterClass);
  // Si nombra notables, es otra pregunta (compararlos, o uno solo).
  if (notablesIn(classTree, gems, q).length > 0) return null;
  const en = lang === "en";
  // La habilidad que nombra; si no, las dos con las que pega, como al comparar notables.
  const asked = skillInQuestion(gems, q, profile);
  const skills = asked?.how === "named" ? [asked.skill] : damageSkillsOf(gems, profile, lang).slice(0, 2).map((entry) => entry.skill);
  const skillNames = skills.map((skill) => localizeSkill(skill, lang, gems.locale).name);
  const fresh = newInOneZero();

  const seen = new Set<string>();
  const fits: MechanicFit[] = [];
  for (const node of Object.values(classTree.nodes)) {
    if (node.kind !== "notable" || seen.has(node.nameEn)) continue;
    const about = node.statsEn.filter((line) => mechanic.line.test(line));
    if (about.length === 0 || about.every((line) => mechanic.onYou.test(line))) continue;
    seen.add(node.nameEn);
    const shown = node.statsEn.map((_, index) => shownLine(classTree, node, index, lang));
    const reach = skills.map((skill) => {
      const lines = node.statsEn.map((line, index) => {
        const fit = fitLine(line, shown[index]!, skill);
        // «Al matar a un enemigo envenenado»: si la habilidad envenena, el enemigo ya lo está.
        return fit.reaches === null && mechanic.afflicted.test(line) && mechanic.applies(skill) ? { ...fit, reaches: true } : fit;
      });
      return { verdict: verdictOf(lines), missing: lines.find((line) => line.reaches === false)?.missing ?? null };
    });
    fits.push({
      node,
      name: nodeName(node, lang),
      isNew: fresh.has(node.nameEn),
      shown,
      reach,
      stacks: node.statsEn.some((line) => /\+1 of your poisons/i.test(line)),
    });
  }
  if (fits.length === 0) return null;
  fits.sort((a, b) => a.name.localeCompare(b.name, lang));

  const mech = mechanic.name[en ? "en" : "es"];
  const label = (fit: MechanicFit) =>
    `${fit.name}${fit.stacks ? (en ? " (+1 poison at a time)" : " (+1 veneno a la vez)") : ""}${fit.isNew ? (en ? " (new)" : " (nuevo)") : ""}`;
  const list = (items: MechanicFit[]) => {
    const names = items.map(label);
    return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} ${en ? "and" : "y"} ${names.at(-1)}`;
  };
  const why = (need: Need | null) => (need ? WHY_NOT[need][en ? "en" : "es"] : "");
  const joinAnd = (items: string[]) =>
    items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${en ? "and" : "y"} ${items.at(-1)}`;

  const lead: string[] = [];
  const newOnes = fits.filter((fit) => fit.isNew);
  if (newOnes.length === 0) {
    if (ASKS_NEW.test(` ${q} `)) lead.push(en ? `The 1.0 tree has no new ${mech} notables.` : `El árbol de la 1.0 no trae notables nuevos de ${mech}.`);
  } else {
    lead.push(
      en
        ? `New ${mech} notables in 1.0 (${newOnes.length}): ${joinAnd(newOnes.map((fit) => fit.name))}.`
        : `Notables nuevos de ${mech} en la 1.0 (${newOnes.length}): ${joinAnd(newOnes.map((fit) => fit.name))}.`,
    );
  }
  if (skills.length === 0) {
    lead.push(
      en
        ? `Tell me which skill you hit with and I'll tell you which ones reach it. The ${mech} notables: ${list(fits)}.`
        : `Dime con qué habilidad pegas y te digo cuáles le llegan. Los notables de ${mech}: ${list(fits)}.`,
    );
  }
  // Lo esencial: qué le sirve entero a cada habilidad y, si los nuevos no, qué les falta. Lo demás, plegado.
  skills.forEach((_, at) => {
    const name = skillNames[at]!;
    const full = fits.filter((fit) => groupOf(fit.reach[at]!) === "full");
    const short = newOnes.filter((fit) => groupOf(fit.reach[at]!) === "part" || groupOf(fit.reach[at]!) === "none");
    const lacks = [...new Set(short.map((fit) => why(fit.reach[at]!.missing)))];
    const works =
      full.length > 0
        ? en
          ? `What fully works for ${name}: ${list(full)}.`
          : `Para ${name} sirven enteros: ${list(full)}.`
        : en
          ? `None of them fully reaches ${name}.`
          : `A ${name} no le llega entero ninguno.`;
    const newOnesWhy =
      short.length === 0 || lacks.length === 0
        ? ""
        : short.length === newOnes.length
          ? en
            ? ` The new ones, only in part or not at all: it ${joinAnd(lacks)}.`
            : ` Los nuevos, solo en parte o nada: ${joinAnd(lacks)}.`
          : en
            ? ` ${joinAnd(short.map((fit) => fit.name))}, only in part or not at all: it ${joinAnd(lacks)}.`
            : ` ${joinAnd(short.map((fit) => fit.name))}, solo en parte o nada: ${joinAnd(lacks)}.`;
    lead.push(`${works}${newOnesWhy}`);
  });
  if (newOnes.length > 0 && skills.length > 0) lead.push(en ? "Each one, under “More detail”." : "Cada uno, en «Más detalle».");

  const reachText = (fit: MechanicFit) =>
    fit.reach
      .map((reach, at) => {
        const name = skillNames[at]!;
        switch (groupOf(reach)) {
          case "full":
            return en ? `${name}: reaches it` : `${name}: le llega`;
          case "part":
            return en ? `${name}: only in part, it ${why(reach.missing)}` : `${name}: solo en parte, ${why(reach.missing)}`;
          case "none":
            return en ? `${name}: doesn't reach it, it ${why(reach.missing)}` : `${name}: no le llega, ${why(reach.missing)}`;
          default:
            return en ? `${name}: I can't tell from the game texts` : `${name}: no sé leerlo en los textos del juego`;
        }
      })
      .join(". ");
  const detail = [
    en ? `The ${mech} notables of the tree, one by one:` : `Los notables de ${mech} del árbol, uno a uno:`,
    ...fits.map((fit) => {
      const reach = reachText(fit);
      return `• ${fit.name}${fit.isNew ? (en ? " (new in 1.0)" : " (nuevo en la 1.0)") : ""}: ${fit.shown.join("; ")}.${reach ? ` → ${reach}.` : ""}`;
    }),
    en ? "In the game's tree, type the name in the search box to find each one." : "En el árbol del juego, escribe el nombre en «Busca aquí» para encontrar cada uno.",
    en
      ? "Where this comes from: the 1.0 passive tree compared with the 0.5 one, and the gem texts of the game. I don't calculate damage. No AI."
      : "De dónde sale: el árbol de pasivas de la 1.0 comparado con el de la 0.5, y los textos de las gemas del juego. No calculo el daño. Sin IA.",
  ];
  return foldedMentorAnswer(lead.join("\n"), detail.join("\n"), lang);
}
