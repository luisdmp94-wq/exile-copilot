import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { DEATHS_TO_HELP, mapDeathHelp, mapsResistancePenalty } from "../../overlay/src/deaths";
import { LAST_ACT, routeOf } from "../../overlay/src/progress";
import { MAPS_STAGE, isEndgamePlace, onBoss, onReward, resistanceNotice, sanitizeRun, viewOf } from "../../overlay/src/run";
import { useGameZeroFive } from "./ventanitaCeroCinco";

// Escritas para la 0.5, con interludios. Lo de la 1.0, sin ellos, está en ventanitaUnoCero.test.ts.
useGameZeroFive();

/**
 * El final de la campaña y los mapas (1-12-2026). De los mapas la ventanita
 * solo sabe lo que dice la guía: cuánta resistencia quitan. Eso es lo que
 * avisa al llegar y lo que recuerda al morir; no inventa jefes ni mecánicas.
 */

const info = (text: string) => `2026/12/01 02:10:00 119139500 3ef23348 [INFO Client 35132] ${text}`;
const area = (level: number, code: string) =>
  `2026/12/01 02:10:05 119139600 2caa22f9 [DEBUG Client 35132] Generating level ${level} area "${code}" with seed 3024912364`;
const level = (name: string, n: number) => info(`: ${name} (Bruja) es ahora nivel ${n}`);
const died = (name: string) => info(`: ${name} ha muerto.`);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, line) => {
    const event = parseLine(line);
    return event ? onLog(roster, event) : roster;
  }, from);

// Eva llega al último paso del último interludio.
const eva = feed([area(1, "G1_1"), level("Eva", 2), area(64, "P3_6"), area(65, "P3_7"), level("Eva", 66)]);

describe("ventanita: la primera vez que llegas a los mapas", () => {
  it("la cifra sale de la guía, no se escribe aquí", () => {
    expect(mapsResistancePenalty()).toBe("−60 %");
    expect(MAPS_STAGE).toBe(LAST_ACT + 1);
    expect(isEndgamePlace("MapBloomingField")).toBe(true);
    expect(isEndgamePlace("G_Endgame_Town")).toBe(true);
    expect(isEndgamePlace("HideoutShoreline")).toBe(false);
    expect(isEndgamePlace("P3_7")).toBe(false);
  });

  it.each(["G_Endgame_Town", "MapBloomingField"])("al entrar en %s avisa de lo que quitan los mapas, sin cifra de a cuánto apuntar", (code) => {
    const arrived = feed([area(70, code)], eva);
    const notice = viewOf(arrived.run, "completa").resistances;
    expect(notice).toBe("Mapas: la penalización de resistencias es ya de −60 %. Mira tus resistencias de fuego, hielo y rayo en tu hoja.");
    expect(arrived.run.mapsSeen).toBe(true);
  });

  it("solo la primera vez, y se va sola tras tres zonas", () => {
    const first = feed([area(70, "MapBloomingField")], eva);
    const later = feed([area(65, "HideoutShoreline"), area(70, "MapSteppe"), area(65, "HideoutShoreline")], first);
    expect(viewOf(later.run, "completa").resistances).toBeNull();
    expect(viewOf(feed([area(71, "MapWetlands")], later).run, "completa").resistances).toBeNull();
    // Se guarda: al abrir la ventanita otro día no vuelve a avisar.
    expect(sanitizeRun(JSON.parse(JSON.stringify(later.run))).mapsSeen).toBe(true);
    expect(sanitizeRun(JSON.parse(JSON.stringify(eva.run))).mapsSeen).toBeUndefined();
  });

  it("en la guarida, sin haber pisado un mapa, no avisa", () => {
    expect(viewOf(feed([area(65, "HideoutShoreline")], eva).run, "completa").resistances).toBeNull();
    expect(resistanceNotice({ into: 2, zonesLeft: 3 })).toContain("apunta a un");
  });
});

describe("ventanita: el aviso de los mapas con dos personajes", () => {
  const LOGIN = info("Async connecting to fra.login.pathofexile2.com:20481");
  // Mar ya juega mapas; después se juega con Eva, que aún no ha llegado.
  const mar = feed([area(1, "G1_1"), level("Mar", 2), area(70, "MapSteppe"), level("Mar", 90)]);
  const both = feed([LOGIN, area(65, "P3_7"), level("Eva", 66)], feed([LOGIN, area(1, "G1_1"), level("Eva", 2), area(65, "P3_7")], mar));

  it("al entrar al juego y aparecer en un mapa, se supone que es el que ya los conoce: no avisa", () => {
    expect(both.current).toBe("Eva");
    const session = feed([LOGIN, area(65, "HideoutShoreline"), area(70, "MapSteppe")], both);
    expect(viewOf(session.run, "completa").resistances).toBeNull();
    // Y la partida de Eva sigue sin haber pisado un mapa: otra entrada lo deja como estaba.
    expect(feed([LOGIN], session).run.mapsSeen).toBeUndefined();
  });

  it("si se sabe que es Eva (acaba de subir de nivel), su primera vez sí avisa", () => {
    const first = feed([area(70, "MapSteppe")], both);
    expect(viewOf(first.run, "completa").resistances).toContain("Mapas: la penalización");
  });
});

describe("ventanita: morir dos veces en el mismo mapa", () => {
  const inMap = feed([area(70, "MapBloomingField")], eva);

  it("a la segunda muerte recuerda las resistencias, y nada más", () => {
    expect(viewOf(feed([died("Eva")], inMap).run, "completa").deathHelp).toBeNull();
    const twice = feed([died("Eva"), area(70, "MapBloomingField"), died("Eva")], inMap);
    expect(viewOf(twice.run, "completa").deathHelp).toEqual({
      deaths: 2,
      title: "Has muerto 2 veces en este mapa",
      lines: ["Mira tus resistencias de fuego, hielo y rayo en tu hoja. En mapas el juego te quita −60 %."],
    });
    expect(mapDeathHelp(DEATHS_TO_HELP - 1)).toBeNull();
  });

  it("volver por la guarida al mismo mapa no borra la cuenta; otro mapa, sí", () => {
    const viaHideout = feed([died("Eva"), area(65, "HideoutShoreline"), area(70, "MapBloomingField"), died("Eva")], inMap);
    expect(viaHideout.run.deaths).toEqual({ code: "MapBloomingField", count: 2 });
    // En la guarida la ayuda no se enseña: ya no estás en el mapa.
    expect(viewOf(feed([area(65, "HideoutShoreline")], viaHideout).run, "completa").deathHelp).toBeNull();
    const otherMap = feed([died("Eva"), area(65, "HideoutShoreline"), area(70, "MapSteppe"), died("Eva")], inMap);
    expect(otherMap.run.deaths).toEqual({ code: "MapSteppe", count: 1 });
  });

  it("en la guarida no se cuentan muertes", () => {
    expect(feed([area(65, "HideoutShoreline"), died("Eva")], eva).run.deaths ?? null).toBeNull();
  });
});

describe("ventanita: campaña acabada", () => {
  const last = routeOf(LAST_ACT).length - 1;

  it("con el último paso a medias todavía no lo dice", () => {
    const view = viewOf(eva.run, "completa");
    expect(view.campaignDone).toBe(false);
    expect(view.restMissing).toBeNull();
  });

  it("con el último jefe vencido y su recompensa cogida: campaña acabada y lo que quedó atrás", () => {
    const done = onReward(onBoss(eva.run, LAST_ACT, routeOf(LAST_ACT)[last]!.zone), "puntos");
    const view = viewOf(done, "completa");
    expect(view.ready).toBe(true);
    expect(view.campaignDone).toBe(true);
    expect(view.next).toBeNull();
    // Solo pisó dos zonas del interludio 3: lo demás de ese interludio quedó sin coger.
    const zones = (view.restMissing ?? []).map((item) => item.zone);
    expect(zones).toContain("Aldea de Kriar");
    expect(zones).not.toContain(routeOf(LAST_ACT)[last]!.zone);
  });
});
