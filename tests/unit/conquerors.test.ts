import { describe, expect, it } from "vitest";
import { GUIDES, GUIDES_EN } from "../../src/guides";
import {
  CONQUERORS_SOURCE_ID,
  conquerorsBlocks,
  missionAt,
  missionsOfAct,
  recruitNote,
  recruitPointsIn,
  recruitPointsOfAct,
} from "../../src/guides/conquerors";
import { CONQUERORS_MISSIONS, CONQUERORS_RECRUIT_POINTS } from "../../src/guides/conquerorsData";

/**
 * Lo nuevo de la liga de la 1.0 en la campaña, sacado de los archivos del juego
 * 1.0.0.3 (13-12-2026). Caso real: Luis encontró la Espada del caballero en el
 * Cementerio de los eternos y se la dio a su dueño allí mismo.
 */
describe("misiones de Varric y puntos con tropas (1.0)", () => {
  it("hay 22 misiones en los actos 1 a 5 y ninguna en el 6", () => {
    expect(CONQUERORS_MISSIONS).toHaveLength(22);
    expect([1, 2, 3, 4, 5, 6].map((act) => missionsOfAct(act).length)).toEqual([5, 5, 4, 4, 4, 0]);
    expect(CONQUERORS_MISSIONS.every((mission) => mission.name.es && mission.name.en && mission.summary.es && mission.summary.en)).toBe(true);
    // Solo la primera frase, sin las marcas del juego.
    expect(CONQUERORS_MISSIONS.some((mission) => /[<>{}]/.test(mission.summary.es))).toBe(false);
  });

  it("hay 58 puntos con tropas, cada uno en una zona de la campaña con nombre", () => {
    expect(CONQUERORS_RECRUIT_POINTS).toHaveLength(58);
    expect(recruitPointsOfAct(6)).toHaveLength(0);
    expect(CONQUERORS_RECRUIT_POINTS.every((point) => /^G\d(_\d+)+$/.test(point.area) && point.zone.es && point.troops.es.length > 0)).toBe(true);
  });

  it("la Espada del caballero: el punto del Cementerio de los eternos dice qué hacer", () => {
    const [knight] = recruitPointsIn(["G1_7"]);
    expect(knight).toMatchObject({ event: "SlainKnight", zone: { es: "Cementerio de los eternos" }, name: { es: "Tumba restaurada" } });
    expect(recruitNote(["G1_7"])).toBe(
      "Tropas para Varric: Tumba restaurada (Caballero errante): si encuentras la Espada del caballero, llévasela a su dueño, en esta misma zona.",
    );
  });

  it("Ngakanu tiene dos zonas y el punto dice solo una: vale en las dos", () => {
    expect(recruitNote(["G4_11_1b"])).toContain("Amigos de Kaimana");
    expect(recruitNote(["G4_11_1a"])).toContain("Amigos de Kaimana");
    expect(recruitNote(["G4_11_10"])).toBeNull();
  });

  it("una misión se reconoce por su zona", () => {
    expect(missionAt("Conquerors_ForestCamp")?.name.es).toBe("Puesto de avanzada forestal");
    expect(missionAt("G1_1")).toBeNull();
    expect(missionAt(null)).toBeNull();
  });

  it("cada guía de los actos 1 a 5 lleva el bloque plegado al final, con su fuente; «Lo esencial» no cambia", () => {
    for (const guides of [GUIDES, GUIDES_EN]) {
      for (const guide of guides) {
        const last = guide.blocks.at(-1)!;
        if (guide.act === 6) {
          expect(guide.blocks.some((block) => block.id === "varric")).toBe(false);
          continue;
        }
        expect(last.id).toBe("varric");
        expect(guide.essentials).toHaveLength(4);
        expect(guide.sources.map((source) => source.id)).toContain(CONQUERORS_SOURCE_ID);
        expect([...last.tips, ...(last.more ?? [])].every((tip) => tip.sourceIds.includes(CONQUERORS_SOURCE_ID))).toBe(true);
      }
    }
  });

  it("a la vista, dos líneas; el detalle, plegado y en el orden de la campaña", () => {
    const [block] = conquerorsBlocks(1, "es");
    expect(block!.tips).toHaveLength(2);
    expect(block!.tips[0]!.text).toBe("Puesto de avanzada forestal, Poblado corrupto, Pueblo amenazado, Cementerio carmesí y Prisión de Ogham.");
    const zones = block!.more!.map((tip) => tip.lead);
    expect(zones.indexOf("Sierraclara:")).toBeLessThan(zones.indexOf("Cementerio de los eternos:"));
    expect(zones.indexOf("Cementerio de los eternos:")).toBeLessThan(zones.indexOf("Mansión de Ogham:"));
    const [english] = conquerorsBlocks(1, "en");
    expect(english!.title).toBe("Varric's missions (1.0 league)");
    expect(english!.more!.some((tip) => tip.text.includes("Knight's Sword"))).toBe(true);
  });
});
