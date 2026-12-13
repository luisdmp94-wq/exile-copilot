import { describe, expect, it } from "vitest";
import { AREA_NAMES } from "../../overlay/src/areaNames";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { bossOf } from "../../overlay/src/objectives";
import { codesOfStep, routeOf } from "../../overlay/src/progress";
import { viewOf } from "../../overlay/src/run";
import { STEP_PARTS } from "../../overlay/src/zoneParts";

/**
 * Luis, 13-12-2026: en Las murallas de la mansión (G1_14) el overlay ponía
 * «Mansión de Ogham» y «Al final espera el conde Geonor», y no se sabía si el
 * jefe estaba en ese mapa o en otro. Las líneas son como las de su Client.txt.
 */
const area = (level: number, code: string) =>
  `2026/12/12 11:43:19 51290125 2caa05ff [DEBUG Client 38348] Generating level ${level} area "${code}" with seed 3858359387`;
const level = `2026/12/12 11:40:00 51795953 3ef23181 [INFO Client 38348] : Redention (Exploradora) es ahora nivel 14`;
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, text) => {
    const event = parseLine(text);
    return event ? onLog(roster, event) : roster;
  }, from);
const at = (...codes: Array<[number, string]>) => viewOf(feed([area(1, "G1_1"), level, ...codes.map(([lv, code]) => area(lv, code))]).run, "completa");

describe("overlay: pasos que juntan varias zonas", () => {
  it("en Las murallas de la mansión dice dónde está y que hay que cruzarlas", () => {
    const view = at([14, "G1_14"]);
    expect(view.zone).toBe("Las murallas de la mansión");
    expect(view.text).toBe(
      "Cruza las murallas hasta la Mansión de Ogham: allí están Cirio, el Ritual viviente (+20 de vida), y, al final, el conde Geonor.",
    );
    expect(view.boss).toMatchObject({ name: "el conde Geonor", where: "en la Mansión de Ogham" });
    expect(view.reward).toMatchObject({ text: "+20 de vida", where: "en la Mansión de Ogham" });
  });

  it("en la Mansión de Ogham dice al final de qué espera el conde", () => {
    const view = at([14, "G1_14"], [15, "G1_15"]);
    expect(view.zone).toBe("Mansión de Ogham");
    expect(view.text).toBe("Cirio, el Ritual viviente, da +20 de vida. Al final de la mansión espera el conde Geonor.");
    expect(view.boss?.where).toBeUndefined();
    expect(view.reward?.where).toBeUndefined();
  });

  it("un paso de una sola zona se ve como en la guía", () => {
    const view = at();
    expect(view.zone).toBe("La orilla del río");
    expect(view.text).toBe(routeOf(1)[0]!.text);
  });

  it("todas las zonas de un paso que junta varias con nombre distinto tienen su texto, y el jefe está en una de ellas", () => {
    const missing: string[] = [];
    for (const act of [1, 2, 3, 4, 5, 6]) {
      routeOf(act).forEach((step, index) => {
        const codes = codesOfStep(act, index).filter((code) => AREA_NAMES[code]);
        if (new Set(codes.map((code) => AREA_NAMES[code])).size < 2) return;
        const parts = STEP_PARTS[act]?.[step.zone];
        for (const code of codes) if (!parts?.texts[code]) missing.push(`${act} ${step.zone} ${code}`);
        if (bossOf(act, step.zone) && step.zone !== "Isla Whakapanu") {
          if (!parts?.boss || !codes.includes(parts.boss.code)) missing.push(`${act} ${step.zone}: jefe sin zona`);
        }
      });
    }
    expect(missing).toEqual([]);
  });

  it("en una zona de paso el texto nombra la zona del jefe", () => {
    for (const steps of Object.values(STEP_PARTS)) {
      for (const parts of Object.values(steps)) {
        if (!parts.boss) continue;
        const place = parts.boss.where.replace(/^en (el |la |los |las )?/, "");
        for (const [code, text] of Object.entries(parts.texts)) {
          if (code !== parts.boss.code) expect(text.toLowerCase(), text).toContain(place.toLowerCase());
        }
      }
    }
  });

  it("los nombres salen del juego: todas las zonas de la guía menos dos códigos de la 0.5", () => {
    expect(AREA_NAMES.G1_14).toBe("Las murallas de la mansión");
    const codes = [1, 2, 3, 4, 5, 6].flatMap((act) => routeOf(act).flatMap((_, index) => codesOfStep(act, index)));
    expect([...new Set(codes.filter((code) => !AREA_NAMES[code]))].sort()).toEqual(["G2_12_1", "G2_12_2"]);
  });
});
