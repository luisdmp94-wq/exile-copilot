/**
 * Recetas guiadas paso a paso de crafteo (ES / EN) sobre el motor real del
 * inspector (`shared/craftingInspector.ts`), 100 % determinista y sin IA.
 *
 * Cubre:
 * - Anillo (`ring`)
 * - Casco de Escudo de energía (`es_helmet`)
 * - Armadura corporal de Armadura pura (`ar_body`)
 * - Armadura corporal de Evasión pura (`ev_body`)
 *
 * Todas las probabilidades `%` salen directamente de los pesos reales de
 * `server/data/craftingInspector.json` (1.0.1.2.2).
 */
import {
  applicableEssencesForClass,
  inspectPastedItemText,
  type InspectedCandidateMod,
  type InspectedCurrentAffix,
  type InspectedItemReport,
  type InspectorLang,
} from "./craftingInspector.js";
import type { CraftingInspectorCatalog } from "./craftingInspectorCatalog.js";

export type GuidedRecipeId = "ring" | "es_helmet" | "ar_body" | "ev_body";

export interface GuidedRecipeGoalDef {
  id: string;
  labelEs: string;
  labelEn: string;
  affixHint: "prefix" | "suffix" | "either";
  defaultOn: boolean;
  tags: string[];
  /** Coincidencia sobre el texto EN o ES del modificador. */
  matchEn: RegExp;
  matchEs: RegExp;
}

export interface GuidedRecipeDef {
  id: GuidedRecipeId;
  classId: string;
  defenceTag?: "int_armour" | "str_armour" | "dex_armour";
  shortEs: string;
  shortEn: string;
  titleEs: string;
  titleEn: string;
  idealIlvl: number;
  baseHintEs: string;
  baseHintEn: string;
  /** Cabecera sintética en inglés para calcular `%` reales aunque no haya pieza copiada. */
  sampleNormalEn: string;
  goals: GuidedRecipeGoalDef[];
}

export const GUIDED_CRAFTING_RECIPES: readonly GuidedRecipeDef[] = [
  {
    id: "ring",
    classId: "Ring",
    shortEs: "Anillo",
    shortEn: "Ring",
    titleEs: "Anillo equilibrado (vida, resis y daño)",
    titleEn: "All-round Ring (life, res & damage)",
    idealIlvl: 75,
    baseHintEs: "Base recomendada: Anillo de rubí/zafiro/topacio, amatista o prismático (nv. 75+).",
    baseHintEn: "Suggested base: Ruby/Sapphire/Topaz, Amethyst or Prismatic Ring (ilvl 75+).",
    sampleNormalEn: "Item Class: Rings\nRarity: Normal\nRuby Ring\n--------\nItem Level: 82",
    goals: [
      {
        id: "life",
        labelEs: "Vida máxima",
        labelEn: "Max life",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["life"],
        matchEn: /to maximum life\b/i,
        matchEs: /a la vida máxima\b/i,
      },
      {
        id: "elem_res",
        labelEs: "Resistencias elementales",
        labelEn: "Elemental res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["fire_resistance", "cold_resistance", "lightning_resistance", "elemental_resistance"],
        matchEn: /to (?:fire|cold|lightning|all elemental) resistances?\b/i,
        matchEs: /a la resistencia al (?:fuego|hielo|rayo)|a todas las resistencias elementales/i,
      },
      {
        id: "chaos_res",
        labelEs: "Resistencia al caos",
        labelEn: "Chaos res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["chaos_resistance"],
        matchEn: /to chaos resistance\b/i,
        matchEs: /a la resistencia al caos\b/i,
      },
      {
        id: "flat_attack",
        labelEs: "Daño plano de ataques",
        labelEn: "Flat attack dmg",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["attack"],
        matchEn: /adds \d+.*damage to attacks/i,
        matchEs: /agrega de .* de daño .* a los ataques/i,
      },
      {
        id: "mana",
        labelEs: "Maná máximo",
        labelEn: "Max mana",
        affixHint: "prefix",
        defaultOn: false,
        tags: ["mana"],
        matchEn: /to maximum mana\b/i,
        matchEs: /al maná máximo\b/i,
      },
      {
        id: "speed",
        labelEs: "Vel. ataque / lanzamiento",
        labelEn: "Attack / cast speed",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["speed"],
        matchEn: /increased (?:attack|cast) speed/i,
        matchEs: /velocidad de (?:ataque|lanzamiento) aumentada/i,
      },
      {
        id: "attributes",
        labelEs: "Atributos",
        labelEn: "Attributes",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["attribute"],
        matchEn: /to (?:strength|dexterity|intelligence|all attributes)\b/i,
        matchEs: /a (?:la fuerza|la destreza|la inteligencia|todos los atributos)\b/i,
      },
      {
        id: "rarity",
        labelEs: "Rareza de objetos",
        labelEn: "Item rarity",
        affixHint: "either",
        defaultOn: false,
        tags: ["drop"],
        matchEn: /rarity of items found/i,
        matchEs: /rareza de los objetos encontrados/i,
      },
    ],
  },
  {
    id: "es_helmet",
    classId: "Helmet",
    defenceTag: "int_armour",
    shortEs: "Casco ES",
    shortEn: "ES Helm",
    titleEs: "Casco de Escudo de energía puro",
    titleEn: "Pure Energy Shield Helmet",
    idealIlvl: 78,
    baseHintEs: "Base recomendada: casco puro de Escudo de energía (nv. 78+ para mejores grados).",
    baseHintEn: "Suggested base: pure Energy Shield helmet (ilvl 78+ for top tiers).",
    sampleNormalEn: "Item Class: Helmets\nRarity: Normal\nKamasan Tiara\n--------\nEnergy Shield: 80\nItem Level: 82",
    goals: [
      {
        id: "es",
        labelEs: "Escudo de energía (+ / %)",
        labelEn: "Energy Shield (+ / %)",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["energy_shield", "defences"],
        matchEn: /(?:to maximum energy shield|increased energy shield)/i,
        matchEs: /(?:al escudo de energía máximo|escudo de energía aumentado)/i,
      },
      {
        id: "elem_res",
        labelEs: "Resistencias elementales",
        labelEn: "Elemental res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["fire_resistance", "cold_resistance", "lightning_resistance", "elemental_resistance"],
        matchEn: /to (?:fire|cold|lightning|all elemental) resistances?\b/i,
        matchEs: /a la resistencia al (?:fuego|hielo|rayo)|a todas las resistencias elementales/i,
      },
      {
        id: "chaos_res",
        labelEs: "Resistencia al caos",
        labelEn: "Chaos res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["chaos_resistance"],
        matchEn: /to chaos resistance\b/i,
        matchEs: /a la resistencia al caos\b/i,
      },
      {
        id: "rarity",
        labelEs: "Rareza de objetos",
        labelEn: "Item rarity",
        affixHint: "either",
        defaultOn: true,
        tags: ["drop"],
        matchEn: /rarity of items found/i,
        matchEs: /rareza de los objetos encontrados/i,
      },
      {
        id: "crit",
        labelEs: "Probabilidad de crítico",
        labelEn: "Critical chance",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["critical"],
        matchEn: /increased critical hit chance/i,
        matchEs: /probabilidad de impacto crítico aumentada/i,
      },
      {
        id: "mana",
        labelEs: "Maná máximo",
        labelEn: "Max mana",
        affixHint: "prefix",
        defaultOn: false,
        tags: ["mana"],
        matchEn: /to maximum mana\b/i,
        matchEs: /al maná máximo\b/i,
      },
      {
        id: "attributes",
        labelEs: "Atributos",
        labelEn: "Attributes",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["attribute"],
        matchEn: /to (?:strength|dexterity|intelligence|all attributes)\b/i,
        matchEs: /a (?:la fuerza|la destreza|la inteligencia|todos los atributos)\b/i,
      },
    ],
  },
  {
    id: "ar_body",
    classId: "Body Armour",
    defenceTag: "str_armour",
    shortEs: "Pecho AR",
    shortEn: "AR Body",
    titleEs: "Armadura corporal (Armadura pura)",
    titleEn: "Pure Armour Body Armour",
    idealIlvl: 81,
    baseHintEs: "Base recomendada: coraza pura de Armadura (nv. 81+ para grados altos).",
    baseHintEn: "Suggested base: pure Armour chest (ilvl 81+ for top tiers).",
    sampleNormalEn: "Item Class: Body Armours\nRarity: Normal\nChampion Cuirass\n--------\nArmour: 420\nItem Level: 82",
    goals: [
      {
        id: "armour",
        labelEs: "Armadura (+ / %)",
        labelEn: "Armour (+ / %)",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["armour", "defences"],
        matchEn: /(?:to armour\b|increased armour)/i,
        matchEs: /(?:a la armadura\b|armadura aumentada)/i,
      },
      {
        id: "life",
        labelEs: "Vida máxima",
        labelEn: "Max life",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["life"],
        matchEn: /to maximum life\b/i,
        matchEs: /a la vida máxima\b/i,
      },
      {
        id: "elem_res",
        labelEs: "Resistencias elementales",
        labelEn: "Elemental res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["fire_resistance", "cold_resistance", "lightning_resistance", "elemental_resistance"],
        matchEn: /to (?:fire|cold|lightning|all elemental) resistances?\b/i,
        matchEs: /a la resistencia al (?:fuego|hielo|rayo)|a todas las resistencias elementales/i,
      },
      {
        id: "chaos_res",
        labelEs: "Resistencia al caos",
        labelEn: "Chaos res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["chaos_resistance"],
        matchEn: /to chaos resistance\b/i,
        matchEs: /a la resistencia al caos\b/i,
      },
      {
        id: "phys_dr",
        labelEs: "Reducción de daño físico",
        labelEn: "Phys damage reduction",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["physical"],
        matchEn: /additional physical damage reduction/i,
        matchEs: /reducción adicional de daño físico/i,
      },
      {
        id: "attributes",
        labelEs: "Atributos",
        labelEn: "Attributes",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["attribute"],
        matchEn: /to (?:strength|dexterity|intelligence|all attributes)\b/i,
        matchEs: /a (?:la fuerza|la destreza|la inteligencia|todos los atributos)\b/i,
      },
    ],
  },
  {
    id: "ev_body",
    classId: "Body Armour",
    defenceTag: "dex_armour",
    shortEs: "Pecho EV",
    shortEn: "EV Body",
    titleEs: "Armadura corporal (Evasión pura)",
    titleEn: "Pure Evasion Body Armour",
    idealIlvl: 81,
    baseHintEs: "Base recomendada: armadura pura de Evasión (nv. 81+ para grados altos).",
    baseHintEn: "Suggested base: pure Evasion chest (ilvl 81+ for top tiers).",
    sampleNormalEn: "Item Class: Body Armours\nRarity: Normal\nSleek Jacket\n--------\nEvasion Rating: 420\nItem Level: 82",
    goals: [
      {
        id: "evasion",
        labelEs: "Evasión (+ / %)",
        labelEn: "Evasion (+ / %)",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["evasion", "defences"],
        matchEn: /(?:to evasion rating|increased evasion rating)/i,
        matchEs: /(?:a la evasión\b|evasión aumentada)/i,
      },
      {
        id: "life",
        labelEs: "Vida máxima",
        labelEn: "Max life",
        affixHint: "prefix",
        defaultOn: true,
        tags: ["life"],
        matchEn: /to maximum life\b/i,
        matchEs: /a la vida máxima\b/i,
      },
      {
        id: "elem_res",
        labelEs: "Resistencias elementales",
        labelEn: "Elemental res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["fire_resistance", "cold_resistance", "lightning_resistance", "elemental_resistance"],
        matchEn: /to (?:fire|cold|lightning|all elemental) resistances?\b/i,
        matchEs: /a la resistencia al (?:fuego|hielo|rayo)|a todas las resistencias elementales/i,
      },
      {
        id: "chaos_res",
        labelEs: "Resistencia al caos",
        labelEn: "Chaos res",
        affixHint: "suffix",
        defaultOn: true,
        tags: ["chaos_resistance"],
        matchEn: /to chaos resistance\b/i,
        matchEs: /a la resistencia al caos\b/i,
      },
      {
        id: "deflect",
        labelEs: "Desviar / aguante",
        labelEn: "Deflect / recovery",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["defences", "evasion"],
        matchEn: /(?:deflect|stun threshold|faster start of|life regeneration)/i,
        matchEs: /(?:desv[ií]o|desviar|umbral de aturdimiento|regeneraci[oó]n de vida)/i,
      },
      {
        id: "attributes",
        labelEs: "Atributos",
        labelEn: "Attributes",
        affixHint: "suffix",
        defaultOn: false,
        tags: ["attribute"],
        matchEn: /to (?:strength|dexterity|intelligence|all attributes)\b/i,
        matchEs: /a (?:la fuerza|la destreza|la inteligencia|todos los atributos)\b/i,
      },
    ],
  },
];

export function defaultRecipeGoalsMap(): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const recipe of GUIDED_CRAFTING_RECIPES) {
    map[recipe.id] = recipe.goals.filter((g) => g.defaultOn).map((g) => g.id);
  }
  return map;
}

export function getGuidedRecipe(id: string): GuidedRecipeDef {
  return GUIDED_CRAFTING_RECIPES.find((r) => r.id === id) ?? GUIDED_CRAFTING_RECIPES[0]!;
}

/** Detecta automáticamente la receta más cercana a la pieza copiada. */
export function suggestRecipeForReport(
  report: InspectedItemReport | null,
  catalog: CraftingInspectorCatalog | null,
): GuidedRecipeId | null {
  if (!report || !report.recognized || !report.classInfo || !catalog) return null;
  if (report.classInfo.id === "Ring") return "ring";
  const groupTags =
    report.tagGroupIndex !== null ? new Set(catalog.tagGroups[report.tagGroupIndex] ?? []) : new Set<string>();
  if (report.classInfo.id === "Helmet") {
    if (groupTags.has("int_armour")) return "es_helmet";
    return null;
  }
  if (report.classInfo.id === "Body Armour") {
    if (groupTags.has("str_armour")) return "ar_body";
    if (groupTags.has("dex_armour")) return "ev_body";
  }
  return null;
}

function matchesGoal(text: string, goal: GuidedRecipeGoalDef): boolean {
  return goal.matchEn.test(text) || goal.matchEs.test(text);
}

function roundPct(value: number): number {
  return Math.round(value * 10) / 10;
}

function sumChanceForGoals(
  cands: InspectedCandidateMod[],
  goals: GuidedRecipeGoalDef[],
): number {
  let total = 0;
  for (const cand of cands) {
    if (cand.chancePercent === null) continue;
    if (goals.some((g) => matchesGoal(cand.bestText, g))) {
      total += cand.chancePercent;
    }
  }
  return Math.min(100, roundPct(total));
}

export interface GuidedRecipeAffixStatus {
  text: string;
  tier: number | null;
  totalTiers: number | null;
  affix: "prefix" | "suffix";
  matchedGoalLabel: string | null;
  fractured: boolean;
}

export interface GuidedRecipeChip {
  marketName: string;
  displayName: string;
}

export interface GuidedRecipeEvaluation {
  recipe: GuidedRecipeDef;
  lang: InspectorLang;
  hasMatchingItem: boolean;
  itemName: string | null;
  itemRarity: string | null;
  itemLevel: number | null;
  ilvlTooLow: boolean;
  selectedGoals: GuidedRecipeGoalDef[];
  matchedAffixes: GuidedRecipeAffixStatus[];
  extraAffixes: GuidedRecipeAffixStatus[];
  freePrefixes: number;
  freeSuffixes: number;
  nextStepTitle: string;
  nextStepDetail: string;
  nextStepTone: "ok" | "gold" | "warn" | "abyss";
  hitChancePercent: number | null;
  prefixHitChancePercent: number | null;
  suffixHitChancePercent: number | null;
  recommendedCurrencies: GuidedRecipeChip[];
  checklist: Array<{ done: boolean; current: boolean; text: string }>;
  recommendedMarketNames: string[];
  recommendedDisplayNames: Record<string, string>;
}

function pickBestMatchingEssence(
  catalog: CraftingInspectorCatalog,
  classId: string,
  goals: GuidedRecipeGoalDef[],
  lang: InspectorLang,
): { id: string; marketName: string; displayName: string; goalLabel: string } | null {
  if (goals.length === 0) return null;
  const essences = applicableEssencesForClass(catalog, classId);
  for (const goal of goals) {
    const found = essences.find(({ outcome }) => matchesGoal(outcome.en, goal) || matchesGoal(outcome.es, goal));
    if (found) {
      return {
        id: found.essence.id,
        marketName: found.essence.en,
        displayName: lang === "en" ? found.essence.en : found.essence.es,
        goalLabel: lang === "en" ? goal.labelEn : goal.labelEs,
      };
    }
  }
  return null;
}

function findCurrencyName(
  catalog: CraftingInspectorCatalog,
  id: string,
  lang: InspectorLang,
): GuidedRecipeChip | null {
  const entry = catalog.currencies.find((c) => c.id === id);
  if (!entry) return null;
  return { marketName: entry.en, displayName: lang === "en" ? entry.en : entry.es };
}

function findOmenName(
  catalog: CraftingInspectorCatalog,
  id: string,
  lang: InspectorLang,
): GuidedRecipeChip | null {
  const entry = catalog.omens.find((o) => o.id === id);
  if (!entry) return null;
  return { marketName: entry.en, displayName: lang === "en" ? entry.en : entry.es };
}

function findBoneForClass(
  catalog: CraftingInspectorCatalog,
  classId: string,
  lang: InspectorLang,
): GuidedRecipeChip | null {
  const wantedId =
    classId === "Ring"
      ? "Metadata/Items/Currency/AbyssalBenchTicketJewellery"
      : "Metadata/Items/Currency/AbyssalBenchTicketArmour";
  const bone = catalog.bones.find((b) => b.id === wantedId);
  if (!bone) return null;
  return { marketName: bone.en, displayName: lang === "en" ? bone.en : bone.es };
}

export function evaluateGuidedRecipe(
  catalog: CraftingInspectorCatalog | null,
  recipeId: string,
  selectedGoalIds: string[],
  rawText: string,
  report: InspectedItemReport | null,
  lang: InspectorLang,
): GuidedRecipeEvaluation | null {
  if (!catalog) return null;
  const recipe = getGuidedRecipe(recipeId);
  const selectedGoals = recipe.goals.filter((g) => selectedGoalIds.includes(g.id));
  const es = lang === "es";

  const hasMatchingItem = Boolean(
    report &&
      report.recognized &&
      report.classInfo?.id === recipe.classId &&
      report.item.rarity !== "unique",
  );

  const recommendedCurrencies: GuidedRecipeChip[] = [];
  const pushChip = (chip: GuidedRecipeChip | null) => {
    if (chip && !recommendedCurrencies.some((c) => c.marketName === chip.marketName)) {
      recommendedCurrencies.push(chip);
    }
  };

  const makeResult = (
    patch: Partial<GuidedRecipeEvaluation> & {
      nextStepTitle: string;
      nextStepDetail: string;
      nextStepTone: GuidedRecipeEvaluation["nextStepTone"];
      checklist: GuidedRecipeEvaluation["checklist"];
    },
  ): GuidedRecipeEvaluation => {
    const recommendedDisplayNames: Record<string, string> = {};
    for (const c of recommendedCurrencies) recommendedDisplayNames[c.marketName] = c.displayName;
    return {
      recipe,
      lang,
      hasMatchingItem,
      itemName: hasMatchingItem ? (report?.item.name ?? null) : null,
      itemRarity: hasMatchingItem ? (report?.item.rarity ?? null) : null,
      itemLevel: hasMatchingItem ? (report?.itemLevel ?? null) : null,
      ilvlTooLow: Boolean(
        hasMatchingItem && report?.itemLevel !== null && (report?.itemLevel ?? 0) < recipe.idealIlvl,
      ),
      selectedGoals,
      matchedAffixes: [],
      extraAffixes: [],
      freePrefixes: hasMatchingItem ? (report?.freePrefixes ?? 0) : 3,
      freeSuffixes: hasMatchingItem ? (report?.freeSuffixes ?? 0) : 3,
      hitChancePercent: null,
      prefixHitChancePercent: null,
      suffixHitChancePercent: null,
      recommendedCurrencies,
      recommendedMarketNames: recommendedCurrencies.map((c) => c.marketName),
      recommendedDisplayNames,
      ...patch,
    };
  };

  if (selectedGoals.length === 0) {
    return makeResult({
      nextStepTitle: es ? "Marca al menos 1 estadística objetivo" : "Tick at least 1 target stat",
      nextStepDetail: es
        ? "Elige arriba qué líneas quieres conseguir para calcular las probabilidades reales."
        : "Select the stats you want above to calculate real odds.",
      nextStepTone: "warn",
      checklist: [
        { done: false, current: true, text: es ? "Elegir objetivos" : "Pick goals" },
      ],
    });
  }

  // Sin pieza compatible copiada: calculamos desde una base Normal de ejemplo.
  if (!hasMatchingItem || !report) {
    const sim = inspectPastedItemText(
      recipe.sampleNormalEn,
      catalog,
      { tool: { kind: "currency", id: "transmutation", variant: "base" }, omenIds: [] },
      lang,
    );
    const pHit = sumChanceForGoals(sim.candidatePrefixes, selectedGoals);
    const sHit = sumChanceForGoals(sim.candidateSuffixes, selectedGoals);
    const bestEss = pickBestMatchingEssence(catalog, recipe.classId, selectedGoals, lang);
    pushChip(findCurrencyName(catalog, "transmutation", lang));
    pushChip(findCurrencyName(catalog, "augmentation", lang));
    pushChip(findCurrencyName(catalog, "regal", lang));
    if (bestEss) pushChip({ marketName: bestEss.marketName, displayName: bestEss.displayName });

    return makeResult({
      hitChancePercent: pHit > 0 || sHit > 0 ? Math.max(pHit, sHit) : null,
      prefixHitChancePercent: pHit,
      suffixHitChancePercent: sHit,
      nextStepTitle: es
        ? `Copia tu ${recipe.shortEs.toLowerCase()} (Normal, Mágico o Raro) para guiarte en vivo`
        : `Copy your ${recipe.shortEn.toLowerCase()} (Normal, Magic or Rare) for live guidance`,
      nextStepDetail: es
        ? `${recipe.baseHintEs} Con Orbe de transmutación sobre base blanca: ~${pHit} % prefijo útil / ~${sHit} % sufijo útil${bestEss ? `. O asegura «${bestEss.goalLabel}» con ${bestEss.displayName}.` : "."}`
        : `${recipe.baseHintEn} On a white base with Transmutation: ~${pHit}% useful prefix / ~${sHit}% useful suffix${bestEss ? `. Or force “${bestEss.goalLabel}” with ${bestEss.displayName}.` : "."}`,
      nextStepTone: "gold",
      checklist: [
        { done: false, current: true, text: es ? `Conseguir base nv. ${recipe.idealIlvl}+` : `Get ilvl ${recipe.idealIlvl}+ base` },
        { done: false, current: false, text: es ? "Transmutación + Aumento (2 líneas útiles)" : "Transmute + Augment (2 good lines)" },
        { done: false, current: false, text: es ? "Regio o Esencia para pasar a Raro" : "Regal or Essence to Rare" },
        { done: false, current: false, text: es ? "Exaltados + Augurios / Hueso abisal" : "Exalts + Omens / Abyssal Bone" },
      ],
    });
  }

  // Clasificar afijos actuales de la pieza copiada.
  const classify = (a: InspectedCurrentAffix): GuidedRecipeAffixStatus | null => {
    if (a.affix !== "prefix" && a.affix !== "suffix") return null;
    const hit = selectedGoals.find((g) => matchesGoal(a.text, g));
    return {
      text: a.text,
      tier: a.tier,
      totalTiers: a.totalTiers,
      affix: a.affix,
      matchedGoalLabel: hit ? (es ? hit.labelEs : hit.labelEn) : null,
      fractured: a.fractured,
    };
  };
  const allCur = [...report.prefixes, ...report.suffixes]
    .map(classify)
    .filter((x): x is GuidedRecipeAffixStatus => x !== null);
  const matchedAffixes = allCur.filter((x) => x.matchedGoalLabel !== null);
  const extraAffixes = allCur.filter((x) => x.matchedGoalLabel === null);

  const rarity = report.item.rarity;
  const isNormal = rarity === "normal";
  const isMagic = rarity === "magic";
  const isRare = rarity === "rare";
  const hasFreeSlots = report.freePrefixes > 0 || report.freeSuffixes > 0;
  const bestEss = pickBestMatchingEssence(catalog, recipe.classId, selectedGoals, lang);

  const checklist = [
    { done: !isNormal, current: isNormal, text: es ? "Normal → Mágico (Transmutación)" : "Normal → Magic (Transmutation)" },
    { done: isRare, current: isMagic, text: es ? "Mágico → Raro (Aumento + Regio / Esencia)" : "Magic → Rare (Augment + Regal / Essence)" },
    {
      done: isRare && !hasFreeSlots,
      current: isRare && hasFreeSlots,
      text: es ? `Llenar huecos (${report.prefixCount + report.suffixCount}/6)` : `Fill slots (${report.prefixCount + report.suffixCount}/6)`,
    },
    {
      done: isRare && !hasFreeSlots && extraAffixes.length === 0,
      current: isRare && !hasFreeSlots && extraAffixes.length > 0,
      text: es ? "Pulir líneas sobrantes" : "Clean up dead lines",
    },
  ];

  // Pieza normal
  if (isNormal) {
    const sim = inspectPastedItemText(
      rawText,
      catalog,
      { tool: { kind: "currency", id: "transmutation", variant: "base" }, omenIds: [] },
      lang,
    );
    const pHit = sumChanceForGoals(sim.candidatePrefixes, selectedGoals);
    const sHit = sumChanceForGoals(sim.candidateSuffixes, selectedGoals);
    pushChip(findCurrencyName(catalog, "transmutation", lang));
    if (bestEss) pushChip({ marketName: bestEss.marketName, displayName: bestEss.displayName });

    return makeResult({
      matchedAffixes,
      extraAffixes,
      hitChancePercent: Math.max(pHit, sHit),
      prefixHitChancePercent: pHit,
      suffixHitChancePercent: sHit,
      nextStepTitle: es
        ? bestEss
          ? `Usa ${bestEss.displayName} o Orbe de transmutación`
          : "Usa Orbe de transmutación"
        : bestEss
          ? `Use ${bestEss.displayName} or Orb of Transmutation`
          : "Use Orb of Transmutation",
      nextStepDetail: es
        ? `Con Transmutación: ~${pHit} % de sacar un prefijo objetivo y ~${sHit} % de sacar un sufijo objetivo. Usa la variante Superior o Perfecta si la pieza es nv. ${recipe.idealIlvl}+${bestEss ? `. ${bestEss.displayName} asegura «${bestEss.goalLabel}» al 100 %.` : "."}`
        : `With Transmutation: ~${pHit}% to hit a target prefix and ~${sHit}% for a target suffix. Use Greater/Perfect if ilvl ${recipe.idealIlvl}+${bestEss ? `. ${bestEss.displayName} guarantees “${bestEss.goalLabel}”.` : "."}`,
      nextStepTone: "gold",
      checklist,
    });
  }

  // Pieza mágica
  if (isMagic) {
    const nextOrb = hasFreeSlots ? "augmentation" : "regal";
    const sim = inspectPastedItemText(
      rawText,
      catalog,
      { tool: { kind: "currency", id: nextOrb, variant: "base" }, omenIds: [] },
      lang,
    );
    const pHit = report.freePrefixes > 0 ? sumChanceForGoals(sim.candidatePrefixes, selectedGoals) : 0;
    const sHit = report.freeSuffixes > 0 ? sumChanceForGoals(sim.candidateSuffixes, selectedGoals) : 0;
    const bestPct = nextOrb === "augmentation" ? (report.freePrefixes > 0 ? pHit : sHit) : Math.max(pHit, sHit);
    pushChip(findCurrencyName(catalog, nextOrb, lang));
    if (nextOrb === "regal" && bestEss) pushChip({ marketName: bestEss.marketName, displayName: bestEss.displayName });

    const orbLabel = findCurrencyName(catalog, nextOrb, lang)?.displayName ?? nextOrb;
    const warnWeak = matchedAffixes.length === 0 && extraAffixes.length > 0;
    return makeResult({
      matchedAffixes,
      extraAffixes,
      hitChancePercent: bestPct,
      prefixHitChancePercent: pHit,
      suffixHitChancePercent: sHit,
      nextStepTitle: es
        ? warnWeak
          ? "Línea actual fuera de tus objetivos: prueba con otra base"
          : `Usa ${orbLabel} (${bestPct} % de acierto)`
        : warnWeak
          ? "Current line misses your goals: consider another base"
          : `Use ${orbLabel} (${bestPct}% hit chance)`,
      nextStepDetail: es
        ? warnWeak
          ? `Tu pieza mágica no tiene ninguna de las líneas marcadas. Sale más barato partir de otra base blanca antes de gastar Regio/Exaltados.`
          : nextOrb === "augmentation"
            ? `Tienes 1 hueco mágico libre. Al aplicar ${orbLabel} tienes un ~${bestPct} % de acertar uno de tus objetivos.`
            : `Ya tienes 2 líneas mágicas. Pásala a Raro con ${orbLabel} (~${pHit} % prefijo / ~${sHit} % sufijo)${bestEss ? ` o con ${bestEss.displayName} para asegurar «${bestEss.goalLabel}».` : "."}`
        : warnWeak
          ? `This magic base has none of your ticked stats. Starting a fresh white base is usually cheaper than spending Regals/Exalts.`
          : nextOrb === "augmentation"
            ? `You have 1 open magic slot. ${orbLabel} gives ~${bestPct}% chance to land a ticked goal.`
            : `Magic base is full (2/2). Upgrade to Rare with ${orbLabel} (~${pHit}% prefix / ~${sHit}% suffix)${bestEss ? ` or ${bestEss.displayName} to force “${bestEss.goalLabel}”.` : "."}`,
      nextStepTone: warnWeak ? "warn" : "gold",
      checklist,
    });
  }

  // Pieza rara con huecos libres
  if (isRare && hasFreeSlots) {
    const simExalt = inspectPastedItemText(
      rawText,
      catalog,
      { tool: { kind: "currency", id: "exalted", variant: "base" }, omenIds: [] },
      lang,
    );
    const pHit = report.freePrefixes > 0 ? sumChanceForGoals(simExalt.candidatePrefixes, selectedGoals) : 0;
    const sHit = report.freeSuffixes > 0 ? sumChanceForGoals(simExalt.candidateSuffixes, selectedGoals) : 0;

    // Comprobar si Augurio de exaltación diestra (sufijo) / siniestra (prefijo) mejora la tirada.
    const wantPref = report.freePrefixes > 0 && pHit > 0;
    const wantSuff = report.freeSuffixes > 0 && sHit > 0;
    let omenId: string | null = null;
    if (wantPref && wantSuff && pHit >= sHit * 1.4) omenId = "omen-of-sinistral-exaltation";
    else if (wantPref && wantSuff && sHit >= pHit * 1.4) omenId = "omen-of-dextral-exaltation";

    // También comprobar Homogenising Exaltation si hay líneas actuales útiles.
    let homNote = "";
    if (matchedAffixes.length > 0) {
      const simHom = inspectPastedItemText(
        rawText,
        catalog,
        { tool: { kind: "currency", id: "exalted", variant: "base" }, omenIds: ["omen-of-homogenising-exaltation"] },
        lang,
      );
      const homP = report.freePrefixes > 0 ? sumChanceForGoals(simHom.candidatePrefixes, selectedGoals) : 0;
      const homS = report.freeSuffixes > 0 ? sumChanceForGoals(simHom.candidateSuffixes, selectedGoals) : 0;
      const bestHom = Math.max(homP, homS);
      const bestBase = Math.max(pHit, sHit);
      if (simHom.craftStatus === "compatible" && bestHom > bestBase + 8) {
        omenId = "omen-of-homogenising-exaltation";
        homNote = es
          ? ` Con Augurio de exaltación homogeneizadora sube a ~${homP} % prefijo / ~${homS} % sufijo.`
          : ` With Omen of Homogenising Exaltation it rises to ~${homP}% prefix / ~${homS}% suffix.`;
      }
    }

    pushChip(findCurrencyName(catalog, "exalted", lang));
    if (omenId) pushChip(findOmenName(catalog, omenId, lang));
    const bone = findBoneForClass(catalog, recipe.classId, lang);
    const totalFree = report.freePrefixes + report.freeSuffixes;
    if (totalFree === 1 && bone) pushChip(bone);

    const bestChance = Math.max(pHit, sHit);
    const omenLabel = omenId ? findOmenName(catalog, omenId, lang)?.displayName : null;

    return makeResult({
      matchedAffixes,
      extraAffixes,
      hitChancePercent: bestChance,
      prefixHitChancePercent: pHit,
      suffixHitChancePercent: sHit,
      nextStepTitle: es
        ? omenLabel
          ? `Orbe exaltado + ${omenLabel}`
          : totalFree === 1 && bone
            ? `Último hueco: ${bone.displayName} o Orbe exaltado`
            : `Usa Orbe exaltado (${bestChance} % mejor lado)`
        : omenLabel
          ? `Exalted Orb + ${omenLabel}`
          : totalFree === 1 && bone
            ? `Last slot: ${bone.displayName} or Exalted Orb`
            : `Use Exalted Orb (${bestChance}% best side)`,
      nextStepDetail: es
        ? `Huecos libres: ${report.freePrefixes}P / ${report.freeSuffixes}S. Sin augurios: ~${pHit} % prefijo útil / ~${sHit} % sufijo útil.${homNote}${totalFree === 1 && bone ? ` Si prefieres elegir entre 3 opciones en el Pozo de las Almas, profana con ${bone.displayName}.` : ""}`
        : `Open slots: ${report.freePrefixes}P / ${report.freeSuffixes}S. Plain Exalt: ~${pHit}% useful prefix / ~${sHit}% useful suffix.${homNote}${totalFree === 1 && bone ? ` To pick among 3 unveiled options at the Well of Souls, use ${bone.displayName}.` : ""}`,
      nextStepTone: totalFree === 1 && bone ? "abyss" : "gold",
      checklist,
    });
  }

  // Pieza rara llena (6/6)
  if (extraAffixes.length === 0) {
    return makeResult({
      matchedAffixes,
      extraAffixes,
      nextStepTitle: es ? "Pieza completada: todas las líneas coinciden" : "Item complete: every line matches",
      nextStepDetail: es
        ? "Todas tus líneas actuales entran en tus objetivos marcados. Si quieres subir valores numéricos dentro del mismo grado, usa un Orbe divino (o corrompe con Vaal solo si asumes el riesgo)."
        : "Every rolled modifier matches your ticked goals. Use a Divine Orb only if you want higher rolls inside the same tiers.",
      nextStepTone: "ok",
      checklist,
    });
  }

  // Pieza rara llena con líneas sobrantes: mirar Augurio de tallado (Whittling) + Caos.
  const simWhittle = inspectPastedItemText(
    rawText,
    catalog,
    { tool: { kind: "currency", id: "chaos", variant: "base" }, omenIds: ["omen-of-whittling"] },
    lang,
  );
  const whittleTarget = [...simWhittle.prefixes, ...simWhittle.suffixes].find(
    (a) => a.atRiskOfRemoval && a.targetActionPercent === 100,
  );
  const whittleIsDead =
    whittleTarget !== undefined &&
    !selectedGoals.some((g) => matchesGoal(whittleTarget.text, g));

  if (whittleTarget && whittleIsDead) {
    pushChip(findOmenName(catalog, "omen-of-whittling", lang));
    pushChip(findCurrencyName(catalog, "chaos", lang));
    return makeResult({
      matchedAffixes,
      extraAffixes,
      nextStepTitle: es
        ? "Augurio de tallado + Orbe de caos (quita línea floja al 100 %)"
        : "Omen of Whittling + Chaos Orb (100% safe removal)",
      nextStepDetail: es
        ? `Quitará con seguridad la línea de menor nivel: «${whittleTarget.text}» (nv. ${whittleTarget.requiredIlvl ?? "?"}).`
        : `Guaranteed to remove the lowest-level mod: “${whittleTarget.text}” (ilvl ${whittleTarget.requiredIlvl ?? "?"}).`,
      nextStepTone: "warn",
      checklist,
    });
  }

  const goodCount = matchedAffixes.filter((a) => !a.fractured).length;
  const removableCount = allCur.filter((a) => !a.fractured).length;
  const riskPct = removableCount > 0 ? Math.round((goodCount / removableCount) * 100) : 0;
  pushChip(findCurrencyName(catalog, "annulment", lang));

  return makeResult({
    matchedAffixes,
    extraAffixes,
    nextStepTitle: es
      ? `Pieza llena con ${extraAffixes.length} línea${extraAffixes.length === 1 ? "" : "s"} fuera de objetivo`
      : `Full item with ${extraAffixes.length} off-goal line${extraAffixes.length === 1 ? "" : "s"}`,
    nextStepDetail: es
      ? `Un Orbe de anulación tiene un ${riskPct} % de riesgo de borrar una línea buena (usa Augurio de anulación siniestra/diestra si todas tus sobrantes están en el mismo lado). Si no te compensa, quédatela y busca otra base.`
      : `An Orb of Annulment carries a ${riskPct}% risk of deleting a good line (add Sinistral/Dextral Annulment if all dead mods sit on one side). Otherwise keep it as-is and craft a fresh base.`,
    nextStepTone: "warn",
    checklist,
  });
}
