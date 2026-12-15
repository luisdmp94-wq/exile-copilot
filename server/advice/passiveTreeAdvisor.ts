/**
 * «¿Por dónde sigo en el árbol?»: carga el árbol oficial que genera
 * `npm run data:tree` y lo cruza con las habilidades del personaje.
 *
 * Solo reglas (shared/passiveTreeAdvice.ts): no se gasta IA y la misma
 * respuesta sale en la tarjeta del árbol y en el Mentor.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  buildTreeGraph,
  classStartFor,
  readAllocated,
  exportClassName,
  treeForClass,
  spanishBehindTree,
  treeVersionFamily,
  type PassiveTreeData,
  type TreeGraph,
} from "../../shared/passiveTree.js";
import { adviseTree, skillRole, type SkillRole, type TreeSkill } from "../../shared/passiveTreeAdvice.js";
import type { PassiveTreeAdviceRequest, PassiveTreeAdviceResponse, TreeSkillSetupInput } from "../../shared/passiveTreeRequest.js";
import { starterGroupFor } from "../../shared/skillChoice.js";
import type { GemData, GemSkill } from "../../shared/supportGemAdvice.js";
import { findSkillAnyLang, localizeSkill, type GemLocale } from "./gemLocale.js";

let cachedTree: PassiveTreeData | null = null;
const graphs = new Map<string, TreeGraph>();

export function loadPassiveTree(): PassiveTreeData {
  if (cachedTree === null) {
    const raw = readFileSync(fileURLToPath(new URL("../data/passives/tree.json", import.meta.url)), "utf8");
    const data = JSON.parse(raw) as PassiveTreeData;
    if (data.version !== 1 || !data.nodes || !data.edges) {
      throw new Error("server/data/passives/tree.json no tiene el formato esperado: regenéralo con «npm run data:tree».");
    }
    cachedTree = data;
  }
  return cachedTree;
}

/**
 * Con qué clave se guarda el grafo. Es la clase reconocida, no el texto que
 * llega: el texto lo escribe cualquiera desde fuera, y guardar un grafo por
 * cada texto distinto (1 MB cada uno, para siempre) dejaría al servidor sin
 * memoria. Lo que no es una clase conocida comparte el grafo sin clase.
 */
export function graphCacheKey(characterClass: string | null): string {
  return exportClassName(characterClass) ?? "";
}

/** El grafo de la clase (con sus versiones de nodo), hecho una vez por clase. */
function graphFor(tree: PassiveTreeData, characterClass: string | null): TreeGraph {
  const key = graphCacheKey(characterClass);
  const known = graphs.get(key);
  if (known) return known;
  const graph = buildTreeGraph(treeForClass(tree, characterClass));
  graphs.set(key, graph);
  return graph;
}

/** El grafo del árbol para una clase: lo usa el Mentor para medir a cuántos puntos queda un notable. */
export function treeGraphFor(tree: PassiveTreeData, characterClass: string | null): TreeGraph {
  return graphFor(tree, characterClass);
}

export interface TreeKnowledge {
  tree: PassiveTreeData;
  gems: GemData;
  locale: GemLocale;
}

/** El nodo donde empieza una clase en el árbol, o null si la clase no se reconoce. */
export function classStartKey(tree: PassiveTreeData, characterClass: string | null): string | null {
  return classStartFor(graphFor(tree, characterClass), characterClass);
}

export interface TreeAdviceOptions {
  /**
   * Quien empieza de cero y aún no ha dicho con qué pega recibe el camino de
   * las primeras habilidades de su clase (7-12-2026: el hermano de Luis quería
   * ver por dónde ir y la tarjeta le pedía antes una habilidad). Solo la
   * tarjeta del árbol lo pide: el Mentor y el overlay siguen preguntando.
   */
  classStarters?: boolean;
}

/** Las primeras habilidades de una clase: las de su grupo de tallado que piden la gema sin tallar más baja. */
export function classStarterGems(gems: GemData, characterClass: string | null) {
  const group = starterGroupFor(characterClass);
  if (group === null) return [];
  const inGroup = gems.skills.filter((skill) => skill.grade !== null && (skill.cutGroups ?? []).includes(group));
  if (inGroup.length === 0) return [];
  const first = Math.min(...inGroup.map((skill) => skill.grade!));
  return inGroup.filter((skill) => skill.grade === first);
}

/**
 * Nubes de gas venenoso inflamable: llevan la etiqueta «Fuego» solo por si una
 * habilidad detonadora las hace estallar. Cuando van con apoyos de veneno o
 * acompañan a una habilidad principal de veneno/caos, se juegan como veneno,
 * no como ataque elemental de fuego.
 */
const FLAMMABLE_POISON_CLOUD_SLUGS = new Set(["Gas_Arrow", "Gas_Grenade", "Poison_Trap"]);
const POISON_OR_CHAOS_SUPPORT =
  /poison|veneno|envenen|comorbidity|comorbilidad|chaos|caos|plague|plaga|swift affliction|aflicci[oó]n veloz/i;
const ELEMENTAL_TAGS = new Set(["Fuego", "Hielo", "Rayo"]);

function foldName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export interface ResolvedSkillCandidate {
  skill: GemSkill;
  localizedName: string;
  description: string;
  level: number | null;
  supports: string[];
  role: SkillRole;
}

function providesMarkOrSlow(tags: readonly string[], name: string, description: string): boolean {
  const foldedTags = tags.map(foldName);
  if (foldedTags.includes("senal") || foldedTags.includes("marca") || foldedTags.includes("mark")) return true;
  const text = foldName(`${name} ${description}`);
  return /ralentiz|entumec|lisia|enfria|\bslow|\bhinder|\bmaim|\bchill/.test(text);
}

/**
 * Aparta de las recomendaciones ofensivas las gemas sueltas sin asistencias,
 * las de nivel muy bajo olvidadas en una pieza y las de otro arquetipo que no
 * forman combo con la habilidad principal (p. ej. Flecha detonadora o Flecha de
 * rayo en una Exploradora de veneno). Conserva siempre la habilidad principal,
 * las utilidades (maldiciones, auras, heraldos, señales, ralentización) y las
 * habilidades de daño con asistencias que comparten estilo con la principal.
 */
export function selectCoherentTreeSkills(candidates: readonly ResolvedSkillCandidate[]): TreeSkill[] {
  if (candidates.length === 0) return [];

  const mainRaw = candidates[0]!;
  const mainHasPoisonSupport = mainRaw.supports.some((support) => POISON_OR_CHAOS_SUPPORT.test(support));
  const mainTagsInitial =
    FLAMMABLE_POISON_CLOUD_SLUGS.has(mainRaw.skill.slug) && mainHasPoisonSupport
      ? mainRaw.skill.tags.filter((tag) => tag !== "Fuego")
      : mainRaw.skill.tags;
  const mainIsNonFireChaos =
    mainTagsInitial.includes("Caos") && !mainTagsInitial.some((tag) => ELEMENTAL_TAGS.has(tag));

  const effectiveTagsOf = (entry: ResolvedSkillCandidate, index: number): string[] => {
    if (index === 0) return [...mainTagsInitial];
    if (FLAMMABLE_POISON_CLOUD_SLUGS.has(entry.skill.slug)) {
      const poisonSupported = entry.supports.some((support) => POISON_OR_CHAOS_SUPPORT.test(support));
      if (poisonSupported || mainIsNonFireChaos) {
        return entry.skill.tags.filter((tag) => tag !== "Fuego");
      }
    }
    return [...entry.skill.tags];
  };

  const anyDamageSupported = candidates.some((entry) => entry.role === "damage" && entry.supports.length > 0);
  const supportedLevels = candidates
    .filter((entry) => entry.role === "damage" && entry.supports.length > 0 && entry.level !== null)
    .map((entry) => entry.level!);
  const referenceLevel =
    supportedLevels.length > 0 ? Math.max(...supportedLevels) : mainRaw.role === "damage" ? mainRaw.level : null;
  const hasTriggerMeta = candidates.some(
    (entry) => entry.skill.tags.includes("Metahabilidad") && /\bactiva|trigger/i.test(entry.description),
  );

  const mainTags = effectiveTagsOf(mainRaw, 0);
  const mainHasElemental = mainTags.some((tag) => ELEMENTAL_TAGS.has(tag));
  const mainAttackOnly = mainTags.includes("Ataque") && !mainTags.includes("Hechizo");
  const mainSpellOnly = mainTags.includes("Hechizo") && !mainTags.includes("Ataque");

  const result: TreeSkill[] = [];
  candidates.forEach((entry, index) => {
    const tags = effectiveTagsOf(entry, index);
    if (index === 0) {
      result.push({
        name: entry.localizedName,
        tags,
        description: entry.description,
        main: true,
        slug: entry.skill.slug,
      });
      return;
    }

    if (entry.role !== "damage") {
      result.push({
        name: entry.localizedName,
        tags,
        description: entry.description,
        main: false,
        slug: entry.skill.slug,
      });
      return;
    }

    const conditionHelper = providesMarkOrSlow(tags, entry.localizedName, entry.description);

    // 1. Gema de daño suelta sin asistencias cuando ya hay gemas con asistencias.
    if (anyDamageSupported && entry.supports.length === 0) {
      if (conditionHelper) {
        result.push({
          name: entry.localizedName,
          tags,
          description: entry.description,
          main: false,
          slug: entry.skill.slug,
          conditionOnly: true,
        });
      }
      return;
    }

    // 2. Gema olvidada a nivel muy bajo respecto a las gemas activas (ej. Contagio nv 1 a nv 41).
    if (referenceLevel !== null && entry.level !== null && referenceLevel - entry.level >= 4) {
      return;
    }

    // 3. Coherencia de arquetipo con la habilidad principal.
    if (mainRaw.role === "damage") {
      const secAttackOnly = tags.includes("Ataque") && !tags.includes("Hechizo");
      const secSpellOnly = tags.includes("Hechizo") && !tags.includes("Ataque");
      if ((mainAttackOnly && secSpellOnly && !hasTriggerMeta) || (mainSpellOnly && secAttackOnly)) {
        if (conditionHelper) {
          result.push({
            name: entry.localizedName,
            tags,
            description: entry.description,
            main: false,
            slug: entry.skill.slug,
            conditionOnly: true,
          });
        }
        return;
      }

      const secHasElemental = tags.some((tag) => ELEMENTAL_TAGS.has(tag));
      const sharesChaos = mainTags.includes("Caos") && tags.includes("Caos");
      if (!mainHasElemental && secHasElemental && !sharesChaos) {
        if (conditionHelper) {
          result.push({
            name: entry.localizedName,
            tags,
            description: entry.description,
            main: false,
            slug: entry.skill.slug,
            conditionOnly: true,
          });
        }
        return;
      }
    }

    result.push({
      name: entry.localizedName,
      tags,
      description: entry.description,
      main: false,
      slug: entry.skill.slug,
    });
  });

  return result;
}

export function advisePassiveTree(
  knowledge: TreeKnowledge,
  request: PassiveTreeAdviceRequest,
  options: TreeAdviceOptions = {},
): PassiveTreeAdviceResponse {
  const { tree, gems, locale } = knowledge;
  const lang = request.lang;
  const graph = graphFor(tree, request.characterClass);
  const read = readAllocated(graph, request.passives, request.characterClass);

  const setupBySlug = new Map<string, TreeSkillSetupInput>();
  for (const setup of request.skillSetups ?? []) {
    const found = findSkillAnyLang(gems, locale, setup.name);
    if (!found) continue;
    const prev = setupBySlug.get(found.slug);
    if (!prev || setup.supports.length > prev.supports.length) {
      setupBySlug.set(found.slug, setup);
    }
  }

  const candidates: ResolvedSkillCandidate[] = [];
  const seen = new Set<string>();
  request.skills.forEach((name) => {
    const skill = findSkillAnyLang(gems, locale, name);
    if (!skill || seen.has(skill.slug)) return;
    seen.add(skill.slug);
    const localizedName = localizeSkill(skill, lang, locale).name;
    const description = [skill.description, ...skill.effects].join(" ");
    const meta = setupBySlug.get(skill.slug);
    candidates.push({
      skill,
      localizedName,
      description,
      level: meta?.level ?? null,
      supports: meta?.supports ?? [],
      role: skillRole({ name: localizedName, tags: skill.tags, description, main: false, slug: skill.slug }),
    });
  });

  const skills: TreeSkill[] = selectCoherentTreeSkills(candidates);

  // Sin habilidad dicha y sin pasivas: las primeras de su clase, todas con el
  // mismo peso. Si escribió una que no se reconoce, no: ahí se le dice eso.
  const assumedSkills: string[] = [];
  if (options.classStarters && request.skills.length === 0 && request.passives.length === 0 && read.start !== null) {
    // En los motivos van juntas («más daño para tus primeras habilidades»): cuáles son lo dice la tarjeta, con todas.
    const shown = lang === "en" ? "your first skills" : "tus primeras habilidades";
    for (const skill of classStarterGems(gems, request.characterClass)) {
      skills.push({ name: shown, tags: skill.tags, description: [skill.description, ...skill.effects].join(" "), main: false, slug: skill.slug });
      assumedSkills.push(localizeSkill(skill, lang, locale).name);
    }
    assumedSkills.sort((a, b) => a.localeCompare(b, lang));
  }

  const codeFamily = treeVersionFamily(request.treeVersion);
  const treeFamily = treeVersionFamily(tree.source.commitMessage);
  const versionMismatch =
    codeFamily !== null && treeFamily !== null && codeFamily !== treeFamily ? { code: codeFamily, tree: treeFamily } : null;

  // Sin ninguna pasiva apuntada (un personaje recién creado, 7-12-2026) se
  // aconseja desde la salida de su clase: «¿por dónde empiezo?» no puede
  // contestarse con «primero marca tu árbol». Con pasivas apuntadas que no se
  // han sabido leer no se hace: ahí el árbol existe y no se ha entendido.
  const allocated = request.passives.length === 0 && read.start !== null ? new Set([read.start]) : read.allocated;
  const empty = allocated.size === 0 || skills.length === 0;
  const advice = empty
    ? { offence: [], defence: null }
    : adviseTree(graph, allocated, read.start, {
        skills,
        weapons: request.weapons,
        defence: request.defence,
        usesArmour: request.usesArmour,
        usesEvasion: request.usesEvasion,
        level: request.level ?? null,
        resistances: request.resistances ?? null,
        lang,
      });

  const activeSkills = skills.filter((skill) => !skill.conditionOnly);

  return {
    tree: {
      version: tree.source.commitMessage,
      commit: tree.source.commit,
      ...(spanishBehindTree(tree.source) ? { spanishBehind: true } : {}),
    },
    allocated: [...allocated],
    start: read.start,
    ascendancyCount: read.ascendancyCount,
    unknownCount: read.unknown.length,
    versionMismatch,
    // Las que hacen daño, que son a las que se refiere «lo que más ayuda a…»;
    // si no hay ninguna (una build de esbirros), todas.
    skills:
      assumedSkills.length > 0
        ? []
        : (activeSkills.some((skill) => skillRole(skill) === "damage")
            ? activeSkills.filter((skill) => skillRole(skill) === "damage")
            : activeSkills
          ).map((skill) => skill.name),
    assumedSkills,
    offence: advice.offence,
    defence: advice.defence,
  };
}
