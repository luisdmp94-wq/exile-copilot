import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import {
  GUIDES,
  INTERLUDES,
  LAST_ACT,
  LAST_STORY_ACT,
  actOfCode,
  codesOfStep,
  interludeOf,
  moveStep,
  routeOf,
  unguidedActOf,
} from "../../overlay/src/progress";
import { MAPS_STAGE, campaignFinished, guideEndTexts, outsideSentence, resistanceNotice, viewOf } from "../../overlay/src/run";

/**
 * La 1.0 (11-12-2026) quita los interludios y trae los actos 5 y 6, que el
 * overlay aún no guía. Fuente: notas del parche 1.0.0 en poe2db (traducidas de
 * las de Tencent), leídas el 7-12-2026. Que las zonas nuevas se llamen «G5_…»
 * es una suposición que hay que mirar el 11-12 en un registro de verdad.
 */

const info = (text: string) => `2026/12/11 22:10:00 119139500 3ef23348 [INFO Client 35132] ${text}`;
const area = (level: number, code: string) =>
  `2026/12/11 22:10:05 119139600 2caa22f9 [DEBUG Client 35132] Generating level ${level} area "${code}" with seed 3024912364`;
const level = (name: string, n: number) => info(`: ${name} (Bruja) es ahora nivel ${n}`);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, line) => {
    const event = parseLine(line);
    return event ? onLog(roster, event) : roster;
  }, from);

const LAST_STEP = routeOf(4).length - 1;
const firstZoneOfActFour = codesOfStep(4, 0)[0]!;

describe("ventanita en la 1.0: sin interludios", () => {
  it("la guía acaba en el acto 4 y las zonas de los interludios ya no son campaña", () => {
    expect(INTERLUDES).toBe(false);
    expect(LAST_ACT).toBe(LAST_STORY_ACT);
    expect(LAST_ACT).toBe(4);
    expect(interludeOf(5)).toBeNull();
    expect(actOfCode("P1_1")).toBeNull();
    expect(routeOf(5)).toEqual([]);
    // Av Pág en el último paso del acto 4 no salta a ningún interludio.
    const last = { act: 4, index: LAST_STEP, outside: false };
    expect(moveStep(last, 1)).toEqual(last);
  });

  it("las zonas de los actos 5 y 6 se reconocen, pero no tienen guía", () => {
    expect(unguidedActOf("G5_1")).toBe(5);
    expect(unguidedActOf("C_G6_town")).toBe(6);
    expect(unguidedActOf("G4_1")).toBeNull();
    expect(unguidedActOf("G7_1")).toBeNull();
    expect(unguidedActOf("MapSteppe")).toBeNull();
    expect(actOfCode("G5_1")).toBeNull();
    expect(outsideSentence("G5_1")).toBe("Acto 5: aún sin guía");
    expect(outsideSentence("HideoutShoreline")).toBe("En tu guarida");
  });

  it("de los actos 5 y 6 no se inventa cifra de resistencias; la de los mapas sigue", () => {
    const cards = GUIDES[0]!.blocks.find((block) => block.id === "resistencias")!.cards!;
    expect(cards.map((card) => card.title)).toEqual(["Acto 2", "Acto 3", "Acto 4", "Actos 5 y 6", "Mapas"]);
    expect(resistanceNotice({ into: 5, zonesLeft: 3 })).toBeNull();
    expect(resistanceNotice({ into: MAPS_STAGE, zonesLeft: 3 })).toBe(
      "Mapas: la penalización de resistencias es ya de −60 %. Mira tus resistencias de fuego, hielo y rayo en tu hoja.",
    );
  });

  it("al llegar al acto 5 dice dónde está y lo que quedó del acto 4, una sola vez", () => {
    const inActFour = feed([area(1, "G1_1"), level("Ana", 2), area(45, firstZoneOfActFour), level("Ana", 50)]);
    const arrived = feed([area(52, "G5_1")], inActFour);
    const view = viewOf(arrived.run, "completa");
    expect(view.outside).toBe(true);
    expect(view.outsideText).toBe("Acto 5: aún sin guía");
    expect(arrived.run.leftBehind?.act).toBe(4);
    expect(arrived.run.leftBehind?.items.length).toBeGreaterThan(0);
    expect(arrived.run.visited).toContain("G5_1");
    // Sin cifra confirmada, no avisa de resistencias al llegar.
    expect(arrived.run.resistDrop).toBeNull();
    // Volver al acto 5 otro rato no es llegar otra vez.
    const again = feed([area(45, firstZoneOfActFour), area(52, "G5_2")], { ...arrived, run: { ...arrived.run, leftBehind: null } });
    expect(again.run.leftBehind).toBeNull();
  });

  it("con el acto 4 hecho, dice que la guía acaba ahí y que quedan el 5 y el 6", () => {
    const atEnd = feed([area(1, "G1_1"), level("Ana", 2), area(50, codesOfStep(4, LAST_STEP)[0]!), level("Ana", 52)]);
    expect(atEnd.run.progress).toMatchObject({ act: 4, index: LAST_STEP, outside: false });
    const key = `4:${LAST_STEP}`;
    const done = { ...atEnd.run, checked: [...atEnd.run.checked, key], bosses: [...atEnd.run.bosses, key] };
    expect(campaignFinished(done)).toBe(true);
    expect(viewOf(done, "completa").campaignDone).toBe(true);
    expect(viewOf(done, "completa").next).toBeNull();
    expect(guideEndTexts()).toEqual({
      done: "✓ Acto 4 hecho: aquí termina la guía. De los actos 5 y 6 aún no hay.",
      short: "✓ Acto 4 hecho",
      after: "Luego: actos 5 y 6 (aún sin guía)",
      end: "Fin de la guía (actos 1 a 4)",
    });
  });
});
