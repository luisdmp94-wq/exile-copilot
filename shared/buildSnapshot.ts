/**
 * Foto completa de la build del personaje (21-12-2026).
 *
 * Junta en un solo sitio las piezas que antes miraban por separado:
 *  - qué habilidad es de verdad la principal y cuáles sobran o no encajan
 *    (sin confundir nunca maldiciones, auras, heraldos ni apoyo como Enredaderas);
 *  - qué nodos pequeños del árbol cierran bucles y se pueden recuperar gratis
 *    sin desconectar ningún otro nodo;
 *  - el peor hueco de resistencia elemental según la fase del juego;
 *  - si el arma va muy por detrás o las gemas coherentes pueden subir de nivel;
 *  - los datos reales en vivo de PoB2 (DPS, mejor asistencia y mejor notable),
 *    si ya se han medido.
 *
 * Módulo puro: corre igual en el navegador (`BuildSnapshotCard`) y en el
 * servidor (`server/mentor/buildDiagnosisQuestion.ts`). Sin IA ni red.
 */
import { z } from "zod";
import {
  CharacterProfileSchema,
  RESISTANCE_LABELS,
  RESISTANCE_LABELS_EN,
  countsForAdvice,
  readCharacterLevel,
  type CharacterProfile,
} from "./domain.js";
import { PobContextSnapshotSchema } from "./mentorContext.js";
import {
  worstElementalResistGap,
  type ElementalResistGap,
} from "./passiveTreeAdvice.js";
import {
  buildTreeGraph,
  readAllocated,
  treeForClass,
  type PassiveTreeData,
} from "./passiveTree.js";
import { maxGemLevelFor } from "./quickReview.js";
import {
  analyzeBuildSynergies,
  type BuildSynergyReport,
} from "./buildSynergies.js";
import {
  supportCandidates,
  supportMainBenefit,
  type GemData,
  type GemSkill,
  type GemSupport,
} from "./supportGemAdvice.js";

export interface LivePobPassiveSnapshot {
  name: string;
  points: number;
  dpsGainPct: number | null;
  ehpGainPct: number | null;
}

export interface LivePobSupportSnapshot {
  skill: string;
  name: string;
  dpsGainPct: number;
}

export interface LivePobSnapshot {
  mainSkill: string | null;
  dps: number | null;
  bestPassive: LivePobPassiveSnapshot | null;
  bestSupport: LivePobSupportSnapshot | null;
}

export interface RedundantTreeLoop {
  id: string;
  nameEs: string;
  nameEn: string;
}

export interface ClassifiedSkill {
  name: string;
  level: number | null;
  supports: number;
  reason: string;
}

export interface BuildSkillClassification {
  mainSkill: ClassifiedSkill | null;
  coherentDamage: ClassifiedSkill[];
  supporting: ClassifiedSkill[];
  stray: ClassifiedSkill[];
}

export interface BuildPriority {
  id: "resist" | "support" | "gems" | "weapon" | "passive" | "cleanup";
  title: string;
  detail: string;
  badge: string | null;
  target: "tree" | "gems" | "mentor" | "gear";
}

export interface SnapshotSupportCandidate {
  name: string;
  nameEn: string | null;
  grade: number;
  attribute: string | null;
  benefit: string;
}

export interface SnapshotEquippedSupport {
  name: string;
  nameEn: string | null;
}

export interface BuildSnapshot {
  skills: BuildSkillClassification;
  redundantLoops: RedundantTreeLoop[];
  worstResist: ElementalResistGap | null;
  weaponGap: { level: number; weaponLevel: number; behind: number; name: string } | null;
  mainGemsBehind: Array<{ name: string; current: number; max: number }>;
  pobDps: number | null;
  pobBestPassive: LivePobPassiveSnapshot | null;
  pobBestSupport: LivePobSupportSnapshot | null;
  priorities: BuildPriority[];
  synergies: BuildSynergyReport;
  supportCandidates: SnapshotSupportCandidate[];
  equippedMainSupports: SnapshotEquippedSupport[];
}

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function formatPct(value: number, lang: "es" | "en"): string {
  const rounded = Math.round(value * 10) / 10;
  const sign = rounded > 0 ? "+" : "";
  const str = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return lang === "en" ? `${sign}${str}%` : `${sign}${str.replace(".", ",")} %`;
}

export type EnGemLocaleLookup = ReadonlyMap<string, { name: string }> | Record<string, { name: string }>;

function lookupEnName(enLocale: EnGemLocaleLookup | null | undefined, slug: string): string | undefined {
  if (!enLocale) return undefined;
  if (enLocale instanceof Map) return enLocale.get(slug)?.name;
  return (enLocale as Record<string, { name: string }>)[slug]?.name;
}

function findGemInCatalog(
  gems: GemData | null,
  rawName: string,
  enLocale?: EnGemLocaleLookup | null,
): GemSkill | null {
  if (!gems) return null;
  const wanted = fold(rawName);
  if (!wanted) return null;
  for (const skill of gems.skills) {
    if (fold(skill.name) === wanted) return skill;
    if (fold(skill.slug.replace(/_/g, " ")) === wanted) return skill;
    const enName = lookupEnName(enLocale, skill.slug);
    if (enName && fold(enName) === wanted) return skill;
  }
  return null;
}

function findSupportInCatalog(
  gems: GemData | null,
  rawName: string,
  enLocale?: EnGemLocaleLookup | null,
): GemSupport | null {
  if (!gems) return null;
  const wanted = fold(rawName);
  if (!wanted) return null;
  for (const support of gems.supports) {
    if (fold(support.name) === wanted) return support;
    if (fold(support.slug.replace(/_/g, " ")) === wanted) return support;
    const enName = lookupEnName(enLocale, support.slug);
    if (enName && fold(enName) === wanted) return support;
  }
  return null;
}

function maxSupportGradeFor(level: number | null): number {
  if (level === null || level <= 0) return 3;
  if (level >= 58) return 5;
  if (level >= 44) return 4;
  if (level >= 30) return 3;
  if (level >= 18) return 2;
  return 1;
}

const PRIORITY_SUPPORT_HINT =
  /\b(veneno intensificado|escalating poison|veneno mortifero|deadly poison|plaga pustulosa|bursting plague|corrosion|ataques rapidos|rapid attacks|afliccion veloz|swift affliction|brutalidad|brutality|peso|heft|lanzamiento rapido|rapid casting)\b/;

function displaySkillName(
  skill: GemSkill | null,
  fallback: string,
  lang: "es" | "en",
  enLocale?: EnGemLocaleLookup | null,
): string {
  if (!skill) return fallback;
  if (lang === "en") return lookupEnName(enLocale, skill.slug) ?? skill.slug.replace(/_/g, " ");
  return skill.name;
}

const UTILITY_DEBUFF_HINTS =
  /\b(vine arrow|flecha de enredaderas|entangle|enredar|temporal chains|cadenas temporales|snipers mark|marca del francotirador|freezing mark|marca helada|voltaic mark|marca voltaica|contagion|contagio|decoy|senuelo|smoke|humo|blink|parpadeo|leap slam|salto aplastante|shield charge|carga con escudo|armour breaker|rompearmaduras|raise shield|alzar escudo|barrage|aluvion)\b/;

const POISON_SKILL_HINTS =
  /\b(poison|venen|gas arrow|flecha de gas|gas grenade|granada de gas|toxic|toxic growth|crecimiento toxico|plague|plaga|acidic|acida)\b/;

const BOW_CROSSBOW_HINT = /\b(bow|arco|crossbow|ballesta|quiver|carcaj)\b/;

/**
 * Detecta nodos pequeños que forman bucles cerrados: se pueden devolver sin
 * desconectar ningún otro nodo del árbol. Nunca marca notables, piedras
 * angulares, engarces de joya, inicio de clase ni nodos de ascendencia.
 */
export function findRedundantTreeLoops(
  tree: PassiveTreeData | null,
  allocatedRefs: readonly string[],
  characterClass: string | null | undefined,
): RedundantTreeLoop[] {
  if (!tree || allocatedRefs.length < 4) return [];
  const graph = buildTreeGraph(treeForClass(tree, characterClass));
  const read = readAllocated(graph, allocatedRefs, characterClass);
  if (!read.start || read.allocated.size < 4) return [];

  const allocated = read.allocated;
  const start = read.start;
  const totalWithoutOne = allocated.size - 1;
  const loops: RedundantTreeLoop[] = [];

  for (const id of allocated) {
    if (id === start) continue;
    const node = graph.data.nodes[id];
    if (!node || node.kind !== "small" || graph.ascendancy.has(id)) continue;

    const neighbors = (graph.neighbours.get(id) ?? []).filter((next) => allocated.has(next));
    if (neighbors.length < 2) continue;

    // BFS desde el inicio saltando `id`: si visitamos todos los demás, sobra.
    const visited = new Set<string>([start]);
    const queue: string[] = [start];
    let cursor = 0;
    while (cursor < queue.length) {
      const current = queue[cursor++]!;
      for (const next of graph.neighbours.get(current) ?? []) {
        if (next === id || !allocated.has(next) || visited.has(next)) continue;
        visited.add(next);
        queue.push(next);
      }
    }
    if (visited.size === totalWithoutOne) {
      loops.push({
        id,
        nameEs: node.nameEs ?? node.nameEn,
        nameEn: node.nameEn,
      });
      if (loops.length >= 6) break;
    }
  }
  return loops;
}

/**
 * Clasifica las habilidades del personaje en principal, de apoyo/utilidad y
 * habilidades sueltas que no encajan o quedaron olvidadas a nivel muy bajo.
 */
export function classifyBuildSkills(
  profile: CharacterProfile,
  gems: GemData | null,
  lang: "es" | "en",
  enLocale?: EnGemLocaleLookup | null,
): BuildSkillClassification {
  const en = lang === "en";
  const charLevel = readCharacterLevel(profile).level ?? 0;
  const usesBowOrCrossbow = profile.items
    .filter(countsForAdvice)
    .some((item) => (item.slot === "weapon" || item.slot === "offhand") && BOW_CROSSBOW_HINT.test(fold(`${item.baseType ?? ""} ${item.name ?? ""}`)));

  interface ResolvedSkill {
    rawName: string;
    name: string;
    skill: GemSkill | null;
    level: number | null;
    supports: number;
    isAttack: boolean;
    isSpell: boolean;
    isPersistent: boolean;
    isCurse: boolean;
    isPoison: boolean;
    isUtility: boolean;
    isDamage: boolean;
    isElementalFireColdLightning: boolean;
    slugKey: string;
  }

  const bySlug = new Map<string, ResolvedSkill>();
  for (const setup of profile.skills) {
    const rawName = (setup.mainSkill || setup.label || "").trim();
    if (!rawName) continue;
    const skill = findGemInCatalog(gems, rawName, enLocale);
    const name = displaySkillName(skill, rawName, lang, enLocale);
    const slugKey = skill?.slug ?? fold(rawName);
    const foldedAll = fold(`${rawName} ${skill?.name ?? ""} ${skill?.slug ?? ""} ${skill?.description ?? ""}`);
    const tags = skill?.tags ?? [];
    const isPersistent = tags.includes("Persistente");
    const isCurse = tags.includes("Maldición");
    const isAttack = tags.includes("Ataque");
    const isSpell = tags.includes("Hechizo");
    const isPoison = POISON_SKILL_HINTS.test(foldedAll) || setup.supports.some((s) => POISON_SKILL_HINTS.test(fold(s.name)));
    const isUtility =
      isPersistent ||
      isCurse ||
      tags.includes("Desplazamiento") ||
      tags.includes("Grito") ||
      tags.includes("Marca") ||
      (UTILITY_DEBUFF_HINTS.test(fold(`${rawName} ${skill?.slug ?? ""}`)) && !isSpell);
    const isDamage = !isPersistent && !isCurse && (isAttack || isSpell || /\bdaño\b|\binflig/.test(foldedAll));
    const isElementalFireColdLightning =
      !isPoison &&
      (tags.includes("Hielo") || tags.includes("Rayo") || (tags.includes("Fuego") && !/gas|nube|cloud|plaga|venen|poison/.test(foldedAll)));

    const candidate: ResolvedSkill = {
      rawName,
      name,
      skill,
      level: typeof setup.level === "number" && setup.level > 0 ? setup.level : null,
      supports: setup.supports.length,
      isAttack,
      isSpell,
      isPersistent,
      isCurse,
      isPoison,
      isUtility,
      isDamage,
      isElementalFireColdLightning,
      slugKey,
    };
    const prev = bySlug.get(slugKey);
    if (!prev || candidate.supports > prev.supports) {
      bySlug.set(slugKey, { ...candidate, level: candidate.level ?? prev?.level ?? null });
    }
  }

  const all = [...bySlug.values()];
  if (all.length === 0) {
    return { mainSkill: null, coherentDamage: [], supporting: [], stray: [] };
  }

  const damagePool = all.filter((entry) => entry.isDamage && !entry.isPersistent && !entry.isCurse);
  const scoredMain = [...damagePool].sort((a, b) => {
    const utilPenaltyA = UTILITY_DEBUFF_HINTS.test(fold(`${a.rawName} ${a.skill?.slug ?? ""}`)) && a.isPoison ? 0.5 : 0;
    const utilPenaltyB = UTILITY_DEBUFF_HINTS.test(fold(`${b.rawName} ${b.skill?.slug ?? ""}`)) && b.isPoison ? 0.5 : 0;
    const poisonScoreA = a.isPoison ? 2 : 0;
    const poisonScoreB = b.isPoison ? 2 : 0;
    const levelA = a.level ?? 0;
    const levelB = b.level ?? 0;
    const mainA = a.supports * 3 + poisonScoreA + levelA * 0.2 - utilPenaltyA;
    const mainB = b.supports * 3 + poisonScoreB + levelB * 0.2 - utilPenaltyB;
    return mainB - mainA;
  });

  const main = scoredMain[0] ?? null;
  const archetypeIsPoison = main ? main.isPoison : all.some((s) => s.isPoison);
  const archetypeIsAttack = main ? main.isAttack : usesBowOrCrossbow;
  const archetypeIsSpell = main ? main.isSpell && !main.isAttack : false;

  const coherentDamage: ClassifiedSkill[] = [];
  const supporting: ClassifiedSkill[] = [];
  const stray: ClassifiedSkill[] = [];

  for (const entry of all) {
    if (main && entry.slugKey === main.slugKey) continue;

    // Auras, heraldos, maldiciones, gritos, marcas y apoyo (p. ej. Flecha de enredaderas) nunca sobran.
    if (entry.isPersistent || entry.isCurse || entry.skill?.tags.includes("Desplazamiento") || entry.skill?.tags.includes("Grito") || entry.skill?.tags.includes("Marca")) {
      supporting.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: entry.isPersistent
          ? en ? "Aura / persistent buff." : "Aura o beneficio persistente."
          : entry.isCurse
            ? en ? "Curse / debuff." : "Maldición de apoyo."
            : en ? "Utility / movement." : "Utilidad o movimiento.",
      });
      continue;
    }

    // Flecha de enredaderas / Enredar ralentiza a los enemigos para activar bonos de veneno/ralentizado.
    if (/\b(vine arrow|flecha de enredaderas|entangle|enredar)\b/.test(fold(`${entry.rawName} ${entry.skill?.slug ?? ""}`))) {
      supporting.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en
          ? "Applies slow/hinder debuff that fuels your main damage."
          : "Aplica ralentización para activar tus bonos de daño.",
      });
      continue;
    }

    // 1. Gema de daño olvidada a nivel muy bajo (p. ej. Contagio nv 1 a nivel 41+).
    const abandonedLowLevel = entry.isDamage && entry.level !== null && entry.level <= 2 && charLevel >= 25;
    // 2. Hechizo de daño suelto en una build de ataques con arco/ballesta (salvo que tenga tantas asistencias como la principal).
    const straySpellOnAttack =
      entry.isDamage &&
      archetypeIsAttack &&
      usesBowOrCrossbow &&
      entry.isSpell &&
      !entry.isAttack &&
      entry.supports <= (main?.supports ?? 0);
    // 3. Ataque suelto en una build pura de hechizos.
    const strayAttackOnSpell =
      entry.isDamage &&
      archetypeIsSpell &&
      entry.isAttack &&
      !entry.isSpell &&
      entry.supports === 0;
    // 4. Habilidad elemental de otro estilo sin veneno ni asistencias fuertes en una build de veneno.
    const strayElementOnPoison =
      entry.isDamage &&
      archetypeIsPoison &&
      !entry.isPoison &&
      entry.isElementalFireColdLightning &&
      entry.supports < (main?.supports ?? 1);

    if (abandonedLowLevel) {
      stray.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en
          ? `Abandoned at level ${entry.level} (character level ${charLevel}): don't spend uncut gems levelling it.`
          : `Se quedó olvidada a nivel ${entry.level} (eres nivel ${charLevel}): no gastes gemas en subirla.`,
      });
      continue;
    }
    if (straySpellOnAttack) {
      stray.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en
          ? "It's a spell in a bow/crossbow attack build: your weapon and attack passives don't scale it."
          : "Es un hechizo en una build de ataques con arco o ballesta: tu arma y tus pasivas no le escalan.",
      });
      continue;
    }
    if (strayAttackOnSpell) {
      stray.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en
          ? "Unlinked attack in a spell build: consider freeing the socket."
          : "Ataque sin asistencias en una build de hechizos: puedes quitarlo.",
      });
      continue;
    }
    if (strayElementOnPoison) {
      stray.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en
          ? "Different damage style than your main poison setup: focus your supports and gem levels on your core skill instead."
          : "Es de otro estilo distinto al veneno de tu build: centra gemas y asistencias en tu habilidad principal.",
      });
      continue;
    }

    if (entry.isDamage) {
      coherentDamage.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en ? "Matches your build style." : "Encaja con el estilo de tu build.",
      });
    } else {
      supporting.push({
        name: entry.name,
        level: entry.level,
        supports: entry.supports,
        reason: en ? "Support / utility skill." : "Habilidad de apoyo o utilidad.",
      });
    }
  }

  return {
    mainSkill: main
      ? {
          name: main.name,
          level: main.level,
          supports: main.supports,
          reason: en ? "Your core damage skill." : "Tu habilidad principal de daño.",
        }
      : null,
    coherentDamage,
    supporting,
    stray,
  };
}

/**
 * Construye la foto completa de la build combinando habilidades, árbol,
 * resistencias, arma y los datos reales en vivo de PoB2 (si ya corrieron).
 */
export function analyzeBuildSnapshot(params: {
  profile: CharacterProfile;
  gems?: GemData | null;
  tree?: PassiveTreeData | null;
  pobSnapshot?: LivePobSnapshot | null;
  lang: "es" | "en";
  enLocale?: EnGemLocaleLookup | null;
}): BuildSnapshot {
  const { profile, gems = null, tree = null, pobSnapshot = null, lang, enLocale = null } = params;
  const en = lang === "en";
  const charLevel = readCharacterLevel(profile).level;
  const skills = classifyBuildSkills(profile, gems, lang, enLocale);
  const redundantLoops = findRedundantTreeLoops(
    tree,
    profile.passives.allocated.map((node) => node.ref),
    profile.characterClass,
  );
  const worstResist = worstElementalResistGap(profile.resistances, charLevel);

  // Arma principal frente al nivel del personaje.
  const weapon = profile.items.filter(countsForAdvice).find((item) => item.slot === "weapon") ?? null;
  const weaponLevel = weapon && typeof weapon.itemLevel === "number" && weapon.itemLevel > 0 ? weapon.itemLevel : null;
  const weaponGap =
    charLevel !== null && weaponLevel !== null && charLevel - weaponLevel >= 12
      ? {
          level: charLevel,
          weaponLevel,
          behind: charLevel - weaponLevel,
          name: weapon?.name || weapon?.baseType || (en ? "Weapon" : "Arma"),
        }
      : null;

  // Solo comprobar gemas coherentes (nunca las sueltas como Contagio nv 1).
  const maxGem = charLevel !== null ? maxGemLevelFor(charLevel) : null;
  const mainGemsBehind: Array<{ name: string; current: number; max: number }> = [];
  if (maxGem !== null) {
    const coreList = [skills.mainSkill, ...skills.coherentDamage].filter((item): item is ClassifiedSkill => item !== null);
    for (const item of coreList) {
      if (item.level !== null && item.level < maxGem) {
        mainGemsBehind.push({ name: item.name, current: item.level, max: maxGem });
      }
    }
  }

  const priorities: BuildPriority[] = [];

  // 1. Urgencia defensiva: resistencia elemental crítica (negativa o muy por debajo del tramo).
  if (worstResist && (worstResist.negative || worstResist.value < worstResist.floor - 15)) {
    const elem = (en ? RESISTANCE_LABELS_EN : RESISTANCE_LABELS)[worstResist.worst];
    priorities.push({
      id: "resist",
      title: en
        ? `Fix your ${elem} resistance (${worstResist.value}%)`
        : `Sube tu resistencia al ${elem} (${worstResist.value} %)`,
      detail: en
        ? `Your lowest elemental resistance is below the ${worstResist.floor}% mark for your stage: prioritize a ring, boots or belt with it.`
        : `Es tu resistencia más baja para tu fase (objetivo ${worstResist.floor} %): prioriza un anillo, botas o cinturón con ella.`,
      badge: en ? `${worstResist.value}% ${elem}` : `${worstResist.value} % ${elem}`,
      target: "mentor",
    });
  }

  // 2. Mayor subida medida por PoB2 en gemas de asistencia (si está disponible y >= +5 %).
  if (pobSnapshot?.bestSupport && pobSnapshot.bestSupport.dpsGainPct >= 5) {
    const gain = formatPct(pobSnapshot.bestSupport.dpsGainPct, lang);
    priorities.push({
      id: "support",
      title: en
        ? `Socket ${pobSnapshot.bestSupport.name} on ${pobSnapshot.bestSupport.skill}`
        : `Pon ${pobSnapshot.bestSupport.name} en ${pobSnapshot.bestSupport.skill}`,
      detail: en
        ? `Measured directly with your real character in PoB2: ${gain} DPS.`
        : `Medido con tu personaje real en PoB2: ${gain} de daño.`,
      badge: en ? `PoB2 ${gain}` : `PoB2 ${gain}`,
      target: "gems",
    });
  } else if (mainGemsBehind.length > 0) {
    const first = mainGemsBehind[0]!;
    const others = mainGemsBehind.length - 1;
    priorities.push({
      id: "gems",
      title: en
        ? `Level ${first.name} from ${first.current} to ${first.max}${others > 0 ? ` (+${others} more core skill${others === 1 ? "" : "s"})` : ""}`
        : `Sube ${first.name} de nivel ${first.current} a ${first.max}${others > 0 ? ` (+${others} más de tu build)` : ""}`,
      detail: en
        ? `Only your core skills count here${skills.stray.length > 0 ? ` (ignoring ${skills.stray.map((s) => s.name).join(", ")})` : ""}.`
        : `Solo cuento tus habilidades principales${skills.stray.length > 0 ? ` (ignoro ${skills.stray.map((s) => s.name).join(", ")})` : ""}.`,
      badge: `Nv ${first.current} → ${first.max}`,
      target: "gems",
    });
  }

  // 3. Arma muy retrasada o mejor notable de PoB2 o limpieza de bucles/habilidades sueltas.
  if (priorities.length < 3 && weaponGap) {
    priorities.push({
      id: "weapon",
      title: en
        ? `Upgrade your weapon (${weaponGap.behind} levels behind)`
        : `Renueva tu arma (va ${weaponGap.behind} niveles por detrás)`,
      detail: en
        ? `${weaponGap.name} is item level ${weaponGap.weaponLevel} on a level ${weaponGap.level} character.`
        : `${weaponGap.name} es nivel ${weaponGap.weaponLevel} en un personaje de nivel ${weaponGap.level}.`,
      badge: en ? `-${weaponGap.behind} lv` : `-${weaponGap.behind} nv`,
      target: "mentor",
    });
  }

  if (priorities.length < 3 && pobSnapshot?.bestPassive) {
    const p = pobSnapshot.bestPassive;
    const gainText =
      p.dpsGainPct !== null && p.dpsGainPct > 0
        ? `PoB2 ${formatPct(p.dpsGainPct, lang)}`
        : p.ehpGainPct !== null && p.ehpGainPct > 0
          ? en ? `PoB2 ${formatPct(p.ehpGainPct, lang)} EHP` : `PoB2 ${formatPct(p.ehpGainPct, lang)} aguante`
          : null;
    priorities.push({
      id: "passive",
      title: en
        ? `Next best notable: ${p.name} (${p.points} pt${p.points === 1 ? "" : "s"})`
        : `Próximo notable: ${p.name} (${p.points} punto${p.points === 1 ? "" : "s"})`,
      detail: en
        ? "Calculated against your current passive tree and equipped gear."
        : "Calculado sobre tu árbol actual y tu equipo.",
      badge: gainText,
      target: "tree",
    });
  }

  if (priorities.length < 3 && (redundantLoops.length > 0 || skills.stray.length > 0)) {
    const parts: string[] = [];
    if (redundantLoops.length > 0) {
      parts.push(
        en
          ? `refund ${redundantLoops.length} loop point${redundantLoops.length === 1 ? "" : "s"}`
          : `recuperar ${redundantLoops.length} punto${redundantLoops.length === 1 ? "" : "s"} en bucle`,
      );
    }
    if (skills.stray.length > 0) {
      parts.push(
        en
          ? `drop/stop levelling ${skills.stray.length} off-build skill${skills.stray.length === 1 ? "" : "s"}`
          : `dejar de subir ${skills.stray.length} habilidad${skills.stray.length === 1 ? "" : "es"} que no encaja${skills.stray.length === 1 ? "" : "n"}`,
      );
    }
    priorities.push({
      id: "cleanup",
      title: en ? `Clean up your build: ${parts.join(" & ")}` : `Limpia tu build: ${parts.join(" y ")}`,
      detail: en
        ? "Open the details below to see the exact names."
        : "Abre los desplegables de abajo para ver los nombres exactos.",
      badge: redundantLoops.length > 0 ? `${redundantLoops.length} pt${redundantLoops.length === 1 ? "" : "s"}` : null,
      target: "tree",
    });
  }

  const synergies = analyzeBuildSynergies({ profile, skills, tree, lang });

  const equippedMainSupports: SnapshotEquippedSupport[] = [];
  const candidateSupports: SnapshotSupportCandidate[] = [];
  if (skills.mainSkill) {
    const mainFold = fold(skills.mainSkill.name);
    const mainGemSkill = findGemInCatalog(gems, skills.mainSkill.name, enLocale);
    const mainSetup =
      profile.skills.find((setup) => {
        const raw = (setup.mainSkill || setup.label || "").trim();
        if (!raw) return false;
        if (fold(raw) === mainFold) return true;
        if (!mainGemSkill) return false;
        const resolved = findGemInCatalog(gems, raw, enLocale);
        return resolved?.slug === mainGemSkill.slug;
      }) ?? null;

    if (mainSetup) {
      for (const sup of mainSetup.supports) {
        const resolved = findSupportInCatalog(gems, sup.name, enLocale);
        const nameEn = resolved ? (lookupEnName(enLocale, resolved.slug) ?? resolved.slug.replace(/_/g, " ")) : null;
        const shown = resolved ? (en ? (nameEn ?? resolved.name) : resolved.name) : sup.name;
        equippedMainSupports.push({ name: shown, nameEn });
      }
    }

    if (gems && mainGemSkill) {
      const ranked = supportCandidates(gems, {
        skill: mainGemSkill,
        maxGrade: maxSupportGradeFor(charLevel),
        attributes: ["Fue", "Des", "Int"],
        socketed: mainSetup ? mainSetup.supports.map((s) => s.name) : [],
        ailmentAlternatives: true,
      });
      const picked: GemSupport[] = [];
      const seen = new Set<string>();
      const pushSupport = (support: GemSupport) => {
        if (seen.has(support.slug) || picked.length >= 12) return;
        seen.add(support.slug);
        picked.push(support);
      };
      // Incluir primero las candidatas de impacto clave si están en el top 24, luego rellenar por orden.
      for (const entry of ranked.slice(0, 24)) {
        const nameEn = lookupEnName(enLocale, entry.support.slug) ?? entry.support.slug.replace(/_/g, " ");
        if (PRIORITY_SUPPORT_HINT.test(fold(`${entry.support.name} ${nameEn}`))) {
          pushSupport(entry.support);
        }
      }
      for (const entry of ranked) {
        pushSupport(entry.support);
        if (picked.length >= 12) break;
      }
      for (const support of picked) {
        const nameEn = lookupEnName(enLocale, support.slug) ?? support.slug.replace(/_/g, " ");
        candidateSupports.push({
          name: en ? nameEn : support.name,
          nameEn,
          grade: support.grade ?? 1,
          attribute: support.attribute ?? null,
          benefit: supportMainBenefit(support),
        });
      }
    }
  }

  return {
    skills,
    redundantLoops,
    worstResist,
    weaponGap,
    mainGemsBehind,
    pobDps: pobSnapshot?.dps ?? null,
    pobBestPassive: pobSnapshot?.bestPassive ?? null,
    pobBestSupport: pobSnapshot?.bestSupport ?? null,
    priorities: priorities.slice(0, 3),
    synergies,
    supportCandidates: candidateSupports,
    equippedMainSupports,
  };
}

export const BuildSnapshotRequestSchema = z.strictObject({
  profile: CharacterProfileSchema,
  pobSnapshot: PobContextSnapshotSchema.nullable().optional(),
  lang: z.enum(["es", "en"]).optional(),
});
export type BuildSnapshotRequest = z.infer<typeof BuildSnapshotRequestSchema>;

const ClassifiedSkillSchema = z.object({
  name: z.string(),
  level: z.number().nullable(),
  supports: z.number(),
  reason: z.string(),
});

const RedundantTreeLoopSchema = z.object({
  id: z.string(),
  nameEs: z.string(),
  nameEn: z.string(),
});

const ElementalResistKindSchema = z.enum(["fire", "cold", "lightning"]);

const BuildPrioritySchema = z.object({
  id: z.enum(["resist", "support", "gems", "weapon", "passive", "cleanup"]),
  title: z.string(),
  detail: z.string(),
  badge: z.string().nullable(),
  target: z.enum(["tree", "gems", "mentor", "gear"]),
});

const BuildSynergyTipSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  detail: z.string(),
  kind: z.enum(["mechanic", "combo", "gear", "tree"]),
  status: z.enum(["missing", "warning"]),
});

const BuildSynergyReportSchema = z.object({
  archetype: z.enum([
    "poison_bow",
    "poison",
    "bleed",
    "chaos_dot",
    "elemental_attack",
    "elemental_spell",
    "minions",
    "physical_melee",
    "general",
  ]),
  archetypeLabel: z.string(),
  tips: z.array(BuildSynergyTipSchema),
});

const SnapshotSupportCandidateSchema = z.object({
  name: z.string(),
  nameEn: z.string().nullable(),
  grade: z.number(),
  attribute: z.string().nullable(),
  benefit: z.string(),
});

const SnapshotEquippedSupportSchema = z.object({
  name: z.string(),
  nameEn: z.string().nullable(),
});

export const BuildSnapshotResponseSchema = z.object({
  skills: z.object({
    mainSkill: ClassifiedSkillSchema.nullable(),
    coherentDamage: z.array(ClassifiedSkillSchema),
    supporting: z.array(ClassifiedSkillSchema),
    stray: z.array(ClassifiedSkillSchema),
  }),
  redundantLoops: z.array(RedundantTreeLoopSchema),
  worstResist: z
    .object({
      worst: ElementalResistKindSchema,
      value: z.number(),
      floor: z.number(),
      deficit: z.number(),
      negative: z.boolean(),
      deficits: z.object({
        fire: z.number().optional(),
        cold: z.number().optional(),
        lightning: z.number().optional(),
      }),
    })
    .nullable(),
  weaponGap: z
    .object({
      level: z.number(),
      weaponLevel: z.number(),
      behind: z.number(),
      name: z.string(),
    })
    .nullable(),
  mainGemsBehind: z.array(
    z.object({
      name: z.string(),
      current: z.number(),
      max: z.number(),
    }),
  ),
  pobDps: z.number().nullable(),
  pobBestPassive: z
    .object({
      name: z.string(),
      points: z.number(),
      dpsGainPct: z.number().nullable(),
      ehpGainPct: z.number().nullable(),
    })
    .nullable(),
  pobBestSupport: z
    .object({
      skill: z.string(),
      name: z.string(),
      dpsGainPct: z.number(),
    })
    .nullable(),
  priorities: z.array(BuildPrioritySchema),
  synergies: BuildSynergyReportSchema,
  supportCandidates: z.array(SnapshotSupportCandidateSchema),
  equippedMainSupports: z.array(SnapshotEquippedSupportSchema),
});
