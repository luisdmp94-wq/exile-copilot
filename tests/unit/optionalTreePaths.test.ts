import { describe, expect, it } from "vitest";
import { CharacterProfileSchema } from "../../shared/domain.js";
import { buildOptionalTreePaths } from "../../shared/optionalTreePaths.js";
import { buildTreeGraph, classStartFor, treeForClass } from "../../shared/passiveTree.js";
import { worstElementalResistGap } from "../../shared/passiveTreeAdvice.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";

const treeData = loadPassiveTree();

describe("caminos opcionales del árbol de pasivas", () => {
  it("propone 2–3 caminos distintos conectados al árbol real de Exploradora con coste acotado", () => {
    const classTree = treeForClass(treeData, "Exploradora");
    const graph = buildTreeGraph(classTree);
    const start = classStartFor(graph, "Exploradora");
    expect(start).not.toBeNull();

    const profile = CharacterProfileSchema.parse({
      id: "ranger-paths",
      name: "Exploradora",
      characterClass: "Exploradora",
      level: 45,
      levelSource: "observed",
      league: "Conquerors of Wraeclast",
      patch: "1.0",
      importedAt: "2026-12-21T00:00:00.000Z",
      resistances: { fire: -15, cold: 20, lightning: 10, chaos: 0 },
      items: [{ id: "w", slot: "weapon", name: "Arco", baseType: "Composite Bow", rarity: "rare", itemLevel: 40, modifiers: [] }],
      skills: [{ id: "s1", label: "Flecha de estallido venenoso", mainSkill: "Flecha de estallido venenoso", level: 10, supports: [] }],
      passives: { allocated: [{ ref: start! }] },
    });

    const paths = buildOptionalTreePaths({
      graph,
      allocated: new Set([start!]),
      start,
      profile,
      archetype: "poison_bow",
      worstResist: worstElementalResistGap(profile.resistances, 45),
      lang: "es",
      maxPoints: 12,
    });

    expect(paths.length).toBeGreaterThanOrEqual(2);
    expect(paths.length).toBeLessThanOrEqual(3);
    const ids = new Set(paths.map((p) => p.id));
    expect(ids.size).toBe(paths.length);

    for (const opt of paths) {
      expect(opt.points).toBe(opt.path.length);
      expect(opt.points).toBeGreaterThan(0);
      expect(opt.points).toBeLessThanOrEqual(12);
      expect(new Set(opt.path).size).toBe(opt.path.length);
      expect(opt.targetNames.length).toBe(opt.targetKeys.length);
      for (const target of opt.targetKeys) {
        expect(opt.path).toContain(target);
      }
    }

    const core = paths.find((p) => p.id === "core_damage");
    const speed = paths.find((p) => p.id === "speed_feel");
    expect(core?.title).toBe("Veneno y jefes");
    if (speed) expect(speed.title).toBe("Velocidad y carcaj");
  });
});
