import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ClipboardPaste,
  Coins,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
} from "lucide-react";
import {
  applicableBonesForClass,
  applicableEssencesForClass,
  applicableOmensForTool,
  inspectCraftItem,
  inspectPastedItemText,
  type InspectedCandidateMod,
  type InspectedCurrentAffix,
  type InspectorToolSelection,
} from "@shared/craftingInspector.js";
import type {
  CraftingInspectorCatalog,
  InspectorBasicCurrency,
} from "@shared/craftingInspectorCatalog.js";
import type { CurrencyKind, Item, PriceQuote } from "@shared/domain.js";
import { GameIcon } from "@/components/GameIconText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { texts, useLang, useText } from "@/i18n/lang";
import { api } from "@/lib/api";
import { loadCraftingInspectorCatalog } from "@/lib/craftingInspectorData";
import { cn } from "@/lib/utils";

const SAMPLE_ITEM_ES = [
  "Clase de objeto: Ballestas",
  "Rareza: Raro",
  "Aguijón de trueno",
  "Ballesta tensa",
  "--------",
  "Calidad: +10%",
  "Daño físico: 22-88",
  "Daño elemental: 4-96 (lightning)",
  "Probabilidad de impacto crítico: 5.00%",
  "Ataques por segundo: 1.60",
  "Tiempo de recarga: 0.80",
  "--------",
  "Nivel de objeto: 65",
  "--------",
  "Agrega de 4 a 96 de daño de rayo",
  "+120 a la precisión",
  "+22 a la destreza",
].join("\n");

const SAMPLE_ITEM_EN = [
  "Item Class: Crossbows",
  "Rarity: Rare",
  "Thunder Sting",
  "Tense Crossbow",
  "--------",
  "Quality: +10%",
  "Physical Damage: 22-88",
  "Elemental Damage: 4-96 (lightning)",
  "Critical Hit Chance: 5.00%",
  "Attacks per Second: 1.60",
  "Reload Time: 0.80",
  "--------",
  "Item Level: 65",
  "--------",
  "Adds 4 to 96 Lightning Damage",
  "+120 to Accuracy Rating",
  "+22 to Dexterity",
].join("\n");

const TEXT = texts(
  {
    toggleTitle: "Inspector de grados, huecos y probabilidades",
    toggleSubtitle: "Ve el grado de cada línea, huecos libres, probabilidades por peso y qué añade o rompe cada moneda.",
    loading: "Cargando tabla de modificadores de PoE2 1.0…",
    loadError: "No se pudo cargar la tabla de modificadores.",
    retry: "Reintentar",
    usingSelected: "Inspeccionando la pieza elegida en Crafting",
    usingCustomPaste: "Inspeccionando pieza pegada aquí",
    backToSelected: "Volver a la pieza elegida",
    pasteOtherToggle: "Pegar otra pieza aquí (Ctrl+C o Ctrl+Alt+C)",
    pastePrompt: "Pega cualquier objeto copiado de PoE2 (Ctrl+C o Ctrl+Alt+C)",
    pastePlaceholder: "Clase de objeto: Ballestas\nRareza: Raro\n...",
    loadSample: "Cargar pieza de prueba",
    clearPaste: "Limpiar",
    rarity: {
      normal: "Normal",
      magic: "Mágico",
      rare: "Raro",
      unique: "Único",
      currency: "Moneda",
      gem: "Gema",
      other: "Objeto",
    },
    ilvl: (lvl: number | null) => (lvl !== null ? `Nivel de objeto ${lvl}` : "Nivel no indicado (mostrando hasta 100)"),
    prefixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Prefijos ${used}/${max} (${free === 0 ? "lleno" : `${free} libre${free === 1 ? "" : "s"}`})` : `Prefijos: ${used}`,
    suffixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Sufijos ${used}/${max} (${free === 0 ? "lleno" : `${free} libre${free === 1 ? "" : "s"}`})` : `Sufijos: ${used}`,
    weaponDps: "DPS del arma",
    totalDps: "Total",
    physDps: "Físico",
    elemDps: "Elemental",
    chaosDps: "Caos",
    at20Quality: (phys20: number, total20: number) => `A +20 % calidad: ${phys20} fís. (${total20} total)`,
    currentPrefixes: "Prefijos actuales",
    currentSuffixes: "Sufijos actuales",
    implicitsAndRunes: "Implícitos y runas engarzadas",
    uniqueFixedLines: "Modificadores fijos del objeto único",
    noPrefixes: "Sin prefijos ahora mismo.",
    noSuffixes: "Sin sufijos ahora mismo.",
    unclassifiedLines: "Líneas sin clasificar",
    tierBadge: (tier: number, total: number | null) => (total ? `G${tier}/${total}` : `G${tier}`),
    tierUnknown: "Grado ?",
    fractured: "Fracturado",
    desecrated: "Profanado",
    riskBadge: (pct: number | null) => (pct !== null ? `Riesgo: ${pct} %` : "En riesgo"),
    lockBadge: (pct: number) => `Fijar: ${pct} %`,
    seeAllTiers: (count: number) => `Ver los ${count} grados`,
    currencyBarTitle: "Simular moneda, esencia, hueso o augurio",
    allModsBtn: "Todos los afijos libres",
    catOrbs: "Orbes",
    catEssences: "Esencias y aleaciones",
    catBones: "Huesos abisales",
    variantLabel: "Grado del orbe:",
    variants: { base: "Base", greater: "Superior", perfect: "Perfecto" },
    minLvlBadge: (lvl: number) => (lvl > 1 ? `nv. ${lvl}+` : "todos los niveles"),
    boneMinLvl: (lvl: number) => `nv. ${lvl}+`,
    pickEssence: "Elige una esencia o aleación compatible…",
    noEssences: "Ninguna esencia se aplica a esta clase de objeto.",
    noBones: "Ningún hueso abisal se aplica a esta clase de objeto.",
    omensTitle: "Augurios compatibles",
    priceLabel: "Precio poe.ninja:",
    currencyUnit: (kind: CurrencyKind, val: number | null): string => {
      if (kind === "exalted") return val === 1 ? "exaltado" : "exaltados";
      if (kind === "divine") return val === 1 ? "divino" : "divinos";
      if (kind === "chaos") return "caos";
      return "oro";
    },
    blockedTitle: "No aplicable a esta pieza",
    destructiveTitle: "Crafteo destructivo: puede borrar o alterar líneas actuales",
    rollablePrefixes: (count: number) => `Prefijos que pueden salir (${count})`,
    rollableSuffixes: (count: number) => `Sufijos que pueden salir (${count})`,
    guaranteedHeading: "Efecto garantizado",
    noRollablePrefixes: "Ningún prefijo disponible con este filtro.",
    noRollableSuffixes: "Ningún sufijo disponible con este filtro.",
    searchPlaceholder: "Filtrar por línea o etiqueta (ej. velocidad, vida, fuego)…",
    tierSpan: (best: number, worst: number) => (best === worst ? `G${best}` : `G${best}–G${worst}`),
    guaranteedBadge: "Garantizado 100 %",
    abyssalBadge: "◆ Abisal",
    tierDetailRow: (tier: number, ilvl: number, pct: number | null) =>
      `G${tier} · nv. ${ilvl}${pct !== null ? ` · ${pct} %` : ""}`,
  },
  {
    toggleTitle: "Tier, free slot & currency roll inspector",
    toggleSubtitle: "See every affix tier, open slots, real spawn-weight chances and what each currency adds or removes.",
    loading: "Loading PoE2 1.0 modifier pool…",
    loadError: "Could not load the modifier pool.",
    retry: "Retry",
    usingSelected: "Inspecting the item selected in Crafting",
    usingCustomPaste: "Inspecting item pasted here",
    backToSelected: "Back to selected item",
    pasteOtherToggle: "Paste another item here (Ctrl+C or Ctrl+Alt+C)",
    pastePrompt: "Paste any item copied from PoE2 (Ctrl+C or Ctrl+Alt+C)",
    pastePlaceholder: "Item Class: Crossbows\nRarity: Rare\n...",
    loadSample: "Load sample item",
    clearPaste: "Clear",
    rarity: {
      normal: "Normal",
      magic: "Magic",
      rare: "Rare",
      unique: "Unique",
      currency: "Currency",
      gem: "Gem",
      other: "Item",
    },
    ilvl: (lvl: number | null) => (lvl !== null ? `Item Level ${lvl}` : "Item level missing (showing up to 100)"),
    prefixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Prefixes ${used}/${max} (${free === 0 ? "full" : `${free} free`})` : `Prefixes: ${used}`,
    suffixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Suffixes ${used}/${max} (${free === 0 ? "full" : `${free} free`})` : `Suffixes: ${used}`,
    weaponDps: "Weapon DPS",
    totalDps: "Total",
    physDps: "Physical",
    elemDps: "Elemental",
    chaosDps: "Chaos",
    at20Quality: (phys20: number, total20: number) => `At +20% quality: ${phys20} phys (${total20} total)`,
    currentPrefixes: "Current prefixes",
    currentSuffixes: "Current suffixes",
    implicitsAndRunes: "Implicits & socketed runes",
    uniqueFixedLines: "Fixed unique item modifiers",
    noPrefixes: "No prefixes right now.",
    noSuffixes: "No suffixes right now.",
    unclassifiedLines: "Unclassified lines",
    tierBadge: (tier: number, total: number | null) => (total ? `T${tier}/${total}` : `T${tier}`),
    tierUnknown: "Tier ?",
    fractured: "Fractured",
    desecrated: "Desecrated",
    riskBadge: (pct: number | null) => (pct !== null ? `Risk: ${pct}%` : "At risk"),
    lockBadge: (pct: number) => `Lock: ${pct}%`,
    seeAllTiers: (count: number) => `See all ${count} tiers`,
    currencyBarTitle: "Simulate currency, essence, bone or omen",
    allModsBtn: "All open mods",
    catOrbs: "Orbs",
    catEssences: "Essences & Alloys",
    catBones: "Abyssal Bones",
    variantLabel: "Orb tier:",
    variants: { base: "Base", greater: "Greater", perfect: "Perfect" },
    minLvlBadge: (lvl: number) => (lvl > 1 ? `ilvl ${lvl}+ mods` : "all mod levels"),
    boneMinLvl: (lvl: number) => `ilvl ${lvl}+`,
    pickEssence: "Choose a compatible Essence or Alloy…",
    noEssences: "No Essence applies to this item class.",
    noBones: "No Abyssal Bone applies to this item class.",
    omensTitle: "Compatible Omens",
    priceLabel: "poe.ninja price:",
    currencyUnit: (kind: CurrencyKind): string => kind,
    blockedTitle: "Cannot be applied to this item",
    destructiveTitle: "Destructive craft: may remove or overwrite existing modifiers",
    rollablePrefixes: (count: number) => `Prefixes that can roll (${count})`,
    rollableSuffixes: (count: number) => `Suffixes that can roll (${count})`,
    guaranteedHeading: "Guaranteed outcome",
    noRollablePrefixes: "No prefixes available with this filter.",
    noRollableSuffixes: "No suffixes available with this filter.",
    searchPlaceholder: "Filter by mod or tag (e.g. speed, life, fire)…",
    tierSpan: (best: number, worst: number) => (best === worst ? `T${best}` : `T${best}–T${worst}`),
    guaranteedBadge: "Guaranteed 100%",
    abyssalBadge: "◆ Abyssal",
    tierDetailRow: (tier: number, ilvl: number, pct: number | null) =>
      `T${tier} · ilvl ${ilvl}${pct !== null ? ` · ${pct}%` : ""}`,
  },
);

export function CraftingItemInspectorToggle({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  const t = useText(TEXT);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="crafting-item-inspector-panel"
      data-testid="crafting-inspector-toggle"
      data-open={open ? "true" : "false"}
      className="flex min-h-12 w-full items-center gap-3 rounded-md border border-primary/35 bg-primary/[0.05] px-3 py-2.5 text-left transition-colors hover:border-primary/65 hover:bg-primary/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none"
    >
      <Layers className="size-4.5 shrink-0 text-primary" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{t.toggleTitle}</span>
        <span className="block text-xs text-muted-foreground">{t.toggleSubtitle}</span>
      </span>
      <ChevronDown
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
          open && "rotate-180",
        )}
        aria-hidden="true"
      />
    </button>
  );
}

function tierBadgeClass(tier: number | null): string {
  if (tier === null) return "border-border bg-muted/30 text-muted-foreground";
  if (tier <= 2) return "border-emerald-400/50 bg-emerald-500/15 text-emerald-200";
  if (tier <= 4) return "border-amber-400/45 bg-amber-500/12 text-amber-200";
  return "border-border/80 bg-muted/25 text-muted-foreground";
}

function CurrentAffixRow({
  affix,
  isFracturingTool,
}: {
  affix: InspectedCurrentAffix;
  isFracturingTool: boolean;
}) {
  const t = useText(TEXT);
  return (
    <li
      className={cn(
        "rounded-md border px-2.5 py-2 text-xs transition-colors",
        affix.atRiskOfRemoval
          ? "border-rose-500/55 bg-rose-500/[0.11] text-rose-50"
          : affix.fractured
            ? "border-amber-400/50 bg-amber-500/[0.08]"
            : "border-border/70 bg-background/40",
      )}
      data-testid="inspector-afijo-actual"
      data-risk={affix.atRiskOfRemoval ? "true" : "false"}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-semibold",
              tierBadgeClass(affix.tier),
            )}
          >
            {affix.tier !== null ? t.tierBadge(affix.tier, affix.totalTiers) : t.tierUnknown}
          </span>
          {affix.fractured && (
            <span className="rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
              {t.fractured}
            </span>
          )}
          {affix.desecrated && (
            <span className="rounded border border-purple-400/45 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
              ◆ {t.desecrated}
            </span>
          )}
        </div>
        {affix.atRiskOfRemoval && (
          <span className="rounded border border-rose-400/60 bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-rose-100">
            {t.riskBadge(affix.targetActionPercent)}
          </span>
        )}
        {!affix.atRiskOfRemoval && isFracturingTool && affix.targetActionPercent !== null && (
          <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-100">
            {t.lockBadge(affix.targetActionPercent)}
          </span>
        )}
      </div>
      <p className="mt-1.5 whitespace-pre-line break-words text-sm font-medium text-foreground">
        {affix.text}
      </p>
      {affix.rangeText && affix.rangeText !== affix.text && (
        <p className="mt-0.5 break-words text-[11px] text-muted-foreground">{affix.rangeText}</p>
      )}
      {affix.allTiers.length > 1 && (
        <details className="mt-1.5">
          <summary className="cursor-pointer text-[11px] font-medium text-primary/90 hover:text-primary">
            {t.seeAllTiers(affix.allTiers.length)}
          </summary>
          <ul className="mt-1.5 max-h-44 space-y-1 overflow-y-auto border-t border-border/50 pt-1.5">
            {affix.allTiers.map((opt) => (
              <li
                key={opt.tier}
                className={cn(
                  "flex flex-wrap items-baseline justify-between gap-2 rounded px-1.5 py-0.5 text-[11px]",
                  opt.tier === affix.tier
                    ? "bg-primary/15 font-semibold text-foreground"
                    : opt.eligibleAtIlvl
                      ? "text-muted-foreground"
                      : "text-muted-foreground/50 line-through",
                )}
              >
                <span className="min-w-0 flex-1 break-words">{opt.text}</span>
                <span className="shrink-0 font-mono text-[10px]">
                  {t.tierDetailRow(opt.tier, opt.ilvl, null)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function CandidateModRow({ mod }: { mod: InspectedCandidateMod }) {
  const t = useText(TEXT);
  return (
    <li
      className="rounded-md border border-border/65 bg-background/35 px-2.5 py-2 text-xs"
      data-testid="inspector-mod-candidato"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {mod.isAbyssal && (
            <span className="rounded border border-purple-400/45 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200">
              {t.abyssalBadge}
            </span>
          )}
          <span className="rounded border border-border bg-muted/30 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
            {t.tierSpan(mod.bestTier, mod.worstTier)}
          </span>
          <span className="min-w-0 break-words text-sm font-medium text-foreground">
            {mod.bestText}
          </span>
        </div>
        {mod.guaranteed ? (
          <span className="shrink-0 rounded border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
            {t.guaranteedBadge}
          </span>
        ) : mod.chancePercent !== null ? (
          <span className="shrink-0 rounded border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
            {mod.chancePercent.toFixed(mod.chancePercent < 1 ? 2 : 1)} %
          </span>
        ) : null}
      </div>
      {mod.eligibleTiers.length > 1 && (
        <details className="mt-1.5">
          <summary className="cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground">
            {t.seeAllTiers(mod.eligibleTiers.length)}
          </summary>
          <ul className="mt-1.5 max-h-44 space-y-1 overflow-y-auto border-t border-border/50 pt-1.5">
            {mod.eligibleTiers.map((opt) => (
              <li
                key={opt.tier}
                className="flex flex-wrap items-baseline justify-between gap-2 px-1 text-[11px] text-muted-foreground"
              >
                <span className="min-w-0 flex-1 break-words">{opt.text}</span>
                <span className="shrink-0 font-mono text-[10px]">
                  {t.tierDetailRow(opt.tier, opt.ilvl, opt.chancePercent)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

export function CraftingItemInspector({
  selectedItem,
  league,
  patch,
  marketAvailable = true,
  initialCatalog = null,
  initialTool = { kind: "none" },
  initialOmenIds = [],
}: {
  selectedItem: Item | null;
  league: string;
  patch: string;
  marketAvailable?: boolean;
  initialCatalog?: CraftingInspectorCatalog | null;
  initialTool?: InspectorToolSelection;
  initialOmenIds?: string[];
}) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const [catalog, setCatalog] = useState<CraftingInspectorCatalog | null>(initialCatalog);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(initialCatalog === null);
  const [reloadSeq, setReloadSeq] = useState(0);

  const [pastedText, setPastedText] = useState("");
  const [pasteBoxOpen, setPasteBoxOpen] = useState(selectedItem === null);
  const [category, setCategory] = useState<"orbs" | "essences" | "bones">(
    initialTool.kind === "essence" ? "essences" : initialTool.kind === "bone" ? "bones" : "orbs",
  );
  const [tool, setTool] = useState<InspectorToolSelection>(initialTool);
  const [omenIds, setOmenIds] = useState<string[]>(initialOmenIds);
  const [search, setSearch] = useState("");
  const [quotes, setQuotes] = useState<Record<string, PriceQuote>>({});

  useEffect(() => {
    if (initialCatalog !== null && reloadSeq === 0) return;
    let cancelled = false;
    loadCraftingInspectorCatalog()
      .then((loaded) => {
        if (cancelled) return;
        setCatalog(loaded);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadErr(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialCatalog, reloadSeq]);

  const retryLoad = () => {
    setLoading(true);
    setLoadErr(null);
    setReloadSeq((n) => n + 1);
  };

  const usingCustom = pastedText.trim().length > 0;

  const report = useMemo(() => {
    if (!catalog) return null;
    const sel = { tool, omenIds, search };
    if (usingCustom) {
      return inspectPastedItemText(pastedText, catalog, sel, lang);
    }
    if (selectedItem) {
      return inspectCraftItem(selectedItem, catalog, sel, lang);
    }
    return null;
  }, [catalog, usingCustom, pastedText, selectedItem, tool, omenIds, search, lang]);

  const classId = report?.classInfo?.id ?? null;
  const essencesForItem = useMemo(
    () => (catalog ? applicableEssencesForClass(catalog, classId) : []),
    [catalog, classId],
  );
  const bonesForItem = useMemo(
    () => (catalog ? applicableBonesForClass(catalog, classId) : []),
    [catalog, classId],
  );
  const omensForTool = useMemo(
    () => (catalog ? applicableOmensForTool(catalog, tool, classId) : []),
    [catalog, tool, classId],
  );

  // Consultar precios de `poe.ninja` para las monedas/esencias/huesos/augurios marcados.
  const marketNamesKey = (report?.activeCurrencyMarketNames ?? []).join("|");
  useEffect(() => {
    if (!marketAvailable) return;
    const names = marketNamesKey ? marketNamesKey.split("|").filter(Boolean) : [];
    if (names.length === 0) return;
    let cancelled = false;
    api
      .marketPrices(league || "Conquerors of Wraeclast", names, patch || "1.0")
      .then((res) => {
        if (cancelled) return;
        const next: Record<string, PriceQuote> = {};
        for (const q of res.quotes) {
          if (q.value !== null) next[q.itemName] = q;
        }
        setQuotes((prev) => ({ ...prev, ...next }));
      })
      .catch(() => {
        /* Sin red o en pruebas aisladas se omite el precio sin fallar */
      });
    return () => {
      cancelled = true;
    };
  }, [marketAvailable, marketNamesKey, league, patch]);

  if (loading) {
    return (
      <section
        id="crafting-item-inspector-panel"
        data-testid="inspector-crafteo"
        className="superficie-panel flex items-center gap-2.5 p-4 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
        {t.loading}
      </section>
    );
  }

  if (loadErr || !catalog) {
    return (
      <section
        id="crafting-item-inspector-panel"
        data-testid="inspector-crafteo"
        className="superficie-panel flex flex-wrap items-center justify-between gap-3 p-4 text-sm"
      >
        <span className="text-rose-300">{t.loadError}</span>
        <Button type="button" size="sm" variant="outline" onClick={retryLoad}>
          {t.retry}
        </Button>
      </section>
    );
  }

  const selectOrb = (orb: InspectorBasicCurrency) => {
    if (tool.kind === "currency" && tool.id === orb.id) {
      setTool({ kind: "none" });
      setOmenIds([]);
      return;
    }
    setTool({ kind: "currency", id: orb.id, variant: "base" });
    setOmenIds([]);
  };

  const activeOrb =
    tool.kind === "currency" ? catalog.currencies.find((c) => c.id === tool.id) ?? null : null;

  const activePriceEntries = (report?.activeCurrencyMarketNames ?? [])
    .map((enName) => quotes[enName])
    .filter((q): q is PriceQuote => Boolean(q && q.value !== null));

  const toggleOmen = (omenId: string) => {
    setOmenIds((prev) =>
      prev.includes(omenId) ? prev.filter((id) => id !== omenId) : [...prev, omenId],
    );
  };

  return (
    <section
      id="crafting-item-inspector-panel"
      data-testid="inspector-crafteo"
      className="superficie-panel flex min-w-0 flex-col gap-4 p-4 sm:p-5"
    >
      {/* Origen de la pieza + cuadro rápido para pegar cualquier objeto al vuelo */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
        <p className="text-xs font-medium text-muted-foreground">
          {usingCustom
            ? t.usingCustomPaste
            : selectedItem
              ? t.usingSelected
              : t.pastePrompt}
        </p>
        <div className="flex flex-wrap gap-2">
          {usingCustom && selectedItem && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setPastedText("");
                setPasteBoxOpen(false);
              }}
              data-testid="inspector-volver-elegida"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              {t.backToSelected}
            </Button>
          )}
          {selectedItem && !usingCustom && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPasteBoxOpen((v) => !v)}
              data-testid="inspector-abrir-pegado"
            >
              <ClipboardPaste className="size-3.5" aria-hidden="true" />
              {t.pasteOtherToggle}
            </Button>
          )}
        </div>
      </div>

      {(pasteBoxOpen || (!selectedItem && !usingCustom)) && (
        <div className="flex flex-col gap-2 rounded-md border border-border/70 bg-background/35 p-3">
          <Textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            placeholder={t.pastePlaceholder}
            rows={4}
            className="font-mono text-xs"
            data-testid="inspector-pegado-texto"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setPastedText(lang === "en" ? SAMPLE_ITEM_EN : SAMPLE_ITEM_ES)}
              data-testid="inspector-cargar-ejemplo"
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              {t.loadSample}
            </Button>
            {pastedText.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPastedText("")}
              >
                {t.clearPaste}
              </Button>
            )}
          </div>
        </div>
      )}

      {report && report.recognized && (
        <>
          {/* Cabecera del objeto: nombre, base, huecos libres y DPS del arma */}
          <div
            className="flex flex-col gap-3 rounded-md border border-border/70 bg-muted/[0.08] p-3"
            data-testid="inspector-cabecera-pieza"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="dossier-title truncate text-lg font-semibold text-foreground">
                    {report.item.name}
                  </h3>
                  <Badge variant="outline" className="text-[11px]">
                    {t.rarity[report.item.rarity]}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {report.classInfo ? (lang === "en" ? report.classInfo.en : report.classInfo.es) : report.item.baseType}
                  {" · "}
                  {t.ilvl(report.itemLevel)}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5" data-testid="inspector-huecos">
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                    report.freePrefixes > 0
                      ? "border-emerald-400/45 bg-emerald-500/10 text-emerald-200"
                      : "border-border bg-muted/30 text-muted-foreground",
                  )}
                >
                  {t.prefixesSlot(report.prefixCount, report.maxPrefixes, report.freePrefixes)}
                </span>
                <span
                  className={cn(
                    "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                    report.freeSuffixes > 0
                      ? "border-emerald-400/45 bg-emerald-500/10 text-emerald-200"
                      : "border-border bg-muted/30 text-muted-foreground",
                  )}
                >
                  {t.suffixesSlot(report.suffixCount, report.maxSuffixes, report.freeSuffixes)}
                </span>
              </div>
            </div>

            {report.weapon && (
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border/50 pt-2 text-xs"
                data-testid="inspector-dps-arma"
              >
                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                  <Swords className="size-3.5" aria-hidden="true" />
                  {t.weaponDps}: {report.weapon.totalDps} {t.totalDps}
                </span>
                {report.weapon.physicalDps > 0 && (
                  <span className="text-muted-foreground">
                    {t.physDps}: <strong className="text-foreground">{report.weapon.physicalDps}</strong>
                  </span>
                )}
                {report.weapon.elementalDps > 0 && (
                  <span className="text-muted-foreground">
                    {t.elemDps}: <strong className="text-foreground">{report.weapon.elementalDps}</strong>
                  </span>
                )}
                {report.weapon.chaosDps > 0 && (
                  <span className="text-muted-foreground">
                    {t.chaosDps}: <strong className="text-foreground">{report.weapon.chaosDps}</strong>
                  </span>
                )}
                {report.weapon.canImproveQualityTo20 && (
                  <span className="rounded border border-primary/35 bg-primary/10 px-2 py-0.5 font-medium text-primary">
                    {t.at20Quality(report.weapon.physicalDpsAt20Quality, report.weapon.totalDpsAt20Quality)}
                  </span>
                )}
              </div>
            )}
          </div>

          {report.implicitsAndRunes.length > 0 && (
            <div className="flex flex-col gap-1.5 rounded-md border border-border/55 bg-muted/[0.06] px-3 py-2 text-xs">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {report.item.rarity === "unique" ? t.uniqueFixedLines : t.implicitsAndRunes}
              </span>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-foreground/90">
                {report.implicitsAndRunes.map((line, idx) => (
                  <li key={`${idx}:${line}`}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Afijos actuales con su grado */}
          {report.item.rarity !== "unique" && (
          <div className="grid min-w-0 gap-3 md:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t.currentPrefixes}
              </h4>
              {report.prefixes.length === 0 ? (
                <p className="rounded border border-dashed border-border/60 px-3 py-2 text-xs text-muted-foreground">
                  {t.noPrefixes}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {report.prefixes.map((affix) => (
                    <CurrentAffixRow
                      key={affix.id}
                      affix={affix}
                      isFracturingTool={tool.kind === "currency" && tool.id === "fracturing"}
                    />
                  ))}
                </ul>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t.currentSuffixes}
              </h4>
              {report.suffixes.length === 0 ? (
                <p className="rounded border border-dashed border-border/60 px-3 py-2 text-xs text-muted-foreground">
                  {t.noSuffixes}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {report.suffixes.map((affix) => (
                    <CurrentAffixRow
                      key={affix.id}
                      affix={affix}
                      isFracturingTool={tool.kind === "currency" && tool.id === "fracturing"}
                    />
                  ))}
                </ul>
              )}
            </div>
          </div>
          )}

          {report.unclassified.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t.unclassifiedLines}
              </h4>
              <ul className="flex flex-col gap-1.5">
                {report.unclassified.map((affix) => (
                  <CurrentAffixRow key={affix.id} affix={affix} isFracturingTool={false} />
                ))}
              </ul>
            </div>
          )}

          {/* Barra de monedas, esencias, huesos abisales, augurios y precios poe.ninja */}
          <div
            className="flex flex-col gap-3 rounded-md border border-border/75 bg-background/45 p-3"
            data-testid="inspector-barra-monedas"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Coins className="size-3.5 text-primary" aria-hidden="true" />
                {t.currencyBarTitle}
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTool({ kind: "none" });
                    setOmenIds([]);
                  }}
                  data-testid="inspector-moneda-todas"
                  className={cn(
                    "min-h-8 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                    tool.kind === "none"
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/45 hover:text-foreground",
                  )}
                >
                  {t.allModsBtn}
                </button>
                {(["orbs", "essences", "bones"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    data-testid={`inspector-cat-${cat}`}
                    className={cn(
                      "min-h-8 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      category === cat
                        ? "border-primary/65 bg-primary/10 text-foreground"
                        : "border-border/70 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {cat === "orbs" ? t.catOrbs : cat === "essences" ? t.catEssences : t.catBones}
                  </button>
                ))}
              </div>
            </div>

            {category === "orbs" && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {catalog.currencies.map((orb) => {
                    const active = tool.kind === "currency" && tool.id === orb.id;
                    const label = lang === "en" ? orb.en : orb.es;
                    return (
                      <button
                        key={orb.id}
                        type="button"
                        onClick={() => selectOrb(orb)}
                        data-testid={`inspector-orbe-${orb.id}`}
                        aria-pressed={active}
                        className={cn(
                          "inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary/15 text-foreground ring-1 ring-primary/50"
                            : "border-border/80 bg-muted/15 text-foreground/90 hover:border-primary/45",
                        )}
                      >
                        <GameIcon name={orb.en} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {activeOrb && activeOrb.variants.length > 1 && tool.kind === "currency" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs" data-testid="inspector-variantes-orbe">
                    <span className="text-muted-foreground">{t.variantLabel}</span>
                    {activeOrb.variants.map((v) => {
                      const active = tool.variant === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setTool({ kind: "currency", id: activeOrb.id, variant: v.id })}
                          data-testid={`inspector-variante-${v.id}`}
                          className={cn(
                            "min-h-8 rounded border px-2.5 py-0.5 text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-primary/15 text-primary"
                              : "border-border text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {t.variants[v.id]} ({t.minLvlBadge(v.minModLevel)})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {category === "essences" && (
              <div>
                {essencesForItem.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t.noEssences}</p>
                ) : (
                  <select
                    value={tool.kind === "essence" ? tool.id : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTool(val ? { kind: "essence", id: val } : { kind: "none" });
                      setOmenIds([]);
                    }}
                    data-testid="inspector-selector-esencia"
                    className="min-h-10 w-full rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">{t.pickEssence}</option>
                    {essencesForItem.map(({ essence, outcome }) => (
                      <option key={essence.id} value={essence.id}>
                        {lang === "en" ? essence.en : essence.es}
                        {essence.replacesRareMod ? ` [${t.rarity.rare}]` : ` [${t.rarity.magic}]`} →{" "}
                        {lang === "en" ? outcome.en : outcome.es}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {category === "bones" && (
              <div className="flex flex-wrap gap-1.5">
                {bonesForItem.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t.noBones}</p>
                ) : (
                  bonesForItem.map((bone) => {
                    const active = tool.kind === "bone" && tool.id === bone.id;
                    return (
                      <button
                        key={bone.id}
                        type="button"
                        onClick={() => {
                          setTool(active ? { kind: "none" } : { kind: "bone", id: bone.id });
                          setOmenIds([]);
                        }}
                        data-testid={`inspector-hueso-${bone.id}`}
                        className={cn(
                          "min-h-9 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-purple-400 bg-purple-500/20 text-purple-100"
                            : "border-border/80 bg-muted/15 text-foreground/90 hover:border-purple-400/50",
                        )}
                      >
                        {lang === "en" ? bone.en : bone.es}
                        {bone.minModLevel > 0 ? ` (${t.boneMinLvl(bone.minModLevel)})` : ""}
                        {bone.maxItemLevel !== null ? ` (≤${bone.maxItemLevel})` : ""}
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {omensForTool.length > 0 && (
              <div className="border-t border-border/50 pt-2" data-testid="inspector-augurios">
                <p className="mb-1.5 text-[11px] font-semibold text-muted-foreground">
                  {t.omensTitle}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {omensForTool.map((omen) => {
                    const checked = omenIds.includes(omen.id);
                    return (
                      <button
                        key={omen.id}
                        type="button"
                        onClick={() => toggleOmen(omen.id)}
                        title={lang === "en" ? omen.descEn : omen.descEs}
                        data-testid={`inspector-augurio-${omen.id}`}
                        aria-pressed={checked}
                        className={cn(
                          "min-h-8 rounded border px-2 py-1 text-[11px] font-medium transition-colors",
                          checked
                            ? "border-amber-400/70 bg-amber-500/20 text-amber-100"
                            : "border-border/70 bg-background/40 text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {lang === "en" ? omen.en : omen.es}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activePriceEntries.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-2 text-xs text-muted-foreground"
                data-testid="inspector-precios"
              >
                <span>{t.priceLabel}</span>
                {activePriceEntries.map((q) => (
                    <span
                      key={q.itemName}
                      className="rounded border border-border/70 bg-muted/25 px-2 py-0.5 font-medium text-foreground"
                    >
                      {report.activeCurrencyDisplayNames[q.itemName] ?? q.itemName}: {q.value}{" "}
                      {t.currencyUnit(q.currency, q.value)}
                    </span>
                ))}
              </div>
            )}
          </div>

          {/* Aviso de bloqueo o alerta ROJA de crafteo destructivo */}
          {report.craftStatus === "blocked" && report.craftStatusReason && (
            <div
              className="flex items-start gap-2.5 rounded-md border border-amber-500/45 bg-amber-500/10 p-3 text-xs text-amber-100"
              role="status"
              data-testid="inspector-bloqueado"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" aria-hidden="true" />
              <div>
                <p className="font-semibold">{t.blockedTitle}</p>
                <p className="mt-0.5 text-amber-100/85">{report.craftStatusReason}</p>
              </div>
            </div>
          )}

          {report.isDestructive && report.destructiveReason && (
            <div
              className="flex items-start gap-2.5 rounded-md border border-rose-500/65 bg-rose-500/[0.14] p-3 text-xs text-rose-100"
              role="alert"
              data-testid="inspector-alerta-destructiva"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-300" aria-hidden="true" />
              <div>
                <p className="font-semibold text-rose-200">{t.destructiveTitle}</p>
                <p className="mt-0.5">{report.destructiveReason}</p>
              </div>
            </div>
          )}

          {report.chancesNote && (
            <p className="text-xs text-muted-foreground" data-testid="inspector-nota-probabilidades">
              {report.chancesNote}
            </p>
          )}

          {/* Buscador y columnas de modificadores que aún pueden salir */}
          {report.craftStatus !== "blocked" && (
            <>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="pl-8 text-xs"
                  data-testid="inspector-buscar-mod"
                />
              </div>

              {report.guaranteedEither.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h4
                    className={cn(
                      "text-xs font-semibold uppercase tracking-wide",
                      report.isDestructive ? "text-rose-300" : "text-emerald-300",
                    )}
                  >
                    {t.guaranteedHeading}
                  </h4>
                  <ul className="flex flex-col gap-1.5">
                    {report.guaranteedEither.map((mod) => (
                      <CandidateModRow key={mod.id} mod={mod} />
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid min-w-0 gap-4 md:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-2">
                  <h4
                    data-testid="inspector-titulo-prefijos-posibles"
                    className={cn(
                      "rounded px-2 py-1 text-xs font-semibold uppercase tracking-wide",
                      report.isDestructive
                        ? "border border-rose-500/50 bg-rose-500/15 text-rose-200"
                        : "bg-muted/25 text-muted-foreground",
                    )}
                  >
                    {t.rollablePrefixes(report.candidatePrefixes.length)}
                  </h4>
                  {report.candidatePrefixes.length === 0 ? (
                    <p className="px-2 text-xs text-muted-foreground">{t.noRollablePrefixes}</p>
                  ) : (
                    <ul className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-1">
                      {report.candidatePrefixes.map((mod) => (
                        <CandidateModRow key={mod.id} mod={mod} />
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex min-w-0 flex-col gap-2">
                  <h4
                    data-testid="inspector-titulo-sufijos-posibles"
                    className={cn(
                      "rounded px-2 py-1 text-xs font-semibold uppercase tracking-wide",
                      report.isDestructive
                        ? "border border-rose-500/50 bg-rose-500/15 text-rose-200"
                        : "bg-muted/25 text-muted-foreground",
                    )}
                  >
                    {t.rollableSuffixes(report.candidateSuffixes.length)}
                  </h4>
                  {report.candidateSuffixes.length === 0 ? (
                    <p className="px-2 text-xs text-muted-foreground">{t.noRollableSuffixes}</p>
                  ) : (
                    <ul className="flex max-h-[26rem] flex-col gap-1.5 overflow-y-auto pr-1">
                      {report.candidateSuffixes.map((mod) => (
                        <CandidateModRow key={mod.id} mod={mod} />
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
