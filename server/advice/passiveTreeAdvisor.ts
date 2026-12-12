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
import { adviseTree, skillRole, type TreeSkill } from "../../shared/passiveTreeAdvice.js";
import type { PassiveTreeAdviceRequest, PassiveTreeAdviceResponse } from "../../shared/passiveTreeRequest.js";
import { starterGroupFor } from "../../shared/skillChoice.js";
import type { GemData } from "../../shared/supportGemAdvice.js";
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

export function advisePassiveTree(
  knowledge: TreeKnowledge,
  request: PassiveTreeAdviceRequest,
  options: TreeAdviceOptions = {},
): PassiveTreeAdviceResponse {
  const { tree, gems, locale } = knowledge;
  const lang = request.lang;
  const graph = graphFor(tree, request.characterClass);
  const read = readAllocated(graph, request.passives, request.characterClass);

  const skills: TreeSkill[] = [];
  const seen = new Set<string>();
  request.skills.forEach((name, index) => {
    const skill = findSkillAnyLang(gems, locale, name);
    if (!skill || seen.has(skill.slug)) return;
    seen.add(skill.slug);
    skills.push({
      name: localizeSkill(skill, lang, locale).name,
      tags: skill.tags,
      description: [skill.description, ...skill.effects].join(" "),
      main: index === 0,
      slug: skill.slug,
    });
  });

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
        lang,
      });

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
        : (skills.some((skill) => skillRole(skill) === "damage") ? skills.filter((skill) => skillRole(skill) === "damage") : skills).map(
            (skill) => skill.name,
          ),
    assumedSkills,
    offence: advice.offence,
    defence: advice.defence,
  };
}
