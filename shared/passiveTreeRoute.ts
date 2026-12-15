/**
 * Ruta más corta desde el árbol actual del jugador hasta un nodo concreto, y su
 * resumen en una sola línea cuya suma cuadra siempre con el coste total.
 *
 * Módulo puro sobre `TreeGraph`: sin dependencias de Node, del navegador ni de IA.
 */
import {
  nodeName,
  pathTo,
  reachFrom,
  readAllocated,
  type TreeGraph,
  type TreeNodeData,
} from "./passiveTree.js";

export interface RouteStepGroup {
  count: number;
  name: string;
}

export type NodeRouteResult =
  | {
      status: "ok";
      target: string;
      targetName: string;
      points: number;
      /** Nodos nuevos en orden desde el árbol actual hasta `target` (incluido). */
      path: string[];
      /** Nodos intermedios agrupados en orden de paso; sus cuentas suman `points - 1`. */
      via: RouteStepGroup[];
      /** Resumen en una línea con suma exacta (ej.: «12 puntos: 8 de Atributo, 3 de Duración del veneno + Toxinas drenadoras»). */
      summary: string;
      /** `true` cuando aún no hay pasivas asignadas y se cuenta desde el inicio de la clase. */
      fromStart: boolean;
    }
  | { status: "allocated" }
  | { status: "needs-character" }
  | { status: "locked" }
  | { status: "choice"; parent: string }
  | { status: "unreachable" }
  | { status: "invalid" };

const KIND_FALLBACK_ES: Record<TreeNodeData["kind"], string> = {
  small: "Nodo pequeño",
  attribute: "Atributo",
  notable: "Notable",
  keystone: "Clave",
  jewel: "Ranura de joya",
  start: "Inicio de clase",
};

function routeNodeLabel(node: TreeNodeData, lang: "es" | "en"): string {
  if (lang === "es" && !node.nameEs) {
    return node.kind === "notable" || node.kind === "keystone" ? node.nameEn : KIND_FALLBACK_ES[node.kind];
  }
  return nodeName(node, lang);
}

/** Agrupa los nodos intermedios (`path.slice(0, -1)`) conservando el orden de aparición. */
export function groupRouteVia(graph: TreeGraph, path: readonly string[], lang: "es" | "en"): RouteStepGroup[] {
  const counts = new Map<string, number>();
  for (let index = 0; index < path.length - 1; index += 1) {
    const key = path[index];
    const node = graph.data.nodes[key];
    const label = node ? routeNodeLabel(node, lang) : key;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({ count, name }));
}

/** Formatea el coste total, los pasos intermedios y el destino cerrando siempre la suma exacta. */
export function formatRouteSummary(
  points: number,
  via: readonly RouteStepGroup[],
  targetName: string,
  lang: "es" | "en",
): string {
  if (lang === "es") {
    const lead = points === 1 ? "1 punto" : `${points} puntos`;
    if (via.length === 0) return `${lead}: ${targetName}`;
    const steps = via.map((group) => `${group.count} de ${group.name}`).join(", ");
    return `${lead}: ${steps} + ${targetName}`;
  }
  const lead = points === 1 ? "1 point" : `${points} points`;
  if (via.length === 0) return `${lead}: ${targetName}`;
  const steps = via.map((group) => `${group.count} ${group.name}`).join(", ");
  return `${lead}: ${steps} + ${targetName}`;
}

/**
 * Calcula el camino más corto desde los nodos ya asignados (o desde el nodo
 * inicial de la clase si aún no hay puntos puestos) hasta `targetKey`.
 */
export function routeToNode(
  graph: TreeGraph,
  allocated: ReadonlySet<string>,
  start: string | null,
  targetKey: string,
  lang: "es" | "en",
): NodeRouteResult {
  const node = graph.data.nodes[targetKey];
  if (!node || node.kind === "start" || graph.ascendancy.has(targetKey)) return { status: "invalid" };
  if (allocated.has(targetKey)) return { status: "allocated" };

  let hasSpentPoints = false;
  for (const key of allocated) {
    const current = graph.data.nodes[key];
    if (current && current.kind !== "start") {
      hasSpentPoints = true;
      break;
    }
  }

  if (!hasSpentPoints && start === null) return { status: "needs-character" };
  if (node.locked) return { status: "locked" };

  const seeds = new Set(allocated);
  if (start !== null) seeds.add(start);

  let path: string[];
  if (node.choiceOf !== undefined) {
    if (!seeds.has(node.choiceOf)) return { status: "choice", parent: node.choiceOf };
    path = [targetKey];
  } else {
    const reach = reachFrom(graph, seeds, start);
    if (!reach.dist.has(targetKey)) return { status: "unreachable" };
    path = pathTo(reach, targetKey);
    if (path.length === 0) return { status: "allocated" };
  }

  const targetName = routeNodeLabel(node, lang);
  const via = groupRouteVia(graph, path, lang);
  const points = path.length;
  return {
    status: "ok",
    target: targetKey,
    targetName,
    points,
    path,
    via,
    summary: formatRouteSummary(points, via, targetName, lang),
    fromStart: !hasSpentPoints,
  };
}

/** Igual que `routeToNode`, partiendo de las pasivas guardadas y la clase del personaje. */
export function routeFromProfileRefs(
  graph: TreeGraph,
  refs: readonly string[],
  characterClass: string | null | undefined,
  targetKey: string,
  lang: "es" | "en",
): NodeRouteResult {
  const read = readAllocated(graph, refs, characterClass);
  return routeToNode(graph, read.allocated, read.start, targetKey, lang);
}
