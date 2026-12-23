import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, keepHandMarks, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { SPEAR_ZONES, bossOf } from "../../overlay/src/objectives";
import { LAST_STORY_ACT, routeOf, setInterludes } from "../../overlay/src/progress";
import { MAPS_STAGE, NEW_RUN, onArea, resistanceLine, resistanceStages, stepReady, viewOf, type Run } from "../../overlay/src/run";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings";

/**
 * Jefes que se saben muertos por la zona que abren, según la tabla de zonas del
 * juego (1.0.0.5.3, 23-12-2026), los de las islas del acto 4 por el Encapuchado,
 * y las resistencias que pide cada acto. Queja de Luis: «desde la 1.0 GGG quitó
 * el texto… por lo que el overlay no funciona como debería». Las líneas son
 * copias de su registro.
 */

const at = (act: number, zone: string) => routeOf(act).findIndex((step) => step.zone === zone);
const key = (act: number, zone: string) => `${act}:${at(act, zone)}`;
const play = (codes: string[], from: Run = NEW_RUN) => codes.reduce((run, code) => onArea(run, code, 10, false), from);
const area = (code: string, level = 50) => `2026/12/21 15:04:18 1 2caa05ff [DEBUG Client 1] Generating level ${level} area "${code}" with seed 1`;
const said = (text: string) => `2026/12/21 15:04:18 1 3ef23181 [INFO Client 1] ${text}`;
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, text) => {
    const event = parseLine(text);
    return event ? onLog(roster, event) : roster;
  }, from);
const FIRST = said("El encapuchado: <<set:F>><<set:S>><<set:FS>>Ahora tenemos que encontrar las demás. Apresúrate.");
const SECOND = said("El encapuchado: <<set:F>><<set:S>><<set:FS>>Busca la última pieza.");
const THIRD = said("El encapuchado: <<set:F>><<set:S>><<set:FS>>Esta es la última pieza. Lo hemos logrado. Vayamos a Marca del rey para planear nuestro siguiente movimiento.");

describe("jefes que se saben por la zona que abren", () => {
  it.each([
    [2, "Alrededores del Vastiri", "G2_1", "G2_town"],
    [2, "Las torres de Deshar", "G2_9_2", "G2_12"],
    [3, "Santuario de Jiquani", "G3_6_2", "G3_2_2"],
    [4, "Arastas", "G4_8b", "G4_10"],
    [5, "Puerto de Oriath", "G5_1", "G5_town"],
    [5, "La hacienda del Alto Templario", "G5_11", "G5_12"],
    [5, "Cuna de los nueve", "G5_13", "G5_14"],
    [5, "El salón de procesión", "G5_14", "G5_15"],
    [5, "Terrazas nobles", "G5_15", "G5_16"],
    [5, "La plaza del salvador", "G5_16", "G6_town"],
    [6, "Nexo de pesadilla", "G6_6_2", "G_Endgame_Town"],
  ])("acto %i, %s: se marca al pasar a la siguiente y no antes", (act, zone, own, next) => {
    const there = play([own]);
    expect(there.bosses).not.toContain(key(act, zone));
    // Sin muerte segura no frena la guía ni se pide.
    expect(stepReady(there, act, at(act, zone))).not.toBe(true);
    expect(play([next], there).bosses).toContain(key(act, zone));
    // Llegar sin haber pisado la suya (el portal de otro del grupo) no dice nada.
    expect(play([next]).bosses).not.toContain(key(act, zone));
  });

  it("Deshar marca a los tres de las reliquias; El sueño de Oriana, a los tres de los sueños", () => {
    const relics = play(["G2_4_3", "G2_5_2", "G2_7", "G2_8"]).bosses;
    for (const zone of ["La ciudad perdida y Santuarios enterrados", "Páramo de los mastodontes y La llanura de huesos", "La gruta del titán"])
      expect(relics).toContain(key(2, zone));
    const dreams = play(["G6_2", "G6_3", "G6_4", "G6_5"]).bosses;
    for (const zone of ["El sueño de Asala", "El sueño de Doryani", "El sueño de Tavakai"]) expect(dreams).toContain(key(6, zone));
  });

  it("un jefe que habla también se marca con su zona si no se oyó la frase (Doryani, 1.0; juego en inglés)", () => {
    const run = play(["G3_17", "G4_town"]);
    expect(run.bosses).toContain(key(3, "Las cámaras negras (pasado)"));
    // En pantalla sigue diciendo «se marca solo»: lo normal es que se oiga.
    expect(bossOf(3, "Las cámaras negras (pasado)")).toEqual({ name: "Doryani, Taumaturgo real", auto: true, label: "Jefe" });
  });

  it("Odyg se marca con lo que dice Cedrus al caer", () => {
    const run = feed([area("G5_1"), said("Cedrus: <<set:F>><<set:S>><<set:FS>>Las cosas podrían haber sido distintas, Odyg... pero tú elegiste esto.")]).run;
    expect(run.bosses).toContain(key(5, "Puerto de Oriath"));
  });
});

describe("las islas del acto 4: el Encapuchado aparece con el jefe recién muerto", () => {
  const [krutog, prison, shrikes] = SPEAR_ZONES.zones as [string, string, string, string];

  it("cada frase marca al jefe de la isla donde se oye, y solo a ese", () => {
    const one = feed([area("G4_town"), area("G4_7"), FIRST]);
    expect(one.run.bosses).toEqual([key(4, shrikes)]);
    const two = feed([area("G4_town"), area("G4_5_2"), SECOND], one);
    expect(two.run.bosses).toEqual([key(4, shrikes), key(4, prison)]);
    const three = feed([area("G4_town"), area("G4_1_2"), THIRD], two);
    expect(three.run.bosses).toEqual([key(4, shrikes), key(4, prison), key(4, krutog)]);
  });

  it("fuera de las islas no marca nada, ni si lo escribe otro jugador", () => {
    expect(feed([area("G4_town"), SECOND]).run.bosses).toEqual([]);
    expect(feed([area("G4_7"), said("#Alguien: Busca la última pieza.")]).run.bosses).toEqual([]);
  });

  it("no frena la guía, y con los tres trozos el cuarto ya no promete marcarse", () => {
    const first = play(["G4_town", "G4_1_1"]);
    expect(viewOf(first, "completa")).toMatchObject({ boss: { auto: true, spear: true, dead: false } });
    expect(stepReady(first, 4, at(4, krutog))).toBeNull();
    const last = { ...first, bosses: SPEAR_ZONES.zones.slice(1).map((zone) => key(4, zone)) };
    expect(viewOf(last, "completa").boss).toMatchObject({ name: "Krutog, Señor del clan", auto: false, dead: false });
    expect(viewOf(last, "completa").boss?.spear).toBeUndefined();
  });
});

describe("el espíritu: señales que ayudan pero no se prometen", () => {
  it("el logro de Steam del cráneo marca la recompensa de la zona", () => {
    expect(feed([area("G1_12", 11), said("Achivement stored: FRGemSkull1")]).run.checked).toContain(key(1, "Villafrey"));
    expect(feed([area("G3_7"), said("Achivement stored: FRGemSkull2")]).run.checked).toContain(key(3, "El pantano de los azak"));
    expect(feed([area("G5_8_2"), said("Achivement stored: FRGemSkull3")]).run.checked).toContain(key(5, "Cripta infestada"));
    // Otro logro no marca nada.
    expect(feed([area("G1_12", 11), said("Achivement stored: FRAct1Complete")]).run.checked).toEqual([]);
  });

  it("sin señal sigue diciendo que el juego no avisa", () => {
    expect(viewOf(play(["G1_1", "G1_12"]), "completa").reward).toMatchObject({ auto: false, checked: false });
    expect(viewOf(play(["G5_8_2"]), "completa").reward).toMatchObject({ auto: false, checked: false });
  });
});

describe("repasar el registro entero no pierde lo marcado a mano", () => {
  const act1 = play(["G1_1", "G1_12"]);
  const act3 = play(["G1_1", "G2_1", "G3_1"]);
  const marks = (run: Run, checked: string[], bosses: string[] = []) => ({ ...run, checked, bosses });
  const again = { ...EMPTY_ROSTER, current: "Ana", run: act1, runs: { Bea: act3 } };

  it("a cada personaje, lo suyo", () => {
    const kept = keepHandMarks(again, { current: "Ana", run: marks(act1, ["1:8"]), runs: { Bea: marks(act3, ["1:1", "3:4"], ["3:2"]) } });
    expect(kept.run.checked).toEqual(["1:8"]);
    expect(kept.runs.Bea).toMatchObject({ checked: ["1:1", "3:4"], bosses: ["3:2"] });
  });

  it("si cambió de personaje con el overlay cerrado, el nuevo no hereda las marcas del otro", () => {
    const kept = keepHandMarks(again, { current: "Bea", run: marks(act3, ["3:4"]), runs: { Ana: marks(act1, ["1:8"]) } });
    expect(kept.run.checked).toEqual(["1:8"]);
    expect(kept.runs.Bea!.checked).toEqual(["3:4"]);
    // Y uno que nace entonces empieza limpio.
    expect(keepHandMarks({ ...again, current: "Eva", run: act1 }, { current: "Bea", run: marks(act3, ["3:4"]), runs: {} }).run.checked).toEqual([]);
  });

  it("las marcas viejas de los interludios no pasan por actos 5 y 6; sin nombre, se quedan en la que se ve", () => {
    const kept = keepHandMarks(again, { current: "Ana", run: act1, runs: { Bea: marks(act3, ["3:4", "5:2"]) } });
    expect(kept.runs.Bea!.checked).toEqual(["3:4"]);
    expect(keepHandMarks(again, { current: null, run: marks(act1, ["1:8"]), runs: {} }).run.checked).toEqual(["1:8"]);
  });
});

describe("resistencias por acto", () => {
  it("lo que quita cada tramo, lo que hay que leer y lo que da el equipo", () => {
    const rows = resistanceStages(2);
    expect(rows.map(({ label, penalty, sheet, gear }) => [label, penalty, sheet, gear])).toEqual([
      ["Acto 1", 0, 30, 30],
      ["Acto 2", 10, 30, 40],
      ["Acto 3", 20, 30, 50],
      ["Acto 4", 30, 30, 60],
      ["Acto 5", 40, 30, 70],
      ["Acto 6", 50, 30, 80],
      ["Mapas", 60, 75, 135],
    ]);
    expect(rows.filter((row) => row.now).map((row) => row.label)).toEqual(["Acto 2"]);
    expect(resistanceLine(rows)).toBe("30 % en fuego, hielo y rayo");
  });

  it("va con el paso que se ve; en mapas y en la guarida no sale", () => {
    expect(viewOf(play(["G3_1"]), "completa").resistStages.find((row) => row.now)?.label).toBe("Acto 3");
    expect(viewOf(play(["G3_1", "HideoutShoreline"]), "completa").resistStages).toEqual([]);
  });

  it("con la campaña acabada, lo que toca son los mapas", () => {
    const end = play(["G6_6_2"]);
    const last = `${LAST_STORY_ACT}:${routeOf(LAST_STORY_ACT).length - 1}`;
    const view = viewOf({ ...end, checked: [last], bosses: [last] }, "completa");
    expect(view.campaignDone).toBe(true);
    expect(resistanceLine(view.resistStages)).toBe("75 % en fuego, hielo y rayo");
    expect(resistanceStages(MAPS_STAGE).at(-1)).toMatchObject({ label: "Mapas", now: true });
  });

  it("con las tablas de la 0.5 no sale, y el ajuste viene encendido", () => {
    setInterludes(true);
    try {
      expect(resistanceStages(2)).toEqual([]);
    } finally {
      setInterludes(false);
    }
    expect(DEFAULT_SETTINGS.resistLine).toBe(true);
    expect(sanitizeSettings({}).resistLine).toBe(true);
    expect(sanitizeSettings({ resistLine: false }).resistLine).toBe(false);
  });
});
