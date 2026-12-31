/**
 * Ruta más corta desde el árbol actual del jugador hasta un nodo concreto, y su
 * resumen en una sola línea cuya suma cuadra siempre con el coste total.
 *
 * Módulo puro sobre `TreeGraph`: sin dependencias de Node, del navegador ni de IA.
 */
import {
  nodeName,
  nodeStats,
  pathTo,
  reachFrom,
  readAllocated,
  type Reach,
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

export interface TreeSearchMatch {
  key: string;
  name: string;
  kind: "notable" | "keystone";
  /** Línea de efecto más relevante para enseñar debajo del nombre. */
  previewStat: string;
  /** Puntos desde el árbol actual (`0` si ya está cogido, `null` si está bloqueado o no hay personaje/clase). */
  points: number | null;
  allocated: boolean;
  locked: boolean;
}

export interface TreeSearchResponse {
  /** Total de notables y piedras angulares que casan en todo el árbol. */
  total: number;
  /** Todas las claves coincidentes, para resaltarlas en el lienzo como en el buscador del juego. */
  matchedKeys: string[];
  /** Primeros resultados ordenados por cercanía y relevancia para la lista desplegable. */
  results: TreeSearchMatch[];
}

const STOP_TOKENS = new Set([
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "en",
  "al",
  "un",
  "una",
  "con",
  "por",
  "para",
  "of",
  "the",
  "to",
  "in",
  "on",
  "for",
  "with",
]);

function foldSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function tokenMatches(haystack: string, token: string): boolean {
  if (haystack.includes(token)) return true;
  if (token.endsWith("es") && token.length >= 5 && haystack.includes(token.slice(0, -2))) return true;
  if (token.endsWith("s") && token.length >= 4 && haystack.includes(token.slice(0, -1))) return true;
  return false;
}

/**
 * Busca notables y piedras angulares por nombre o por efecto (en español e inglés,
 * sin importar tildes ni plurales) y los ordena priorizando los más cercanos al árbol actual.
 */
export function searchPassiveTreeNodes(
  graph: TreeGraph,
  allocated: ReadonlySet<string>,
  start: string | null,
  query: string,
  lang: "es" | "en",
  options: { limit?: number; reach?: Reach | null } = {},
): TreeSearchResponse {
  const cleaned = foldSearch(query);
  if (cleaned.length < 2) return { total: 0, matchedKeys: [], results: [] };

  const rawTokens = cleaned.split(" ").filter(Boolean);
  const contentTokens = rawTokens.filter((token) => !STOP_TOKENS.has(token) && token.length > 1);
  const tokens = contentTokens.length > 0 ? contentTokens : rawTokens;

  const limit = options.limit ?? 8;
  let reach = options.reach;
  if (reach === undefined) {
    const hasSeeds = allocated.size > 0 || start !== null;
    if (hasSeeds) {
      const seeds = new Set(allocated);
      if (start !== null) seeds.add(start);
      reach = reachFrom(graph, seeds, start);
    } else {
      reach = null;
    }
  }

  interface ScoredMatch extends TreeSearchMatch {
    exactName: boolean;
    nameMatch: boolean;
    prefixName: boolean;
  }

  const matches: ScoredMatch[] = [];

  for (const [key, node] of Object.entries(graph.data.nodes)) {
    if (graph.ascendancy.has(key)) continue;
    if (node.kind !== "notable" && node.kind !== "keystone") continue;

    const name = routeNodeLabel(node, lang);
    const stats = nodeStats(node, lang);
    const foldedName = foldSearch(name);
    const foldedEn = foldSearch(node.nameEn);
    const foldedStats = stats.map(foldSearch);
    const haystack = `${foldedName} ${foldedEn} ${foldedStats.join(" ")}`;

    if (!tokens.every((token) => tokenMatches(haystack, token))) continue;

    const exactName = foldedName === cleaned || foldedEn === cleaned;
    const prefixName = foldedName.startsWith(cleaned) || foldedEn.startsWith(cleaned);
    const nameMatch =
      exactName ||
      prefixName ||
      tokens.every((token) => tokenMatches(foldedName, token)) ||
      tokens.every((token) => tokenMatches(foldedEn, token));

    const isAllocated = allocated.has(key);
    const isLocked = Boolean(node.locked);
    const points = isAllocated ? 0 : isLocked || !reach ? null : (reach.dist.get(key) ?? null);

    let previewStat = stats[0] ?? "";
    let bestHits = 0;
    for (let index = 0; index < stats.length; index += 1) {
      const line = foldedStats[index];
      let hits = 0;
      for (const token of tokens) {
        if (tokenMatches(line, token)) hits += 1;
      }
      if (hits > bestHits) {
        bestHits = hits;
        previewStat = stats[index];
      }
    }

    matches.push({
      key,
      name,
      kind: node.kind,
      previewStat,
      points,
      allocated: isAllocated,
      locked: isLocked,
      exactName,
      nameMatch,
      prefixName,
    });
  }

  matches.sort((a, b) => {
    if (a.exactName !== b.exactName) return a.exactName ? -1 : 1;
    if (a.locked !== b.locked) return a.locked ? 1 : -1;
    if (a.nameMatch !== b.nameMatch) return a.nameMatch ? -1 : 1;

    const aReachable = !a.allocated && a.points !== null;
    const bReachable = !b.allocated && b.points !== null;
    if (aReachable !== bReachable) return aReachable ? -1 : 1;
    if (aReachable && bReachable && a.points !== b.points) return (a.points ?? 999) - (b.points ?? 999);

    if (a.allocated !== b.allocated) return a.allocated ? -1 : 1;
    if (a.prefixName !== b.prefixName) return a.prefixName ? -1 : 1;
    return a.name.localeCompare(b.name, lang);
  });

  return {
    total: matches.length,
    matchedKeys: matches.map((entry) => entry.key),
    results: matches.slice(0, limit).map(({ exactName, nameMatch, prefixName, ...item }) => {
      void exactName;
      void nameMatch;
      void prefixName;
      return item;
    }),
  };
}
