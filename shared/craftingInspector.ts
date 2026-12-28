/**
 * Motor puro y determinista del inspector de objetos y simulador de monedas
 * de crafteo (ES / EN), compartido entre la web y el overlay de escritorio.
 *
 * Sin IA, sin DOM y sin dependencias de Node: opera sobre el catálogo extraído
 * de los archivos oficiales del juego (`CraftingInspectorCatalog`) y el objeto
 * leído con `parseItemText`.
 */
import { calculateVisibleWeaponPerformance, type VisibleWeaponPerformance } from "./craftingWeaponPerformance.js";
import type {
  AbyssLordKind,
  CraftAffixKind,
  CraftingInspectorCatalog,
  InspectorBasicCurrency,
  InspectorBoneEntry,
  InspectorClassInfo,
  InspectorCurrencyTierVariant,
  InspectorEssenceEntry,
  InspectorEssenceOutcome,
  InspectorModGroup,
  InspectorModTier,
  InspectorOmenEntry,
} from "./craftingInspectorCatalog.js";
import type { Item, Modifier } from "./domain.js";
import { parseItemText } from "./itemTextParser.js";
import { itemTemplate, normaliseGameLine } from "./itemTranslation.js";

export type InspectorLang = "es" | "en";

export type InspectorToolSelection =
  | { kind: "none" }
  | { kind: "currency"; id: InspectorBasicCurrency["id"]; variant: "base" | "greater" | "perfect" }
  | { kind: "essence"; id: string }
  | { kind: "bone"; id: string };

export interface InspectorCraftSelection {
  tool: InspectorToolSelection;
  omenIds: string[];
  search?: string;
}

export interface InspectorWeaponSummary extends VisibleWeaponPerformance {
  quality: number;
  isMartialWeapon: boolean;
  canImproveQualityTo20: boolean;
  physicalDpsAt20Quality: number;
  totalDpsAt20Quality: number;
}

export interface InspectedTierOption {
  tier: number;
  ilvl: number;
  text: string;
  name: string;
  weight: number;
  /** Probabilidad de este tramo concreto dentro de la tirada actual (`null` si los pesos no son públicos, como en profanación). */
  chancePercent: number | null;
  eligibleAtIlvl: boolean;
}

export interface InspectedCurrentAffix {
  id: string;
  affix: CraftAffixKind | "unknown";
  text: string;
  name: string | null;
  /** Grado en PoE2 1.0 (`1` = mejor). `null` si la línea no pudo emparejarse y llegó sin cabecera avanzada. */
  tier: number | null;
  totalTiers: number | null;
  /** Nivel requerido del tramo (`Mods.Level`), usado también por `Augurio de tallado` (`Whittling`). */
  requiredIlvl: number | null;
  rangeText: string | null;
  tags: string[];
  families: string[];
  fractured: boolean;
  desecrated: boolean;
  crafted: boolean;
  mutated: boolean;
  /** Marcado en rojo cuando la moneda activa puede eliminar o sobrescribir esta línea. */
  atRiskOfRemoval: boolean;
  /** Probabilidad `0..100` de que sea eliminada/fracturada si es determinista (`1/N` o `100 %` con Tallado). */
  targetActionPercent: number | null;
  allTiers: InspectedTierOption[];
}

export interface InspectedCandidateMod {
  id: string;
  affix: CraftAffixKind;
  isAbyssal: boolean;
  abyssLord: AbyssLordKind | null;
  /** Texto del mejor tramo que puede salir al nivel actual de la pieza. */
  bestText: string;
  bestTier: number;
  worstTier: number;
  totalTiersInFamily: number;
  bestIlvl: number;
  totalWeight: number;
  /** Probabilidad real `%` según pesos del juego; `null` en Pozo de las Almas o efectos garantizados sin peso. */
  chancePercent: number | null;
  guaranteed: boolean;
  tags: string[];
  eligibleTiers: InspectedTierOption[];
  allTiers: InspectedTierOption[];
}

export type SpecialLineKind = "implicit" | "enchant" | "rune" | "skill";

export interface InspectedSpecialLine {
  kind: SpecialLineKind;
  text: string;
}

export interface InspectedItemReport {
  recognized: boolean;
  item: Item;
  warnings: string[];
  classInfo: InspectorClassInfo | null;
  resolvedBaseName: string;
  tagGroupIndex: number | null;
  itemLevel: number | null;
  effectiveItemLevel: number;
  itemLevelAssumed: boolean;
  weapon: InspectorWeaponSummary | null;
  maxPrefixes: number;
  maxSuffixes: number;
  prefixCount: number;
  suffixCount: number;
  unclassifiedCount: number;
  freePrefixes: number;
  freeSuffixes: number;
  prefixes: InspectedCurrentAffix[];
  suffixes: InspectedCurrentAffix[];
  unclassified: InspectedCurrentAffix[];
  implicitsAndRunes: string[];
  specialLines: InspectedSpecialLine[];
  uniqueModifiers: string[];
  /** Estado de la herramienta/moneda seleccionada sobre esta pieza. */
  craftStatus: "idle" | "compatible" | "blocked";
  craftStatusReason: string | null;
  /** `true` cuando aplicar la moneda elimina, reemplaza o corrompe modificadores actuales (alerta roja). */
  isDestructive: boolean;
  destructiveReason: string | null;
  activeToolLabel: string | null;
  activeCurrencyMarketNames: string[];
  activeCurrencyDisplayNames: Record<string, string>;
  candidatePrefixes: InspectedCandidateMod[];
  candidateSuffixes: InspectedCandidateMod[];
  /** Resultados garantizados que pueden ser prefijo o sufijo indistintamente (ej. Esencia del abismo). */
  guaranteedEither: InspectedCandidateMod[];
  totalEligiblePrefixWeight: number;
  totalEligibleSuffixWeight: number;
  /** `false` cuando los pesos no están publicados (Pozo de las Almas / huesos abisales). */
  chancesKnown: boolean;
  chancesNote: string | null;
}

const HOMOGENISING_TAGS = new Set([
  "fire", "cold", "lightning", "chaos", "physical", "elemental",
  "attack", "caster", "minion", "life", "mana", "defences",
  "armour", "evasion", "energy_shield", "runic_ward",
  "speed", "critical", "attribute", "strength", "dexterity", "intelligence",
  "resistance", "ailment", "poison", "bleed", "damage", "melee",
  "curse", "aura", "gem", "skill", "block", "flask", "charm", "resource",
  "elemental_damage", "physical_damage", "caster_damage", "chaos_damage",
  "elemental_resistance", "fire_resistance", "cold_resistance", "lightning_resistance", "chaos_resistance",
  "minion_damage", "minion_speed", "minion_resistance", "caster_speed", "caster_critical",
]);

const HEADER_TAG_TO_CANONICAL: Record<string, string> = {
  damage: "damage",
  "daño": "damage",
  attack: "attack",
  ataque: "attack",
  caster: "caster",
  "lanzador de hechizos": "caster",
  hechizo: "caster",
  fire: "fire",
  fuego: "fire",
  cold: "cold",
  hielo: "cold",
  "frío": "cold",
  lightning: "lightning",
  rayo: "lightning",
  chaos: "chaos",
  caos: "chaos",
  physical: "physical",
  "físico": "physical",
  fisico: "physical",
  elemental: "elemental",
  life: "life",
  vida: "life",
  mana: "mana",
  "maná": "mana",
  defences: "defences",
  defence: "defences",
  defensas: "defences",
  defensa: "defences",
  armour: "armour",
  armadura: "armour",
  evasion: "evasion",
  "evasión": "evasion",
  "energy shield": "energy_shield",
  "escudo de energía": "energy_shield",
  speed: "speed",
  velocidad: "speed",
  critical: "critical",
  "crítico": "critical",
  critico: "critical",
  attribute: "attribute",
  atributo: "attribute",
  atributos: "attribute",
  resistance: "resistance",
  resistencia: "resistance",
  resistencias: "resistance",
  minion: "minion",
  esbirro: "minion",
  esbirros: "minion",
  ailment: "ailment",
  dolencia: "dolencia",
  poison: "poison",
  veneno: "poison",
  bleed: "bleed",
  sangrado: "bleed",
  curse: "curse",
  "maldición": "curse",
  aura: "aura",
  gem: "gem",
  gema: "gem",
  melee: "melee",
  "cuerpo a cuerpo": "melee",
};

const COMPOUND_TAG_DECOMPOSITION: Record<string, readonly string[]> = {
  fire_resistance: ["fire", "elemental", "resistance"],
  cold_resistance: ["cold", "elemental", "resistance"],
  lightning_resistance: ["lightning", "elemental", "resistance"],
  elemental_resistance: ["elemental", "resistance"],
  chaos_resistance: ["chaos", "resistance"],
  elemental_damage: ["elemental", "damage"],
  physical_damage: ["physical", "damage"],
  chaos_damage: ["chaos", "damage"],
  caster_damage: ["caster", "damage"],
  caster_speed: ["caster", "speed"],
  caster_critical: ["caster", "critical"],
  minion_damage: ["minion", "damage"],
  minion_speed: ["minion", "speed"],
  minion_resistance: ["minion", "resistance"],
  strength: ["attribute"],
  dexterity: ["attribute"],
  intelligence: ["attribute"],
  armour: ["defences"],
  evasion: ["defences"],
  energy_shield: ["defences"],
  runic_ward: ["defences"],
};

function expandSemanticTags(rawTags: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const raw of rawTags) {
    const lower = raw.trim().toLowerCase();
    const mapped = HEADER_TAG_TO_CANONICAL[lower] ?? lower;
    if (HOMOGENISING_TAGS.has(mapped)) out.add(mapped);
    const parts = COMPOUND_TAG_DECOMPOSITION[mapped];
    if (parts) {
      for (const p of parts) out.add(p);
    }
  }
  return out;
}

function round1(v: number): number {
  return Math.round((v + Number.EPSILON) * 10) / 10;
}

function round2(v: number): number {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

function stripDiacritics(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

interface CatalogIndexes {
  basesSortedByLength: Array<[string, string, number]>;
  modsByKeyEn: Map<string, InspectorModGroup[]>;
  modsByKeyEs: Map<string, InspectorModGroup[]>;
  marketDisplayNames: Map<string, { en: string; es: string }>;
}

const INDEX_CACHE = new WeakMap<CraftingInspectorCatalog, CatalogIndexes>();

function getCatalogIndexes(catalog: CraftingInspectorCatalog): CatalogIndexes {
  const hit = INDEX_CACHE.get(catalog);
  if (hit) return hit;

  const basesSortedByLength = Object.entries(catalog.bases)
    .map(([name, [classId, groupIdx]]): [string, string, number] => [name, classId, groupIdx])
    .sort((a, b) => b[0].length - a[0].length);

  const modsByKeyEn = new Map<string, InspectorModGroup[]>();
  const modsByKeyEs = new Map<string, InspectorModGroup[]>();
  for (const group of catalog.mods) {
    const listEn = modsByKeyEn.get(group.keyEn) ?? [];
    listEn.push(group);
    modsByKeyEn.set(group.keyEn, listEn);

    const listEs = modsByKeyEs.get(group.keyEs) ?? [];
    listEs.push(group);
    modsByKeyEs.set(group.keyEs, listEs);
  }

  const marketDisplayNames = new Map<string, { en: string; es: string }>();
  for (const cur of catalog.currencies) {
    marketDisplayNames.set(cur.en, { en: cur.en, es: cur.es });
    for (const v of cur.variants) {
      marketDisplayNames.set(v.en, { en: v.en, es: v.es });
    }
  }
  for (const ess of catalog.essences) {
    marketDisplayNames.set(ess.en, { en: ess.en, es: ess.es });
  }
  for (const bone of catalog.bones) {
    marketDisplayNames.set(bone.en, { en: bone.en, es: bone.es });
  }
  for (const omen of catalog.omens) {
    marketDisplayNames.set(omen.en, { en: omen.en, es: omen.es });
  }

  const built: CatalogIndexes = { basesSortedByLength, modsByKeyEn, modsByKeyEs, marketDisplayNames };
  INDEX_CACHE.set(catalog, built);
  return built;
}

function containsWholePhrase(haystack: string, needle: string): boolean {
  const idx = haystack.indexOf(needle);
  if (idx < 0) return false;
  const before = idx === 0 ? " " : haystack[idx - 1]!;
  const after = idx + needle.length >= haystack.length ? " " : haystack[idx + needle.length]!;
  return !/[a-záéíóúüñ0-9]/i.test(before) && !/[a-záéíóúüñ0-9]/i.test(after);
}

/** Resuelve clase oficial (`ItemClasses.Id`), nombre de base limpio y grupo de etiquetas (`tagGroupIndex`). */
export function resolveInspectedBase(
  item: Item,
  catalog: CraftingInspectorCatalog,
): { classInfo: InspectorClassInfo | null; baseName: string; tagGroupIndex: number | null } {
  const indexes = getCatalogIndexes(catalog);
  const baseLower = item.baseType.trim().toLowerCase();
  const nameLower = item.name.trim().toLowerCase();
  const directBase = catalog.bases[baseLower];
  if (directBase) {
    const classInfo = catalog.classes[directBase[0]] ?? null;
    return { classInfo, baseName: item.baseType.trim(), tagGroupIndex: directBase[1] };
  }

  const classIdFromHeader = item.itemClass
    ? catalog.classLabels[item.itemClass.trim().toLowerCase()] ?? null
    : null;

  // Objetos mágicos («Arco tribal vibrante de ira» / «Humming Tribal Bow of Ire»):
  // buscar la base más larga contenida como palabras completas.
  const searchText = `${baseLower} ${nameLower}`;
  for (const [candidateBase, candidateClass, groupIdx] of indexes.basesSortedByLength) {
    if (classIdFromHeader && candidateClass !== classIdFromHeader) continue;
    if (containsWholePhrase(searchText, candidateBase)) {
      const classInfo = catalog.classes[candidateClass] ?? null;
      return { classInfo, baseName: candidateBase, tagGroupIndex: groupIdx };
    }
  }

  if (classIdFromHeader && catalog.classes[classIdFromHeader]) {
    const info = catalog.classes[classIdFromHeader]!;
    return { classInfo: info, baseName: item.baseType || info.es, tagGroupIndex: info.defaultTagGroup };
  }

  // Último respaldo por `item.slot` cuando una pieza de práctica o manual no trae `itemClass`.
  const slotFallback: Partial<Record<Item["slot"], string>> = {
    helmet: "Helmet",
    body: "Body Armour",
    gloves: "Gloves",
    boots: "Boots",
    belt: "Belt",
    amulet: "Amulet",
    ring1: "Ring",
    ring2: "Ring",
    flask: "LifeFlask",
    charm: "UtilityFlask",
  };
  const fallbackId = slotFallback[item.slot];
  if (fallbackId && catalog.classes[fallbackId]) {
    const info = catalog.classes[fallbackId]!;
    return { classInfo: info, baseName: item.baseType || info.es, tagGroupIndex: info.defaultTagGroup };
  }

  return { classInfo: null, baseName: item.baseType, tagGroupIndex: null };
}

export function computeInspectorWeaponSummary(
  item: Item,
  classInfo: InspectorClassInfo | null,
): InspectorWeaponSummary | null {
  const perf = calculateVisibleWeaponPerformance(item);
  if (!perf) return null;
  const quality = item.quality ?? 0;
  const isMartial = classInfo?.isMartialWeapon ?? Boolean(item.weaponStats?.physical);
  const locked = Boolean(
    item.craftingState?.corrupted ||
      item.craftingState?.mirrored ||
      item.craftingState?.sanctified ||
      item.craftingState?.unmodifiable,
  );
  const canImprove = isMartial && perf.physicalDps > 0 && quality < 20 && !locked;
  // En PoE2 las armas marciales ganan un 1 % MÁS de daño físico por punto de calidad (`gameTexts.json`).
  const physAt20 = canImprove
    ? round1((perf.physicalDps * 1.2) / (1 + quality / 100))
    : perf.physicalDps;
  const totalAt20 = canImprove
    ? round1(physAt20 + perf.elementalDps + perf.chaosDps)
    : perf.totalDps;

  return {
    ...perf,
    quality,
    isMartialWeapon: isMartial,
    canImproveQualityTo20: canImprove,
    physicalDpsAt20Quality: physAt20,
    totalDpsAt20Quality: totalAt20,
  };
}

function lineKeyAndNumbers(rawText: string): { key: string; numbers: number[] } {
  const subLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const keys: string[] = [];
  const numbers: number[] = [];

  for (const sub of subLines) {
    const cleaned = normaliseGameLine(sub);
    const tpl = itemTemplate(cleaned);
    keys.push(tpl?.key ?? cleaned.toLowerCase());
    const normalizedRanges = cleaned.replace(/(?<=\d)-(?=\d)/g, " ");
    for (const m of normalizedRanges.matchAll(/-?\d+(?:[.,]\d+)?/g)) {
      const v = Number.parseFloat(m[0].replace(",", "."));
      if (Number.isFinite(v)) numbers.push(v);
    }
  }
  return { key: keys.join(" / "), numbers };
}

interface LocalizedModTier extends InspectorModTier {
  localTier: number;
}

/**
 * Devuelve únicamente los tramos que existen en la base concreta (`w[tagGroupKey] > 0`),
 * numerados `1..K` de mayor a menor `ilvl` (evita mezclar tramos de 1 mano y 2 manos
 * que comparten la misma estadística interna).
 */
function tiersForBase(
  group: InspectorModGroup,
  tagGroupKey: string | null,
): LocalizedModTier[] {
  const baseOnly =
    tagGroupKey !== null
      ? group.tiers.filter((t) => (t.w[tagGroupKey] ?? 0) > 0)
      : [];
  const active = baseOnly.length > 0 ? baseOnly : group.tiers;
  return active.map((t, idx) => ({ ...t, localTier: idx + 1 }));
}

function tierFitsNumbers(
  tier: InspectorModTier,
  values: number[],
  useSpanish: boolean,
  toleranceFactor = 0,
): { fits: boolean; distance: number } {
  const intervals = useSpanish && tier.numsEs ? tier.numsEs : tier.numsEn;
  if (intervals.length === 0 || values.length !== intervals.length) {
    return { fits: false, distance: Number.POSITIVE_INFINITY };
  }
  let distance = 0;
  for (let i = 0; i < values.length; i += 1) {
    const val = values[i]!;
    const [rawMin, rawMax] = intervals[i]!;
    const padMin = rawMin >= 0 ? rawMin * (1 - toleranceFactor) : rawMin * (1 + toleranceFactor);
    const padMax = rawMax >= 0 ? rawMax * (1 + toleranceFactor) : rawMax * (1 - toleranceFactor);
    const min = Math.min(padMin, padMax);
    const max = Math.max(padMin, padMax);
    if (val < min - 0.001 || val > max + 0.001) {
      return { fits: false, distance: Number.POSITIVE_INFINITY };
    }
    const mid = (rawMin + rawMax) / 2;
    distance += Math.abs(val - mid);
  }
  return { fits: true, distance };
}

function formatAllTiersForGroup(
  group: InspectorModGroup,
  tagGroupKey: string | null,
  effectiveIlvl: number,
  lang: InspectorLang,
): InspectedTierOption[] {
  return tiersForBase(group, tagGroupKey).map((t) => ({
    tier: t.localTier,
    ilvl: t.ilvl,
    text: lang === "en" ? t.en : t.es,
    name: lang === "en" ? t.nameEn : t.nameEs,
    weight: tagGroupKey !== null ? (t.w[tagGroupKey] ?? 0) : 0,
    chancePercent: null,
    eligibleAtIlvl: t.ilvl <= effectiveIlvl,
  }));
}

function tierIntervalDistance(
  tier: InspectorModTier,
  values: number[],
  useSpanish: boolean,
): number {
  const intervals = useSpanish && tier.numsEs ? tier.numsEs : tier.numsEn;
  if (intervals.length === 0 || values.length !== intervals.length) {
    return Number.POSITIVE_INFINITY;
  }
  let dist = 0;
  for (let i = 0; i < values.length; i += 1) {
    const val = values[i]!;
    const [a, b] = intervals[i]!;
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    if (val < min) dist += min - val;
    else if (val > max) dist += val - max;
  }
  return dist;
}

function matchModifierToCatalog(
  rawText: string,
  declaredAffix: CraftAffixKind | undefined,
  declaredTier: number | undefined,
  desecratedFlag: boolean,
  domain: number | null,
  tagGroupKey: string | null,
  effectiveIlvl: number,
  catalog: CraftingInspectorCatalog,
): {
  group: InspectorModGroup;
  matchedTier: LocalizedModTier | null;
  totalBaseTiers: number;
  usedSpanish: boolean;
} | null {
  const indexes = getCatalogIndexes(catalog);
  const { key, numbers } = lineKeyAndNumbers(rawText);
  if (!key) return null;

  const enCandidates = (indexes.modsByKeyEn.get(key) ?? []).map((g) => ({ group: g, es: false }));
  const esCandidates = (indexes.modsByKeyEs.get(key) ?? []).map((g) => ({ group: g, es: true }));

  const collectCandidates = (enforceAffix: boolean) => {
    const seen = new Set<InspectorModGroup>();
    const list: Array<{ group: InspectorModGroup; es: boolean }> = [];
    for (const entry of [...esCandidates, ...enCandidates]) {
      if (seen.has(entry.group)) continue;
      if (enforceAffix && declaredAffix && entry.group.affix !== declaredAffix) continue;
      if (domain !== null) {
        const validDomains = desecratedFlag ? [28, domain] : [domain, 28];
        if (!validDomains.includes(entry.group.domain)) continue;
      }
      seen.add(entry.group);
      list.push(entry);
    }
    return list;
  };

  let candidates = collectCandidates(true);
  // Si la pieza viene de un perfil guardado antiguo o PoB2 sin grado explícito y el tipo prefijo/sufijo cambió en 1.0,
  // permitimos casar contra el grupo real del catálogo.
  if (candidates.length === 0 && declaredAffix !== undefined && declaredTier === undefined) {
    candidates = collectCandidates(false);
  }
  if (candidates.length === 0) return null;

  // Priorizar el dominio principal de la pieza (o 28 si viene marcado profanado) y los grupos con peso > 0 en su base.
  candidates.sort((a, b) => {
    const prefDom = desecratedFlag ? 28 : domain;
    const aDom = a.group.domain === prefDom ? 1 : 0;
    const bDom = b.group.domain === prefDom ? 1 : 0;
    if (aDom !== bDom) return bDom - aDom;
    const aHasWeight = tagGroupKey !== null && a.group.tiers.some((t) => (t.w[tagGroupKey] ?? 0) > 0) ? 1 : 0;
    const bHasWeight = tagGroupKey !== null && b.group.tiers.some((t) => (t.w[tagGroupKey] ?? 0) > 0) ? 1 : 0;
    return bHasWeight - aHasWeight;
  });

  for (const { group, es } of candidates) {
    const baseTiers = tiersForBase(group, tagGroupKey);
    if (declaredTier !== undefined) {
      const exactTier = baseTiers.find((t) => t.localTier === declaredTier) ?? null;
      if (exactTier) {
        return { group, matchedTier: exactTier, totalBaseTiers: baseTiers.length, usedSpanish: es };
      }
    }
    for (const tolerance of [0, 0.22]) {
      let best: { tier: LocalizedModTier; score: number } | null = null;
      for (const t of baseTiers) {
        const fit = tierFitsNumbers(t, numbers, es, tolerance);
        if (!fit.fits) continue;
        const ilvlBonus = t.ilvl <= effectiveIlvl ? 500 : 0;
        const score = ilvlBonus - fit.distance * 0.01 + t.ilvl * 0.1;
        if (!best || score > best.score) best = { tier: t, score };
      }
      if (best) {
        return { group, matchedTier: best.tier, totalBaseTiers: baseTiers.length, usedSpanish: es };
      }
    }
  }

  const fallback = candidates[0]!;
  const fallbackBaseTiers = tiersForBase(fallback.group, tagGroupKey);
  let fallbackTier: LocalizedModTier | null = null;
  if (declaredTier !== undefined) {
    fallbackTier = fallbackBaseTiers.find((t) => t.localTier === declaredTier) ?? null;
  } else if (fallbackBaseTiers.length === 1) {
    fallbackTier = fallbackBaseTiers[0]!;
  } else if (fallbackBaseTiers.length > 1 && numbers.length > 0) {
    let nearest: { tier: LocalizedModTier; dist: number } | null = null;
    for (const t of fallbackBaseTiers) {
      const dist = tierIntervalDistance(t, numbers, fallback.es) + (t.ilvl > effectiveIlvl ? 1000 : 0);
      if (Number.isFinite(dist) && (!nearest || dist < nearest.dist)) {
        nearest = { tier: t, dist };
      }
    }
    fallbackTier = nearest?.tier ?? null;
  }
  return {
    group: fallback.group,
    matchedTier: fallbackTier,
    totalBaseTiers: fallbackBaseTiers.length,
    usedSpanish: fallback.es,
  };
}

const TEMPLATE_SLOT_RE =
  /([+-]?)\((-?\d+(?:[.,]\d+)?)\s*[—–-]\s*(-?\d+(?:[.,]\d+)?)\)|([+-]?-?\d+(?:[.,]\d+)?)/g;

function fillLocalizedTemplateWithValues(template: string, values: number[]): string | null {
  const multiline = template.replace(/\s+\/\s+/g, "\n");
  const slots = [...multiline.matchAll(TEMPLATE_SLOT_RE)];
  if (slots.length !== values.length) return null;
  let idx = 0;
  return multiline.replace(TEMPLATE_SLOT_RE, (full, rangeSign: string | undefined, _a, _b, single: string | undefined) => {
    const val = values[idx++];
    if (val === undefined) return full;
    const explicitPlus = rangeSign === "+" || (single !== undefined && single.startsWith("+"));
    return `${explicitPlus && val >= 0 ? "+" : ""}${val}`;
  });
}

function localizeMatchedAffixText(
  rawText: string,
  matchedTier: InspectorModTier | null,
  usedSpanish: boolean | undefined,
  lang: InspectorLang,
): string {
  if (!matchedTier || usedSpanish === undefined) return rawText;
  const rawMatchesTarget = (lang === "es" && usedSpanish) || (lang === "en" && !usedSpanish);
  if (rawMatchesTarget) return rawText;
  const targetTpl = lang === "en" ? matchedTier.en : matchedTier.es;
  if (!matchedTier.numsEs) {
    const { numbers } = lineKeyAndNumbers(rawText);
    const filled = fillLocalizedTemplateWithValues(targetTpl, numbers);
    if (filled) return filled;
  }
  return targetTpl.replace(/\s+\/\s+/g, "\n");
}

const EXTRA_BILINGUAL_IMPLICITS: ReadonlyArray<{ keyEn: string; tplEn: string; keyEs: string; tplEs: string }> = [
  {
    keyEn: "#% increased charges",
    tplEn: "(1—100)% increased Charges",
    keyEs: "cargas aumentadas un #%",
    tplEs: "Cargas aumentadas un (1—100)%",
  },
  {
    keyEn: "#% reduced charges per use",
    tplEn: "(1—100)% reduced Charges per use",
    keyEs: "cargas reducidas un #% por cada uso",
    tplEs: "Cargas reducidas un (1—100)% por cada uso",
  },
  {
    keyEn: "#% increased charges per use",
    tplEn: "(1—100)% increased Charges per use",
    keyEs: "cargas aumentadas un #% por cada uso",
    tplEs: "Cargas aumentadas un (1—100)% por cada uso",
  },
  {
    keyEn: "#% increased effect of fully broken armour",
    tplEn: "(1—100)% increased effect of Fully Broken Armour",
    keyEs: "efecto de la armadura completamente rota aumentado un #%",
    tplEs: "Efecto de la armadura completamente rota aumentado un (1—100)%",
  },
  {
    keyEn: "#% increased quantity of gold dropped by slain enemies",
    tplEn: "(1—100)% increased Quantity of Gold Dropped by Slain Enemies",
    keyEs: "cantidad de oro arrojado por los enemigos derrotados aumentada un #%",
    tplEs: "Cantidad de oro arrojado por los enemigos derrotados aumentada un (1—100)%",
  },
  {
    keyEn: "bow attacks fire an additional arrow",
    tplEn: "Bow Attacks fire an additional Arrow",
    keyEs: "los ataques con arco disparan una flecha adicional",
    tplEs: "Los ataques con arco disparan una flecha adicional",
  },
  {
    keyEn: "bow attacks fire # additional arrows",
    tplEn: "Bow Attacks fire (1—5) additional Arrows",
    keyEs: "los ataques con arco disparan # flechas adicionales",
    tplEs: "Los ataques con arco disparan (1—5) flechas adicionales",
  },
  {
    keyEn: "+#% of armour also applies to chaos damage",
    tplEn: "+(1—100)% of Armour also applies to Chaos Damage",
    keyEs: "el +#% de la armadura también se aplica al daño de caos",
    tplEs: "El +(1—100)% de la armadura también se aplica al daño de caos",
  },
];

function lookupItemDisplayName(name: string, catalog: CraftingInspectorCatalog, lang: InspectorLang): string | null {
  const low = name.trim().toLowerCase();
  if (!low || !catalog.itemNames) return null;
  return lang === "en" ? (catalog.itemNames.esToEn[low] ?? null) : (catalog.itemNames.enToEs[low] ?? null);
}

function localizeImplicitOrRuneLine(
  rawLine: string,
  catalog: CraftingInspectorCatalog,
  lang: InspectorLang,
): string {
  const trimmed = rawLine.trim();
  if (!trimmed) return trimmed;

  // «Bonded: ...» / «Vinculado: ...»
  const bonded = /^(?:Bonded|Vinculad[oa])\s*:\s*(.+)$/i.exec(trimmed);
  if (bonded) {
    const inner = localizeImplicitOrRuneLine(bonded[1]!, catalog, lang);
    return lang === "en" ? `Bonded: ${inner}` : `Vinculado: ${inner}`;
  }

  // «Rune: Greater Iron Rune» / «Runa: Runa de hierro mayor»
  const rune = /^(?:Rune|Runa)\s*:\s*(.+)$/i.exec(trimmed);
  if (rune) {
    const rawName = rune[1]!.trim();
    const translated = lookupItemDisplayName(rawName, catalog, lang) ?? rawName;
    return lang === "en" ? `Rune: ${translated}` : `Runa: ${translated}`;
  }

  // «Charm Slots: 2» / «Has 2 Charm Slots»
  const charmCount =
    /^(?:Charm Slots|Espacios para viales)\s*:\s*(\d+)$/i.exec(trimmed)?.[1] ??
    /^(?:Has|Tiene)\s+(\d+)\s+(?:Charm Slots?|espacios? para vial(?:es)?)$/i.exec(trimmed)?.[1];
  if (charmCount !== undefined) {
    const n = Number(charmCount);
    return lang === "en"
      ? `Has ${n} Charm Slot${n === 1 ? "" : "s"}`
      : `Tiene ${n} espacio${n === 1 ? "" : "s"} para viales`;
  }

  // «Grants Skill: Level 12 Chaos Bolt» / «Otorga la habilidad: Nivel 12 Descarga de caos»
  const granted =
    /^(?:Grants Skill|Otorga la habilidad)\s*:\s*(?:(?:Level|Nivel)\s+(\d+)\s+(.+?)|(.+?)\s+(?:de\s+)?(?:level|nivel)\s+(\d+))$/i.exec(
      trimmed.replace(/\s*\((?:nivel máx\.|max\.? level)[^)]*\)\s*$/i, ""),
    );
  if (granted) {
    const lvl = granted[1] ?? granted[4]!;
    const rawSkill = (granted[2] ?? granted[3]!).trim();
    const skillName = lookupItemDisplayName(rawSkill, catalog, lang) ?? rawSkill;
    return lang === "en"
      ? `Grants Skill: Level ${lvl} ${skillName}`
      : `Otorga la habilidad: Nivel ${lvl} ${skillName}`;
  }

  const indexes = getCatalogIndexes(catalog);
  const { key, numbers } = lineKeyAndNumbers(trimmed);
  if (!key) return trimmed;

  if (lang === "es") {
    if (indexes.modsByKeyEs.has(key)) return trimmed;
    const enGroup = indexes.modsByKeyEn.get(key)?.[0];
    if (enGroup && enGroup.tiers[0] && !enGroup.tiers[0].numsEs) {
      const filled = fillLocalizedTemplateWithValues(enGroup.tiers[0].es, numbers);
      if (filled) return filled;
    }
    const extra = EXTRA_BILINGUAL_IMPLICITS.find((e) => e.keyEn === key);
    if (extra) {
      const filled = fillLocalizedTemplateWithValues(extra.tplEs, numbers);
      if (filled) return filled;
    }
  } else {
    if (indexes.modsByKeyEn.has(key)) return trimmed;
    const esGroup = indexes.modsByKeyEs.get(key)?.[0];
    if (esGroup && esGroup.tiers[0] && !esGroup.tiers[0].numsEs) {
      const filled = fillLocalizedTemplateWithValues(esGroup.tiers[0].en, numbers);
      if (filled) return filled;
    }
    const extra = EXTRA_BILINGUAL_IMPLICITS.find((e) => e.keyEs === key);
    if (extra) {
      const filled = fillLocalizedTemplateWithValues(extra.tplEn, numbers);
      if (filled) return filled;
    }
  }

  return trimmed;
}

function inspectExplicitModifiers(
  explicit: Modifier[],
  classInfo: InspectorClassInfo | null,
  tagGroupIndex: number | null,
  effectiveIlvl: number,
  catalog: CraftingInspectorCatalog,
  lang: InspectorLang,
): InspectedCurrentAffix[] {
  const domain = classInfo?.domain ?? null;
  const tagGroupKey = tagGroupIndex !== null ? String(tagGroupIndex) : null;
  const out: InspectedCurrentAffix[] = [];

  for (let i = 0; i < explicit.length; i += 1) {
    const mod = explicit[i]!;
    const next = explicit[i + 1];

    // Con Ctrl+C simple (sin cabeceras `{ Mod. ... }`), un híbrido de 2 líneas llega partido en dos `Modifier`.
    if (
      mod.affix === undefined &&
      next !== undefined &&
      next.affix === undefined &&
      !mod.text.includes("\n") &&
      !next.text.includes("\n")
    ) {
      const combinedText = `${mod.text}\n${next.text}`;
      const hybridHit = matchModifierToCatalog(
        combinedText,
        undefined,
        undefined,
        Boolean(mod.desecrated || next.desecrated),
        domain,
        tagGroupKey,
        effectiveIlvl,
        catalog,
      );
      if (hybridHit && hybridHit.matchedTier) {
        const { group, matchedTier, totalBaseTiers, usedSpanish } = hybridHit;
        out.push({
          id: `affix-${i}`,
          affix: group.affix,
          text: localizeMatchedAffixText(combinedText, matchedTier, usedSpanish, lang),
          name: (lang === "en" ? matchedTier.nameEn : matchedTier.nameEs) || null,
          tier: matchedTier.localTier,
          totalTiers: totalBaseTiers,
          requiredIlvl: matchedTier.ilvl,
          rangeText: lang === "en" ? matchedTier.en : matchedTier.es,
          tags: group.tags,
          families: group.families,
          fractured: Boolean(mod.fractured),
          desecrated: Boolean(mod.desecrated || group.domain === 28),
          crafted: Boolean(mod.crafted),
          mutated: Boolean(mod.mutated),
          atRiskOfRemoval: false,
          targetActionPercent: null,
          allTiers: formatAllTiersForGroup(group, tagGroupKey, effectiveIlvl, lang),
        });
        i += 1;
        continue;
      }
    }

    const leadingPrefix = /^(?:\{[^}]+\}\s*)+/.exec(mod.text)?.[0] ?? "";
    const leadingTags = [...leadingPrefix.matchAll(/\{([^}]+)\}/g)];
    const strippedPobText = mod.text.slice(leadingPrefix.length).trim();
    const pobTagStr = leadingTags.map((m) => m[1]!.toLowerCase()).join(" ");
    const pobFractured = /\bfractured\b/.test(pobTagStr);
    const pobDesecrated = /\bdesecrated\b/.test(pobTagStr);
    const pobCrafted = /\bcrafted\b/.test(pobTagStr);
    const pobMutated = /\bmutated\b/.test(pobTagStr);

    const inlineFractured = /\(\s*(?:fractured|fracturad[oa])\s*\)\s*$/i.test(strippedPobText);
    const inlineDesecrated = /\(\s*(?:desecrated|profanad[oa])\s*\)\s*$/i.test(strippedPobText);
    const cleanModText = strippedPobText
      .replace(/\s*\(\s*(?:fractured|fracturad[oa]|desecrated|profanad[oa])\s*\)\s*$/gi, "")
      .trim();

    const hit = matchModifierToCatalog(
      cleanModText,
      mod.affix,
      mod.tier,
      Boolean(mod.desecrated || inlineDesecrated || pobDesecrated),
      domain,
      tagGroupKey,
      effectiveIlvl,
      catalog,
    );

    const affix: CraftAffixKind | "unknown" =
      mod.tier !== undefined
        ? (mod.affix ?? hit?.group.affix ?? "unknown")
        : (hit?.group.affix ?? mod.affix ?? "unknown");
    const matchedTier = hit?.matchedTier ?? null;
    const tier = mod.tier ?? matchedTier?.localTier ?? null;
    const totalTiers = hit ? hit.totalBaseTiers : null;
    const mergedTags = [
      ...new Set([
        ...expandSemanticTags(hit?.group.tags ?? []),
        ...expandSemanticTags(mod.tags ?? []),
      ]),
    ];

    out.push({
      id: `affix-${i}`,
      affix,
      text: localizeMatchedAffixText(cleanModText, matchedTier, hit?.usedSpanish, lang),
      name:
        mod.name ??
        (matchedTier ? (lang === "en" ? matchedTier.nameEn : matchedTier.nameEs) || null : null),
      tier,
      totalTiers,
      requiredIlvl: matchedTier?.ilvl ?? null,
      rangeText: matchedTier ? (lang === "en" ? matchedTier.en : matchedTier.es) : null,
      tags: mergedTags,
      families: hit?.group.families ?? [],
      fractured: Boolean(mod.fractured || inlineFractured || pobFractured),
      desecrated: Boolean(mod.desecrated || inlineDesecrated || pobDesecrated || hit?.group.domain === 28),
      crafted: Boolean(mod.crafted || pobCrafted),
      mutated: Boolean(mod.mutated || pobMutated),
      atRiskOfRemoval: false,
      targetActionPercent: null,
      allTiers: hit ? formatAllTiersForGroup(hit.group, tagGroupKey, effectiveIlvl, lang) : [],
    });
  }

  return out;
}

/** Esencias y aleaciones utilizables en una clase de objeto concreta. */
export function applicableEssencesForClass(
  catalog: CraftingInspectorCatalog,
  classId: string | null,
): Array<{ essence: InspectorEssenceEntry; outcome: InspectorEssenceOutcome }> {
  if (!classId) return [];
  const out: Array<{ essence: InspectorEssenceEntry; outcome: InspectorEssenceOutcome }> = [];
  for (const essence of catalog.essences) {
    const outcome = essence.outcomes.find((o) => o.classes.includes(classId));
    if (outcome) out.push({ essence, outcome });
  }
  return out;
}

/** Huesos abisales utilizables en una clase de objeto concreta. */
export function applicableBonesForClass(
  catalog: CraftingInspectorCatalog,
  classId: string | null,
): InspectorBoneEntry[] {
  if (!classId) return [];
  return catalog.bones.filter((bone) => bone.classes.includes(classId));
}

/** Augurios compatibles con la moneda, esencia o hueso actualmente elegido. */
export function applicableOmensForTool(
  catalog: CraftingInspectorCatalog,
  tool: InspectorToolSelection,
  classId: string | null = null,
): InspectorOmenEntry[] {
  if (tool.kind === "none") return [];
  let key: InspectorOmenEntry["appliesTo"][number] | null = null;
  if (tool.kind === "currency") {
    if (
      tool.id === "chaos" ||
      tool.id === "alchemy" ||
      tool.id === "regal" ||
      tool.id === "exalted" ||
      tool.id === "annulment" ||
      tool.id === "divine" ||
      tool.id === "vaal"
    ) {
      key = tool.id;
    }
  } else if (tool.kind === "essence") {
    const ess = catalog.essences.find((e) => e.id === tool.id);
    if (ess?.replacesRareMod) key = "essence-rare";
  } else if (tool.kind === "bone") {
    key = "bone";
  }
  if (!key) return [];
  return catalog.omens.filter((omen) => {
    if (!omen.appliesTo.includes(key)) return false;
    if (omen.excludeModTag && classId !== "Map") return false;
    return true;
  });
}

function buildCandidates(options: {
  catalog: CraftingInspectorCatalog;
  domain: number;
  includeDesecratedDomain: boolean;
  onlyAbyssLord: AbyssLordKind | null;
  tagGroupKey: string;
  effectiveIlvl: number;
  minModLevel: number;
  blockedFamilies: ReadonlySet<string>;
  allowPrefixes: boolean;
  allowSuffixes: boolean;
  homogeniseTags: ReadonlySet<string> | null;
  excludeModTags: ReadonlySet<string>;
  chancesKnown: boolean;
  searchQuery: string;
  lang: InspectorLang;
}): {
  prefixes: InspectedCandidateMod[];
  suffixes: InspectedCandidateMod[];
  totalPrefixWeight: number;
  totalSuffixWeight: number;
} {
  const {
    catalog,
    domain,
    includeDesecratedDomain,
    onlyAbyssLord,
    tagGroupKey,
    effectiveIlvl,
    minModLevel,
    blockedFamilies,
    allowPrefixes,
    allowSuffixes,
    homogeniseTags,
    excludeModTags,
    chancesKnown,
    searchQuery,
    lang,
  } = options;

  const rawEntries: Array<{
    group: InspectorModGroup;
    eligible: InspectedTierOption[];
    allTiers: InspectedTierOption[];
    groupWeight: number;
  }> = [];

  let totalPrefixWeight = 0;
  let totalSuffixWeight = 0;

  for (const group of catalog.mods) {
    const isDesecrated = group.domain === 28;
    if (onlyAbyssLord !== null) {
      if (!isDesecrated || group.abyssLord !== onlyAbyssLord) continue;
    } else if (isDesecrated) {
      if (!includeDesecratedDomain) continue;
      // Los mods exclusivos de fisura (`Altered Collarbone`) no salen con huesos normales.
      if (group.abyssLord === "breach") continue;
    } else if (group.domain !== domain) {
      continue;
    }

    if (group.affix === "prefix" && !allowPrefixes) continue;
    if (group.affix === "suffix" && !allowSuffixes) continue;
    if (group.families.some((fam) => blockedFamilies.has(fam))) continue;
    if ([...excludeModTags].some((tag) => group.tags.includes(tag))) continue;

    if (homogeniseTags !== null) {
      const groupSemantic = expandSemanticTags(group.tags);
      const sharesTag = [...groupSemantic].some((t) => homogeniseTags.has(t));
      if (!sharesTag) continue;
    }

    const allTiers: InspectedTierOption[] = [];
    const eligible: InspectedTierOption[] = [];
    let groupWeight = 0;
    const baseTiers = tiersForBase(group, tagGroupKey);
    if (baseTiers.length === 0 || (baseTiers[0]!.w[tagGroupKey] ?? 0) <= 0) continue;

    for (const tier of baseTiers) {
      const w = tier.w[tagGroupKey] ?? 0;
      if (w <= 0) continue;
      const inIlvl = tier.ilvl <= effectiveIlvl && tier.ilvl >= minModLevel;
      const opt: InspectedTierOption = {
        tier: tier.localTier,
        ilvl: tier.ilvl,
        text: lang === "en" ? tier.en : tier.es,
        name: lang === "en" ? tier.nameEn : tier.nameEs,
        weight: w,
        chancePercent: null,
        eligibleAtIlvl: inIlvl,
      };
      allTiers.push(opt);
      if (inIlvl) {
        eligible.push(opt);
        groupWeight += w;
      }
    }

    if (eligible.length === 0) continue;
    if (group.affix === "prefix") totalPrefixWeight += groupWeight;
    else totalSuffixWeight += groupWeight;

    rawEntries.push({ group, eligible, allTiers, groupWeight });
  }

  // Cuando la tirada puede elegir entre prefijo y sufijo a la vez, la probabilidad real es sobre la bolsa combinada;
  // cuando solo un lado está abierto (o no hay moneda seleccionada y se explora cada columna), se normaliza sobre la bolsa activa.
  const combinedDenominator =
    allowPrefixes && allowSuffixes
      ? totalPrefixWeight + totalSuffixWeight
      : allowPrefixes
        ? totalPrefixWeight
        : totalSuffixWeight;

  const cleanQuery = stripDiacritics(searchQuery.trim());
  const queryTokens = cleanQuery ? cleanQuery.split(/\s+/).filter(Boolean) : [];

  const prefixes: InspectedCandidateMod[] = [];
  const suffixes: InspectedCandidateMod[] = [];

  for (const { group, eligible, allTiers, groupWeight } of rawEntries) {
    const best = eligible[0]!;
    const worst = eligible[eligible.length - 1]!;

    if (queryTokens.length > 0) {
      const haystack = stripDiacritics(
        `${best.text} ${best.name} ${group.tags.join(" ")} ${group.keyEn} ${group.keyEs}`,
      );
      if (!queryTokens.every((tok) => haystack.includes(tok))) continue;
    }

    const groupChance =
      chancesKnown && combinedDenominator > 0
        ? round2((groupWeight / combinedDenominator) * 100)
        : null;

    if (chancesKnown && combinedDenominator > 0) {
      for (const opt of eligible) {
        opt.chancePercent = round2((opt.weight / combinedDenominator) * 100);
      }
    }

    const candidate: InspectedCandidateMod = {
      id: group.id,
      affix: group.affix,
      isAbyssal: group.domain === 28,
      abyssLord: group.abyssLord ?? null,
      bestText: best.text,
      bestTier: best.tier,
      worstTier: worst.tier,
      totalTiersInFamily: allTiers.length,
      bestIlvl: best.ilvl,
      totalWeight: groupWeight,
      chancePercent: groupChance,
      guaranteed: false,
      tags: [...expandSemanticTags(group.tags)],
      eligibleTiers: eligible,
      allTiers,
    };

    if (group.affix === "prefix") prefixes.push(candidate);
    else suffixes.push(candidate);
  }

  const sortFn = (a: InspectedCandidateMod, b: InspectedCandidateMod) => {
    if (a.isAbyssal !== b.isAbyssal) return a.isAbyssal ? -1 : 1;
    if (a.chancePercent !== null && b.chancePercent !== null && b.chancePercent !== a.chancePercent) {
      return b.chancePercent - a.chancePercent;
    }
    return b.bestIlvl - a.bestIlvl || a.bestText.localeCompare(b.bestText);
  };
  prefixes.sort(sortFn);
  suffixes.sort(sortFn);

  return { prefixes, suffixes, totalPrefixWeight, totalSuffixWeight };
}

function markRemovableAffixes(
  affixes: InspectedCurrentAffix[],
  predicate: (affix: InspectedCurrentAffix) => boolean,
  removeLowestOnly = false,
): InspectedCurrentAffix[] {
  const pool = affixes.filter((a) => !a.fractured && predicate(a));
  if (pool.length === 0) return [];
  if (removeLowestOnly) {
    const withLvl = pool.filter((a) => a.requiredIlvl !== null);
    if (withLvl.length > 0) {
      const minLvl = Math.min(...withLvl.map((a) => a.requiredIlvl!));
      const lowest = withLvl.filter((a) => a.requiredIlvl === minLvl);
      const pct = round1(100 / lowest.length);
      for (const a of lowest) {
        a.atRiskOfRemoval = true;
        a.targetActionPercent = pct;
      }
      return lowest;
    }
  }
  const pct = round1(100 / pool.length);
  for (const a of pool) {
    a.atRiskOfRemoval = true;
    a.targetActionPercent = pct;
  }
  return pool;
}

export function inspectCraftItem(
  item: Item,
  catalog: CraftingInspectorCatalog,
  selection: InspectorCraftSelection = { tool: { kind: "none" }, omenIds: [] },
  lang: InspectorLang = "es",
): InspectedItemReport {
  const en = lang === "en";
  const t = (esText: string, enText: string) => (en ? enText : esText);

  const { classInfo, baseName, tagGroupIndex } = resolveInspectedBase(item, catalog);
  const itemLevel = item.itemLevel ?? null;
  const effectiveItemLevel = itemLevel ?? 100;
  const itemLevelAssumed = itemLevel === null;
  const weapon = computeInspectorWeaponSummary(item, classInfo);

  const isBaseCategoryHeader = (text: string): boolean => {
    if (/\d/.test(text)) return false;
    const norm = stripDiacritics(text).trim();
    if (!norm) return false;
    for (const cls of Object.values(catalog.classes)) {
      const esNorm = stripDiacritics(cls.es).trim();
      const enNorm = stripDiacritics(cls.en).trim();
      const esSing = esNorm.replace(/es$/u, "").replace(/s$/u, "");
      const enSing = enNorm.replace(/ves$/u, "f").replace(/es$/u, "").replace(/s$/u, "");
      if (norm === esNorm || norm === enNorm || norm === esSing || norm === enSing) {
        return true;
      }
    }
    return false;
  };

  const isEmptySocketLine = (text: string): boolean => {
    const clean = text.replace(/^(?:\{[^}]+\}\s*)+/g, "").trim();
    return /^(?:rune|runa)\s*:\s*(?:none|ninguna)$/i.test(clean);
  };

  const isPobImplicitOrRuneLine = (text: string): boolean => {
    if (/^\{(?:enchant|rune|implicit|corrupted)\}/i.test(text.trim())) return true;
    const clean = text.replace(/^(?:\{[^}]+\}\s*)+/g, "").trim();
    if (/^(?:rune|runa|bonded|vinculad[oa])\s*:/i.test(clean)) return true;
    if (/^(?:has \d+ charm slots?|tiene \d+ espacios? para vial(?:es)?|charm slots\s*:\s*\d+|espacios para viales\s*:\s*\d+)$/i.test(clean)) {
      return true;
    }
    if (
      classInfo?.id === "Belt" &&
      /^(?:\d+%\s+increased (?:life|mana) recovery from flasks|recuperaci[oó]n de (?:vida|man[aá]) con frascos aumentada un \d+%)$/i.test(
        clean,
      )
    ) {
      return true;
    }
    return false;
  };

  const cleanImplicitLine = (text: string): string =>
    localizeImplicitOrRuneLine(text.replace(/^(?:\{[^}]+\}\s*)+/g, "").trim(), catalog, lang);

  const isGrantedSkillLine = (text: string): boolean =>
    /^(?:grants skill|otorga (?:la )?habilidad)\s*:/i.test(text.replace(/^(?:\{[^}]+\}\s*)+/g, "").trim());

  const classifySpecialLine = (mod: Modifier, localizedText: string): SpecialLineKind => {
    const clean = localizedText.trim();
    if (/^(?:grants skill|otorga (?:la )?habilidad)\s*:/i.test(clean)) return "skill";
    if (
      mod.kind === "rune" ||
      /^\{rune\}/i.test(mod.text.trim()) ||
      /^(?:rune|runa|bonded|vinculad[oa])\s*:/i.test(clean)
    ) {
      return "rune";
    }
    if (
      mod.kind === "enchant" ||
      /^\{enchant\}/i.test(mod.text.trim()) ||
      /^(?:allocates|asigna)\b/i.test(clean)
    ) {
      return "enchant";
    }
    return "implicit";
  };

  const isUniqueItem = item.rarity === "unique";

  const isSpecialModifier = (m: Modifier): boolean =>
    m.kind !== "explicit" || isPobImplicitOrRuneLine(m.text) || isGrantedSkillLine(m.text);

  const explicit = isUniqueItem
    ? []
    : item.modifiers.filter(
        (m) =>
          !isEmptySocketLine(m.text) &&
          !isSpecialModifier(m) &&
          !(m.affix === undefined && isBaseCategoryHeader(m.text)),
      );

  const specialLineMods = item.modifiers.filter(
    (m) =>
      !isEmptySocketLine(m.text) &&
      isSpecialModifier(m) &&
      !(m.affix === undefined && isBaseCategoryHeader(m.text)),
  );
  const specialLines: InspectedSpecialLine[] = specialLineMods.map((m) => {
    const text = cleanImplicitLine(m.text);
    return { kind: classifySpecialLine(m, text), text };
  });
  const uniqueModifiers: string[] = isUniqueItem
    ? item.modifiers
        .filter(
          (m) =>
            !isEmptySocketLine(m.text) &&
            !isSpecialModifier(m) &&
            !(m.affix === undefined && isBaseCategoryHeader(m.text)),
        )
        .map((m) => cleanImplicitLine(m.text))
    : [];
  const implicitsAndRunes = isUniqueItem
    ? [...specialLines.map((l) => l.text), ...uniqueModifiers]
    : specialLines.map((l) => l.text);

  const inspectedAffixes = inspectExplicitModifiers(
    explicit,
    classInfo,
    tagGroupIndex,
    effectiveItemLevel,
    catalog,
    lang,
  );

  const prefixes = inspectedAffixes.filter((a) => a.affix === "prefix");
  const suffixes = inspectedAffixes.filter((a) => a.affix === "suffix");
  const unclassified = inspectedAffixes.filter((a) => a.affix === "unknown");

  const maxPrefixes = !classInfo
    ? 3
    : item.rarity === "magic"
      ? classInfo.maxMagicPrefixes
      : item.rarity === "rare"
        ? classInfo.maxRarePrefixes
        : 0;
  const maxSuffixes = !classInfo
    ? 3
    : item.rarity === "magic"
      ? classInfo.maxMagicSuffixes
      : item.rarity === "rare"
        ? classInfo.maxRareSuffixes
        : 0;

  const prefixCount = prefixes.length;
  const suffixCount = suffixes.length;
  const unclassifiedCount = unclassified.length;
  const freePrefixes = Math.max(0, maxPrefixes - prefixCount);
  const freeSuffixes = Math.max(0, maxSuffixes - suffixCount);

  const activeOmens = applicableOmensForTool(catalog, selection.tool, classInfo?.id ?? null).filter((o) =>
    selection.omenIds.includes(o.id),
  );

  const indexes = getCatalogIndexes(catalog);
  const localizedBase =
    lookupItemDisplayName(baseName, catalog, lang) ??
    lookupItemDisplayName(item.baseType, catalog, lang) ??
    baseName;
  const localizedItem: Item =
    (item.rarity === "normal" || item.rarity === "magic" || item.name.trim() === item.baseType.trim()) &&
    localizedBase !== item.baseType
      ? {
          ...item,
          baseType: localizedBase,
          ...(item.name.trim() === item.baseType.trim() ? { name: localizedBase } : {}),
        }
      : item;

  const baseReport = (
    extra: Partial<InspectedItemReport>,
  ): InspectedItemReport => {
    const marketNames = extra.activeCurrencyMarketNames ?? [];
    const activeCurrencyDisplayNames: Record<string, string> = {};
    for (const mName of marketNames) {
      const pair = indexes.marketDisplayNames.get(mName);
      activeCurrencyDisplayNames[mName] = pair ? (en ? pair.en : pair.es) : mName;
    }
    return {
      recognized: classInfo !== null,
      item: localizedItem,
      warnings: [],
      classInfo,
      resolvedBaseName: localizedBase,
      tagGroupIndex,
      itemLevel,
      effectiveItemLevel,
      itemLevelAssumed,
      weapon,
      maxPrefixes,
      maxSuffixes,
      prefixCount,
      suffixCount,
      unclassifiedCount,
      freePrefixes,
      freeSuffixes,
      prefixes,
      suffixes,
      unclassified,
      implicitsAndRunes,
      specialLines,
      uniqueModifiers,
      craftStatus: "idle",
      craftStatusReason: null,
      isDestructive: false,
      destructiveReason: null,
      activeToolLabel: null,
      activeCurrencyMarketNames: marketNames,
      activeCurrencyDisplayNames,
      candidatePrefixes: [],
      candidateSuffixes: [],
      guaranteedEither: [],
      totalEligiblePrefixWeight: 0,
      totalEligibleSuffixWeight: 0,
      chancesKnown: true,
      chancesNote: itemLevelAssumed
        ? t(
            "Falta el nivel de objeto (copia con Ctrl+Alt+C para filtrar por su nivel exacto; mostrando hasta nv. 100).",
            "Missing item level (copy with Ctrl+Alt+C to filter by exact ilvl; showing up to ilvl 100).",
          )
        : null,
      ...extra,
    };
  };

  if (!classInfo || tagGroupIndex === null) {
    return baseReport({
      craftStatus: selection.tool.kind === "none" ? "idle" : "blocked",
      craftStatusReason: t(
        "Esta clase de objeto no tiene tabla de modificadores aleatorios.",
        "This item class has no random modifier pool.",
      ),
    });
  }

  const tagGroupKey = String(tagGroupIndex);
  const existingFamilies = new Set(inspectedAffixes.flatMap((a) => a.families));
  const existingHomogeniseTags = expandSemanticTags(inspectedAffixes.flatMap((a) => a.tags));
  const omenNamesForMarket = activeOmens.map((o) => o.en);

  // Comprobaciones globales de bloqueo por estado del objeto (corrupto, reflejado, santificado, único…).
  const state = item.craftingState;
  const checkItemMutable = (allowChaosOnLocked = false, allowUnique = false): string | null => {
    if (state?.unidentified) {
      return t("El objeto está sin identificar.", "The item is unidentified.");
    }
    if (state?.corrupted || state?.doubleCorrupted) {
      return t("El objeto está corrupto y ya no admite monedas.", "The item is corrupted and cannot be modified.");
    }
    if (state?.mirrored) {
      return t("El objeto está reflejado y no puede modificarse.", "The item is mirrored and cannot be modified.");
    }
    if (state?.sanctified) {
      return t("El objeto está santificado y no puede modificarse.", "The item is sanctified and cannot be modified.");
    }
    if (state?.unmodifiable) {
      return t("El objeto declara que no es modificable.", "The item is marked unmodifiable.");
    }
    if (state?.unmodifiableExceptChaos && !allowChaosOnLocked) {
      return t("Solo admite acciones de caos.", "Only modifiable by Chaos actions.");
    }
    if (item.rarity === "unique" && !allowUnique) {
      return t("Los objetos únicos no admiten modificadores aleatorios de rareza.", "Unique items cannot roll random affix modifiers.");
    }
    return null;
  };

  // 1. Sin moneda marcada: explorar todo lo que aún puede salir en la pieza.
  if (selection.tool.kind === "none") {
    if (item.rarity === "unique") {
      return baseReport({
        craftStatusReason: t(
          "Pieza única: sus líneas son fijas de ese único.",
          "Unique item: its modifiers are fixed to that unique.",
        ),
      });
    }
    const maxRollP = classInfo.canBeRare ? classInfo.maxRarePrefixes : classInfo.maxMagicPrefixes;
    const maxRollS = classInfo.canBeRare ? classInfo.maxRareSuffixes : classInfo.maxMagicSuffixes;
    const allowP = prefixCount < maxRollP;
    const allowS = suffixCount < maxRollS;
    const built = buildCandidates({
      catalog,
      domain: classInfo.domain,
      includeDesecratedDomain: false,
      onlyAbyssLord: null,
      tagGroupKey,
      effectiveIlvl: effectiveItemLevel,
      minModLevel: 1,
      blockedFamilies: existingFamilies,
      allowPrefixes: allowP,
      allowSuffixes: allowS,
      homogeniseTags: null,
      excludeModTags: new Set(),
      chancesKnown: true,
      searchQuery: selection.search ?? "",
      lang,
    });
    return baseReport({
      candidatePrefixes: built.prefixes,
      candidateSuffixes: built.suffixes,
      totalEligiblePrefixWeight: built.totalPrefixWeight,
      totalEligibleSuffixWeight: built.totalSuffixWeight,
    });
  }

  // 2. Orbes básicos y especiales.
  if (selection.tool.kind === "currency") {
    const toolCurrency = selection.tool;
    const currency = catalog.currencies.find((c) => c.id === toolCurrency.id);
    if (!currency) return baseReport({ craftStatus: "blocked" });
    const variant: InspectorCurrencyTierVariant =
      currency.variants.find((v) => v.id === toolCurrency.variant) ?? currency.variants[0]!;
    const activeToolLabel = en ? variant.en : variant.es;
    const activeCurrencyMarketNames = [variant.en, ...omenNamesForMarket];

    const lockReason = checkItemMutable(
      currency.id === "chaos",
      currency.id === "divine" || currency.id === "vaal",
    );
    if (lockReason) {
      return baseReport({
        craftStatus: "blocked",
        craftStatusReason: lockReason,
        activeToolLabel,
        activeCurrencyMarketNames,
      });
    }

    const addAffixOmen = activeOmens.find((o) => o.addAffix)?.addAffix ?? null;
    const removeAffixOmen = activeOmens.find((o) => o.removeAffix)?.removeAffix ?? null;
    const homogenise = activeOmens.some((o) => o.homogenise);
    const removeLowest = activeOmens.some((o) => o.removeLowest);
    const excludeTags = new Set(activeOmens.map((o) => o.excludeModTag).filter((x): x is string => Boolean(x)));

    if (homogenise && existingHomogeniseTags.size === 0) {
      return baseReport({
        craftStatus: "blocked",
        craftStatusReason: t(
          "El augurio homogeneizado requiere al menos un modificador actual con etiqueta reconocida.",
          "Homogenising Omen requires at least one existing modifier with a recognized tag.",
        ),
        activeToolLabel,
        activeCurrencyMarketNames,
      });
    }

    switch (currency.id) {
      case "transmutation": {
        if (item.rarity !== "normal") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto normal (blanco).", "Requires a Normal item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const built = buildCandidates({
          catalog,
          domain: classInfo.domain,
          includeDesecratedDomain: false,
          onlyAbyssLord: null,
          tagGroupKey,
          effectiveIlvl: effectiveItemLevel,
          minModLevel: variant.minModLevel,
          blockedFamilies: new Set(),
          allowPrefixes: true,
          allowSuffixes: true,
          homogeniseTags: null,
          excludeModTags: new Set(),
          chancesKnown: true,
          searchQuery: selection.search ?? "",
          lang,
        });
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          activeToolLabel,
          activeCurrencyMarketNames,
          candidatePrefixes: built.prefixes,
          candidateSuffixes: built.suffixes,
          totalEligiblePrefixWeight: built.totalPrefixWeight,
          totalEligibleSuffixWeight: built.totalSuffixWeight,
        });
      }

      case "augmentation": {
        if (item.rarity !== "magic") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto mágico (azul).", "Requires a Magic item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const openP = prefixCount < classInfo.maxMagicPrefixes;
        const openS = suffixCount < classInfo.maxMagicSuffixes;
        if (!openP && !openS) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t(
              "Este objeto mágico ya tiene 1 prefijo y 1 sufijo (sin huecos mágicos libres).",
              "This Magic item already has 1 prefix and 1 suffix (no free magic slots).",
            ),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const built = buildCandidates({
          catalog,
          domain: classInfo.domain,
          includeDesecratedDomain: false,
          onlyAbyssLord: null,
          tagGroupKey,
          effectiveIlvl: effectiveItemLevel,
          minModLevel: variant.minModLevel,
          blockedFamilies: existingFamilies,
          allowPrefixes: openP,
          allowSuffixes: openS,
          homogeniseTags: null,
          excludeModTags: new Set(),
          chancesKnown: true,
          searchQuery: selection.search ?? "",
          lang,
        });
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          activeToolLabel,
          activeCurrencyMarketNames,
          candidatePrefixes: built.prefixes,
          candidateSuffixes: built.suffixes,
          totalEligiblePrefixWeight: built.totalPrefixWeight,
          totalEligibleSuffixWeight: built.totalSuffixWeight,
        });
      }

      case "regal": {
        if (!classInfo.canBeRare) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Esta clase de objeto solo admite rareza mágica.", "This item class can only be Magic."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        if (item.rarity !== "magic") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto mágico (azul).", "Requires a Magic item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const allowP = (addAffixOmen === null || addAffixOmen === "prefix") && prefixCount < classInfo.maxRarePrefixes;
        const allowS = (addAffixOmen === null || addAffixOmen === "suffix") && suffixCount < classInfo.maxRareSuffixes;
        const built = buildCandidates({
          catalog,
          domain: classInfo.domain,
          includeDesecratedDomain: false,
          onlyAbyssLord: null,
          tagGroupKey,
          effectiveIlvl: effectiveItemLevel,
          minModLevel: variant.minModLevel,
          blockedFamilies: existingFamilies,
          allowPrefixes: allowP,
          allowSuffixes: allowS,
          homogeniseTags: homogenise ? existingHomogeniseTags : null,
          excludeModTags: new Set(),
          chancesKnown: true,
          searchQuery: selection.search ?? "",
          lang,
        });
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          activeToolLabel,
          activeCurrencyMarketNames,
          candidatePrefixes: built.prefixes,
          candidateSuffixes: built.suffixes,
          totalEligiblePrefixWeight: built.totalPrefixWeight,
          totalEligibleSuffixWeight: built.totalSuffixWeight,
        });
      }

      case "alchemy": {
        if (!classInfo.canBeRare) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Esta clase de objeto no puede ser rara.", "This item class cannot become Rare."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        if (item.rarity !== "normal" && item.rarity !== "magic") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto normal o mágico.", "Requires a Normal or Magic item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const onMagic = item.rarity === "magic" && inspectedAffixes.length > 0;
        if (onMagic) {
          for (const a of inspectedAffixes) {
            if (!a.fractured) {
              a.atRiskOfRemoval = true;
              a.targetActionPercent = 100;
            }
          }
        }
        const built = buildCandidates({
          catalog,
          domain: classInfo.domain,
          includeDesecratedDomain: false,
          onlyAbyssLord: null,
          tagGroupKey,
          effectiveIlvl: effectiveItemLevel,
          minModLevel: 1,
          blockedFamilies: onMagic ? new Set() : existingFamilies,
          allowPrefixes: true,
          allowSuffixes: true,
          homogeniseTags: null,
          excludeModTags: new Set(),
          chancesKnown: true,
          searchQuery: selection.search ?? "",
          lang,
        });
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          isDestructive: onMagic,
          destructiveReason: onMagic
            ? t(
                "Cuidado: en un objeto mágico, el Orbe de alquimia sustituye sus modificadores actuales por 4 nuevos al azar.",
                "Warning: on a Magic item, an Orb of Alchemy replaces its current modifiers with 4 new random modifiers.",
              )
            : null,
          activeToolLabel,
          activeCurrencyMarketNames,
          candidatePrefixes: built.prefixes,
          candidateSuffixes: built.suffixes,
          totalEligiblePrefixWeight: built.totalPrefixWeight,
          totalEligibleSuffixWeight: built.totalSuffixWeight,
        });
      }

      case "exalted": {
        if (item.rarity !== "rare") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto raro (amarillo).", "Requires a Rare item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const allowP = (addAffixOmen === null || addAffixOmen === "prefix") && freePrefixes > 0;
        const allowS = (addAffixOmen === null || addAffixOmen === "suffix") && freeSuffixes > 0;
        if (!allowP && !allowS) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason:
              addAffixOmen === "prefix"
                ? t("No quedan huecos de prefijo libres para exaltación izquierda.", "No free prefix slots left for Sinistral Exaltation.")
                : addAffixOmen === "suffix"
                  ? t("No quedan huecos de sufijo libres para exaltación derecha.", "No free suffix slots left for Dextral Exaltation.")
                  : t("El objeto raro ya tiene todos sus huecos de prefijo y sufijo llenos.", "This Rare item already has all prefix and suffix slots full."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const built = buildCandidates({
          catalog,
          domain: classInfo.domain,
          includeDesecratedDomain: false,
          onlyAbyssLord: null,
          tagGroupKey,
          effectiveIlvl: effectiveItemLevel,
          minModLevel: variant.minModLevel,
          blockedFamilies: existingFamilies,
          allowPrefixes: allowP,
          allowSuffixes: allowS,
          homogeniseTags: homogenise ? existingHomogeniseTags : null,
          excludeModTags: new Set(),
          chancesKnown: true,
          searchQuery: selection.search ?? "",
          lang,
        });
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          activeToolLabel,
          activeCurrencyMarketNames,
          candidatePrefixes: built.prefixes,
          candidateSuffixes: built.suffixes,
          totalEligiblePrefixWeight: built.totalPrefixWeight,
          totalEligibleSuffixWeight: built.totalSuffixWeight,
        });
      }

      case "chaos": {
        if (item.rarity !== "rare") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto raro (amarillo).", "Requires a Rare item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const waystoneFullReroll = excludeTags.size > 0 && classInfo.id === "Map";
        const removable = waystoneFullReroll
          ? markRemovableAffixes(inspectedAffixes, () => true, false)
          : markRemovableAffixes(
              inspectedAffixes,
              (a) => (removeAffixOmen ? a.affix === removeAffixOmen : true),
              removeLowest,
            );
        if (removable.length === 0) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t(
              "No hay modificadores eliminables compatibles en esta pieza.",
              "No removable modifiers match on this item.",
            ),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        // Si prefijos estaban 3/3 y solo puede borrarse un sufijo (`Dextral Erasure` o `Whittling` sobre un sufijo), los prefijos siguen llenos.
        const canFreePrefix = removable.some((a) => a.affix === "prefix" || a.affix === "unknown");
        const canFreeSuffix = removable.some((a) => a.affix === "suffix" || a.affix === "unknown");
        const allowP = waystoneFullReroll || freePrefixes > 0 || canFreePrefix;
        const allowS = waystoneFullReroll || freeSuffixes > 0 || canFreeSuffix;

        // Si un único mod concreto va a borrarse al 100 % (p. ej. `Augurio de tallado`), su familia vuelve a quedar disponible.
        const familiesAfterRemoval = new Set(existingFamilies);
        if (waystoneFullReroll) {
          familiesAfterRemoval.clear();
        } else if (removable.length === 1) {
          for (const fam of removable[0]!.families) familiesAfterRemoval.delete(fam);
        }

        const built = buildCandidates({
          catalog,
          domain: classInfo.domain,
          includeDesecratedDomain: false,
          onlyAbyssLord: null,
          tagGroupKey,
          effectiveIlvl: effectiveItemLevel,
          minModLevel: variant.minModLevel,
          blockedFamilies: familiesAfterRemoval,
          allowPrefixes: allowP,
          allowSuffixes: allowS,
          homogeniseTags: null,
          excludeModTags: excludeTags,
          chancesKnown: true,
          searchQuery: selection.search ?? "",
          lang,
        });

        const destructiveReason = waystoneFullReroll
          ? t(
              "Destructivo: reemplaza todos los modificadores actuales de la piedra guía.",
              "Destructive: replaces all existing modifiers on the Waystone.",
            )
          : removeLowest && removable.length === 1
            ? t(
                `Destructivo (Tallado): eliminará el modificador de menor nivel («${removable[0]!.text.split("\n")[0]}») antes de añadir uno nuevo.`,
                `Destructive (Whittling): will remove the lowest-level modifier (“${removable[0]!.text.split("\n")[0]}”) before adding a new one.`,
              )
            : t(
                `Destructivo: elimina 1 de los ${removable.length} modificadores marcados en rojo antes de añadir otro.`,
                `Destructive: removes 1 of the ${removable.length} red-marked modifiers before adding a new one.`,
              );

        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          isDestructive: true,
          destructiveReason,
          activeToolLabel,
          activeCurrencyMarketNames,
          candidatePrefixes: built.prefixes,
          candidateSuffixes: built.suffixes,
          totalEligiblePrefixWeight: built.totalPrefixWeight,
          totalEligibleSuffixWeight: built.totalSuffixWeight,
        });
      }

      case "annulment": {
        if (item.rarity !== "magic" && item.rarity !== "rare") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto mágico o raro.", "Requires a Magic or Rare item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const onlyDesecrated = activeOmens.some((o) => o.removeDesecratedOnly);
        const removable = markRemovableAffixes(inspectedAffixes, (a) => {
          if (onlyDesecrated && !a.desecrated) return false;
          if (removeAffixOmen && a.affix !== removeAffixOmen) return false;
          return true;
        });
        if (removable.length === 0) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t(
              "No hay modificadores eliminables compatibles en esta pieza.",
              "No removable modifiers match on this item.",
            ),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          isDestructive: true,
          destructiveReason: t(
            `Destructivo: elimina al azar 1 de los ${removable.length} modificadores marcados arriba (${round1(100 / removable.length)} % cada uno) sin añadir ninguno.`,
            `Destructive: randomly removes 1 of the ${removable.length} highlighted modifiers above (${round1(100 / removable.length)}% each) without adding a new one.`,
          ),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }

      case "divine": {
        if (inspectedAffixes.length === 0 && implicitsAndRunes.length === 0) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("La pieza no tiene valores numéricos que volver a tirar.", "The item has no modifier values to reroll."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const sanctifies = activeOmens.some((o) => o.id === "omen-of-sanctification");
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: sanctifies
            ? t(
                "Vuelve a tirar los valores dentro de los grados actuales y santifica el objeto raro (bloqueándolo después).",
                "Rerolls values within current tiers and Sanctifies the Rare item (locking it afterwards).",
              )
            : en
              ? currency.descEn
              : currency.descEs,
          isDestructive: sanctifies,
          destructiveReason: sanctifies
            ? t("Santificar bloquea el objeto para futuros crafteos.", "Sanctifying locks the item from further crafting.")
            : null,
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }

      case "fracturing": {
        if (!classInfo.canBeRare || item.rarity !== "rare") {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("Requiere un objeto raro.", "Requires a Rare item."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        if (state?.fractured || inspectedAffixes.some((a) => a.fractured)) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t("El objeto ya está fracturado.", "The item is already fractured."),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const fracturable = inspectedAffixes.filter((a) => !a.desecrated && !a.mutated);
        if (fracturable.length < 4) {
          return baseReport({
            craftStatus: "blocked",
            craftStatusReason: t(
              `Requiere al menos 4 modificadores fracturables (tiene ${fracturable.length}).`,
              `Requires at least 4 fracturable modifiers (currently has ${fracturable.length}).`,
            ),
            activeToolLabel,
            activeCurrencyMarketNames,
          });
        }
        const pct = round1(100 / fracturable.length);
        for (const a of fracturable) a.targetActionPercent = pct;
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: t(
            `Fijará para siempre 1 de los ${fracturable.length} modificadores actuales (${pct} % cada uno).`,
            `Permanently locks 1 of the ${fracturable.length} current modifiers (${pct}% each).`,
          ),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }

      case "vaal": {
        for (const a of inspectedAffixes) {
          if (!a.fractured) a.atRiskOfRemoval = true;
        }
        return baseReport({
          craftStatus: "compatible",
          craftStatusReason: en ? currency.descEn : currency.descEs,
          isDestructive: true,
          destructiveReason: t(
            "Irreversible: corrompe la pieza (puede no hacer nada, añadir un implícito/engarce o rehacer modificadores) e impide seguir crafteándola.",
            "Irreversible: corrupts the item (may do nothing, add an implicit/socket, or reroll modifiers) and prevents any further crafting.",
          ),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }
    }
  }

  // 3. Esencia o Aleación seleccionada.
  if (selection.tool.kind === "essence") {
    const toolEssence = selection.tool;
    const essence = catalog.essences.find((e) => e.id === toolEssence.id);
    if (!essence) return baseReport({ craftStatus: "blocked" });
    const activeToolLabel = en ? essence.en : essence.es;
    const activeCurrencyMarketNames = [essence.en, ...omenNamesForMarket];

    const lockReason = checkItemMutable();
    if (lockReason) {
      return baseReport({
        craftStatus: "blocked",
        craftStatusReason: lockReason,
        activeToolLabel,
        activeCurrencyMarketNames,
      });
    }

    const outcome = essence.outcomes.find((o) => o.classes.includes(classInfo.id));
    if (!outcome) {
      return baseReport({
        craftStatus: "blocked",
        craftStatusReason: t(
          "Esta esencia no se aplica a esta clase de objeto.",
          "This Essence cannot be applied to this item class.",
        ),
        activeToolLabel,
        activeCurrencyMarketNames,
      });
    }

    const requiredRarity = essence.replacesRareMod ? "rare" : "magic";
    if (item.rarity !== requiredRarity) {
      return baseReport({
        craftStatus: "blocked",
        craftStatusReason: essence.replacesRareMod
          ? t(
              "Esta esencia/aleación requiere un objeto raro (elimina un modificador al azar y garantiza el suyo).",
              "This Essence/Alloy requires a Rare item (removes a random mod and guarantees its own).",
            )
          : t(
              "Esta esencia requiere un objeto mágico (lo mejora a raro garantizando este modificador).",
              "This Essence requires a Magic item (upgrades it to Rare with this guaranteed mod).",
            ),
        activeToolLabel,
        activeCurrencyMarketNames,
      });
    }

    const removeAffixOmen = activeOmens.find((o) => o.removeAffix)?.removeAffix ?? null;
    let isDestructive = false;
    let destructiveReason: string | null = null;

    if (essence.replacesRareMod) {
      const removable = markRemovableAffixes(inspectedAffixes, (a) =>
        removeAffixOmen ? a.affix === removeAffixOmen : true,
      );
      if (removable.length === 0) {
        return baseReport({
          craftStatus: "blocked",
          craftStatusReason: t(
            "No hay modificadores eliminables compatibles en el objeto raro.",
            "No compatible removable modifiers on this Rare item.",
          ),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }
      if (outcome.affix === "prefix" && freePrefixes === 0 && !removable.some((a) => a.affix === "prefix" || a.affix === "unknown")) {
        return baseReport({
          craftStatus: "blocked",
          craftStatusReason: t(
            "El resultado garantizado es un prefijo, pero los prefijos están llenos y el augurio solo elimina sufijos.",
            "The guaranteed outcome is a prefix, but prefixes are full and the active Omen only removes suffixes.",
          ),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }
      if (outcome.affix === "suffix" && freeSuffixes === 0 && !removable.some((a) => a.affix === "suffix" || a.affix === "unknown")) {
        return baseReport({
          craftStatus: "blocked",
          craftStatusReason: t(
            "El resultado garantizado es un sufijo, pero los sufijos están llenos y el augurio solo elimina prefijos.",
            "The guaranteed outcome is a suffix, but suffixes are full and the active Omen only removes prefixes.",
          ),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }
      isDestructive = true;
      destructiveReason = t(
        `Destructivo: elimina al azar 1 de los ${removable.length} modificadores marcados en rojo para añadir el modificador garantizado.`,
        `Destructive: removes 1 of the ${removable.length} red-marked modifiers at random to add the guaranteed modifier.`,
      );
    } else {
      if (outcome.affix === "prefix" && prefixCount >= classInfo.maxRarePrefixes) {
        return baseReport({
          craftStatus: "blocked",
          craftStatusReason: t("No queda hueco de prefijo libre.", "No free prefix slot left."),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }
      if (outcome.affix === "suffix" && suffixCount >= classInfo.maxRareSuffixes) {
        return baseReport({
          craftStatus: "blocked",
          craftStatusReason: t("No queda hueco de sufijo libre.", "No free suffix slot left."),
          activeToolLabel,
          activeCurrencyMarketNames,
        });
      }
    }

    const guaranteedText = en ? outcome.en : outcome.es;
    const guaranteedEntry: InspectedCandidateMod = {
      id: `${essence.id}:${outcome.affix}`,
      affix: outcome.affix === "suffix" ? "suffix" : "prefix",
      isAbyssal: false,
      abyssLord: null,
      bestText: guaranteedText,
      bestTier: 1,
      worstTier: 1,
      totalTiersInFamily: 1,
      bestIlvl: outcome.ilvl,
      totalWeight: 1,
      chancePercent: 100,
      guaranteed: true,
      tags: outcome.tags,
      eligibleTiers: [
        {
          tier: 1,
          ilvl: outcome.ilvl,
          text: guaranteedText,
          name: activeToolLabel,
          weight: 1,
          chancePercent: 100,
          eligibleAtIlvl: true,
        },
      ],
      allTiers: [],
    };

    return baseReport({
      craftStatus: "compatible",
      craftStatusReason: essence.replacesRareMod
        ? t("Sustituye un modificador del raro por este efecto garantizado.", "Replaces a modifier on the Rare item with this guaranteed effect.")
        : t("Mejora el objeto mágico a raro garantizando este efecto.", "Upgrades the Magic item to Rare guaranteeing this effect."),
      isDestructive,
      destructiveReason,
      activeToolLabel,
      activeCurrencyMarketNames,
      candidatePrefixes: outcome.affix === "prefix" ? [guaranteedEntry] : [],
      candidateSuffixes: outcome.affix === "suffix" ? [guaranteedEntry] : [],
      guaranteedEither: outcome.affix === "both" ? [guaranteedEntry] : [],
    });
  }

  // 4. Hueso abisal (`Pozo de las Almas`).
  const toolBone = selection.tool;
  const bone = catalog.bones.find((b) => b.id === toolBone.id);
  if (!bone) return baseReport({ craftStatus: "blocked" });
  const activeToolLabel = en ? bone.en : bone.es;
  const activeCurrencyMarketNames = [bone.en, ...omenNamesForMarket];

  const lockReason = checkItemMutable();
  if (lockReason) {
    return baseReport({
      craftStatus: "blocked",
      craftStatusReason: lockReason,
      activeToolLabel,
      activeCurrencyMarketNames,
    });
  }
  if (!bone.classes.includes(classInfo.id)) {
    return baseReport({
      craftStatus: "blocked",
      craftStatusReason: t("Este hueso abisal no sirve para esta clase de objeto.", "This Abyssal Bone does not work on this item class."),
      activeToolLabel,
      activeCurrencyMarketNames,
    });
  }
  if (item.rarity !== "rare") {
    return baseReport({
      craftStatus: "blocked",
      craftStatusReason: t("La profanación con huesos abisales requiere un objeto raro.", "Desecrating with Abyssal Bones requires a Rare item."),
      activeToolLabel,
      activeCurrencyMarketNames,
    });
  }
  if (bone.maxItemLevel !== null && itemLevel !== null && itemLevel > bone.maxItemLevel) {
    return baseReport({
      craftStatus: "blocked",
      craftStatusReason: t(
        `Este hueso solo admite objetos hasta nivel ${bone.maxItemLevel} (la pieza es nv. ${itemLevel}). Usa la variante preservada o antigua.`,
        `This bone only works on items up to level ${bone.maxItemLevel} (item is ilvl ${itemLevel}). Use the Preserved or Ancient variant.`,
      ),
      activeToolLabel,
      activeCurrencyMarketNames,
    });
  }

  const addAffixOmen = activeOmens.find((o) => o.addAffix)?.addAffix ?? null;
  const putrefaction = activeOmens.some((o) => o.putrefaction);
  const omenLord = activeOmens.find((o) => o.abyssLord)?.abyssLord ?? null;
  const onlyAbyssLord: AbyssLordKind | null = bone.abyssLord ?? omenLord;

  let isDestructive = false;
  let destructiveReason: string | null = null;
  if (putrefaction) {
    markRemovableAffixes(inspectedAffixes, () => true);
    isDestructive = true;
    destructiveReason = t(
      "Putrefacción: reemplaza TODOS los modificadores actuales y corrompe la pieza.",
      "Putrefaction: replaces ALL existing modifiers and Corrupts the item.",
    );
  } else {
    const targetSideFull =
      addAffixOmen === "prefix"
        ? freePrefixes === 0
        : addAffixOmen === "suffix"
          ? freeSuffixes === 0
          : freePrefixes === 0 && freeSuffixes === 0;
    if (targetSideFull) {
      const removable = markRemovableAffixes(inspectedAffixes, (a) =>
        addAffixOmen ? a.affix === addAffixOmen : true,
      );
      isDestructive = true;
      destructiveReason = t(
        `Sin huecos libres: profanar reemplazará 1 de los ${removable.length} modificadores marcados en rojo.`,
        `No free slots: desecrating will replace 1 of the ${removable.length} red-marked modifiers.`,
      );
    }
  }

  const allowP = addAffixOmen === null || addAffixOmen === "prefix";
  const allowS = addAffixOmen === null || addAffixOmen === "suffix";
  const built = buildCandidates({
    catalog,
    domain: classInfo.domain,
    includeDesecratedDomain: true,
    onlyAbyssLord,
    tagGroupKey,
    effectiveIlvl: effectiveItemLevel,
    minModLevel: bone.minModLevel,
    blockedFamilies: putrefaction ? new Set() : existingFamilies,
    allowPrefixes: allowP,
    allowSuffixes: allowS,
    homogeniseTags: null,
    excludeModTags: new Set(),
    chancesKnown: false,
    searchQuery: selection.search ?? "",
    lang,
  });

  return baseReport({
    craftStatus: "compatible",
    craftStatusReason: t(
      "El Pozo de las Almas ofrece elegir entre opciones regulares y profanadas (◆).",
      "The Well of Souls offers choices from regular and Desecrated (◆) modifiers.",
    ),
    isDestructive,
    destructiveReason,
    activeToolLabel,
    activeCurrencyMarketNames,
    candidatePrefixes: built.prefixes,
    candidateSuffixes: built.suffixes,
    totalEligiblePrefixWeight: built.totalPrefixWeight,
    totalEligibleSuffixWeight: built.totalSuffixWeight,
    chancesKnown: false,
    chancesNote: t(
      "Los modificadores con ◆ son exclusivos del Pozo de las Almas; el juego no publica sus probabilidades exactas.",
      "Modifiers marked ◆ are exclusive to the Well of Souls; the game does not publish their exact weights.",
    ),
  });
}

/** Atajo directo desde texto crudo copiado del portapapeles (`Ctrl+C` o `Ctrl+Alt+C`, ES o EN). */
export function inspectPastedItemText(
  rawText: string,
  catalog: CraftingInspectorCatalog,
  selection: InspectorCraftSelection = { tool: { kind: "none" }, omenIds: [] },
  lang: InspectorLang = "es",
): InspectedItemReport {
  const parsed = parseItemText(rawText);
  if (!parsed.recognized) {
    return {
      recognized: false,
      item: parsed.item,
      warnings: parsed.warnings,
      classInfo: null,
      resolvedBaseName: parsed.item.baseType,
      tagGroupIndex: null,
      itemLevel: null,
      effectiveItemLevel: 100,
      itemLevelAssumed: true,
      weapon: null,
      maxPrefixes: 0,
      maxSuffixes: 0,
      prefixCount: 0,
      suffixCount: 0,
      unclassifiedCount: 0,
      freePrefixes: 0,
      freeSuffixes: 0,
      prefixes: [],
      suffixes: [],
      unclassified: [],
      implicitsAndRunes: [],
      specialLines: [],
      uniqueModifiers: [],
      craftStatus: "blocked",
      craftStatusReason:
        lang === "en"
          ? "No Path of Exile 2 item text detected in the clipboard."
          : "No se ha detectado ningún objeto copiado de Path of Exile 2.",
      isDestructive: false,
      destructiveReason: null,
      activeToolLabel: null,
      activeCurrencyMarketNames: [],
      activeCurrencyDisplayNames: {},
      candidatePrefixes: [],
      candidateSuffixes: [],
      guaranteedEither: [],
      totalEligiblePrefixWeight: 0,
      totalEligibleSuffixWeight: 0,
      chancesKnown: false,
      chancesNote: null,
    };
  }
  const report = inspectCraftItem(parsed.item, catalog, selection, lang);
  return { ...report, warnings: parsed.warnings };
}
