import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { fightTips } from "../../overlay/src/deaths";
import { BOSS_SIGNS, REWARD_RULES, SILENT_BOSSES, bossOf } from "../../overlay/src/objectives";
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
} from "../../overlay/src/progress";
import {
  MAPS_STAGE,
  campaignFinished,
  guideEndTexts,
  onReward,
  outsideSentence,
  resistanceNotice,
  rewardMarksItself,
  viewOf,
} from "../../overlay/src/run";

/**
 * La 1.0 (11-12-2026) quita los interludios y trae los actos 5 y 6. Desde la
 * 0.1.22 el overlay los guía como los otros cuatro: sus zonas, códigos y
 * recompensas salen de los archivos del juego 1.0 (tabla de zonas y misiones).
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

const LAST_FOUR = routeOf(4).length - 1;
const LAST_SIX = routeOf(6).length - 1;
const firstZoneOfActFour = codesOfStep(4, 0)[0]!;
const stepOf = (act: number, zone: string) => routeOf(act).findIndex((step) => step.zone === zone);

describe("overlay en la 1.0: seis actos con guía", () => {
  it("la guía llega al acto 6 y las zonas de los interludios ya no son campaña", () => {
    expect(INTERLUDES).toBe(false);
    expect(LAST_STORY_ACT).toBe(6);
    expect(LAST_ACT).toBe(6);
    expect(interludeOf(5)).toBeNull();
    expect(interludeOf(7)).toBeNull();
    expect(actOfCode("P1_1")).toBeNull();
    expect(actOfCode("G5_1")).toBe(5);
    expect(actOfCode("C_G6_town")).toBe(6);
    expect(actOfCode("G7_1")).toBeNull();
    expect(actOfCode("G_Endgame_Town")).toBeNull();
    expect(routeOf(7)).toEqual([]);
    // Av Pág en el último paso del acto 4 pasa al acto 5; en el último del 6 ya no hay más.
    expect(moveStep({ act: 4, index: LAST_FOUR, outside: false }, 1)).toEqual({ act: 5, index: 0, outside: false });
    const last = { act: 6, index: LAST_SIX, outside: false };
    expect(moveStep(last, 1)).toEqual(last);
    expect(outsideSentence("G5_1")).toBe("Fuera de la campaña");
    expect(outsideSentence("HideoutShoreline")).toBe("En tu guarida");
  });

  it("cada paso de los actos 5 y 6 tiene sus zonas, y cada zona es de su acto", () => {
    for (const act of [5, 6]) {
      routeOf(act).forEach((step, index) => {
        const codes = codesOfStep(act, index);
        expect(codes.length, step.zone).toBeGreaterThan(0);
        for (const code of codes) expect(actOfCode(code), code).toBe(act);
      });
    }
  });

  it("las resistencias de los actos 5 y 6 salen de la guía: −40 % y −50 %", () => {
    const cards = GUIDES[0]!.blocks.find((block) => block.id === "resistencias")!.cards!;
    expect(cards.map((card) => card.title)).toEqual(["Acto 2", "Acto 3", "Acto 4", "Acto 5", "Acto 6", "Mapas"]);
    expect(resistanceNotice({ into: 5, zonesLeft: 3 })).toContain("Acto 5: la penalización de resistencias es ya de −40 %.");
    expect(resistanceNotice({ into: 6, zonesLeft: 3 })).toContain("Acto 6: la penalización de resistencias es ya de −50 %.");
    expect(resistanceNotice({ into: MAPS_STAGE, zonesLeft: 3 })).toBe(
      "Mapas: la penalización de resistencias es ya de −60 %. Mira tus resistencias de fuego, hielo y rayo en tu hoja.",
    );
  });

  it("al llegar al acto 5 la guía sigue en su primer paso, avisa de resistencias y de lo que quedó del 4", () => {
    const inActFour = feed([area(1, "G1_1"), level("Ana", 2), area(45, firstZoneOfActFour), level("Ana", 50)]);
    const arrived = feed([area(54, "G5_1")], inActFour);
    expect(arrived.run.progress).toEqual({ act: 5, index: 0, outside: false });
    expect(viewOf(arrived.run, "completa").outside).toBe(false);
    expect(arrived.run.leftBehind?.act).toBe(4);
    expect(arrived.run.leftBehind?.items.length).toBeGreaterThan(0);
    expect(arrived.run.resistDrop).toEqual({ into: 5, zonesLeft: 3 });
    // Las cisternas: su paso. Y el acto 6 empieza en su pueblo, que es paso.
    expect(feed([area(55, "G5_3_1")], arrived).run.progress.index).toBe(stepOf(5, "Las cisternas"));
    const six = feed([area(64, "G6_town")], arrived);
    expect(six.run.progress).toEqual({ act: 6, index: 0, outside: false });
    expect(six.run.resistDrop).toEqual({ into: 6, zonesLeft: 3 });
  });

  it("las recompensas de los actos 5 y 6 van a mano en la 1.0, y solas si el juego vuelve a avisar", () => {
    // La 1.0 no escribe «ha recibido»: la casilla dice que se marca con Fin.
    expect(rewardMarksItself({ hears: false }, 5, "Cripta infestada")).toBe(false);
    expect(rewardMarksItself({ hears: true }, 5, "Cripta infestada")).toBe(true);
    const crypt = feed([area(1, "G1_1"), level("Ana", 2), area(54, "G5_1"), area(58, "G5_8_2")]);
    expect(onReward(crypt.run, "espiritu").checked).toContain(`5:${stepOf(5, "Cripta infestada")}`);
    // El vial de Elwynian se bebe en el pueblo, con Las cisternas ya hechas.
    const vial = feed([area(55, "G5_3_1"), area(60, "G5_town")], crypt);
    expect(onReward(vial.run, "vida").checked).toContain(`5:${stepOf(5, "Las cisternas")}`);
    // El libro de la Bestia, leído ya en el Refugio del zigurat.
    const refuge = feed([area(64, "G6_1"), area(64, "G6_6_2"), area(65, "G_Endgame_Town")], crypt);
    expect(onReward(refuge.run, "puntos").checked).toContain(`6:${LAST_SIX}`);
    // Sin haber pisado el Nexo, un libro leído en el Refugio no es de la campaña.
    const early = feed([area(65, "G_Endgame_Town")], crypt);
    expect(onReward(early.run, "puntos").checked).toEqual(early.run.checked);
    // Solo la Prueba de Caos va a mano.
    const byHand = GUIDES.flatMap((guide) =>
      (guide.route ?? []).filter((step) => step.reward && !REWARD_RULES[guide.act]?.[step.zone]).map((step) => step.zone),
    );
    expect(byHand).toEqual(["Prueba de Caos"]);
  });

  it("los jefes de los actos 5 y 6 están en el texto de su paso; casi todos se marcan al entrar en la zona que abren", () => {
    expect(Object.keys(SILENT_BOSSES[5] ?? {})).toHaveLength(4);
    expect(SILENT_BOSSES[6]).toBeUndefined();
    for (const act of [5, 6]) {
      const bosses = [...Object.entries(SILENT_BOSSES[act] ?? {}), ...Object.entries(BOSS_SIGNS[act] ?? {}).map(([zone, sign]) => [zone, sign.boss] as const)];
      for (const [zone, boss] of bosses) {
        const step = routeOf(act).find((item) => item.zone === zone);
        expect(step, zone).toBeDefined();
        expect(step!.text.toLowerCase(), zone).toContain(boss.toLowerCase());
      }
    }
    expect(bossOf(5, "La plaza del salvador")).toEqual({ name: "Lumerius, el Salvador", auto: true, label: "Jefe", opens: "Lo único que queda" });
    expect(bossOf(6, "Nexo de pesadilla")).toEqual({ name: "la Bestia", auto: true, label: "Jefe", opens: "El refugio del zigurat" });
    // Las fases del jefe final, para quien muere en él.
    expect(fightTips(5, "Lumerius, el Salvador", true).length).toBeGreaterThan(0);
    expect(fightTips(6, "la Bestia", true).length).toBeGreaterThan(0);
  });

  it("con la Bestia vencida y su libro leído, la campaña está acabada y tocan los mapas", () => {
    const atEnd = feed([area(1, "G1_1"), level("Ana", 2), area(64, codesOfStep(6, LAST_SIX)[0]!), level("Ana", 65)]);
    expect(atEnd.run.progress).toMatchObject({ act: 6, index: LAST_SIX, outside: false });
    const key = `6:${LAST_SIX}`;
    const done = { ...atEnd.run, checked: [...atEnd.run.checked, key], bosses: [...atEnd.run.bosses, key] };
    expect(campaignFinished(done)).toBe(true);
    expect(viewOf(done, "completa").campaignDone).toBe(true);
    expect(viewOf(done, "completa").next).toBeNull();
    expect(guideEndTexts()).toEqual({
      done: "✓ Acto 6 hecho: campaña acabada. Ahora, los mapas.",
      short: "✓ Campaña acabada",
      after: "Luego: los mapas (campaña acabada)",
      end: "Fin de la guía (actos 1 a 6)",
    });
  });
});
