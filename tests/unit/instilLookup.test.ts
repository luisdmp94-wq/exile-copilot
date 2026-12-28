import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  allEmotionMarketNames,
  lookupInstilByEmotions,
  searchInstilNotables,
  type InstilRecipesCatalog,
} from "../../shared/instilLookup.js";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const instilCatalog = JSON.parse(
  readFileSync(join(ROOT, "server/data/instilRecipes.json"), "utf8"),
) as InstilRecipesCatalog;

describe("instilLookup (recetas oficiales de ungir amuletos 1.0.1)", () => {
  it("carga las 963 recetas oficiales y las 13 emociones con español completo", () => {
    expect(instilCatalog.version).toBe("1.0.1.2.2");
    expect(instilCatalog.orderMatters).toBe(true);
    expect(instilCatalog.emotions).toHaveLength(13);
    expect(instilCatalog.recipes).toHaveLength(963);
    expect(allEmotionMarketNames(instilCatalog)).toHaveLength(13);
    for (const entry of instilCatalog.recipes) {
      expect(entry.es.length).toBeGreaterThan(0);
      expect(entry.en.length).toBeGreaterThan(0);
      expect(entry.emotions).toHaveLength(3);
    }
  });

  it("busca por nombre en español o inglés y suma el precio total en poe.ninja", () => {
    const quotes = {
      "Liquid Paranoia": { value: 2, currency: "exalted" },
      "Diluted Liquid Greed": { value: 1, currency: "exalted" },
      "Concentrated Liquid Isolation": { value: 50, currency: "exalted" },
    };
    const res = searchInstilNotables(instilCatalog, "Toxinas de acción rápida", "es", quotes, 5);
    expect(res.length).toBeGreaterThan(0);
    expect(res[0]!.altName).toBe("Fast Acting Toxins");
    expect(res[0]!.emotions.map((e) => e.id)).toEqual(["Paranoia", "Greed", "Isolation"]);
    expect(res[0]!.allPriced).toBe(true);
    expect(res[0]!.totals).toEqual([{ currency: "exalted", value: 53 }]);

    const byEffect = searchInstilNotables(instilCatalog, "veneno", "es", {}, 10);
    expect(byEffect.length).toBeGreaterThan(0);
  });

  it("consulta inversa respeta el orden exacto y enseña alternativas en otro orden", () => {
    const rev = lookupInstilByEmotions(instilCatalog, ["Despair", "Despair", "Envy"], "es", {});
    expect(rev.exact).not.toBeNull();
    expect(rev.exact!.altName).toBe("Mechanical Genius");
    expect(rev.otherOrders.length).toBeGreaterThan(0);
    expect(rev.otherOrders.some((o) => o.altName === "Dizzying Sweep")).toBe(true);
  });
});
