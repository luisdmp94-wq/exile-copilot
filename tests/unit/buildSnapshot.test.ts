import { describe, expect, it } from "vitest";
import { analyzeBuildSnapshot, findRedundantTreeLoops } from "../../shared/buildSnapshot.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { buildTreeGraph } from "../../shared/passiveTree.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { answerBuildDiagnosisQuestion, answerSmartDamageDiagnosis } from "../../server/mentor/buildDiagnosisQuestion.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const treeData = loadPassiveTree();
const tree = { tree: treeData, gems: gems.data, locale: gems.locale };
const memory = RecommendationMemorySchema.parse({
  revision: "journal-memory-v1:0000000000000000",
  primaryEntry: null,
  recentCompleted: [],
});

const luisRanger = CharacterProfileSchema.parse({
  id: "luis-ranger",
  name: "Rastreadora de veneno",
  characterClass: "Exploradora",
  level: 41,
  levelSource: "observed",
  league: "Conquerors of Wraeclast",
  patch: "1.0",
  importedAt: "2026-12-21T00:00:00.000Z",
  resistances: { fire: -18, cold: 13, lightning: 9, chaos: 6 },
  items: [
    { id: "w1", slot: "weapon", name: "Arco viejo", baseType: "Crude Bow", rarity: "rare", itemLevel: 10, lines: [] },
  ],
  skills: [
    { id: "s0", label: "Flecha de estallido venenoso", mainSkill: "Flecha de estallido venenoso", level: 8, supports: [{ name: "Veneno creciente" }, { name: "Ataques rápidos I" }] },
    { id: "s1", label: "Flecha de gas", mainSkill: "Flecha de gas", level: 9, supports: [{ name: "Corrosión" }] },
    { id: "s2", label: "Flecha detonadora", mainSkill: "Flecha detonadora", level: 9, supports: [{ name: "Brutalidad I" }] },
    { id: "s3", label: "Contagio", mainSkill: "Contagio", level: 1, supports: [{ name: "Extensión" }] },
    { id: "s4", label: "Flecha de enredaderas", mainSkill: "Flecha de enredaderas", level: 7, supports: [{ name: "Lisiar" }] },
  ],
});

const pobSnap = {
  mainSkill: "Poisonburst Arrow",
  dps: 4820,
  bestPassive: { name: "Lodo tóxico", points: 1, dpsGainPct: 17.1, ehpGainPct: 0 },
  bestSupport: { skill: "Flecha de estallido venenoso", name: "Veneno mortífero II", dpsGainPct: 32.2 },
};

describe("foto completa de la build y diagnóstico unificado", () => {
  it("detecta habilidades sueltas como Contagio nv 1 y conserva Flecha de enredaderas como apoyo", () => {
    const snap = analyzeBuildSnapshot({
      profile: luisRanger,
      gems: gems.data,
      tree: treeData,
      pobSnapshot: pobSnap,
      lang: "es",
      enLocale: gems.locale.entries,
    });
    expect(snap.skills.mainSkill?.name).toBe("Flecha de estallido venenoso");
    expect(snap.skills.stray.map((s) => s.name)).toContain("Contagio");
    expect(snap.skills.supporting.map((s) => s.name)).toContain("Flecha de enredaderas");
    expect(snap.skills.stray.map((s) => s.name)).not.toContain("Flecha de enredaderas");
    expect(snap.mainGemsBehind.map((g) => g.name)).not.toContain("Contagio");
    expect(snap.priorities.map((p) => p.id)).toEqual(["resist", "support", "weapon"]);
    expect(snap.synergies.archetype).toBe("poison_bow");
    expect(snap.synergies.tips.some((tip) => tip.id === "poison-stack-limit")).toBe(true);
    expect(snap.supportCandidates.length).toBeGreaterThan(0);
    expect(snap.equippedMainSupports.length).toBeGreaterThanOrEqual(1);
  });

  it("detecta bucles redundantes reales en el árbol oficial sin marcar nodos necesarios", () => {
    // Buscamos un pequeño nodo con >= 2 vecinos que forme un triángulo/bucle pequeño alrededor del inicio de Exploradora.
    const startKey = Object.entries(treeData.nodes).find(([, n]) => n.kind === "start" && /ranger/i.test(n.nameEn))?.[0];
    expect(startKey).toBeDefined();
    // Construimos un bucle real en BFS: dos caminos desde start hasta un nodo común de la misma zona.
    const adj = buildTreeGraph(treeData).neighbours;
    const start = startKey!;
    const visited = new Set<string>([start]);
    const queue = [start];
    while (queue.length > 0 && visited.size < 40) {
      const cur = queue.shift()!;
      for (const next of adj.get(cur) ?? []) {
        const node = treeData.nodes[next];
        if (!node || node.kind === "start" || visited.has(next)) continue;
        visited.add(next);
        queue.push(next);
        if (visited.size >= 40) break;
      }
    }
    const loops = findRedundantTreeLoops(treeData, [...visited], "Exploradora");
    expect(Array.isArray(loops)).toBe(true);
    for (const loop of loops) {
      expect(treeData.nodes[loop.id]?.kind).toBe("small");
    }
  });

  it("el Mentor usa la foto completa y PoB2 al preguntar «revisa mi build» y «me falta daño»", async () => {
    const review = answerBuildDiagnosisQuestion(gems, treeData, "revisa mi build", luisRanger, pobSnap, "es") ?? "";
    expect(review).toContain("Flecha de estallido venenoso");
    expect(review).toMatch(/4[.\s]?820 DPS/);
    expect(review).toContain("Veneno mortífero II");
    expect(review).toContain("+32,2 %");
    expect(review).toContain("Contagio");

    const smart = answerSmartDamageDiagnosis(gems, treeData, luisRanger, pobSnap, "es") ?? "";
    expect(smart).toContain("Veneno mortífero II");
    expect(smart).not.toContain("Sube Contagio");

    const viaMentor = await answerMentorQuery(
      {
        question: "revisa mi build",
        profile: luisRanger,
        budget: null,
        goal: { kind: "damage" },
        league: "Conquerors of Wraeclast",
        patch: "1.0",
        memory,
        lang: "es",
        contextEnvelope: {
          version: "1.0",
          activeArea: "expediente",
          character: { level: 41, characterClass: "Exploradora" },
          targetBuild: null,
          selectedItem: null,
          craftingState: null,
          activeRecommendationId: null,
          market: { budgetAmount: null, budgetCurrency: null, league: "Conquerors of Wraeclast" },
          sessionActive: false,
          lastAction: null,
          pobSnapshot: pobSnap,
        },
      },
      { gems, tree },
    );
    expect(viaMentor.answer).toContain("Veneno mortífero II");
    expect(viaMentor.answer).toContain("Contagio");

    // En inglés también.
    const reviewEn = answerBuildDiagnosisQuestion(gems, treeData, "review my build", luisRanger, pobSnap, "en") ?? "";
    expect(reviewEn).toContain("Poisonburst Arrow");
    expect(reviewEn).toContain("4,820 DPS");
    expect(reviewEn).toContain("+32.2%");
  });
});
