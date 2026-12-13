import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onHand, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { LAST_ACT, routeOf } from "../../overlay/src/progress";
import { NEW_RUN, frontOf, onArea, onBoss, onReward, sanitizeRun, viewOf, type Run } from "../../overlay/src/run";
import { sanitizeSettings } from "../../overlay/src/settings";
import { useGameZeroFive } from "./ventanitaCeroCinco";

// Escritas para la 0.5, con interludios. Lo de la 1.0, sin ellos, está en ventanitaUnoCero.test.ts.
useGameZeroFive();

/**
 * Volver atrás (1-12-2026). La lista de «lo que te dejaste» invita a volver a
 * por ello, y en el registro real de Luis volver a un pueblo viejo a comprar
 * ponía la guía en «Acto 2 · paso 1» y repetía el aviso de resistencias al
 * regresar (el 25-11, en pleno acto 4). Ahora la ventanita recuerda hasta
 * dónde llegó cada personaje.
 */

const play = (codes: string[], from: Run = NEW_RUN) => codes.reduce((run, code) => onArea(run, code, 30), from);
const where = (run: Run) => {
  const view = viewOf(run, "completa");
  return `${view.act}:${view.zone}`;
};

// Pasó el acto 1 sin entrar en la Mansión de Ogham (su +20 de vida quedó atrás).
const ACT_ONE = ["G1_1", "G1_town", "G1_2", "G1_4", "G1_5", "G1_6", "G1_7", "G1_11", "G1_12", "G1_13_1", "G1_13_2"];
// Va por el acto 3, en Las criptas venenosas.
const inActThree = play([...ACT_ONE, "G2_town", "G2_1", "G2_10_1", "G2_2", "G2_3", "G2_4_1", "G3_town", "G3_1", "G3_3", "G3_4"]);

describe("ventanita: volver a un acto ya pasado", () => {
  it("un pueblo viejo no mueve la guía ni repite avisos", () => {
    expect(where(inActThree)).toBe("3:Las criptas venenosas");
    const shopping = play(["G2_town"], inActThree);
    expect(where(shopping)).toBe("3:Las criptas venenosas");
    // De vuelta en su acto sigue donde iba, sin «Acto 3: la penalización…» otra vez.
    const back = play(["G3_town"], shopping);
    expect(where(back)).toBe("3:Las criptas venenosas");
    expect(back.resistDrop ?? null).toBeNull();
    expect(back.leftBehind).toBeNull();
    expect(viewOf(play(["G3_4"], back), "completa").resistances).toBeNull();
  });

  it("una zona de paso de un acto viejo tampoco la mueve", () => {
    // G1_3 (Lodazal) es un paso; una cueva sin paso del acto 1, no.
    expect(where(play(["G1_town", "G1_99"], inActThree))).toBe("3:Las criptas venenosas");
  });

  it("una zona con paso sí lo enseña, y lo siguiente es lo que te falta allí o volver a donde ibas", () => {
    const village = play(["G1_town", "G1_13_2"], inActThree);
    expect(where(village)).toBe("1:Pueblo de Ogham");
    // El +20 de vida de la mansión no consta: es lo siguiente.
    expect(viewOf(village, "completa").next).toEqual({ zone: "Mansión de Ogham", reward: "+20 de vida" });
    const manor = play(["G1_14", "G1_15"], village);
    expect(viewOf(manor, "completa").next).toMatchObject({ zone: "Las criptas venenosas", back: "Acto 3" });
    // Cogida la recompensa, en el pueblo de ese acto sigue viéndose su paso hecho…
    const got = play(["G1_town"], onReward(manor, "vida"));
    expect(viewOf(got, "completa")).toMatchObject({ act: 1, zone: "Mansión de Ogham", reward: { checked: true } });
    // …y al regresar a su acto, la guía vuelve a donde iba.
    expect(where(play(["G3_town"], got))).toBe("3:Las criptas venenosas");
    expect(play(["G3_town"], got).resistDrop ?? null).toBeNull();
  });

  it("el nivel de la zona vieja no se arrastra al pueblo de otro acto", () => {
    const manor = onArea(play(["G1_town", "G1_13_2"], inActThree), "G1_14", 15);
    // En el pueblo de ese mismo acto se queda (el pueblo no dice lo duro que es el acto)…
    expect(onArea(manor, "G1_town", 15).areaLevel).toBe(15);
    // …pero de vuelta en el pueblo del acto 3 ya no viene a cuento: ninguno hasta la zona siguiente.
    const home = onArea(onArea(manor, "G1_town", 15), "G3_town", 44);
    expect(home.areaLevel).toBeNull();
    expect(onArea(home, "G3_4", 40).areaLevel).toBe(40);
  });

  it("de un acto viejo a otro viejo tampoco hay avisos de «llegas al acto»", () => {
    const hop = play(["G1_13_2", "G2_1"], inActThree);
    expect(where(hop)).toBe("2:Alrededores del Vastiri");
    expect(hop.resistDrop ?? null).toBeNull();
    expect(hop.leftBehind).toBeNull();
  });

  it("llegar de verdad a un acto nuevo sigue avisando", () => {
    const forward = play(["G4_town"], play(["G1_13_2"], inActThree));
    expect(viewOf(forward, "completa").resistances).toContain("Acto 4");
    expect(frontOf(forward)).toEqual({ act: 4, index: 0 });
  });

  it("en el resumen, «más adelante» se mide desde lo más lejos que llegó", () => {
    const village = play(["G1_13_2"], inActThree);
    const rows = viewOf(play(["G2_1"], village), "completa").rewards;
    // Keth la pisó (G2_4_1): no es «pendiente» por estar la guía ahora en el primer paso del acto 2.
    expect(rows.find((row) => row.zone === "Keth")?.state).not.toBe("pendiente");
  });
});

describe("ventanita: hasta dónde llegó", () => {
  it("se guarda con la partida y aguanta una partida vieja sin él", () => {
    const village = play(["G1_13_2"], inActThree);
    expect(frontOf(village)).toEqual({ act: 3, index: inActThree.progress.index });
    expect(frontOf(sanitizeRun(JSON.parse(JSON.stringify(village))))).toEqual(frontOf(village));
    const old = JSON.parse(JSON.stringify(inActThree)) as Record<string, unknown>;
    delete old.front;
    expect(frontOf(sanitizeRun(old))).toEqual({ act: 3, index: inActThree.progress.index });
    expect(frontOf(sanitizeRun({ ...old, front: { act: 3, index: 999 } }))).toEqual({ act: 3, index: inActThree.progress.index });
  });

  it("Av Pág lo mueve; hojear hacia atrás, no", () => {
    const roster: Roster = { ...EMPTY_ROSTER, run: inActThree };
    const forward = onHand(roster, { do: "move", delta: 1, mode: "completa" });
    expect(frontOf(forward.run)).toEqual({ act: 3, index: inActThree.progress.index + 1 });
    // Dentro del mismo acto la guía manda; al pasar a un acto anterior, lo más lejos sigue siendo el suyo.
    const browsing = [1, 2, 3, 4].reduce((state) => onHand(state, { do: "move", delta: -1, mode: "completa" }), roster);
    expect(browsing.run.progress.act).toBe(2);
    expect(frontOf(browsing.run).act).toBe(3);
    expect(viewOf(browsing.run, "completa").next?.back).toBe("Acto 3");
  });
});

describe("ventanita: con la campaña acabada", () => {
  const last = routeOf(LAST_ACT).length - 1;
  const lastZone = routeOf(LAST_ACT)[last]!.zone;
  const finished = onReward(onBoss(play(["G4_town", "P1_Town", "P1_1", "P2_Town", "P2_5", "P3_Town", "P3_6", "P3_7"], inActThree), LAST_ACT, lastZone), "puntos");
  const inMaps = play(["G4_town", "G_Endgame_Town", "HideoutShoreline", "MapSteppe", "HideoutShoreline"], finished);

  it("volver a una prueba de ascendencia enseña su paso, y en la guarida la guía vuelve a su sitio", () => {
    const trial = play(["G2_13"], inMaps);
    expect(where(trial)).toBe("2:Prueba de las sekhemas");
    // Lo siguiente no es «vuelve a…»: ya lo acabó todo. Es lo que aún le falta en ese acto (pisó Keth sin sus puntos).
    expect(viewOf(trial, "completa").next).toEqual({ zone: "Keth", reward: "2 puntos de pasiva" });
    const nothingLeft = viewOf({ ...trial, checked: [...trial.checked, ...routeOf(2).map((_, index) => `2:${index}`)] }, "completa");
    expect(nothingLeft.next).toBeNull();
    const home = play(["HideoutShoreline"], trial);
    expect(home.progress).toEqual({ act: LAST_ACT, index: last, outside: true });
    expect(viewOf(home, "completa").restMissing).not.toBeNull();
  });

  it("pasar luego por Marca del rey ya no es «llegar al acto 4»", () => {
    const town = play(["G2_13", "HideoutShoreline", "G4_town"], inMaps);
    const view = viewOf(town, "completa");
    expect(view).toMatchObject({ act: LAST_ACT, zone: lastZone, campaignDone: true, resistances: null });
    expect(viewOf(play(["HideoutShoreline", "MapSteppe"], town), "completa").resistances).toBeNull();
  });

  it("un pueblo viejo, a comprar: campaña acabada y lo que quedó atrás", () => {
    const view = viewOf(play(["G3_town"], inMaps), "completa");
    expect(view.campaignDone).toBe(true);
    expect(view.restMissing?.map((item) => item.zone)).toContain("Mansión de Ogham");
  });

  // Caso real (16-9-2026): con todo acabado volvió a Cavernas aulladoras a por sus 2 puntos, y desde
  // entonces cada pueblo decía «Interludio 3 · paso 4» y cada prueba «vuelve a Cavernas aulladoras».
  it("volver a un paso anterior del último interludio no hace olvidar que la campaña está acabada", () => {
    const caves = play(["P3_Town", "P3_4"], inMaps);
    expect(where(caves)).toBe(`${LAST_ACT}:Cavernas aulladoras`);
    expect(frontOf(caves)).toEqual({ act: LAST_ACT, index: last });
    // «Luego» no es Las cumbres de Kriar: eso ya lo pasó.
    expect(viewOf(caves, "completa")).toMatchObject({ next: null, afterCampaign: true, campaignDone: false });
    // En el pueblo de ese interludio la guía vuelve al final, y la recompensa que dan allí se marca en su paso.
    const town = onReward(play(["P3_Town"], caves), "puntos");
    expect(viewOf(town, "completa")).toMatchObject({ act: LAST_ACT, zone: lastZone, campaignDone: true, afterCampaign: false });
    expect(town.checked).toContain(`${LAST_ACT}:${routeOf(LAST_ACT).findIndex((step) => step.zone === "Cavernas aulladoras")}`);
    // Y de vuelta en la zona se ve su paso, ya hecho.
    expect(viewOf(play(["P3_4"], town), "completa")).toMatchObject({ zone: "Cavernas aulladoras", reward: { checked: true }, next: null });
    // Marca del rey, un pueblo viejo y una prueba de ascendencia: ninguno dice «vuelve a Cavernas aulladoras».
    expect(viewOf(play(["HideoutShoreline", "G4_town"], town), "completa").campaignDone).toBe(true);
    expect(viewOf(play(["G1_town"], town), "completa").campaignDone).toBe(true);
    expect(viewOf(play(["HideoutShoreline", "G2_13"], town), "completa").next?.back).toBeUndefined();
    // En la guarida, lo mismo que antes de volver.
    expect(play(["HideoutShoreline"], caves).progress).toEqual({ act: LAST_ACT, index: last, outside: true });
  });

  it("sin acabar la campaña, dentro del mismo interludio la guía sigue mandando", () => {
    const unfinished = play(["G4_town", "P1_Town", "P1_1", "P2_Town", "P2_5", "P3_Town", "P3_5", "P3_6"], inActThree);
    const back = play(["P3_3", "P3_Town"], unfinished);
    expect(where(back)).toBe(`${LAST_ACT}:Lago glacial`);
    expect(viewOf(back, "completa")).toMatchObject({ campaignDone: false, afterCampaign: false });
  });
});

describe("ventanita: lo pendiente, mientras sigues en la campaña", () => {
  it("recuerda lo que quedó sin coger atrás, sin contar el paso que se ve", () => {
    // Pasó el acto 1 sin entrar en la Mansión de Ogham.
    const pending = viewOf(inActThree, "completa").pending;
    expect(pending).toContainEqual({ act: 1, zone: "Mansión de Ogham", reward: "+20 de vida" });
    // De vuelta en la mansión, su paso ya lo dice: no se repite como pendiente.
    const manor = play(["G1_town", "G1_13_2", "G1_14"], inActThree);
    expect(viewOf(manor, "completa").zone).toBe("Las murallas de la mansión");
    expect(viewOf(manor, "completa").pending.map((item) => item.zone)).not.toContain("Mansión de Ogham");
    // Cogida, deja de estar pendiente.
    const got = play(["G3_town"], onReward(play(["G1_15"], manor), "vida"));
    expect(viewOf(got, "completa").pending.map((item) => item.zone)).not.toContain("Mansión de Ogham");
  });

  it("un personaje nuevo no tiene nada pendiente, y en la guarida manda la lista entera", () => {
    expect(viewOf(play(["G1_1", "G1_town", "G1_2"]), "completa").pending).toEqual([]);
    const home = viewOf(play(["HideoutShoreline"], inActThree), "completa");
    expect(home.pending).toEqual([]);
    expect(home.restMissing?.map((item) => item.zone)).toContain("Mansión de Ogham");
  });

  it("los avisos que se pueden apagar vienen encendidos y lo apagado se queda apagado", () => {
    expect(sanitizeSettings({})).toMatchObject({ resistNotice: true, leftNotice: true, pendingLine: true, deathHelp: true });
    expect(sanitizeSettings({ pendingLine: false, resistNotice: false })).toMatchObject({ pendingLine: false, resistNotice: false, leftNotice: true });
  });
});

// ---------------------------------------------------------------------------
// Con quién se juega al entrar
// ---------------------------------------------------------------------------

const info = (text: string) => `2026/12/01 14:00:00 119139500 3ef23348 [INFO Client 35132] ${text}`;
const area = (level: number, code: string) =>
  `2026/12/01 14:00:05 119139600 2caa22f9 [DEBUG Client 35132] Generating level ${level} area "${code}" with seed 3024912364`;
const LOGIN = info("Async connecting to fra.login.pathofexile2.com:20481");
const level = (name: string, n: number) => info(`: ${name} (Bruja) es ahora nivel ${n}`);
const died = (name: string) => info(`: ${name} ha muerto.`);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, line) => {
    const event = parseLine(line);
    return event ? onLog(roster, event) : roster;
  }, from);

describe("ventanita: al entrar al juego, la primera zona dice con quién juegas", () => {
  // Eva se quedó en el interludio 2 (Qimah). Después se jugó con Mar, que anda por el acto 2 (Keth).
  const eva = feed([LOGIN, area(1, "G1_1"), level("Eva", 2), area(60, "P2_6"), level("Eva", 62)]);
  const mar = feed([LOGIN, area(1, "G1_1"), level("Mar", 2), area(20, "G2_4_1"), level("Mar", 21)], eva);

  it("si apareces donde se quedó otro personaje tuyo, se enseña su partida", () => {
    expect(mar.current).toBe("Mar");
    const session = feed([LOGIN, area(60, "P2_6")], mar);
    expect(session.current).toBe("Eva");
    expect(viewOf(session.run, "completa")).toMatchObject({ act: 6, zone: "Qimah" });
    expect(session.unsure).toMatchObject({ name: "Eva", guessed: true });
    // La partida de Mar queda guardada como estaba.
    expect(session.runs.Mar).toEqual(mar.run);
  });

  it("es una suposición: si el nombre que sale es el de antes, todo vuelve a su sitio", () => {
    const session = feed([LOGIN, area(60, "P2_6"), area(60, "P2_7"), level("Mar", 22)], mar);
    expect(session.current).toBe("Mar");
    expect(session.runs.Eva).toEqual(eva.run);
    expect(session.run.visited).toEqual(expect.arrayContaining(["G2_4_1", "P2_6", "P2_7"]));
  });

  it("si se confirma (sube de nivel o muere), lo andado es suyo", () => {
    const leveled = feed([LOGIN, area(60, "P2_6"), area(60, "P2_7"), level("Eva", 63)], mar);
    expect(leveled.current).toBe("Eva");
    expect(leveled.unsure).toBeNull();
    expect(viewOf(leveled.run, "completa").zone).toBe("Reservorio de Qimah");
    const dead = feed([LOGIN, area(60, "P2_6"), area(60, "P2_7"), died("Eva")], mar);
    expect(dead.unsure).toBeNull();
    expect(dead.run.deaths).toEqual({ code: "P2_7", count: 1 });
  });

  it("sin confirmarse, al salir a la pantalla de entrada todo queda como si no se hubiera supuesto nada", () => {
    const out = feed([LOGIN, area(60, "P2_6"), area(60, "P2_7"), LOGIN], mar);
    expect(out.current).toBe("Mar");
    expect(out.run).toEqual(mar.run);
    expect(out.runs.Eva).toEqual(eva.run);
    expect(out.unsure).toEqual({ name: "Mar", run: mar.run, events: [], firstArea: null });
    // Y a la siguiente entrada se vuelve a suponer igual.
    expect(feed([area(60, "P2_6")], out).current).toBe("Eva");
  });

  it("donde se quedó el que se creía manda: no se cambia", () => {
    const session = feed([LOGIN, area(20, "G2_4_1")], mar);
    expect(session.current).toBe("Mar");
    expect(session.unsure?.guessed).toBeUndefined();
  });

  it("la guarida, la orilla del río y una zona donde se quedaron dos no dicen nada", () => {
    const home = feed([LOGIN, area(65, "HideoutShoreline"), level("Eva", 63), area(65, "HideoutShoreline")], mar);
    const again = feed([LOGIN, area(20, "G2_4_1"), level("Mar", 22), LOGIN, area(65, "HideoutShoreline")], home);
    expect(again.current).toBe("Mar");
    expect(feed([LOGIN, area(1, "G1_1")], mar).current).toBe("Mar");
    // Luz también se quedó en Qimah: ya no se sabe si es Eva o ella.
    const luz = feed([LOGIN, area(1, "G1_1"), level("Luz", 2), area(60, "P2_6"), level("Luz", 61), LOGIN, area(20, "G2_4_1"), level("Mar", 22)], mar);
    expect(feed([LOGIN, area(60, "P2_6")], luz).current).toBe("Mar");
  });
});
