import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { inspectPastedItemText } from "../../shared/craftingInspector.js";
import type { CraftingInspectorCatalog } from "../../shared/craftingInspectorCatalog.js";
import {
  defaultRecipeGoalsMap,
  evaluateGuidedRecipe,
  GUIDED_CRAFTING_RECIPES,
  suggestRecipeForReport,
} from "../../shared/guidedCraftingRecipes.js";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const catalog = JSON.parse(
  readFileSync(join(ROOT, "server/data/craftingInspector.json"), "utf8"),
) as CraftingInspectorCatalog;

describe("guidedCraftingRecipes (recetas guiadas 1.0.1.2.2)", () => {
  it("calcula probabilidades reales > 0 % en las 4 recetas desde base blanca", () => {
    const defaults = defaultRecipeGoalsMap();
    for (const rec of GUIDED_CRAFTING_RECIPES) {
      const ev = evaluateGuidedRecipe(catalog, rec.id, defaults[rec.id]!, "", null, "es");
      expect(ev).not.toBeNull();
      expect((ev!.prefixHitChancePercent ?? 0) + (ev!.suffixHitChancePercent ?? 0)).toBeGreaterThan(0);
      expect(ev!.recommendedMarketNames.length).toBeGreaterThan(0);
    }
  });

  it("autodetecta el anillo y guía un Mágico con 1 hueco libre hacia Orbe de aumento", () => {
    const raw = `Item Class: Rings
Rarity: Magic
Healthy Ruby Ring
--------
Item Level: 80
--------
+24% to Fire Resistance (implicit)
--------
+62 to maximum Life`;
    const report = inspectPastedItemText(raw, catalog, { tool: { kind: "none" }, omenIds: [] }, "es");
    expect(suggestRecipeForReport(report, catalog)).toBe("ring");
    const ev = evaluateGuidedRecipe(catalog, "ring", ["life", "elem_res", "chaos_res"], raw, report, "es");
    expect(ev!.hasMatchingItem).toBe(true);
    expect(ev!.matchedAffixes.length).toBe(1);
    expect(ev!.nextStepTitle).toContain("aumento");
    expect(ev!.suffixHitChancePercent ?? 0).toBeGreaterThan(0);
  });

  it("guía un Raro con 1 hueco libre sugiriendo Hueso abisal u Orbe exaltado", () => {
    const raw = `Item Class: Helmets
Rarity: Rare
Gloom Crown
Kamasan Tiara
--------
Energy Shield: 120
Item Level: 82
--------
+55 to maximum Energy Shield
64% increased Energy Shield
+32 to maximum Life
+48 to maximum Mana
+38% to Fire Resistance
+35% to Cold Resistance`;
    const report = inspectPastedItemText(raw, catalog, { tool: { kind: "none" }, omenIds: [] }, "es");
    expect(suggestRecipeForReport(report, catalog)).toBe("es_helmet");
    const ev = evaluateGuidedRecipe(catalog, "es_helmet", ["es", "elem_res", "chaos_res", "rarity"], raw, report, "es");
    expect(ev!.freePrefixes).toBe(0);
    expect(ev!.freeSuffixes).toBe(1);
    expect(ev!.recommendedMarketNames.some((n) => n === "Preserved Rib")).toBe(true);
  });

  it("detecta líneas especiales estructuradas incluyendo Grants Skill en inglés y únicos", () => {
    const raw = `Item Class: Wands
Rarity: Unique
Dusk Spur
Withered Wand
--------
Item Level: 60
--------
Grants Skill: Level 12 Chaos Bolt
--------
18% increased Cast Speed (implicit)
--------
Rune: Greater Iron Rune (rune)
--------
+1 to Level of all Chaos Spell Skills
35% increased Spell Damage`;
    const report = inspectPastedItemText(raw, catalog, { tool: { kind: "none" }, omenIds: [] }, "es");
    expect(report.recognized).toBe(true);
    expect(report.specialLines.some((l) => l.kind === "skill")).toBe(true);
    expect(report.specialLines.some((l) => l.kind === "implicit")).toBe(true);
    expect(report.specialLines.some((l) => l.kind === "rune")).toBe(true);
    expect(report.uniqueModifiers.length).toBeGreaterThanOrEqual(2);
  });
});
