import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { BOSS_SIGNS, SILENT_BOSSES, bossOf, bossesOpenedBy } from "../../overlay/src/objectives";
import { routeOf } from "../../overlay/src/progress";
import { NEW_RUN, onArea, stepReady, viewOf, type Run } from "../../overlay/src/run";

/**
 * Jefes que no dicen nada al morir (13-12-2026). Buscado en el Client.txt de
 * Luis (dos años de partidas y la 1.0): ninguno deja una frase propia al caer.
 * Cinco cierran el paso de la historia: la zona siguiente solo se abre con ellos
 * muertos, y entrar en ella los marca. Los demás no se pueden saber: ni se piden
 * ni frenan la guía. Las líneas de aquí son copias de su registro de la 1.0
 * (Redention: el rey del óxido el 12-12, el verdugo el 13-12).
 */

const at = (act: number, zone: string) => routeOf(act).findIndex((step) => step.zone === zone);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, text) => {
    const event = parseLine(text);
    return event ? onLog(roster, event) : roster;
  }, from);
const play = (codes: string[], from: Run = NEW_RUN) => codes.reduce((run, code) => onArea(run, code, 10, false), from);

describe("jefes que no hablan pero cierran el paso", () => {
  it("el rey del óxido se marca al entrar en El enredo sombrío (Redention, 1.0)", () => {
    const vale = feed([
      '2026/12/12 02:27:14 51290125 2caa05ff [DEBUG Client 38348] Generating level 1 area "G1_1" with seed 454955774',
      "2026/12/12 12:27:48 19253015 3ef23181 [INFO Client 29764] : Redention (Exploradora) es ahora nivel 7",
      '2026/12/12 12:25:14 19099031 2caa05ff [DEBUG Client 29764] Generating level 5 area "G1_5" with seed 303031743',
      "2026/12/12 12:27:54 19259171 3ef23181 [INFO Client 29764] El rey del óxido: <<set:F>><<set:S>><<set:FS>><if:MS>{¡Usurpador!}<elif:FS>{¡Usurpadora!}",
      "2026/12/12 12:28:16 19281406 3ef23181 [INFO Client 29764] El rey del óxido: <<set:F>><<set:S>><<set:FS>>¡Por el clan!",
    ]);
    const key = `1:${at(1, "El valle rojo")}`;
    // Peleando no se sabe nada: sus gritos salen también si gana él.
    expect(vale.run.bosses).not.toContain(key);
    expect(viewOf(vale.run, "completa").boss).toEqual({
      name: "el rey del óxido",
      dead: false,
      auto: true,
      label: "Jefe",
      opens: "El enredo sombrío",
    });
    const tangle = feed(
      [
        '2026/12/12 12:40:18 20003421 2caa05ff [DEBUG Client 29764] Generating level 4 area "G1_4" with seed 2571405049',
        '2026/12/12 12:42:39 20144765 2caa05ff [DEBUG Client 29764] Generating level 6 area "G1_6" with seed 688015511',
      ],
      vale,
    );
    expect(tangle.run.bosses).toContain(key);
    expect(stepReady(tangle.run, 1, at(1, "El valle rojo"))).toBe(true);
  });

  it("el verdugo se marca al entrar en Las murallas de la mansión (Redention, 1.0)", () => {
    const run = feed([
      '2026/12/12 02:27:14 51290125 2caa05ff [DEBUG Client 38348] Generating level 1 area "G1_1" with seed 454955774',
      "2026/12/12 12:27:48 19253015 3ef23181 [INFO Client 29764] : Redention (Exploradora) es ahora nivel 7",
      '2026/12/13 01:59:31 68776390 2caa05ff [DEBUG Client 39108] Generating level 13 area "G1_13_2" with seed 1',
      "2026/12/13 02:13:18 68781421 3ef23181 [INFO Client 39108] Leitis: <<set:F>><<set:S>><<set:FS>>No lo hagas… ¡Detente! ¡Espera! Sin duda… sin duda podemos… ¡NO!",
      "2026/12/13 02:13:58 68821562 3ef23181 [INFO Client 39108] El verdugo: <<set:F>><<set:S>><<set:FS>>¡No tienes a dónde escapar!",
      '2026/12/13 02:16:52 68995515 2caa05ff [DEBUG Client 39108] Generating level 14 area "G1_14" with seed 518959722',
    ]).run;
    expect(run.bosses).toContain(`1:${at(1, "Pueblo de Ogham")}`);
  });

  it("los cinco, cada uno con la zona que abre", () => {
    expect(bossesOpenedBy("G1_6")).toEqual([{ act: 1, zone: "El valle rojo" }]);
    expect(bossesOpenedBy("G1_14")).toEqual([{ act: 1, zone: "Pueblo de Ogham" }]);
    expect(bossesOpenedBy("G2_3")).toEqual([{ act: 2, zone: "El pasaje de la traidora" }]);
    expect(bossesOpenedBy("G3_12")).toEqual([{ act: 3, zone: "Ápice de la inmundicia" }]);
    expect(bossesOpenedBy("G3_16")).toEqual([{ act: 3, zone: "Utzaal (pasado)" }]);
    // G2_3a es la puerta de Halani de antes de Balbala: se pisa con ella viva.
    expect(bossesOpenedBy("G2_3a")).toEqual([]);
    for (const [act, zone] of [
      [1, "El valle rojo"],
      [1, "Pueblo de Ogham"],
      [2, "El pasaje de la traidora"],
      [3, "Ápice de la inmundicia"],
      [3, "Utzaal (pasado)"],
    ] as const) {
      expect(SILENT_BOSSES[act]?.[zone], zone).toBeUndefined();
      expect(BOSS_SIGNS[act]?.[zone]?.lines, zone).toEqual([]);
    }
  });

  it("Balbala no se marca en la puerta de antes, sí en la de después", () => {
    const passage = play(["G1_1", "G2_town", "G2_3a", "G2_2"]);
    const key = `2:${at(2, "El pasaje de la traidora")}`;
    expect(passage.bosses).not.toContain(key);
    expect(play(["G2_3a"], passage).bosses).not.toContain(key);
    expect(play(["G2_3"], passage).bosses).toContain(key);
  });

  it("entrar en la zona sin haber pisado la del jefe (portal de otro del grupo) no marca nada", () => {
    const run = play(["G1_1", "G1_2", "G1_4", "G1_6"]);
    expect(run.bosses).not.toContain(`1:${at(1, "El valle rojo")}`);
  });

  it("entre matarlo y llegar a la zona que abre, «Luego» no manda otra vez a la suya", () => {
    // Redention (1.0): pelea con el rey a las 12:27, vuelve al bosque y a las 12:42 entra en el enredo.
    const grelwood = play(["G1_1", "G1_2", "G1_4", "G1_5", "G1_4"]);
    expect(stepReady(grelwood, 1, at(1, "El valle rojo"))).toBeNull();
    expect(viewOf(grelwood, "completa").next?.zone).toBe("El enredo sombrío");
  });

  it("lo marcado a mano no se pierde ni se duplica al entrar", () => {
    const run = play(["G1_1", "G1_2", "G1_4", "G1_5"]);
    const key = `1:${at(1, "El valle rojo")}`;
    const marked = { ...run, bosses: [key] };
    expect(play(["G1_6"], marked).bosses).toEqual([key]);
  });
});

describe("jefes de los que el juego no avisa: ni se piden ni frenan", () => {
  it("Lodazal: el devorador sin marcar no da la zona por hecha ni por pendiente", () => {
    const burrow = play(["G1_1", "G1_2", "G1_3"]);
    expect(viewOf(burrow, "completa")).toMatchObject({ boss: { name: "el devorador", auto: false, dead: false }, ready: null });
    expect(bossOf(1, "Lodazal")).toEqual({ name: "el devorador", auto: false, label: "Jefe" });
    // Se sigue adelante sin marcarlo: «Luego» no vuelve a Lodazal.
    expect(viewOf(play(["G1_4", "G1_2"], burrow), "completa").next?.zone).not.toBe("Lodazal");
  });

  it("un jefe que habla sigue sin `opens`", () => {
    expect(bossOf(1, "Villafrey")).toEqual({ name: "el rey de las nieblas", auto: true, label: "Jefe" });
  });
});
