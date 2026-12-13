import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { codesOfStep, routeOf } from "../../overlay/src/progress";
import { outsideSentence, viewOf } from "../../overlay/src/run";
import {
  CONQUERORS_MISSIONS,
  CONQUERORS_RECRUIT_POINTS,
} from "../../src/guides/conquerorsData";

/**
 * Liga de la 1.0: puntos donde Varric gana tropas y sus misiones, sacados de los
 * archivos del juego (13-12-2026). El registro no dice cuándo se hacen: solo se
 * enseñan, no se marcan. Las líneas son como las del Client.txt de Luis del 12-12.
 */
const area = (level: number, code: string) =>
  `2026/12/12 11:43:19 51290125 2caa05ff [DEBUG Client 38348] Generating level ${level} area "${code}" with seed 3858359387`;
const level = `2026/12/12 11:40:00 51795953 3ef23181 [INFO Client 38348] : Redention (Exploradora) es ahora nivel 5`;
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, text) => {
    const event = parseLine(text);
    return event ? onLog(roster, event) : roster;
  }, from);

describe("overlay: tropas y misiones de Varric (1.0)", () => {
  it("cada punto con tropas cae en un paso de la guía de su acto", () => {
    const lost = CONQUERORS_RECRUIT_POINTS.filter(
      (point) =>
        !routeOf(point.act).some((_, index) =>
          codesOfStep(point.act, index).some(
            (code) =>
              code === point.area ||
              (code.startsWith(point.area) &&
                /^[a-z]$/.test(code.slice(point.area.length))),
          ),
        ),
    );
    expect(lost.map((point) => `${point.area} ${point.event}`)).toEqual([]);
  });

  it("en el Cementerio de los eternos dice qué hacer con la Espada del caballero", () => {
    const run = feed([area(1, "G1_1"), level, area(8, "G1_7")]).run;
    const view = viewOf(run, "completa");
    expect(view.zone).toBe("Cementerio de los eternos");
    // El paso junta el cementerio y los dos mausoleos (G1_7, G1_8, G1_9): sus tropas van en la misma línea.
    const varric = view.notes.find((note) =>
      note.startsWith("Tropas para Varric:"),
    );
    expect(varric).toContain(
      "Tumba restaurada (Caballero errante): si encuentras la Espada del caballero, llévasela a su dueño, en esta misma zona",
    );
    expect(varric).toContain("Demonios sedientos de sangre");
  });

  it("una zona sin tropas no dice nada de Varric", () => {
    const run = feed([area(1, "G1_1"), level]).run;
    expect(
      viewOf(run, "completa").notes.some((note) => note.includes("Varric")),
    ).toBe(false);
  });

  it("en una misión de Varric lo dice, y la guía sigue donde iba al volver", () => {
    const before = feed([
      area(1, "G1_1"),
      level,
      area(4, "G1_4"),
      area(15, "G1_town"),
    ]);
    const mission = feed([area(5, "Conquerors_ForestCamp")], before);
    const view = viewOf(mission.run, "completa");
    expect(view.outside).toBe(true);
    expect(view.outsideText).toBe(
      "Misión de Varric: Puesto de avanzada forestal",
    );
    const back = feed([area(15, "G1_town")], mission);
    expect(back.run.progress).toEqual(before.run.progress);
  });

  it("todas las misiones de la campaña tienen su nombre al entrar", () => {
    for (const mission of CONQUERORS_MISSIONS)
      expect(outsideSentence(mission.area)).toBe(
        `Misión de Varric: ${mission.name.es}`,
      );
    expect(outsideSentence("Conquerors_Castle_Karui")).toBe(
      "Fuera de la campaña",
    );
  });
});
