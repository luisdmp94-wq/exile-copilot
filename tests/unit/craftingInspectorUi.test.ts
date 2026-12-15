import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { InspectorToolSelection } from "../../shared/craftingInspector.js";
import type { CraftingInspectorCatalog } from "../../shared/craftingInspectorCatalog.js";
import type { Item } from "../../shared/domain.js";
import { parseItemText } from "../../shared/itemTextParser.js";
import { LangContext, type Lang } from "../../src/i18n/lang.js";

interface InspectorUiExports {
  CraftingItemInspectorToggle: React.ComponentType<{ open: boolean; onToggle: () => void }>;
  CraftingItemInspector: React.ComponentType<{
    selectedItem: Item | null;
    league: string;
    patch: string;
    marketAvailable?: boolean;
    initialCatalog?: CraftingInspectorCatalog | null;
    initialTool?: InspectorToolSelection;
    initialOmenIds?: string[];
  }>;
}

const uiModulePath = ["../../src/components", "CraftingItemInspector.js"].join("/");

const catalog = JSON.parse(
  readFileSync(resolve(process.cwd(), "server/data/craftingInspector.json"), "utf8"),
) as CraftingInspectorCatalog;

const RARE_CROSSBOW_ES = `Clase de objeto: Ballestas
Rareza: Raro
Aguijón de trueno
Ballesta tensa
--------
Ballesta
Daño físico: 18-72 (augmented)
Daño de rayo: 4-65 (augmented)
Probabilidad de impacto crítico: 5.00%
Ataques por segundo: 1.65 (augmented)
--------
Requisitos:
Nivel: 16
Fuerza: 22
Destreza: 22
--------
Nivel de objeto: 55
--------
{ Mod. de prefijo "de destello" (Grado: 7) — Daño, Elemental, Rayo, Ataque }
Añade de 4 a 65 de daño de rayo
{ Mod. de prefijo "pesada" (Grado: 7) — Daño, Físico, Ataque }
52% de daño físico aumentado
{ Mod. de sufijo "de presteza" (Grado: 4) — Ataque, Velocidad }
10% de velocidad de ataque aumentada`;

function renderWithLang(lang: Lang, node: React.ReactElement): string {
  return renderToStaticMarkup(
    React.createElement(
      LangContext.Provider,
      { value: { lang, setLang: () => undefined } },
      node,
    ),
  );
}

describe("CraftingItemInspector UI (ES y EN)", async () => {
  const { CraftingItemInspector, CraftingItemInspectorToggle } = (await import(
    uiModulePath
  )) as InspectorUiExports;
  const parsed = parseItemText(RARE_CROSSBOW_ES).item;

  it("renderiza el botón plegable con textos en español e inglés", () => {
    const esHtml = renderWithLang(
      "es",
      React.createElement(CraftingItemInspectorToggle, { open: false, onToggle: () => undefined }),
    );
    const enHtml = renderWithLang(
      "en",
      React.createElement(CraftingItemInspectorToggle, { open: true, onToggle: () => undefined }),
    );

    expect(esHtml).toContain("data-testid=\"crafting-inspector-toggle\"");
    expect(esHtml).toContain("Inspector de grados, huecos y probabilidades");
    expect(esHtml).toContain("data-open=\"false\"");

    expect(enHtml).toContain("Tier, free slot &amp; currency roll inspector");
    expect(enHtml).toContain("data-open=\"true\"");
  });

  it("muestra huecos libres, grados G/T, DPS a +20 % de calidad y candidatos con % en ES y EN", () => {
    const esHtml = renderWithLang(
      "es",
      React.createElement(CraftingItemInspector, {
        selectedItem: parsed,
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        marketAvailable: false,
        initialCatalog: catalog,
      }),
    );
    expect(esHtml).toContain("data-testid=\"inspector-crafteo\"");
    expect(esHtml).toContain("Prefijos 2/3 (1 libre)");
    expect(esHtml).toContain("Sufijos 1/3 (2 libres)");
    expect(esHtml).toContain("DPS del arma");
    expect(esHtml).toContain("A +20 % calidad:");
    expect(esHtml).toContain("G7");
    expect(esHtml).toContain("G4");
    expect(esHtml).toContain("%");

    const enHtml = renderWithLang(
      "en",
      React.createElement(CraftingItemInspector, {
        selectedItem: parsed,
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        marketAvailable: false,
        initialCatalog: catalog,
      }),
    );
    expect(enHtml).toContain("Prefixes 2/3 (1 free)");
    expect(enHtml).toContain("Suffixes 1/3 (2 free)");
    expect(enHtml).toContain("Weapon DPS");
    expect(enHtml).toContain("At +20% quality:");
    expect(enHtml).toContain("T7");
    expect(enHtml).toContain("T4");
  });

  it("enciende alerta roja, cabeceras en rojo y riesgo 100 % de Augurio de tallado con Orbe del caos", () => {
    const esHtml = renderWithLang(
      "es",
      React.createElement(CraftingItemInspector, {
        selectedItem: parsed,
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        marketAvailable: false,
        initialCatalog: catalog,
        initialTool: { kind: "currency", id: "chaos", variant: "base" },
        initialOmenIds: ["omen-of-whittling"],
      }),
    );
    expect(esHtml).toContain("data-testid=\"inspector-alerta-destructiva\"");
    expect(esHtml).toContain("Crafteo destructivo");
    expect(esHtml).toContain("Riesgo: 100 %");
    expect(esHtml).toContain("text-rose-200");

    const enHtml = renderWithLang(
      "en",
      React.createElement(CraftingItemInspector, {
        selectedItem: parsed,
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        marketAvailable: false,
        initialCatalog: catalog,
        initialTool: { kind: "currency", id: "chaos", variant: "base" },
        initialOmenIds: ["omen-of-whittling"],
      }),
    );
    expect(enHtml).toContain("Destructive craft");
    expect(enHtml).toContain("Risk: 100%");
  });

  it("muestra modificadores abisales con ◆ sin inventar % al elegir Mandíbula preservada (nv. 75)", () => {
    const highCrossbow = parseItemText(
      RARE_CROSSBOW_ES.replace("Nivel de objeto: 55", "Nivel de objeto: 75"),
    ).item;
    const esBoneHtml = renderWithLang(
      "es",
      React.createElement(CraftingItemInspector, {
        selectedItem: highCrossbow,
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        marketAvailable: false,
        initialCatalog: catalog,
        initialTool: { kind: "bone", id: "Metadata/Items/Currency/AbyssalBenchTicketWeapon" },
      }),
    );
    expect(esBoneHtml).toContain("data-testid=\"inspector-nota-probabilidades\"");
    expect(esBoneHtml).toContain("◆ Abisal");

    const enBoneHtml = renderWithLang(
      "en",
      React.createElement(CraftingItemInspector, {
        selectedItem: highCrossbow,
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        marketAvailable: false,
        initialCatalog: catalog,
        initialTool: { kind: "bone", id: "Metadata/Items/Currency/AbyssalBenchTicketWeapon" },
      }),
    );
    expect(enBoneHtml).toContain("◆ Abyssal");
  });
});
