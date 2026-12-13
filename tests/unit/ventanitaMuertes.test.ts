import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine, type LogEvent } from "../../overlay/src/clientLog";
import { DEATHS_TO_HELP, deathHelpOf, fightTips, resistancePenaltyOf } from "../../overlay/src/deaths";
import { INTERLUDE_ZONE_CODES } from "../../overlay/src/interludes";
import { GUIDES, routeOf } from "../../overlay/src/progress";
import { NEW_RUN, onAcceptDeathHelp, onArea, onBoss, onDeath, sanitizeRun, viewOf, type Run } from "../../overlay/src/run";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings";
import { ZONE_CODES } from "../../overlay/src/zones";
import { useGameZeroFive } from "./ventanitaCeroCinco";

// Escritas para la 0.5, con interludios. Lo de la 1.0, sin ellos, está en ventanitaUnoCero.test.ts.
useGameZeroFive();

/**
 * «Has muerto dos veces aquí» (30-11-2026): a la segunda muerte en una zona,
 * la ventanita enseña sola cómo pelea el jefe y qué mirar. Todo sale de las
 * guías y de la partida.
 */

const info = (text: string) => `2026/11/30 17:35:24 119139500 3ef23348 [INFO Client 35132] ${text}`;
const areaLine = (level: number, code: string) =>
  `2026/11/30 17:35:30 119139600 2caa22f9 [DEBUG Client 35132] Generating level ${level} area "${code}" with seed 3024912364`;
const events = (lines: string[]): LogEvent[] => lines.map((line) => parseLine(line)).filter((event): event is LogEvent => event !== null);
const play = (lines: string[], from: Roster = EMPTY_ROSTER) => events(lines).reduce(onLog, from);

/** El código de zona de un paso de la guía, por su nombre. */
const codeOf = (act: number, zone: string): string => {
  const interludes: Record<number, Record<string, string[]>> = INTERLUDE_ZONE_CODES;
  const codes = act <= GUIDES.length ? ZONE_CODES[act]?.[zone] : interludes[act - GUIDES.length]?.[zone];
  if (!codes?.[0]) throw new Error(`sin código para ${zone}`);
  return codes[0];
};

describe("ventanita: el registro dice cuándo mueres", () => {
  it("lee la muerte en español y en inglés, con el nombre de quien muere", () => {
    expect(parseLine(info(": Likewow ha muerto."))).toEqual({ kind: "death", name: "Likewow" });
    expect(parseLine(info(": Likewow has been slain."))).toEqual({ kind: "death", name: "Likewow" });
    // Una frase del chat o de un personaje del juego no es una muerte.
    expect(parseLine(info("#Otro: Likewow ha muerto."))).toBeNull();
    expect(parseLine(info(": Likewow ha muerto de risa"))).toBeNull();
  });

  it("solo cuentan las muertes del personaje que juega, y en la zona donde está", () => {
    const named = play([info(": Likewow (Bruja) es ahora nivel 60"), areaLine(58, "P2_1")]);
    expect(named.run.deaths ?? null).toBeNull();
    const once = play([info(": Likewow ha muerto.")], named);
    expect(once.run.deaths).toEqual({ code: "P2_1", count: 1 });
    // Otro del grupo muere: no cuenta.
    expect(play([info(": Colega ha muerto.")], once).run.deaths).toEqual({ code: "P2_1", count: 1 });
    // Sin saber quién juega, tampoco.
    expect(play([areaLine(58, "P2_1"), info(": Likewow ha muerto.")]).run.deaths ?? null).toBeNull();
  });

  it("tras morir el juego vuelve a apuntar la misma zona, y el pueblo no borra la cuenta; otra zona sí", () => {
    let run: Run = onArea(NEW_RUN, "P2_1", 58, false);
    run = onDeath(run);
    run = onArea(run, "P2_1", 58, false);
    run = onDeath(run);
    expect(run.deaths).toEqual({ code: "P2_1", count: 2 });
    run = onArea(run, "P2_Town", 64, false);
    expect(run.deaths?.count).toBe(2);
    // En el pueblo no se muere: no suma.
    expect(onDeath(run).deaths?.count).toBe(2);
    run = onArea(run, "P2_1", 58, false);
    expect(onDeath(run).deaths?.count).toBe(3);
    expect(onArea(run, "P2_2", 59, false).deaths ?? null).toBeNull();
  });

  it("la cuenta se guarda con la partida y lo que no encaja se descarta", () => {
    expect(sanitizeRun({ deaths: { code: "P2_1", count: 3 } }).deaths).toEqual({ code: "P2_1", count: 3 });
    expect(sanitizeRun({ deaths: { code: 7, count: 3 } }).deaths).toBeNull();
    expect(sanitizeRun({ deaths: { code: "P2_1", count: 0 } }).deaths).toBeNull();
    expect(sanitizeRun({}).deaths).toBeNull();
  });
});

describe("ventanita: qué dice tras morir varias veces", () => {
  const geonor = { zone: "Mansión de Ogham", text: "El conde Geonor pega con hielo.", optional: false };

  it("con una muerte, nada; desde la segunda, sí", () => {
    const context = { act: 1, step: geonor, boss: { name: "el conde Geonor", dead: false }, finalStep: true, areaLevel: 16, charLevel: 16 };
    expect(deathHelpOf({ ...context, deaths: DEATHS_TO_HELP - 1 })).toBeNull();
    const help = deathHelpOf({ ...context, deaths: 2 })!;
    expect(help.title).toBe("Has muerto 2 veces aquí · el conde Geonor");
    // Las fases del jefe final, tal como las escribe la guía del acto.
    expect(help.lines.slice(0, 3)).toEqual([
      "Fase 1: No te quedes a su espalda. Sal rodando de los muros de hielo.",
      "Desde el 75 %: Se vuelve lobo. No pises el círculo de runas: congela.",
      "Desde el 50 %: Se cura entero. Muévete sin parar y, en la niebla, solo esquiva.",
    ]);
    // El acto 1 no quita resistencia: se dice con qué pega, sin cifra.
    expect(help.lines).toContain("Aquí te pegan con hielo: mira esa resistencia en tu hoja.");
  });

  it("cada frase de la pelea está en la guía: no se escribe ningún consejo aquí", () => {
    for (const guide of GUIDES) {
      const block = guide.blocks.find((entry) => entry.id === "jefes")!;
      const source = [...(block.cards ?? []).map((card) => `${card.title}: ${card.text}`), ...[...block.tips, ...(block.more ?? [])].map((tip) => `${tip.lead ?? ""} ${tip.text}`)].join("\n");
      for (const step of routeOf(guide.act)) {
        for (const boss of [step.skip, ...(source.includes(step.zone) ? [step.zone] : [])]) {
          for (const line of fightTips(guide.act, boss ?? null)) {
            const said = line.replace(/^[^:]+: /, "").split(". ")[0]!;
            expect(source, `${guide.act} · ${boss} · ${line}`).toContain(said.replace(/\.$/, ""));
          }
        }
      }
    }
  });

  it("un jefe que no es el final recibe sus frases, no las del jefe final", () => {
    const rudja = fightTips(2, "Rudja, Ingeniera del terror");
    expect(rudja[0]).toBe("Rudja: Lanza alquitrán que te frena y luego lo prende con su lanzallamas. Sal del alquitrán enseguida.");
    expect(rudja.join(" ")).not.toContain("Jamanra");
    // Jamanra sale dos veces en el acto 2: las fases son las del final, no las del primer encuentro.
    expect(fightTips(2, "Jamanra, el Rey ascendido")).toEqual([]);
    expect(fightTips(2, "Jamanra, la Abominación", true)[0]).toContain("Jamanra · fase 1");
    expect(fightTips(1, "el verdugo")[0]).toMatch(/^El verdugo \(pueblo de Ogham\): una ráfaga de viento/);
    // De un jefe del que la guía no dice nada, nada.
    expect(fightTips(1, "el molinero hinchado")).toEqual([]);
    expect(fightTips(6, "Akthi, el Último aguijón")).toEqual([]);
  });

  it("sin frases de la pelea dice lo que sí sabe: resistencias del tramo, nivel y que es opcional", () => {
    const step = routeOf(6).find((entry) => entry.zone === "El cruce de Khari (Akthi y Anundr)")!;
    const help = deathHelpOf({ deaths: 3, act: 6, step, boss: null, areaLevel: 58, charLevel: 55 })!;
    expect(help.title).toBe("Has muerto 3 veces aquí");
    expect(help.lines).toEqual([
      `Aquí te pegan con caos: mira esa resistencia en tu hoja. En este tramo el juego te quita ${resistancePenaltyOf(6)}.`,
      "Vas 3 niveles por debajo de la zona (nivel 58).",
      "Este paso es opcional: puedes seguir con la historia y volver con más nivel.",
    ]);
    // En una zona de paso, donde la guía no dice con qué pegan, se miran las tres.
    const passing = routeOf(6).find((entry) => entry.zone === "Estanques de Khatal")!;
    expect(deathHelpOf({ deaths: 2, act: 6, step: passing, boss: null, areaLevel: 58, charLevel: 58 })!.lines).toEqual([
      `Mira tus resistencias de fuego, hielo y rayo en tu hoja. En este tramo el juego te quita ${resistancePenaltyOf(6)}.`,
    ]);
    // La cifra es la de la guía, no una escrita aquí.
    expect(resistancePenaltyOf(6)).toBe("−40 % a −50 %");
    expect(resistancePenaltyOf(3)).toBe("−20 %");
    expect(resistancePenaltyOf(1)).toBeNull();
    // Por encima del nivel de la zona, o con otro personaje (15 de diferencia), no se habla del nivel.
    expect(deathHelpOf({ deaths: 2, act: 6, step, boss: null, areaLevel: 58, charLevel: 60 })!.lines.join(" ")).not.toContain("por debajo");
    expect(deathHelpOf({ deaths: 2, act: 6, step, boss: null, areaLevel: 58, charLevel: 40 })!.lines.join(" ")).not.toContain("por debajo");
  });

  it("en una zona del acto 1 sin nada que decir, no sale", () => {
    const step = { zone: "La orilla del río", text: "Mata al molinero hinchado.", optional: false };
    expect(deathHelpOf({ deaths: 4, act: 1, step, boss: { name: "el molinero hinchado", dead: false }, areaLevel: 1, charLevel: 2 })).toBeNull();
  });
});

describe("ventanita: la ayuda al morir, en lo que se pinta", () => {
  // La mansión misma (G1_15), no sus murallas (G1_14): el conde espera en la mansión.
  const inMansion = (): Run => onArea(NEW_RUN, "G1_15", 16, false);

  it("sale en el paso de la zona donde ha muerto, a la segunda", () => {
    let run = onDeath(inMansion());
    expect(viewOf(run, "completa").deathHelp).toBeNull();
    run = onDeath(onArea(run, "G1_15", 16, false));
    const view = viewOf(run, "completa");
    expect(view.zone).toBe("Mansión de Ogham");
    expect(view.deathHelp?.title).toContain("Has muerto 2 veces aquí");
    expect(view.deathHelp?.lines[0]).toMatch(/^Fase 1:/);
  });

  it("en las murallas de la mansión no explica la pelea del conde: está en la zona siguiente", () => {
    const walls = onDeath(onDeath(onArea(NEW_RUN, "G1_14", 15, false)));
    const view = viewOf(walls, "completa");
    expect(view.zone).toBe("Las murallas de la mansión");
    // Antes salían las fases del conde. En el acto 1, sin jefe aquí, no hay nada útil que decir.
    expect(view.deathHelp).toBeNull();
  });

  it("con el jefe ya muerto no habla de la pelea, y al irse a otra zona deja de salir", () => {
    const died = onDeath(onDeath(inMansion()));
    expect(viewOf(died, "completa").deathHelp).not.toBeNull();
    // Acto 1, jefe muerto: ni fases, ni «te pegan con hielo», ni resistencia que quitar. Nada que decir.
    expect(viewOf(onBoss(died, 1, "Mansión de Ogham"), "completa").deathHelp).toBeNull();
    expect(viewOf(onArea(died, codeOf(1, "Pueblo de Ogham"), 15, false), "completa").deathHelp).toBeNull();
  });

  it("«Aceptar» la cierra: no se repite en esa zona aunque muera más, y en otra zona vuelve a avisar", () => {
    const mansion = "G1_15";
    const died = onDeath(onDeath(inMansion()));
    const accepted = onAcceptDeathHelp(died);
    expect(viewOf(accepted, "completa").deathHelp).toBeNull();
    // Otra muerte aquí, pasando por el pueblo: sigue cerrada, y la cuenta sigue.
    const again = onDeath(onArea(onArea(accepted, "G1_town", 15, false), mansion, 16, false));
    expect(again.deaths).toEqual({ code: mansion, count: 3, accepted: true });
    expect(viewOf(again, "completa").deathHelp).toBeNull();
    // Se guarda con la partida.
    expect(sanitizeRun(JSON.parse(JSON.stringify(again))).deaths).toEqual({ code: mansion, count: 3, accepted: true });
    // En otra zona la cuenta empieza de cero: a la segunda muerte allí, avisa otra vez.
    const step = routeOf(6).find((entry) => entry.zone === "Estanques de Khatal")!;
    let elsewhere = onArea(again, codeOf(6, step.zone), 58, false);
    expect(elsewhere.deaths ?? null).toBeNull();
    elsewhere = onDeath(onDeath(elsewhere));
    expect(viewOf(elsewhere, "completa").deathHelp).not.toBeNull();
    // Sin muertes no hay nada que aceptar.
    expect(onAcceptDeathHelp(inMansion())).toEqual(inMansion());
  });

  it("si el jefe pega solo con físico, no manda a mirar las resistencias de fuego, hielo y rayo", () => {
    // Azmadi, el final del interludio 2: el paso dice «pega con físico» y la guía no trae qué hacer contra eso.
    const step = routeOf(6).find((entry) => entry.zone === "Reservorio de Qimah")!;
    const boss = { name: "Azmadi, el Príncipe faridun", dead: false };
    const help = deathHelpOf({ deaths: 2, act: 6, step, boss, areaLevel: 60, charLevel: 62 })!;
    expect(help.title).toBe("Has muerto 2 veces aquí · Azmadi, el Príncipe faridun");
    expect(help.lines).toEqual(["Aquí te pegan con físico."]);
    // Con Azmadi ya muerto, lo que mata es la zona: vuelve la frase de siempre.
    const after = deathHelpOf({ deaths: 2, act: 6, step, boss: { ...boss, dead: true }, areaLevel: 60, charLevel: 62 })!;
    expect(after.lines).toEqual([`Mira tus resistencias de fuego, hielo y rayo en tu hoja. En este tramo el juego te quita ${resistancePenaltyOf(6)}.`]);
  });

  it("con lo del paso ya hecho y muriendo en la misma zona: solo resistencias y nivel", () => {
    // El caso del registro de Luis (30-11): cogió los 2 puntos del paso opcional y murió dos veces más allí.
    const step = routeOf(6).find((entry) => entry.zone === "El cruce de Khari (Akthi y Anundr)")!;
    const help = deathHelpOf({ deaths: 2, act: 6, step, boss: null, areaLevel: 58, charLevel: 60, done: true })!;
    expect(help.lines).toEqual(["Mira tus resistencias de fuego, hielo y rayo en tu hoja. En este tramo el juego te quita −40 % a −50 %."]);
  });

  it("viene encendida y se puede apagar", () => {
    expect(DEFAULT_SETTINGS.deathHelp).toBe(true);
    expect(sanitizeSettings({}).deathHelp).toBe(true);
    expect(sanitizeSettings({ deathHelp: false }).deathHelp).toBe(false);
  });
});
