import {
  applicableBonesForClass,
  applicableEssencesForClass,
  applicableOmensForTool,
  inspectPastedItemText,
  type InspectedItemReport,
  type InspectorToolSelection,
} from "../../shared/craftingInspector";
import type {
  CraftingInspectorCatalog,
  InspectorBasicCurrency,
  InspectorBoneEntry,
  InspectorCurrencyTierVariant,
  InspectorOmenEntry,
} from "../../shared/craftingInspectorCatalog";
import {
  defaultRecipeGoalsMap,
  evaluateGuidedRecipe,
  suggestRecipeForReport,
  type GuidedRecipeEvaluation,
} from "../../shared/guidedCraftingRecipes";
import {
  allEmotionMarketNames,
  lookupInstilByEmotions,
  searchInstilNotables,
  type InstilRecipesCatalog,
  type InstilReverseResult,
  type InstilSearchResult,
} from "../../shared/instilLookup";
import { detectCopiedItemLanguage } from "./craftCopy";
import type { CraftLangSetting, Settings } from "./settings";

export interface CraftMarketQuote {
  value: number;
  currency: string;
}

export type OverlayCraftTab = "item" | "instil" | "recipes";

export interface OverlayCraftSession {
  open: boolean;
  pinned: boolean;
  tab: OverlayCraftTab;
  rawText: string;
  detectedLang: "es" | "en";
  langOverride: "es" | "en" | null;
  category: "orbs" | "essences" | "bones";
  tool: InspectorToolSelection;
  omenIds: string[];
  search: string;
  expandedCurrentIds: string[];
  expandedCandidateIds: string[];
  instilSearch: string;
  instilEmotions: [string, string, string];
  recipeId: string;
  recipeGoals: Record<string, string[]>;
  quotes: Record<string, CraftMarketQuote>;
}

export const INITIAL_CRAFT_SESSION: OverlayCraftSession = {
  open: false,
  pinned: false,
  tab: "item",
  rawText: "",
  detectedLang: "es",
  langOverride: null,
  category: "orbs",
  tool: { kind: "none" },
  omenIds: [],
  search: "",
  expandedCurrentIds: [],
  expandedCandidateIds: [],
  instilSearch: "",
  instilEmotions: ["", "", ""],
  recipeId: "ring",
  recipeGoals: defaultRecipeGoalsMap(),
  quotes: {},
};

export function effectiveCraftLang(
  session: OverlayCraftSession,
  setting: CraftLangSetting,
): "es" | "en" {
  if (session.langOverride) return session.langOverride;
  if (setting === "es" || setting === "en") return setting;
  return session.detectedLang;
}

/**
 * Abre o actualiza la sesión al pulsar el atajo o el botón «Ver pieza copiada».
 * Si ya estaba abierta con exactamente el mismo texto y no está fijada (`pinned`),
 * volver a pulsar el atajo la cierra para no estorbar.
 */
export function openCraftSessionWithText(
  session: OverlayCraftSession,
  rawText: string,
  toggleIfSame = false,
  catalog: CraftingInspectorCatalog | null = null,
): OverlayCraftSession {
  const trimmed = rawText.trim();
  if (
    toggleIfSame &&
    session.open &&
    !session.pinned &&
    session.tab === "item" &&
    trimmed.length > 0 &&
    session.rawText.trim() === trimmed
  ) {
    return { ...session, open: false };
  }
  const detectedLang = trimmed.length > 0 ? detectCopiedItemLanguage(trimmed) : session.detectedLang;
  const sameItem = session.rawText.trim() === trimmed && trimmed.length > 0;
  let nextRecipeId = session.recipeId;
  if (!sameItem && trimmed.length > 0 && catalog) {
    const preview = inspectPastedItemText(trimmed, catalog, { tool: { kind: "none" }, omenIds: [] }, detectedLang);
    const suggested = suggestRecipeForReport(preview, catalog);
    if (suggested) nextRecipeId = suggested;
  }
  return {
    ...session,
    open: true,
    rawText: trimmed,
    detectedLang,
    recipeId: nextRecipeId,
    ...(sameItem
      ? {}
      : {
          tool: { kind: "none" },
          omenIds: [],
          expandedCurrentIds: [],
          expandedCandidateIds: [],
        }),
  };
}

function toggleInList(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((entry) => entry !== id) : [...list, id];
}

export function applyCraftSessionAction(
  session: OverlayCraftSession,
  action: string,
  value: string | undefined,
  catalog: CraftingInspectorCatalog | null,
  settingLang: CraftLangSetting,
): OverlayCraftSession {
  switch (action) {
    case "cerrar":
      return { ...session, open: false };
    case "fijar":
      return { ...session, pinned: !session.pinned };
    case "tab":
      if (value === "item" || value === "instil" || value === "recipes") {
        return { ...session, tab: value };
      }
      return session;
    case "idioma": {
      const current = effectiveCraftLang(session, settingLang);
      const next = value === "es" || value === "en" ? value : current === "es" ? "en" : "es";
      return { ...session, langOverride: next };
    }
    case "cat":
      if (value === "orbs" || value === "essences" || value === "bones") {
        return { ...session, category: value };
      }
      return session;
    case "todas":
      return { ...session, tool: { kind: "none" }, omenIds: [] };
    case "orbe": {
      if (!value || !catalog) return session;
      const orb = catalog.currencies.find((entry) => entry.id === value);
      if (!orb) return session;
      if (session.tool.kind === "currency" && session.tool.id === orb.id) {
        return { ...session, tool: { kind: "none" }, omenIds: [] };
      }
      const defaultVariant: InspectorCurrencyTierVariant["id"] = orb.variants[0]?.id ?? "base";
      const nextTool: InspectorToolSelection = { kind: "currency", id: orb.id, variant: defaultVariant };
      const validOmens = new Set(applicableOmensForTool(catalog, nextTool, null).map((o) => o.id));
      return {
        ...session,
        category: "orbs",
        tool: nextTool,
        omenIds: session.omenIds.filter((id) => validOmens.has(id)),
      };
    }
    case "variante": {
      if (
        session.tool.kind === "currency" &&
        (value === "base" || value === "greater" || value === "perfect")
      ) {
        return { ...session, tool: { ...session.tool, variant: value } };
      }
      return session;
    }
    case "esencia": {
      if (!value) return { ...session, tool: { kind: "none" }, omenIds: [] };
      return {
        ...session,
        category: "essences",
        tool: { kind: "essence", id: value },
        omenIds: [],
      };
    }
    case "hueso": {
      if (!value) return session;
      if (session.tool.kind === "bone" && session.tool.id === value) {
        return { ...session, tool: { kind: "none" }, omenIds: [] };
      }
      const nextTool: InspectorToolSelection = { kind: "bone", id: value };
      const validOmens = catalog
        ? new Set(applicableOmensForTool(catalog, nextTool, null).map((o) => o.id))
        : new Set<string>();
      return {
        ...session,
        category: "bones",
        tool: nextTool,
        omenIds: session.omenIds.filter((id) => validOmens.has(id)),
      };
    }
    case "augurio": {
      if (!value) return session;
      return { ...session, omenIds: toggleInList(session.omenIds, value) };
    }
    case "buscar":
      return { ...session, search: value ?? "" };
    case "plegar-actual":
      return value
        ? { ...session, expandedCurrentIds: toggleInList(session.expandedCurrentIds, value) }
        : session;
    case "plegar-candidato":
      return value
        ? { ...session, expandedCandidateIds: toggleInList(session.expandedCandidateIds, value) }
        : session;
    case "ungir-buscar":
      return { ...session, instilSearch: value ?? "" };
    case "ungir-emo": {
      if (!value || value === "limpiar") {
        return { ...session, instilEmotions: ["", "", ""] };
      }
      const sep = value.indexOf(":");
      if (sep <= 0) return session;
      const idx = Number(value.slice(0, sep));
      const emoId = value.slice(sep + 1);
      if (idx !== 0 && idx !== 1 && idx !== 2) return session;
      const next: [string, string, string] = [...session.instilEmotions];
      next[idx] = emoId;
      return { ...session, instilEmotions: next };
    }
    case "receta": {
      if (!value) return session;
      return { ...session, recipeId: value };
    }
    case "receta-objetivo": {
      if (!value) return session;
      const cur = session.recipeGoals[session.recipeId] ?? [];
      return {
        ...session,
        recipeGoals: {
          ...session.recipeGoals,
          [session.recipeId]: toggleInList(cur, value),
        },
      };
    }
    default:
      return session;
  }
}

export interface OverlayCraftEssenceOption {
  id: string;
  label: string;
}

export interface OverlayCraftView {
  open: boolean;
  pinned: boolean;
  tab: OverlayCraftTab;
  lang: "es" | "en";
  opacity: Settings["opacity"];
  shortcutLabel: string;
  hasText: boolean;
  recognized: boolean;
  category: "orbs" | "essences" | "bones";
  tool: InspectorToolSelection;
  omenIds: string[];
  search: string;
  expandedCurrentIds: string[];
  expandedCandidateIds: string[];
  report: InspectedItemReport | null;
  currencies: InspectorBasicCurrency[];
  activeOrb: InspectorBasicCurrency | null;
  essences: OverlayCraftEssenceOption[];
  bones: InspectorBoneEntry[];
  omens: InspectorOmenEntry[];
  prices: Array<{ name: string; value: number; currency: string }>;
  instil: {
    available: boolean;
    orderMatters: boolean;
    totalRecipes: number;
    search: string;
    selectedEmotions: [string, string, string];
    emotions: Array<{ id: string; name: string }>;
    results: InstilSearchResult[];
    reverse: InstilReverseResult;
  };
  recipe: {
    eval: GuidedRecipeEvaluation | null;
    selectedGoalIds: string[];
    prices: Array<{ name: string; value: number; currency: string }>;
  };
  neededMarketNames: string[];
}

export function buildOverlayCraftView(
  session: OverlayCraftSession,
  catalog: CraftingInspectorCatalog | null,
  settings: Settings,
  instilCatalog: InstilRecipesCatalog | null = null,
): OverlayCraftView {
  const lang = effectiveCraftLang(session, settings.craftLang);
  const shortcutLabel = settings.craftKey === "ninguna" ? "" : settings.craftKey.replace("Control+", "Ctrl+");

  const hasText = session.rawText.trim().length > 0;
  const report =
    catalog && hasText
      ? inspectPastedItemText(
          session.rawText,
          catalog,
          { tool: session.tool, omenIds: session.omenIds, search: session.search },
          lang,
        )
      : null;

  const classId = report?.classInfo?.id ?? null;
  const essences =
    catalog && report
      ? applicableEssencesForClass(catalog, classId).map(({ essence, outcome }) => ({
          id: essence.id,
          label: `${lang === "en" ? essence.en : essence.es}${
            essence.replacesRareMod
              ? lang === "en"
                ? " [Rare]"
                : " [Raro]"
              : lang === "en"
                ? " [Magic]"
                : " [Mágico]"
          } → ${lang === "en" ? outcome.en : outcome.es}`,
        }))
      : [];
  const bones = catalog && report ? applicableBonesForClass(catalog, classId) : [];
  const omens = catalog && report ? applicableOmensForTool(catalog, session.tool, classId) : [];
  const activeOrb =
    catalog && session.tool.kind === "currency"
      ? (catalog.currencies.find((entry) => entry.id === (session.tool as { id: string }).id) ?? null)
      : null;
  const prices = (report?.activeCurrencyMarketNames ?? [])
    .map((marketEnName) => {
      const q = session.quotes[marketEnName];
      if (!q) return null;
      const displayName = report?.activeCurrencyDisplayNames[marketEnName] ?? marketEnName;
      return { name: displayName, value: q.value, currency: q.currency };
    })
    .filter((entry): entry is { name: string; value: number; currency: string } => entry !== null);

  // Ungir amuletos
  const instilResults = searchInstilNotables(
    instilCatalog,
    session.instilSearch,
    lang,
    session.quotes,
    18,
  );
  const instilReverse = lookupInstilByEmotions(
    instilCatalog,
    session.instilEmotions,
    lang,
    session.quotes,
  );
  const instilEmotionsList = (instilCatalog?.emotions ?? []).map((e) => ({
    id: e.id,
    name: lang === "en" ? e.en : e.es,
  }));

  // Recetas guiadas
  const selectedGoalIds = session.recipeGoals[session.recipeId] ?? [];
  const recipeEval = evaluateGuidedRecipe(
    catalog,
    session.recipeId,
    selectedGoalIds,
    session.rawText,
    report,
    lang,
  );
  const recipePrices = (recipeEval?.recommendedMarketNames ?? [])
    .map((marketEnName) => {
      const q = session.quotes[marketEnName];
      if (!q) return null;
      const displayName = recipeEval?.recommendedDisplayNames[marketEnName] ?? marketEnName;
      return { name: displayName, value: q.value, currency: q.currency };
    })
    .filter((entry): entry is { name: string; value: number; currency: string } => entry !== null);

  // Nombres de mercado a consultar según la pestaña activa
  const neededMarketNames =
    session.tab === "instil"
      ? allEmotionMarketNames(instilCatalog)
      : session.tab === "recipes"
        ? (recipeEval?.recommendedMarketNames ?? [])
        : (report?.activeCurrencyMarketNames ?? []);

  return {
    open: session.open,
    pinned: session.pinned,
    tab: session.tab,
    lang,
    opacity: settings.opacity,
    shortcutLabel,
    hasText,
    recognized: report !== null && report.recognized,
    category: session.category,
    tool: session.tool,
    omenIds: session.omenIds,
    search: session.search,
    expandedCurrentIds: session.expandedCurrentIds,
    expandedCandidateIds: session.expandedCandidateIds,
    report,
    currencies: catalog?.currencies ?? [],
    activeOrb,
    essences,
    bones,
    omens,
    prices,
    instil: {
      available: instilCatalog !== null,
      orderMatters: instilCatalog?.orderMatters ?? true,
      totalRecipes: instilCatalog?.recipes.length ?? 0,
      search: session.instilSearch,
      selectedEmotions: session.instilEmotions,
      emotions: instilEmotionsList,
      results: instilResults,
      reverse: instilReverse,
    },
    recipe: {
      eval: recipeEval,
      selectedGoalIds,
      prices: recipePrices,
    },
    neededMarketNames,
  };
}
