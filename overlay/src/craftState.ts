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
import { detectCopiedItemLanguage } from "./craftCopy";
import type { CraftLangSetting, Settings } from "./settings";

export interface CraftMarketQuote {
  value: number;
  currency: string;
}

export interface OverlayCraftSession {
  open: boolean;
  pinned: boolean;
  rawText: string;
  detectedLang: "es" | "en";
  langOverride: "es" | "en" | null;
  category: "orbs" | "essences" | "bones";
  tool: InspectorToolSelection;
  omenIds: string[];
  search: string;
  expandedCurrentIds: string[];
  expandedCandidateIds: string[];
  quotes: Record<string, CraftMarketQuote>;
}

export const INITIAL_CRAFT_SESSION: OverlayCraftSession = {
  open: false,
  pinned: false,
  rawText: "",
  detectedLang: "es",
  langOverride: null,
  category: "orbs",
  tool: { kind: "none" },
  omenIds: [],
  search: "",
  expandedCurrentIds: [],
  expandedCandidateIds: [],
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
): OverlayCraftSession {
  const trimmed = rawText.trim();
  if (
    toggleIfSame &&
    session.open &&
    !session.pinned &&
    trimmed.length > 0 &&
    session.rawText.trim() === trimmed
  ) {
    return { ...session, open: false };
  }
  const detectedLang = trimmed.length > 0 ? detectCopiedItemLanguage(trimmed) : session.detectedLang;
  const sameItem = session.rawText.trim() === trimmed && trimmed.length > 0;
  return {
    ...session,
    open: true,
    rawText: trimmed,
    detectedLang,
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
}

export function buildOverlayCraftView(
  session: OverlayCraftSession,
  catalog: CraftingInspectorCatalog | null,
  settings: Settings,
): OverlayCraftView {
  const lang = effectiveCraftLang(session, settings.craftLang);
  const shortcutLabel = settings.craftKey === "ninguna" ? "" : settings.craftKey.replace("Control+", "Ctrl+");
  if (!catalog || session.rawText.trim().length === 0) {
    return {
      open: session.open,
      pinned: session.pinned,
      lang,
      opacity: settings.opacity,
      shortcutLabel,
      hasText: session.rawText.trim().length > 0,
      recognized: false,
      category: session.category,
      tool: session.tool,
      omenIds: session.omenIds,
      search: session.search,
      expandedCurrentIds: session.expandedCurrentIds,
      expandedCandidateIds: session.expandedCandidateIds,
      report: null,
      currencies: catalog?.currencies ?? [],
      activeOrb: null,
      essences: [],
      bones: [],
      omens: [],
      prices: [],
    };
  }

  const report = inspectPastedItemText(
    session.rawText,
    catalog,
    { tool: session.tool, omenIds: session.omenIds, search: session.search },
    lang,
  );
  const classId = report?.classInfo?.id ?? null;
  const essences = applicableEssencesForClass(catalog, classId).map(({ essence, outcome }) => ({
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
  }));
  const bones = applicableBonesForClass(catalog, classId);
  const omens = applicableOmensForTool(catalog, session.tool, classId);
  const activeOrb =
    session.tool.kind === "currency"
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

  return {
    open: session.open,
    pinned: session.pinned,
    lang,
    opacity: settings.opacity,
    shortcutLabel,
    hasText: true,
    recognized: report !== null,
    category: session.category,
    tool: session.tool,
    omenIds: session.omenIds,
    search: session.search,
    expandedCurrentIds: session.expandedCurrentIds,
    expandedCandidateIds: session.expandedCandidateIds,
    report,
    currencies: catalog.currencies,
    activeOrb,
    essences,
    bones,
    omens,
    prices,
  };
}
