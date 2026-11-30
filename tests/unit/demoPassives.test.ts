import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { advisePassiveTree, loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { answerPassiveTreeQuestion } from "../../server/mentor/treeQuestion.js";
import { CharacterProfileSchema } from "../../shared/domain.js";
import { buildTreeGraph, cleanSpanishStat, nodeStats, readAllocated, treeForClass } from "../../shared/passiveTree.js";
import { treeRequestFromProfile } from "../../shared/passiveTreeRequest.js";

/**
 * El árbol del personaje de ejemplo («Cargar ejemplo») y los textos del árbol
 * en español (30-11-2026). El ejemplo traía seis pasivas inventadas y la
 * tarjeta «Tu árbol de pasivas» decía «No he sabido leer tus 6 pasivas» a todo
 * el que probaba la web. Su árbol sale ahora de `scripts/build-demo-passives.ts`.
 */

const tree = loadPassiveTree();
const knowledge = { tree, gems: loadGemData(), locale: loadEnglishGemLocale() };
const demo = CharacterProfileSchema.parse(
  JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")),
);

describe("el árbol del personaje de ejemplo", () => {
  const graph = buildTreeGraph(treeForClass(tree, demo.characterClass));
  const refs = demo.passives.allocated.map((node) => node.ref);
  const read = readAllocated(graph, refs, demo.characterClass);

  it("todas sus pasivas son nodos de verdad del árbol de su clase", () => {
    expect(read.unknown).toEqual([]);
    expect(read.start).not.toBeNull();
    expect(read.allocated.has(read.start!)).toBe(true);
  });

  it("no gasta más puntos de los que da su nivel, y están todos unidos al inicio", () => {
    // Un punto por nivel desde el 2; el inicio de clase no gasta.
    expect(read.allocated.size - 1).toBeLessThanOrEqual(demo.level - 1);
    expect(read.allocated.size - 1).toBeGreaterThanOrEqual(30);
    const seen = new Set<string>([read.start!]);
    const queue = [read.start!];
    while (queue.length > 0) {
      for (const next of graph.neighbours.get(queue.pop()!) ?? []) {
        if (read.allocated.has(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    expect(seen.size).toBe(read.allocated.size);
  });

  it("la tarjeta del árbol y el Mentor le proponen por dónde seguir", () => {
    const advice = advisePassiveTree(knowledge, treeRequestFromProfile(demo, "es"));
    expect(advice.unknownCount).toBe(0);
    expect(advice.offence.length).toBeGreaterThan(0);
    const answer = answerPassiveTreeQuestion(knowledge, "¿Dónde pongo los puntos de pasiva?", demo, "es")!;
    expect(answer).not.toMatch(/No he sabido leer/);
    expect(answer).toContain(advice.offence[0]!.name);
  });
});

describe("los textos del árbol en español", () => {
  it("quita las marcas de palabra clave y pone mayúscula inicial", () => {
    expect(cleanSpanishStat("+1 al máximo de [Infusion|infusiones de rayo]")).toBe("+1 al máximo de infusiones de rayo");
    expect(cleanSpanishStat("Umbral de aturdimiento aumentado un 100% durante los ataques [potenciados]")).toBe(
      "Umbral de aturdimiento aumentado un 100% durante los ataques potenciados",
    );
    expect(cleanSpanishStat("armadura y evasión aumentadas un 20%")).toBe("Armadura y evasión aumentadas un 20%");
    expect(cleanSpanishStat("Daño de proyectiles aumentado un 15%")).toBe("Daño de proyectiles aumentado un 15%");
  });

  it("las líneas internas no se enseñan", () => {
    expect(cleanSpanishStat("Requiere [DNT-UNUSED] Shadow1Notable4")).toBeNull();
    expect(cleanSpanishStat("base unaffected by bleeding [1]")).toBeNull();
    expect(cleanSpanishStat("gain random charge every X ms from total socketed gem attribute requirements [5000]")).toBeNull();
  });

  it("en todo el árbol no queda un corchete, ni una línea en minúscula, ni un nodo sin texto que antes lo tuviera", () => {
    for (const [key, node] of Object.entries(tree.nodes)) {
      if (!node.statsEs) continue;
      const shown = nodeStats(node, "es");
      for (const line of shown) {
        expect(line, key).not.toMatch(/[[\]]/);
        expect(line, key).not.toMatch(/^[a-záéíóúñ]/);
      }
      // Solo se quitan las líneas internas: nunca se queda un nodo con menos texto que en inglés.
      expect(shown.length, key).toBeGreaterThanOrEqual(Math.min(node.statsEn.length, node.statsEs.length));
    }
  });

  it("el inglés no se toca", () => {
    const node = Object.values(tree.nodes).find((entry) => entry.statsEn.length > 0)!;
    expect(nodeStats(node, "en")).toBe(node.statsEn);
  });
});
