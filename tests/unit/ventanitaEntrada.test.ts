import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onHand, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { routeOf } from "../../overlay/src/progress";
import { isRestPlace, viewOf, type Run } from "../../overlay/src/run";
import { useGameZeroFive } from "./ventanitaCeroCinco";

// Escritas para la 0.5, con interludios. Lo de la 1.0, sin ellos, está en ventanitaUnoCero.test.ts.
useGameZeroFive();

/**
 * Lo que se perdía al volver a la pantalla de entrada (1-12-2026). Client.txt
 * no dice con qué personaje entras: se sabe cuando sube de nivel, recibe algo
 * o muere. A nivel alto se sube poco, y en el registro real de Luis una sesión
 * entera sin subir de nivel se tiraba al salir a cambiar de personaje (cinco
 * veces en noviembre; la última, del paso 6 al 4 del interludio 2). Y lo
 * marcado con Fin antes de la primera subida de nivel se desmarcaba solo.
 */

const info = (text: string) => `2026/11/30 23:36:34 119139500 3ef23348 [INFO Client 35132] ${text}`;
const area = (level: number, code: string) =>
  `2026/11/30 23:36:39 119139600 2caa22f9 [DEBUG Client 35132] Generating level ${level} area "${code}" with seed 3024912364`;
const LOGIN = info("Async connecting to fra.login.pathofexile2.com:20481");
const level = (name: string, n: number) => info(`: ${name} (Bruja) es ahora nivel ${n}`);
const died = (name: string) => info(`: ${name} ha muerto.`);
const cold = (name: string) => info(`: ${name} ha recibido +10% a la resistencia al [Resistances|hielo].`);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, line) => {
    const event = parseLine(line);
    return event ? onLog(roster, event) : roster;
  }, from);
const zoneOf = (run: Run) => routeOf(run.progress.act)[run.progress.index]!.zone;

// Ana está en el interludio 2, en el Santuario de Sel Khari, a nivel 62.
const ana = feed([LOGIN, area(1, "G1_1"), level("Ana", 2), area(59, "P2_3"), level("Ana", 62)]);

describe("ventanita: volver a la pantalla de entrada sin haber subido de nivel", () => {
  it("lo andado se queda si apareció donde se quedó y siguió por su acto", () => {
    // Entra, aparece en la misma zona, avanza dos pasos sin subir de nivel y sale a la entrada.
    const session = feed([LOGIN, area(59, "P2_3"), area(64, "P2_Town"), area(60, "P2_5"), area(60, "P2_6")], ana);
    expect(zoneOf(session.run)).toBe("Qimah");
    const again = feed([LOGIN], session);
    expect(zoneOf(again.run)).toBe("Qimah");
    expect(again.run.visited).toEqual(expect.arrayContaining(["P2_5", "P2_6"]));
    // Sigue sin saberse quién juega: si luego sale otro nombre, esa partida es la de Ana.
    expect(again.unsure).toMatchObject({ name: "Ana", events: [] });
    const other = feed([area(1, "G1_1"), level("Blas", 2)], again);
    expect(other.current).toBe("Blas");
    expect(zoneOf(other.runs.Ana!)).toBe("Qimah");
  });

  it("si apareció en otro sitio, puede ser otro personaje: se tira como antes", () => {
    const elsewhere = feed([LOGIN, area(65, "HideoutShoreline"), area(60, "P2_5"), LOGIN], ana);
    expect(elsewhere.run).toEqual(ana.run);
    // Misma zona de aparición, pero después pisa un acto que no es el suyo.
    const otherAct = feed([LOGIN, area(59, "P2_3"), area(20, "G2_1"), LOGIN], ana);
    expect(otherAct.run).toEqual(ana.run);
  });

  it("un personaje recién creado no hereda la partida del anterior", () => {
    const born = feed([LOGIN, area(1, "G1_1"), area(15, "G1_town"), LOGIN], ana);
    expect(born.run).toEqual(ana.run);
  });
});

describe("ventanita: una muerte tuya dice quién juega", () => {
  it("al morir quien se creía que jugaba, deja de haber duda y la muerte cuenta", () => {
    const dead = feed([LOGIN, area(59, "P2_3"), area(60, "P2_5"), died("Ana")], ana);
    expect(dead.unsure).toBeNull();
    expect(dead.current).toBe("Ana");
    expect(dead.run.deaths).toEqual({ code: "P2_5", count: 1 });
    // Ya confirmada: otra vuelta a la entrada no tira nada, aparezca donde aparezca.
    expect(zoneOf(feed([LOGIN, area(65, "HideoutShoreline"), LOGIN], dead).run)).toBe("Las puertas de Galai");
  });

  it("si muere otro personaje tuyo, es con ese con el que juegas", () => {
    // Blas existe (acto 1); se vuelve a Ana y, tras otra entrada, quien muere es Blas.
    const two = feed([LOGIN, area(59, "P2_3"), level("Ana", 63)], feed([LOGIN, area(1, "G1_1"), level("Blas", 2), area(3, "G1_2")], ana));
    expect(two.current).toBe("Ana");
    const blasDies = feed([LOGIN, area(3, "G1_2"), died("Blas")], two);
    expect(blasDies.current).toBe("Blas");
    expect(blasDies.unsure).toBeNull();
    expect(blasDies.run.deaths).toEqual({ code: "G1_2", count: 1 });
    expect(zoneOf(blasDies.runs.Ana!)).toBe("Santuario de Sel Khari");
  });

  it("la muerte de otro del grupo no confirma nada", () => {
    const party = feed([LOGIN, area(59, "P2_3"), died("Vecino")], ana);
    expect(party.unsure).not.toBeNull();
    expect(party.run.deaths ?? null).toBeNull();
  });
});

describe("ventanita: lo marcado a mano no se pierde al saberse quién juega", () => {
  it("un jefe marcado con Fin antes de la primera subida de nivel sigue marcado después", () => {
    const fighting = feed([LOGIN, area(59, "P2_3"), area(64, "P2_Town"), area(60, "P2_5")], ana);
    const marked = onHand(fighting, { do: "boss" });
    expect(marked.run.bosses).toContain("6:4");
    expect(marked.unsure?.events.at(-1)).toEqual({ kind: "hand", action: { do: "boss" } });
    // Sube de nivel: era Ana. Antes aquí se rehacía la partida sin la marca.
    const confirmed = feed([level("Ana", 63)], marked);
    expect(confirmed.unsure).toBeNull();
    expect(confirmed.run.bosses).toContain("6:4");
    expect(confirmed.run.charLevel).toBe(63);
  });

  it("y si resulta ser otro personaje, la marca se va con él, no con el anterior", () => {
    const marked = onHand(feed([LOGIN, area(3, "G1_2")], ana), { do: "reward" });
    const blas = feed([cold("Blas")], marked);
    expect(blas.current).toBe("Blas");
    expect(blas.runs.Ana).toEqual(ana.run);
  });

  it("cambiar de paso con las teclas también queda apuntado, y sin duda cambia la partida sin más", () => {
    const sure = onHand(ana, { do: "move", delta: 1, mode: "completa" });
    expect(sure.unsure).toBeNull();
    expect(zoneOf(sure.run)).toBe("Las puertas de Galai");
    const unsure = onHand(feed([LOGIN, area(59, "P2_3")], ana), { do: "move", delta: 1, mode: "completa" });
    expect(zoneOf(feed([level("Ana", 63)], unsure).run)).toBe("Las puertas de Galai");
    expect(onHand(ana, { do: "reset" }).run.visited).toEqual([]);
  });
});

describe("ventanita: en la guarida recuerda lo que te dejaste", () => {
  // Pisa Sierraclara y se lleva el hielo; pisa Villafrey y la Mansión de Ogham y no recibe nada.
  const played = feed([
    LOGIN,
    area(1, "G1_1"),
    level("Eva", 2),
    area(2, "G1_2"),
    cold("Eva"),
    area(11, "G1_12"),
    area(13, "G1_14"),
    level("Eva", 14),
    area(16, "G2_1"),
  ]);

  it("jugando la campaña no dice nada", () => {
    expect(viewOf(played.run, "completa").restMissing).toBeNull();
  });

  it("en la guarida y en el pueblo del final lista lo que quedó atrás, sin lo ya cogido ni lo de más adelante", () => {
    expect(isRestPlace("HideoutShoreline")).toBe(true);
    expect(isRestPlace("G_Endgame_Town")).toBe(true);
    expect(isRestPlace("MapBloomingField")).toBe(false);
    expect(isRestPlace("G1_town")).toBe(false);
    for (const code of ["HideoutShoreline", "G_Endgame_Town"]) {
      const view = viewOf(feed([area(65, code)], played).run, "completa");
      const zones = (view.restMissing ?? []).map((item) => item.zone);
      expect(view.outside).toBe(true);
      expect(zones).toEqual(expect.arrayContaining(["Villafrey", "Mansión de Ogham"]));
      expect(zones).not.toContain("Sierraclara");
      // Todo lo que lista está en la ruta hasta donde llegó: nada de los actos siguientes.
      expect((view.restMissing ?? []).every((item) => item.act === 1)).toBe(true);
    }
  });

  it("el paso más lejano que pisó aún lo está haciendo: no cuenta como dejado", () => {
    const midway = feed([LOGIN, area(1, "G1_1"), level("Eva", 2), area(2, "G1_2"), cold("Eva"), area(11, "G1_12"), area(65, "HideoutShoreline")]);
    const zones = (viewOf(midway.run, "completa").restMissing ?? []).map((item) => item.zone);
    expect(zones).not.toContain("Villafrey");
    expect(zones).toContain("Terrenos de caza");
  });

  it("aunque la guía se vaya con él a un pueblo del acto 1, lo dejado sigue contando", () => {
    const shopping = feed([area(15, "G1_town"), area(65, "HideoutShoreline")], played);
    const zones = (viewOf(shopping.run, "completa").restMissing ?? []).map((item) => item.zone);
    expect(zones).toEqual(expect.arrayContaining(["Villafrey", "Mansión de Ogham"]));
  });

  it("en un mapa, peleando, no lo dice", () => {
    expect(viewOf(feed([area(70, "MapBloomingField")], played).run, "completa").restMissing).toBeNull();
  });

  it("de un personaje del que no se sabe nada no afirma que le falte algo", () => {
    expect(viewOf(feed([LOGIN, area(65, "HideoutShoreline")]).run, "completa").restMissing).toEqual([]);
  });
});

describe("ventanita: cambiar de personaje pasando por la guarida (29-12-2026)", () => {
  it("si vienes de un pj del acto 1, pasas por la guarida y entras en acto 4, cambia al único pj del acto 4 sin avisos falsos", () => {
    // Fascistsexiles terminó el acto 1 (incluyendo Tierras y Mansión) y está en la guarida tras llegar al acto 4.
    const withAct4 = feed([
      LOGIN,
      area(1, "G1_1"),
      level("Faro", 2),
      area(12, "G1_13_1"),
      area(14, "G1_15"),
      level("Faro", 16),
      area(53, "G4_town"),
      level("Faro", 51),
      area(65, "HideoutBlankJungle"),
    ]);
    // Luisitocohete se quedó en el acto 1 antes de Tierras y Mansión.
    const withAct1Last = feed(
      [LOGIN, area(1, "G1_1"), level("Cohete", 2), area(11, "G1_12"), level("Cohete", 12)],
      withAct4,
    );
    expect(withAct1Last.current).toBe("Cohete");
    // Hoy entra por la guarida y salta a G4_town sin subir todavía de nivel.
    const switched = feed([LOGIN, area(65, "HideoutBlankJungle"), area(53, "G4_town")], withAct1Last);
    expect(switched.current).toBe("Faro");
    expect(switched.unsure?.guessed).toBe(true);
    expect(switched.run.leftBehind).toBeNull();
    expect(switched.run.resistDrop).toBeNull();
  });

  it("si hay dos personajes en el acto 4 no adivina a cuál, pero tampoco saca avisos del acto 1", () => {
    const withTwoAct4 = feed([
      LOGIN,
      area(1, "G1_1"),
      level("FaroA", 2),
      area(53, "G4_town"),
      level("FaroA", 51),
      area(65, "HideoutBlankJungle"),
      LOGIN,
      area(1, "G1_1"),
      level("FaroB", 2),
      area(53, "G4_town"),
      level("FaroB", 52),
      area(65, "HideoutBlankJungle"),
    ]);
    const withAct1Last = feed(
      [LOGIN, area(1, "G1_1"), level("Cohete", 2), area(11, "G1_12"), level("Cohete", 12)],
      withTwoAct4,
    );
    const switched = feed([LOGIN, area(65, "HideoutBlankJungle"), area(53, "G4_town")], withAct1Last);
    expect(switched.run.leftBehind).toBeNull();
    expect(switched.run.resistDrop).toBeNull();
  });

  it("el avance legítimo al acto siguiente sigue avisando si no hay otro personaje allí", () => {
    const solo = feed([LOGIN, area(1, "G1_1"), level("Eva", 2), area(11, "G1_12"), level("Eva", 14)]);
    const next = feed([LOGIN, area(11, "G1_12"), area(16, "G2_1")], solo);
    expect(next.current).toBe("Eva");
    expect(next.run.leftBehind?.act).toBe(1);
    expect(next.run.resistDrop?.into).toBe(2);
  });
});
