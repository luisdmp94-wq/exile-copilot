import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodePobCode } from "../../server/adapters/pob.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { profileFromPob } from "../../server/importers/pobProfile.js";
import { buildTreeGraph, treeForClass } from "../../shared/passiveTree.js";
import { routeFromProfileRefs, routeToNode, searchPassiveTreeNodes } from "../../shared/passiveTreeRoute.js";

const tree = loadPassiveTree();
const rangerGraph = buildTreeGraph(treeForClass(tree, "Exploradora"));

/** Exploradora de veneno nivel 28 (27 puntos gastados saliendo de EXPLORADORA hasta el cruce 65009). */
const POISON_RANGER_LVL28_NODES = [
  "50459",
  "56651",
  "35234",
  "6789",
  "4313",
  "28992",
  "13783",
  "30695",
  "19808",
  "60505",
  "65009",
  "35644",
  "33815",
  "45193",
  "4083",
  "43677",
  "28050",
  "63888",
  "9275",
  "5704",
  "62166",
  "19337",
  "35901",
  "6951",
  "23608",
  "61741",
  "12120",
  "51606",
];

function makePob2Code(className: string, level: number, nodes: readonly string[]): string {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="${level}" targetVersion="0_1" className="${className}" ascendClassName="None" mainSocketGroup="1" viewMode="TREE"/>
  <Tree activeSpec="1">
    <Spec treeVersion="1_0" classId="2" ascendClassId="0" nodes="${nodes.join(",")}"/>
  </Tree>
  <Skills activeSkillSet="1">
    <SkillSet id="1">
      <Skill enabled="true" slot="" mainActiveSkill="1">
        <Gem nameSpec="Poisonburst Arrow" level="8" quality="0" enabled="true"/>
      </Skill>
    </SkillSet>
  </Skills>
  <Items activeItemSet="1"><ItemSet id="1"/></Items>
</PathOfBuilding2>`;
  return deflateSync(Buffer.from(xml, "utf8"))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

describe("ruta más corta a un notable del árbol (BFS multifuente)", () => {
  it("clava las tres distancias y el resumen exacto en un PoB2 de Exploradora de veneno nivel 28", () => {
    const code = makePob2Code("Ranger", 28, POISON_RANGER_LVL28_NODES);
    const decoded = decodePobCode(code);
    const { profile } = profileFromPob(decoded.partial, decoded.warnings, {
      league: "Conquerors of Wraeclast",
      patch: "1.0",
    });
    const refs = profile.passives.allocated.map((node) => node.ref);

    // 1. Toxinas drenadoras (63431): 12 puntos
    const toxinasEs = routeFromProfileRefs(rangerGraph, refs, profile.characterClass, "63431", "es");
    expect(toxinasEs.status).toBe("ok");
    if (toxinasEs.status === "ok") {
      expect(toxinasEs.points).toBe(12);
      expect(toxinasEs.fromStart).toBe(false);
      // En 1.0.0.4.3 el juego corrigió en español «Faster Poison» a «Veneno más rápido» (antes decía «Duración del veneno»).
      expect(toxinasEs.summary).toBe(
        "12 puntos: 8 de Atributo, 2 de Duración del veneno, 1 de Veneno más rápido + Toxinas drenadoras",
      );
      expect(toxinasEs.via.reduce((sum, group) => sum + group.count, 0) + 1).toBe(toxinasEs.points);
    }

    const toxinasEn = routeFromProfileRefs(rangerGraph, refs, profile.characterClass, "63431", "en");
    expect(toxinasEn.status).toBe("ok");
    if (toxinasEn.status === "ok") {
      expect(toxinasEn.points).toBe(12);
      expect(toxinasEn.summary).toBe("12 points: 8 Attribute, 2 Poison Duration, 1 Faster Poison + Leeching Toxins");
      expect(toxinasEn.via.reduce((sum, group) => sum + group.count, 0) + 1).toBe(toxinasEn.points);
    }

    // 2. Veneno instilado (33755): 17 puntos
    const venenoEs = routeFromProfileRefs(rangerGraph, refs, profile.characterClass, "33755", "es");
    expect(venenoEs.status).toBe("ok");
    if (venenoEs.status === "ok") {
      expect(venenoEs.points).toBe(17);
      expect(venenoEs.fromStart).toBe(false);
      expect(venenoEs.summary).toBe("17 puntos: 13 de Atributo, 3 de Duración del veneno + Veneno instilado");
      expect(venenoEs.via.reduce((sum, group) => sum + group.count, 0) + 1).toBe(venenoEs.points);
    }

    const venenoEn = routeFromProfileRefs(rangerGraph, refs, profile.characterClass, "33755", "en");
    expect(venenoEn.status).toBe("ok");
    if (venenoEn.status === "ok") {
      expect(venenoEn.points).toBe(17);
      expect(venenoEn.summary).toBe("17 points: 13 Attribute, 3 Poison Duration + Instilled Venom");
    }

    // 3. Filo infundido (36085): 10 puntos
    const filoEs = routeFromProfileRefs(rangerGraph, refs, profile.characterClass, "36085", "es");
    expect(filoEs.status).toBe("ok");
    if (filoEs.status === "ok") {
      expect(filoEs.points).toBe(10);
      expect(filoEs.fromStart).toBe(false);
      expect(filoEs.summary).toBe(
        "10 puntos: 6 de Atributo, 1 de Daño de ataques, 2 de Probabilidad sobrepasante de extracción de empalamientos + Filo infundido",
      );
      expect(filoEs.via.reduce((sum, group) => sum + group.count, 0) + 1).toBe(filoEs.points);
    }
  });

  it("mantiene siempre la suma exacta (pasos intermedios + destino = total) en notables de todo el árbol", () => {
    const allocated = new Set(POISON_RANGER_LVL28_NODES);
    const notables = Object.entries(rangerGraph.data.nodes)
      .filter(([key, node]) => node.kind === "notable" && !node.locked && !rangerGraph.ascendancy.has(key) && !allocated.has(key))
      .slice(0, 80);

    expect(notables.length).toBe(80);
    for (const [key] of notables) {
      for (const lang of ["es", "en"] as const) {
        const route = routeToNode(rangerGraph, allocated, "50459", key, lang);
        expect(route.status).toBe("ok");
        if (route.status === "ok") {
          const viaTotal = route.via.reduce((sum, group) => sum + group.count, 0);
          expect(viaTotal + 1).toBe(route.points);
          expect(route.summary.endsWith(route.targetName)).toBe(true);
        }
      }
    }
  });

  it("formatea en singular cuando el notable está a 1 solo punto", () => {
    const allocated = new Set([...POISON_RANGER_LVL28_NODES, "61119"]);
    const es = routeToNode(rangerGraph, allocated, "50459", "63431", "es");
    const en = routeToNode(rangerGraph, allocated, "50459", "63431", "en");
    expect(es).toMatchObject({ status: "ok", points: 1, via: [], summary: "1 punto: Toxinas drenadoras" });
    expect(en).toMatchObject({ status: "ok", points: 1, via: [], summary: "1 point: Leeching Toxins" });
  });

  it("sin PoB2 cargado pero con clase elegida calcula el camino desde el inicio de esa clase", () => {
    const fromEmpty = routeFromProfileRefs(rangerGraph, [], "Exploradora", "63431", "es");
    expect(fromEmpty.status).toBe("ok");
    if (fromEmpty.status === "ok") {
      expect(fromEmpty.fromStart).toBe(true);
      expect(fromEmpty.points).toBe(18);
      expect(fromEmpty.via.reduce((sum, group) => sum + group.count, 0) + 1).toBe(18);
    }

    const fromStartOnly = routeFromProfileRefs(rangerGraph, ["50459"], "Ranger", "33755", "en");
    expect(fromStartOnly.status).toBe("ok");
    if (fromStartOnly.status === "ok") {
      expect(fromStartOnly.fromStart).toBe(true);
      expect(fromStartOnly.points).toBe(22);
    }
  });

  it("sin personaje ni clase seleccionada responde pidiendo cargar el personaje en vez de fallar en silencio", () => {
    const plainGraph = buildTreeGraph(tree);
    expect(routeFromProfileRefs(plainGraph, [], null, "63431", "es")).toEqual({ status: "needs-character" });
    expect(routeFromProfileRefs(plainGraph, [], "", "63431", "en")).toEqual({ status: "needs-character" });
  });

  it("distingue notables ya cogidos, bloqueados y claves inválidas", () => {
    const allocated = new Set(POISON_RANGER_LVL28_NODES);
    expect(routeToNode(rangerGraph, allocated, "50459", "28992", "es")).toEqual({ status: "allocated" });
    expect(routeToNode(rangerGraph, allocated, "50459", "479", "es")).toEqual({ status: "locked" });
    expect(routeToNode(rangerGraph, allocated, "50459", "50459", "es")).toEqual({ status: "invalid" });
    expect(routeToNode(rangerGraph, allocated, "50459", "no-existe", "es")).toEqual({ status: "invalid" });
  });
});

describe("buscador de notables y efectos en el árbol de pasivas", () => {
  it("encuentra notables por nombre sin tildes e incluso escribiendo el nombre inglés en la web en español", () => {
    const allocated = new Set(POISON_RANGER_LVL28_NODES);
    const lodo = searchPassiveTreeNodes(rangerGraph, allocated, "50459", "lodo toxico", "es");
    expect(lodo.results[0]).toMatchObject({ key: "261", name: "Lodo tóxico", allocated: false });

    const inEnglishOnEs = searchPassiveTreeNodes(rangerGraph, allocated, "50459", "Leeching Toxins", "es");
    expect(inEnglishOnEs.results[0]).toMatchObject({ key: "63431", name: "Toxinas drenadoras", points: 12 });
  });

  it("busca por efecto ignorando tildes, plurales y preposiciones, y ordena primero los más cercanos", () => {
    const allocated = new Set(POISON_RANGER_LVL28_NODES);
    const necrotico = searchPassiveTreeNodes(rangerGraph, allocated, "50459", "veneno necrotico", "es");
    expect(necrotico.total).toBeGreaterThanOrEqual(3);
    const filoIdx = necrotico.results.findIndex((item) => item.key === "36085");
    const venenoIdx = necrotico.results.findIndex((item) => item.key === "33755");
    expect(filoIdx).toBeGreaterThanOrEqual(0);
    expect(venenoIdx).toBeGreaterThan(filoIdx);
    expect(necrotico.results[filoIdx].points).toBe(10);
    expect(necrotico.results[venenoIdx].points).toBe(17);
    expect(necrotico.results[venenoIdx].previewStat.toLowerCase()).toContain("necrótico");

    const frascos = searchPassiveTreeNodes(rangerGraph, allocated, "50459", "frascos de mana", "es");
    expect(frascos.total).toBeGreaterThan(5);
    for (let index = 1; index < frascos.results.length; index += 1) {
      const prevPts = frascos.results[index - 1].points ?? 999;
      const curPts = frascos.results[index].points ?? 999;
      expect(curPts).toBeGreaterThanOrEqual(prevPts);
    }
  });

  it("pone el nombre exacto primero aunque ya esté cogido, y en búsquedas por prefijo prioriza los libres más cercanos", () => {
    const allocated = new Set(POISON_RANGER_LVL28_NODES);
    const exact = searchPassiveTreeNodes(rangerGraph, allocated, "50459", "Instintos agudizados", "es");
    expect(exact.results[0]).toMatchObject({ key: "28992", name: "Instintos agudizados", allocated: true, points: 0 });

    const prefix = searchPassiveTreeNodes(rangerGraph, allocated, "50459", "Toxinas", "es", { limit: 12 });
    expect(prefix.results[0].allocated).toBe(false);
    expect(prefix.results.some((item) => item.allocated)).toBe(true);
  });

  it("funciona en estado vacío sin personaje ni clase y descarta consultas de 1 sola letra", () => {
    const plainGraph = buildTreeGraph(tree);
    expect(searchPassiveTreeNodes(plainGraph, new Set(), null, "a", "es")).toEqual({
      total: 0,
      matchedKeys: [],
      results: [],
    });
    const emptySearch = searchPassiveTreeNodes(plainGraph, new Set(), null, "veneno instilado", "es");
    expect(emptySearch.results[0]).toMatchObject({ key: "33755", name: "Veneno instilado", points: null });
  });
});
