/**
 * Caminos opcionales del árbol de pasivas (21-12-2026).
 *
 * En lugar de mostrar solo 3 notables aislados de +6 %, agrupa notables
 * alcanzables en 2–3 direcciones estratégicas claras (daño principal/estado
 * alterado, velocidad/fluidez y aguante/resistencias) de hasta ~12 puntos,
 * para que el jugador compare caminos reales y los vea enteros en el mapa.
 */
import { RESISTANCE_LABELS, RESISTANCE_LABELS_EN, countsForAdvice, type CharacterProfile } from "./domain.js";
import type { BuildArchetypeId } from "./buildSynergies.js";
import { nodeName, pathTo, reachFrom, type TreeGraph, type TreeNodeData } from "./passiveTree.js";
import type { ElementalResistGap } from "./passiveTreeAdvice.js";

export type OptionalPathId = "core_damage" | "speed_feel" | "survival";

export interface OptionalTreePath {
  id: OptionalPathId;
  candidateId: string;
  title: string;
  subtitle: string;
  points: number;
  targetKeys: string[];
  targetNames: string[];
  path: string[];
}

const POISON_KEY_NOTABLES = new Set(["15986", "63759"]); // Building Toxins / Stacking Toxins
const QUIVER_KEY_NOTABLES = new Set(["30132", "30341"]); // Wrapped Quiver / Master Fletching

function usesBow(profile: CharacterProfile): boolean {
  return profile.items
    .filter(countsForAdvice)
    .some((item) => (item.slot === "weapon" || item.slot === "offhand") && /\b(bow|arco|quiver|carcaj)\b/i.test(`${item.baseType ?? ""} ${item.name ?? ""}`));
}

function statsTextEn(node: TreeNodeData): string {
  return node.statsEn.join(" | ").toLowerCase();
}

function scoreCoreDamage(key: string, node: TreeNodeData, archetype: BuildArchetypeId): number {
  const text = statsTextEn(node);
  let score = 0;
  if (archetype === "poison_bow" || archetype === "poison") {
    if (POISON_KEY_NOTABLES.has(key) || /additional poison.*at a time/i.test(text)) score += 35;
    if (/poison magnitude|damage with poison|poison/i.test(text)) score += 16;
    if (/chaos damage|damage over time/i.test(text)) score += 12;
    if (/damaging ailments|ailment/i.test(text)) score += 8;
    if (archetype === "poison_bow" && /bow|projectile damage/i.test(text)) score += 7;
    if (/duration of poison|poison.*faster|damaging ailments deal damage.*faster/i.test(text)) score += 10;
  } else if (archetype === "bleed") {
    if (/bleed|bleeding/i.test(text)) score += 20;
    if (/physical damage|damage over time|armour break/i.test(text)) score += 10;
    if (/damaging ailments/i.test(text)) score += 8;
  } else if (archetype === "chaos_dot") {
    if (/chaos damage|damage over time/i.test(text)) score += 18;
    if (/curse|wither|spell damage/i.test(text)) score += 10;
  } else if (archetype === "elemental_attack" || archetype === "elemental_spell") {
    if (/elemental damage|penetrates|exposure|fire damage|cold damage|lightning damage/i.test(text)) score += 14;
    if (/critical hit|critical damage|shock|freeze|ignite/i.test(text)) score += 10;
    if (archetype === "elemental_spell" && /spell damage/i.test(text)) score += 12;
    if (archetype === "elemental_attack" && /attack damage|projectile damage|bow/i.test(text)) score += 10;
  } else if (archetype === "minions") {
    if (/minion.*damage|minion.*attack speed|minion.*cast speed|minion.*critical/i.test(text)) score += 18;
    if (/minion/i.test(text)) score += 8;
  } else if (archetype === "physical_melee") {
    if (/melee damage|physical damage|slam|two handed|one handed/i.test(text)) score += 14;
    if (/armour break|stun|critical/i.test(text)) score += 8;
  } else {
    if (/attack damage|spell damage|elemental damage|chaos damage|physical damage|damage over time|critical damage/i.test(text)) {
      score += 10;
    }
  }
  return score;
}

function scoreSpeedFeel(key: string, node: TreeNodeData, archetype: BuildArchetypeId, hasBow: boolean): number {
  const text = statsTextEn(node);
  let score = 0;
  if (hasBow && (QUIVER_KEY_NOTABLES.has(key) || /bonuses gained from equipped quiver/i.test(text))) {
    score += 32;
  }
  if (archetype === "chaos_dot" || archetype === "elemental_spell") {
    if (/cast speed|skill speed/i.test(text)) score += 18;
  } else if (archetype === "minions") {
    if (/minion.*speed|spirit|movement speed/i.test(text)) score += 16;
  } else {
    if (/attack speed|skill speed/i.test(text)) score += 18;
  }
  if (hasBow && /projectile speed|additional arrow|pierce|chain|fork|reload speed/i.test(text)) score += 14;
  if (/area of effect|movement speed|mana cost|mana regeneration|flask charges/i.test(text)) score += 6;
  return score;
}

function scoreSurvival(node: TreeNodeData, worstResist: ElementalResistGap | null): number {
  const text = statsTextEn(node);
  let score = 0;
  if (worstResist) {
    const elemPattern =
      worstResist.worst === "fire"
        ? /\bfire resistance\b|\ball elemental resistances\b/i
        : worstResist.worst === "cold"
          ? /\bcold resistance\b|\ball elemental resistances\b/i
          : /\blightning resistance\b|\ball elemental resistances\b/i;
    if (elemPattern.test(text)) {
      score += worstResist.negative ? 36 : 26;
    }
  } else if (/elemental resistances|maximum.*resistance/i.test(text)) {
    score += 14;
  }
  if (/chaos resistance/i.test(text)) score += 10;
  if (/maximum life|increased life|maximum energy shield|energy shield recharge/i.test(text)) score += 14;
  if (/evasion rating|deflect|armour|block chance/i.test(text)) score += 11;
  if (/life regeneration|life flask|life leech|recoup/i.test(text)) score += 8;
  return score;
}

function pathLabels(
  id: OptionalPathId,
  archetype: BuildArchetypeId,
  worstResist: ElementalResistGap | null,
  hasBow: boolean,
  lang: "es" | "en",
): { title: string; subtitle: string } {
  const en = lang === "en";
  if (id === "core_damage") {
    if (archetype === "poison_bow" || archetype === "poison") {
      return {
        title: en ? "Poison & bosses" : "Veneno y jefes",
        subtitle: en ? "Poison stacks, chaos & DoT" : "Acumulaciones, caos y daño en el tiempo",
      };
    }
    if (archetype === "bleed") {
      return {
        title: en ? "Bleed & bosses" : "Sangrado y jefes",
        subtitle: en ? "Stronger bleeds and physical hits" : "Sangrados más duros y daño físico",
      };
    }
    if (archetype === "chaos_dot") {
      return {
        title: en ? "Chaos DoT" : "Caos con el tiempo",
        subtitle: en ? "Stronger DoT and curses" : "Más daño en el tiempo y maldiciones",
      };
    }
    if (archetype === "minions") {
      return {
        title: en ? "Minion damage" : "Daño de esbirros",
        subtitle: en ? "Harder-hitting army" : "Más daño y velocidad para tus esbirros",
      };
    }
    return {
      title: en ? "Boss damage" : "Daño a jefes",
      subtitle: en ? "Highest core scaling" : "Mayor escalado principal de tu build",
    };
  }
  if (id === "speed_feel") {
    return {
      title: hasBow
        ? en ? "Speed & quiver" : "Velocidad y carcaj"
        : en ? "Speed & flow" : "Velocidad y fluidez",
      subtitle: hasBow
        ? en ? "Attack speed, quiver & clear" : "Velocidad de ataque, carcaj y limpieza"
        : archetype === "chaos_dot" || archetype === "elemental_spell"
          ? en ? "Cast speed & comfort" : "Velocidad de lanzamiento y fluidez"
          : en ? "Attack speed & clear" : "Velocidad de ataque y limpieza",
    };
  }
  if (worstResist) {
    const elem = (en ? RESISTANCE_LABELS_EN : RESISTANCE_LABELS)[worstResist.worst];
    return {
      title: en ? `Survival & ${elem}` : `Aguante y ${elem}`,
      subtitle: en
        ? `Patches your ${worstResist.value}% ${elem} resist`
        : `Tapa tu ${elem} (${worstResist.value} %) y suma defensa`,
    };
  }
  return {
    title: en ? "Survival" : "Aguante",
    subtitle: en ? "Evasion, life, shield & resists" : "Vida, evasión, escudo y resistencias",
  };
}

function mergePath(base: string[], extra: string[]): string[] {
  const seen = new Set(base);
  const merged = [...base];
  for (const id of extra) {
    if (!seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  return merged;
}

export function buildOptionalTreePaths(params: {
  graph: TreeGraph;
  allocated: ReadonlySet<string>;
  start: string | null;
  profile: CharacterProfile;
  archetype: BuildArchetypeId;
  worstResist: ElementalResistGap | null;
  lang: "es" | "en";
  maxPoints?: number;
}): OptionalTreePath[] {
  const {
    graph,
    allocated,
    start,
    profile,
    archetype,
    worstResist,
    lang,
    maxPoints = 12,
  } = params;
  if (!start || allocated.size === 0) return [];

  const reach = reachFrom(graph, allocated, start);
  const hasBow = usesBow(profile);

  const reachableNotables: Array<{ key: string; node: TreeNodeData; dist: number }> = [];
  for (const [key, dist] of reach.dist.entries()) {
    if (dist <= 0 || dist > maxPoints) continue;
    const node = graph.data.nodes[key];
    if (!node || node.kind !== "notable" || node.locked || graph.ascendancy.has(key)) continue;
    if (allocated.has(key)) continue;
    reachableNotables.push({ key, node, dist });
  }
  if (reachableNotables.length === 0) return [];

  const directions: Array<{ id: OptionalPathId; score: (k: string, n: TreeNodeData) => number }> = [
    { id: "core_damage", score: (k, n) => scoreCoreDamage(k, n, archetype) },
    { id: "speed_feel", score: (k, n) => scoreSpeedFeel(k, n, archetype, hasBow) },
    { id: "survival", score: (_k, n) => scoreSurvival(n, worstResist) },
  ];

  const takenPrimary = new Set<string>();
  const out: OptionalTreePath[] = [];

  for (const dir of directions) {
    const scored = reachableNotables
      .filter((item) => !takenPrimary.has(item.key))
      .map((item) => {
        const raw = dir.score(item.key, item.node);
        // Equilibrar calidad total con cercanía: un notable clave a 8 pts gana a un +4% a 2 pts,
        // pero un notable parecido mucho más cerca va delante.
        const rank = raw > 0 ? raw / Math.pow(item.dist, 0.55) : 0;
        return { ...item, raw, rank };
      })
      .filter((item) => item.raw >= 8)
      .sort((a, b) => b.rank - a.rank || a.dist - b.dist);

    const best = scored[0];
    if (!best) continue;

    takenPrimary.add(best.key);
    const firstPath = pathTo(reach, best.key);
    if (firstPath.length === 0) continue;

    const targetKeys = [best.key];
    const targetNames = [nodeName(best.node, lang)];
    let fullPath = firstPath;

    // Buscar un segundo notable cercano al camino del primero para formar un clúster real (total <= maxPoints).
    const extendedAllocated = new Set(allocated);
    for (const step of firstPath) extendedAllocated.add(step);
    const remaining = maxPoints - fullPath.length;
    if (remaining >= 2) {
      const reach2 = reachFrom(graph, extendedAllocated, start);
      const second = reachableNotables
        .filter((item) => item.key !== best.key && !takenPrimary.has(item.key) && !extendedAllocated.has(item.key))
        .map((item) => {
          const dist2 = reach2.dist.get(item.key) ?? Infinity;
          const raw = dir.score(item.key, item.node);
          const rank = dist2 <= Math.min(4, remaining) && raw >= 8 ? raw / Math.pow(dist2, 0.6) : 0;
          return { ...item, dist2, raw, rank };
        })
        .filter((item) => item.rank > 0)
        .sort((a, b) => b.rank - a.rank || a.dist2 - b.dist2)[0];

      if (second) {
        const extraPath = pathTo(reach2, second.key);
        const merged = mergePath(fullPath, extraPath);
        if (merged.length > fullPath.length && merged.length <= maxPoints) {
          fullPath = merged;
          targetKeys.push(second.key);
          targetNames.push(nodeName(second.node, lang));
        }
      }
    }

    const { title, subtitle } = pathLabels(dir.id, archetype, worstResist, hasBow, lang);
    out.push({
      id: dir.id,
      candidateId: `optpath:${dir.id}`,
      title,
      subtitle,
      points: fullPath.length,
      targetKeys,
      targetNames,
      path: fullPath,
    });
  }

  return out;
}
