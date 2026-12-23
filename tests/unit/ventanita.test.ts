import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { EMPTY_ROSTER, nameId, onLog, type Roster } from "../../overlay/src/characters";
import { ClientLogTail, parseLine, type LogEvent } from "../../overlay/src/clientLog";
import { actOfCode, codesOfStep, enterZone, GUIDES, interludeOf, LAST_ACT, LAST_STORY_ACT, moveStep, positionIn, routeOf, sanitize, skippedInFastRoute, stageName, START, stepsForCode, type Progress } from "../../overlay/src/progress";
import {
  actSeen,
  NEW_RUN,
  levelState,
  missedRewards,
  rewardRows,
  onArea,
  onDismissLeftBehind,
  onDismissNotice,
  onDismissResistNotice,
  onLevel,
  onBoss,
  onMarkStep,
  onMove,
  onReward,
  onToggleBoss,
  onTogglePickup,
  onToggleSkip,
  onToggleReward,
  pickupCount,
  resistanceNotice,
  sanitizeRun,
  stepReady,
  outsideSentence,
  unseenSentence,
  viewOf,
  type Run,
} from "../../overlay/src/run";
import { isGameExecutable, shouldBeVisible, type VisibilityInput } from "../../overlay/src/foreground";
import { BOSS_SIGNS, PICKUPS, REWARD_RULES, SILENT_BOSSES, ZONE_NOTES, bossOf, bossSignOf, cleanSpeech, rewardKindOf } from "../../overlay/src/objectives";
import { keepInside } from "../../overlay/src/place";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings";
import { sentencePieces, stepLines, stepSentences, withoutBossName } from "../../overlay/src/stepText";
import { ZONE_CODES } from "../../overlay/src/zones";
import { INTERLUDE_ROUTES, INTERLUDE_SOURCES, INTERLUDE_ZONE_CODES } from "../../overlay/src/interludes";
import { useGameZeroFive } from "./ventanitaCeroCinco";

// Escritas para la 0.5, con interludios. Lo de la 1.0, sin ellos, está en ventanitaUnoCero.test.ts.
useGameZeroFive();

// Líneas con el formato del Client.txt real (22-11-2026), sin datos de la cuenta.
const AREA_LINE = '2026/11/22 20:37:15 35998734 2caa22f9 [DEBUG Client 23036] Generating level 48 area "G4_5_1" with seed 1783999174';
const SCENE_LINE = "2026/11/22 20:37:16 35998921 7fbd1225 [INFO Client 23036] [SCENE] Set Source [Prisión abandonada]";
const LEVEL_LINE = "2026/11/22 20:39:35 36137968 3ef23348 [INFO Client 23036] : Exiliada (Liche) es ahora nivel 51";
const LEVEL_LINE_EN = "2026/08/03 14:47:03 444940046 3ef231e0 [INFO Client 70644] : Exiliada (Mercenary) is now level 2";
const area = (level: number, code: string) =>
  `2026/11/23 10:00:00 1 2caa22f9 [DEBUG Client 1] Generating level ${level} area "${code}" with seed 1`;

/** Recorre zonas como si el juego las escribiera, con su nivel. */
const play = (codes: Array<string | [string, number]>, from: Run = NEW_RUN) =>
  codes.reduce<Run>((run, item) => (Array.isArray(item) ? onArea(run, item[0], item[1]) : onArea(run, item, 10)), from);

describe("ventanita: leer Client.txt", () => {
  it("saca la zona con su nivel y la subida de nivel; ignora lo demás", () => {
    expect(parseLine(AREA_LINE)).toEqual({ kind: "area", level: 48, code: "G4_5_1" });
    expect(parseLine(LEVEL_LINE)).toEqual({ kind: "level", name: "Exiliada", className: "Liche", level: 51 });
    expect(parseLine(LEVEL_LINE_EN)).toEqual({ kind: "level", name: "Exiliada", className: "Mercenary", level: 2 });
    // Las ascendencias de dos palabras también.
    expect(parseLine("[INFO Client 1] : Exiliada (Cazador de brujas) es ahora nivel 24")).toMatchObject({ className: "Cazador de brujas" });
    expect(parseLine(SCENE_LINE)).toBeNull();
    // Desde el 30-11-2026 la muerte se lee: a la segunda en una zona sale la ayuda (ventanitaMuertes.test.ts).
    expect(parseLine("[INFO Client 1] : Exiliada ha muerto.")).toEqual({ kind: "death", name: "Exiliada" });
    expect(parseLine("[INFO Client 1] Balbala: Libérame… te lo ruego…")).toBeNull();
  });

  const dir = mkdtempSync(join(tmpdir(), "ventanita-"));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("repasa todo al arrancar, luego solo lo nuevo, y aguanta líneas a medias", async () => {
    const path = join(dir, "Client.txt");
    writeFileSync(path, `${area(1, "G1_1")}\n${LEVEL_LINE}\n${area(15, "G1_town")}\n`);
    const seen: Array<[LogEvent, boolean]> = [];
    const tail = new ClientLogTail(path, (event, replaying) => seen.push([event, replaying]), 60_000);
    expect(await tail.start(null)).toBe(true);
    tail.stop();
    expect(seen.map(([event, replaying]) => [event.kind, replaying])).toEqual([
      ["area", true],
      ["level", true],
      ["area", true],
    ]);

    const line = area(3, "G1_2");
    appendFileSync(path, line.slice(0, 40));
    tail.poll();
    expect(seen).toHaveLength(3);
    const before = tail.offset;
    appendFileSync(path, `${line.slice(40)}\r\n`);
    tail.poll();
    expect(seen[3]).toEqual([{ kind: "area", level: 3, code: "G1_2" }, false]);
    expect(tail.offset).toBeGreaterThan(before);

    // Si el archivo se vacía, empieza de nuevo sin perder la siguiente zona.
    writeFileSync(path, `${area(4, "G1_3")}\n`);
    tail.poll();
    expect(seen[4]).toEqual([{ kind: "area", level: 4, code: "G1_3" }, false]);
  });

  it("al volver sigue donde lo dejó: no repite lo ya leído", async () => {
    const path = join(dir, "Client2.txt");
    writeFileSync(path, `${area(1, "G1_1")}\n${area(3, "G1_2")}\n`);
    const first = new ClientLogTail(path, () => undefined, 60_000);
    await first.start(null);
    first.stop();
    appendFileSync(path, `${area(5, "G1_3")}\n`);
    const seen: LogEvent[] = [];
    const second = new ClientLogTail(path, (event) => seen.push(event), 60_000);
    await second.start(first.offset);
    second.stop();
    expect(seen).toEqual([{ kind: "area", level: 5, code: "G1_3" }]);
  });

  // Un registro de varios MB, como el de verdad: 194 MB leídos de un tirón dejaban
  // parado el ratón de todo el equipo (26-11-2026).
  const filler = "2026/11/26 13:00:00 1 abc [DEBUG Client 1] [BuildPlanner] Registering online build 'yOMXH8' for lazy loading\r\n";
  const bigLog = (name: string, megabytes: number, lines: string[]) => {
    const path = join(dir, name);
    const block = filler.repeat(Math.ceil((1024 * 1024) / filler.length));
    writeFileSync(path, "");
    for (let index = 0; index < megabytes; index += 1) appendFileSync(path, `${block}${lines[index] ?? ""}`);
    return path;
  };

  it("el repaso suelta el hilo entre trozo y trozo, y no pierde ni una línea ni una tilde", async () => {
    // Una frase con tildes cada MB: alguna cae partida entre dos trozos.
    const una = "2026/11/26 13:42:07 1 abc [INFO Client 1] Una: <<set:F>>¡Los espíritus feéricos! ¿Qué están haciendo?\r\n";
    const path = bigLog("Grande.txt", 6, Array.from({ length: 6 }, (_, index) => `${area(index + 1, "P1_2")}\r\n${una}`));
    const seen: LogEvent[] = [];
    const steps: number[] = [];
    let turns = 0;
    const tail = new ClientLogTail(path, (event) => seen.push(event), 60_000);
    const counting = setInterval(() => (turns += 1), 0);
    const finished = await tail.start(null, (done, total) => steps.push(Math.round((done / total) * 100)));
    clearInterval(counting);
    tail.stop();
    expect(finished).toBe(true);
    expect(seen.filter((event) => event.kind === "area").map((event) => (event.kind === "area" ? event.level : 0))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(seen.filter((event) => event.kind === "boss")).toHaveLength(6);
    // Avisa de por dónde va, de menos a más, y otras cosas corren mientras tanto.
    expect(steps.length).toBeGreaterThan(5);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(steps.at(-1)).toBe(100);
    expect(turns).toBeGreaterThan(3);
  });

  it("un repaso parado a medias no empieza a vigilar y lo dice", async () => {
    const path = bigLog("Parado.txt", 4, [`${area(1, "G1_1")}\r\n`]);
    const seen: LogEvent[] = [];
    const tail = new ClientLogTail(path, (event) => seen.push(event), 60_000);
    const running = tail.start(null);
    tail.stop();
    expect(await running).toBe(false);
    expect(tail.offset).toBeLessThan(3 * 1024 * 1024);
  });

  it("la vigilancia tampoco lee de un tirón: si de golpe hay mucho, sigue en la siguiente", async () => {
    const path = join(dir, "Crece.txt");
    writeFileSync(path, `${area(1, "G1_1")}\n`);
    const seen: LogEvent[] = [];
    const tail = new ClientLogTail(path, (event) => seen.push(event), 60_000);
    await tail.start(null);
    tail.stop();
    const block = filler.repeat(Math.ceil((1024 * 1024) / filler.length));
    for (let index = 0; index < 5; index += 1) appendFileSync(path, block);
    appendFileSync(path, `${area(9, "G1_2")}\n`);
    tail.poll();
    expect(seen).toHaveLength(1);
    tail.poll();
    tail.poll();
    expect(seen.at(-1)).toEqual({ kind: "area", level: 9, code: "G1_2" });
  });
});

describe("ventanita: ruta de los interludios (datos)", () => {
  const steps = INTERLUDE_ROUTES.flatMap((part) => part.route.map((step) => ({ part, step })));

  it("son tres interludios y 19 zonas, cada una con un solo código de su interludio", () => {
    expect(INTERLUDE_ROUTES.map((part) => part.interlude)).toEqual([1, 2, 3]);
    const codes = new Set<string>();
    for (const part of INTERLUDE_ROUTES) {
      const table = INTERLUDE_ZONE_CODES[part.interlude];
      expect(Object.keys(table).sort()).toEqual(part.route.map((step) => step.zone).sort());
      expect(part.townCode).toBe(`P${part.interlude}_Town`);
      for (const code of Object.values(table).flat()) {
        expect(code).toMatch(new RegExp(`^P${part.interlude}_\\d+$`));
        codes.add(code);
      }
    }
    expect(codes.size).toBe(19);
  });

  it("cada paso cita fuentes que existen, y nunca solo el registro", () => {
    const known = new Set(INTERLUDE_SOURCES.map((source) => source.id));
    for (const { step } of steps) {
      expect(step.sourceIds.length, step.zone).toBeGreaterThan(0);
      for (const id of step.sourceIds) expect(known.has(id), `${step.zone}: ${id}`).toBe(true);
      expect(step.sourceIds.some((id) => id !== "registro-luis"), step.zone).toBe(true);
    }
    for (const source of INTERLUDE_SOURCES) if (source.id !== "registro-luis") expect(source.url).toMatch(/^https:\/\//);
  });

  it("cada paso clave dice qué da y cómo se nota, y los demás no prometen nada", () => {
    for (const { step } of steps) {
      if (step.priority === "clave") {
        expect(step.reward, step.zone).toBeTruthy();
        expect(step.proof, step.zone).toBeTruthy();
      } else {
        expect(step.reward, step.zone).toBeUndefined();
      }
    }
  });

  it("por dentro son los actos 5, 6 y 7, y el jugador ve «Interludio N»", () => {
    expect(LAST_STORY_ACT).toBe(4);
    expect(LAST_ACT).toBe(7);
    expect(actOfCode("P1_5")).toBe(5);
    expect(actOfCode("P2_Town")).toBe(6);
    expect(actOfCode("P3_7")).toBe(7);
    expect(actOfCode("P4_1")).toBeNull();
    expect(actOfCode("G_Endgame_Town")).toBeNull();
    expect([4, 5, 6, 7].map(stageName)).toEqual(["Acto 4", "Interludio 1", "Interludio 2", "Interludio 3"]);
    expect(interludeOf(4)).toBeNull();
    expect(routeOf(5).map((step) => step.zone)).toEqual(INTERLUDE_ROUTES[0]!.route.map((step) => step.zone));
    for (const part of INTERLUDE_ROUTES) {
      part.route.forEach((step, index) => {
        expect(codesOfStep(4 + part.interlude, index), step.zone).toEqual(INTERLUDE_ZONE_CODES[part.interlude][step.zone]);
      });
    }
  });
});

describe("ventanita: los interludios en marcha", () => {
  const ACT_FOUR = ["G4_town", "G4_2_1", "G4_2_2", "G4_1_1", "G4_5_1", "G4_3_1", "G4_7", "G4_8a", "G4_10", "G4_11_1b", "G4_11_2"];
  const zoneOf = (run: Run) => viewOf(run, "completa").zone;
  const lastOfFour = routeOf(4).length - 1;

  it("al entrar en una zona P enseña su paso, con «n de total» del interludio", () => {
    const holten = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2", "P1_3", "P1_4"]);
    expect(viewOf(holten, "completa")).toMatchObject({ act: 5, zone: "Holten", number: 4, total: 6, outside: false });
    expect(viewOf(holten, "completa").next).toEqual({ zone: "Fuerte de los lobos", reward: "2 puntos de pasiva" });
    expect(viewOf(play(["P2_5"], holten), "completa")).toMatchObject({ act: 6, zone: "Las puertas de Galai", number: 5, total: 7 });
    expect(viewOf(play(["P3_7"], holten), "completa")).toMatchObject({ act: 7, zone: "La cámara Cuachic", number: 7, total: 7, next: null });
  });

  it("el jefe opcional de un paso se marca a mano, con la casilla o con Fin (Holten, 28-11-2026)", () => {
    // Luis mató a Sigbert y a Godwin y no había dónde marcarlo: era una línea con un circulito.
    const holten = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2", "P1_3", "P1_4"]);
    expect(viewOf(holten, "completa")).toMatchObject({
      zone: "Holten",
      skip: "Sigbert, del Juramento manchado, y Godwin, del Credo destrozado",
      skipDone: false,
      boss: null,
      reward: null,
      ready: null,
    });
    const marked = onToggleSkip(holten);
    expect(marked.skips).toEqual(["5:3"]);
    // Sin nada más que comprobar en la zona, con el opcional hecho la zona está hecha.
    expect(viewOf(marked, "completa")).toMatchObject({ skipDone: true, ready: true });
    expect(viewOf(onToggleSkip(marked), "completa")).toMatchObject({ skipDone: false, ready: null });
    // La tecla Fin hace lo mismo: en Holten no hay recompensa ni jefe que marcar.
    expect(onMarkStep(holten).skips).toEqual(["5:3"]);
    expect(onMarkStep(onMarkStep(holten)).skips).toEqual([]);
    // Lo marcado no se pierde al guardar y volver a leer la partida.
    expect(sanitizeRun(JSON.parse(JSON.stringify(marked))).skips).toEqual(["5:3"]);
  });

  it("un paso sin opcional no deja marcar ninguno, y Fin sigue marcando lo de siempre", () => {
    const serle = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2"]);
    expect(onToggleSkip(serle)).toBe(serle);
    expect(onMarkStep(serle).skips ?? []).toEqual([]);
  });

  it("los pueblos de los interludios no mueven la guía", () => {
    const end = play(ACT_FOUR);
    // Llegar a El refugio deja a la vista el final del acto 4, con el interludio como «Luego».
    const refuge = play(["P1_Town"], end);
    expect(refuge.progress).toEqual({ act: 4, index: lastOfFour, outside: false });
    expect(viewOf(refuge, "completa").next?.zone).toBe("Tierras de cultivo calcinadas");
    const serle = play(["P1_1", "P1_2"], refuge);
    expect(zoneOf(play(["P1_Town"], serle))).toBe("Las piedras de Serle");
    // Orden real: de un pueblo al siguiente, sin pasar por Marca del rey.
    expect(zoneOf(play(["P1_Town", "P2_Town"], serle))).toBe("Las piedras de Serle");
    expect(zoneOf(play(["P1_Town", "P2_Town", "P2_1"], serle))).toBe("El cruce de Khari");
    // Volver al pueblo de un interludio anterior tampoco.
    expect(zoneOf(play(["P2_Town", "P2_1", "P2_2", "P1_Town"], serle))).toBe("Estanques de Khatal");
    // Y un pueblo no cuenta como estar fuera de la guía.
    expect(viewOf(play(["P3_Town"], serle), "completa").outside).toBe(false);
  });

  it("al llegar al pueblo del interludio siguiente con el anterior en su último paso, la guía pasa al nuevo", () => {
    // Caso real (30-11-2026): con Finca de Holten hecha y ya en El bazar de
    // Khari, la ventanita seguía en «Interludio 1 · paso 6 de 6».
    const holtenEnd = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2", "P1_3", "P1_4", "P1_5", "P1_6"]);
    expect(zoneOf(holtenEnd)).toBe("Finca de Holten");
    // Su propio pueblo no la mueve: ahí aún se habla con El Encapuchado.
    expect(zoneOf(play(["P1_Town"], holtenEnd))).toBe("Finca de Holten");
    const bazaar = play(["P1_Town", "P2_Town"], holtenEnd);
    expect(bazaar.progress).toEqual({ act: 6, index: 0, outside: false });
    expect(zoneOf(bazaar)).toBe("El cruce de Khari");
    // Volver al pueblo anterior no la devuelve.
    expect(zoneOf(play(["P1_Town"], bazaar))).toBe("El cruce de Khari");
    // A mitad de un interludio, el pueblo del siguiente sigue sin moverla.
    const serle = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2"]);
    expect(zoneOf(play(["P2_Town"], serle))).toBe("Las piedras de Serle");
  });

  it("volver a Marca del rey desde un interludio no devuelve al acto 4", () => {
    const galai = play([...ACT_FOUR, "P1_Town", "P1_1", "P2_Town", "P2_5"]);
    expect(zoneOf(play(["G4_town"], galai))).toBe("Las puertas de Galai");
    expect(play(["G4_town"], galai).progress.act).toBe(6);
    // Una zona del acto 4 que no es el pueblo sí enseña su paso, y al volver sigue el interludio.
    expect(zoneOf(play(["G4_town", "G4_4_1"], galai))).toBe("El ojo de Hinekora");
    expect(zoneOf(play(["G4_town", "G4_4_1", "P2_Town", "P2_6"], galai))).toBe("Qimah");
  });

  it("con el registro cortado, el pueblo de un interludio coloca la guía en su primer paso", () => {
    expect(play(["P2_Town"]).progress).toEqual({ act: 6, index: 0, outside: false });
    // Pero no si la guía ya iba por algún sitio: de vuelta de la Prueba de Caos (acto 3), en el pueblo
    // sigue donde iba en el interludio, no en su primer paso por serlo ni en la Prueba.
    const trial = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2", "G3_10"]);
    // La cabecera dice la zona de verdad (13-12-2026): el paso «Prueba de Caos» junta el templo y la prueba.
    expect(zoneOf(trial)).toBe("La Prueba de Caos");
    expect(play(["P1_Town"], trial).progress).toEqual({ act: 5, index: 1, outside: false });
  });

  it("Re Pág y Av Pág siguen de largo del acto 4 al interludio 1 y hasta el final del 3", () => {
    const lastFour = { act: 4, index: lastOfFour, outside: false };
    expect(moveStep(lastFour, 1)).toEqual({ act: 5, index: 0, outside: false });
    expect(moveStep({ act: 5, index: 0, outside: false }, -1)).toEqual(lastFour);
    expect(moveStep({ act: 5, index: routeOf(5).length - 1, outside: false }, 1)).toEqual({ act: 6, index: 0, outside: false });
    const veryLast = { act: 7, index: routeOf(7).length - 1, outside: false };
    expect(moveStep(veryLast, 1)).toEqual(veryLast);
    // La ruta rápida no se salta nada de los interludios: lo opcional da algo para siempre.
    for (const act of [5, 6, 7]) expect(routeOf(act).filter(skippedInFastRoute)).toEqual([]);
  });

  it("el cruce de Khari sale en dos pasos: primero la vida, luego Akthi y Anundr", () => {
    const khari = play([...ACT_FOUR, "P1_Town", "P1_1", "P2_Town", "P2_1"]);
    expect(zoneOf(khari)).toBe("El cruce de Khari");
    const life = onReward(khari, rewardKindOf("Vida máxima aumentada un 5%.")!);
    expect(life.checked).toContain("6:0");
    expect(viewOf(life, "completa")).toMatchObject({ ready: true, next: { zone: "El cruce de Khari (Akthi y Anundr)" } });
    const back = play(["P2_Town", "P2_1"], life);
    expect(zoneOf(back)).toBe("El cruce de Khari (Akthi y Anundr)");
    // Los puntos los da Risu en el pueblo.
    const risu = onReward(play(["P2_Town"], back), "puntos");
    expect(risu.checked).toContain("6:1");
    expect(viewOf(risu, "completa").next?.zone).toBe("Estanques de Khatal");
  });

  it("las siete recompensas se marcan solas, cada una donde cae su mensaje", () => {
    const points = rewardKindOf("2 puntos de habilidad pasiva de set de armas.")!;
    expect(points).toBe("puntos");
    // La segunda línea del juego no cuenta.
    expect(rewardKindOf("2 puntos de habilidades pasivas.")).toBeNull();
    expect(rewardKindOf("Vida máxima aumentada un 5%.")).toBe("vida");
    expect(rewardKindOf("+20 a la vida máxima.")).toBe("vida");
    let run = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_4", "P1_5"]);
    run = onReward(run, points); // Oswin, en el propio fuerte
    run = onReward(play(["P1_Town", "P2_Town", "P2_1"], run), "vida");
    run = onReward(play(["P2_Town"], run), points); // Risu
    run = onReward(play(["P2_6"], run), rewardKindOf("+5% a todas las resistencias [ElementalDamage|elementales].")!);
    run = onReward(play(["P2_Town", "P3_Town", "P3_2"], run), rewardKindOf("+40 al [Spirit|espíritu].")!);
    run = onReward(play(["P3_3", "P3_4", "P3_Town"], run), points); // Hilda
    expect(run.checked).toEqual(["5:4", "6:0", "6:1", "6:5", "7:1", "7:3"]);
    // El final lo da El Encapuchado en Marca del rey, que es del acto 4.
    const ending = onReward(play(["P3_7", "G4_town"], run), points);
    expect(ending.checked.at(-1)).toBe("7:6");
    expect(zoneOf(ending)).toBe("La cámara Cuachic");
    // Cambiar de pilar más tarde no marca nada más.
    expect(onReward(play(["P2_6"], ending), "otra").checked).toEqual(ending.checked);
    for (const act of [5, 6, 7]) {
      for (const row of rewardRows(ending, act)) expect(row.state, row.zone).toBe("cogida");
      for (const step of routeOf(act)) if (step.reward) expect(REWARD_RULES[act]?.[step.zone], step.zone).toBeDefined();
    }
  });

  it("en Marca del rey, sin haber pisado La cámara Cuachic, los puntos son del acto 4", () => {
    const town = play(["G4_town", "G4_2_1", "G4_2_2", "G4_town"]);
    expect(onReward(town, "puntos").checked).toEqual(["4:3"]);
    // Y con la cámara pisada pero su premio ya cogido, vuelven a ser del acto 4.
    const after = onReward(play([...ACT_FOUR, "P1_Town", "P3_7", "G4_town"]), "puntos");
    expect(after.checked).toEqual(["7:6"]);
    expect(onReward(after, "puntos").checked).toEqual(["7:6", "4:3"]);
  });

  it("cinco jefes de la historia se marcan a mano con Fin, y La cámara Cuachic pide jefe y premio", () => {
    const zones = [5, 6, 7].flatMap((act) => Object.keys(SILENT_BOSSES[act] ?? {}));
    expect(zones).toHaveLength(5);
    const farm = play([...ACT_FOUR, "P1_Town", "P1_1"]);
    expect(viewOf(farm, "completa").boss).toEqual({ name: "Isolde y Heldra", dead: false, auto: false, label: "Jefe" });
    expect(viewOf(onMarkStep(farm), "completa")).toMatchObject({ boss: { dead: true }, ready: true });
    const serle = play(["P1_2"], farm);
    // Fuerte de los lobos y Aldea de Kriar no tienen casilla de jefe: avisa la recompensa.
    expect(bossOf(5, "Fuerte de los lobos")).toBeNull();
    expect(bossOf(7, "Aldea de Kriar")).toBeNull();
    const chamber = play(["P3_7"], serle);
    // Zelina y Zolin se marcan solos al rendirse Zolin (1-12-2026); el premio llega después, en Marca del rey.
    expect(viewOf(chamber, "completa")).toMatchObject({ ready: false, reward: { auto: true, checked: false }, boss: { auto: true } });
    const surrender = "2026/09/16 10:35:00 1 3ef23348 [INFO Client 20012] Zolin, Sacerdote de sangre: <<set:F>><<set:S>><<set:FS>>¡Suficiente, nos rendimos!";
    const killed = onLog({ ...EMPTY_ROSTER, current: "Yo", run: chamber }, parseLine(surrender)!).run;
    expect(killed.bosses).toContain("7:6");
    expect(viewOf(killed, "completa").ready).toBe(false);
    expect(viewOf(onReward(play(["G4_town"], killed), "puntos"), "completa").ready).toBe(true);
  });

  // Líneas del Client.txt de Luis (26-11-2026), sin datos de la cuenta.
  const speech = (who: string, text: string) => `2026/11/26 13:42:00 11189625 3ef23348 [INFO Client 20012] ${who}: <<set:F>><<set:S>><<set:FS>>${text}`;
  const SIORA = "Siora, la Cuchilla de las nieblas";

  it("Siora se marca sola con su última frase, o con la de Una; sus gritos de combate no", () => {
    const serle = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_2"]);
    expect(viewOf(serle, "completa").boss).toEqual({ name: SIORA, dead: false, auto: true, label: "Jefe" });
    const hear = (run: Run, line: string) => onLog({ ...EMPTY_ROSTER, current: "Yo", run }, parseLine(line)!).run;

    expect(parseLine(speech(SIORA, "La niebla permanece..."))).toEqual({ kind: "boss", act: 5, zone: "Las piedras de Serle" });
    expect(parseLine(speech("Una", "¡Los espíritus feéricos! ¿Qué están haciendo?"))).toEqual({ kind: "boss", act: 5, zone: "Las piedras de Serle" });
    expect(viewOf(hear(serle, speech(SIORA, "La niebla permanece...")), "completa")).toMatchObject({ boss: { dead: true }, ready: true });

    // Lo que grita peleando, y lo que dice cuando gana ella, no marca nada.
    for (const shout of ["¡Ruina!", "La oscuridad desciende... y con ella, ¡tu final!", "La niebla te envuelve...", "¡Esto no cambia nada!"]) {
      expect(parseLine(speech(SIORA, shout)), shout).toBeNull();
    }
    // Un jefe de los mapas repite su frase: como no la dice Siora, no cuenta.
    expect(parseLine(speech("Thariel, el Espectro de la umbra", "La niebla permanece..."))).toBeNull();
    // Con el juego en otro idioma la frase no sale: Fin la marca igual.
    expect(viewOf(onMarkStep(serle), "completa")).toMatchObject({ boss: { dead: true }, ready: true });
  });

  // Líneas del Client.txt de Luis (1-12-2026): lo último que se oye en cada victoria.
  it("Elzarah, Azmadi y los dos sacerdotes se marcan solos con su última frase", () => {
    const hear = (run: Run, line: string) => onLog({ ...EMPTY_ROSTER, current: "Yo", run }, parseLine(line)!).run;
    const ELZARAH = "Elzarah, el Señor de las cobras";
    const AZMADI = "Azmadi, el Príncipe faridun";
    const base = play([...ACT_FOUR, "P1_Town", "P1_1", "P2_Town"]);

    const sanctuary = play(["P2_3"], base);
    expect(viewOf(sanctuary, "completa").boss).toEqual({ name: ELZARAH, dead: false, auto: true, label: "Jefe" });
    expect(viewOf(hear(sanctuary, speech(ELZARAH, "El Clan de la serpiente se alzará otra vez...")), "completa").boss?.dead).toBe(true);
    expect(viewOf(hear(sanctuary, speech("Jado", "¡Largo, serpiente inmunda!")), "completa").boss?.dead).toBe(true);
    for (const shout of ["¡Levántate!", "¡Colmillos y furia!", "¡Mira hacia arriba!", "¡Destrozado!"]) {
      expect(parseLine(speech(ELZARAH, shout)), shout).toBeNull();
    }
    expect(parseLine(speech("Jado", "¡Cuidado con las cobras!"))).toBeNull();
    // Un ritual de Las puertas de Galai revive a Elzarah y repite su frase: allí no marca nada.
    const gates = play(["P2_5"], base);
    expect(hear(gates, speech(ELZARAH, "El Clan de la serpiente se alzará otra vez...")).bosses).toEqual(gates.bosses);

    const reservoir = play(["P2_7"], base);
    expect(viewOf(reservoir, "completa").boss).toEqual({ name: AZMADI, dead: false, auto: true, label: "Jefe" });
    for (const last of ["Mi imperio... desmoronado...", "Un príncipe a quien se le niega su trono..."]) {
      expect(viewOf(hear(reservoir, speech(AZMADI, last)), "completa").boss?.dead, last).toBe(true);
    }
    // Lo que dice a mitad de la pelea, y lo que dice cuando gana él, no marca nada.
    for (const shout of ["No anticipamos esto...", "Así comienza mi legado.", "La primera víctima de mi imperio nuevo.", "¡Los faridun se alzarán!"]) {
      expect(parseLine(speech(AZMADI, shout)), shout).toBeNull();
    }

    const chamber = play(["P3_7"], base);
    expect(viewOf(chamber, "completa").boss).toMatchObject({ name: "Zelina y Zolin", dead: false, auto: true });
    expect(viewOf(hear(chamber, speech("Zolin, Sacerdote de sangre", "¡Suficiente, nos rendimos!")), "completa").boss?.dead).toBe(true);
    for (const shout of ["¡Te vengaré, hermana!", "¡Perro vil!", "¡El linaje de los vaal!"]) {
      expect(parseLine(speech("Zolin, Sacerdote de sangre", shout)), shout).toBeNull();
    }
    // Con el juego en otro idioma la frase no sale: Fin marca igual a los que no tienen premio.
    expect(viewOf(onMarkStep(sanctuary), "completa").boss?.dead).toBe(true);
    expect(viewOf(onMarkStep(reservoir), "completa").boss?.dead).toBe(true);
  });

  it("Isolde y Heldra no dicen nada al caer: ninguno de sus gritos marca la zona", () => {
    // Las últimas líneas de las victorias del registro de Luis: gritos de combate cualquiera.
    const lastLines: Array<[string, string]> = [
      ["Isolde, del velo blanco", "¡El hielo rasga la tierra!"],
      ["Isolde, del velo blanco", "¡Tus latidos se ralentizan!"],
      ["Isolde, del velo blanco", "¡Débil y rota!"],
      ["Heldra, de la pira negra", "¡Impeh oort kaal!"],
      ["Heldra, de la pira negra", "¡Ackhh-tack, pok ta!"],
    ];
    for (const [who, text] of lastLines) expect(parseLine(speech(who, text)), text).toBeNull();
    expect(bossOf(5, "Tierras de cultivo calcinadas")).toEqual({ name: "Isolde y Heldra", auto: false, label: "Jefe" });
  });

  it("Fuerte de los lobos es opcional pero sigue siendo clave", () => {
    const fort = routeOf(5).find((step) => step.zone === "Fuerte de los lobos")!;
    expect(fort).toMatchObject({ optional: true, priority: "clave", reward: "2 puntos de pasiva" });
    expect(skippedInFastRoute(fort)).toBe(false);
  });

  it("el aviso de resistencias sale una sola vez, al llegar al interludio 1", () => {
    const refuge = play([...ACT_FOUR, "P1_Town"]);
    expect(refuge.resistDrop).toEqual({ into: 5, zonesLeft: 3 });
    expect(viewOf(refuge, "completa").resistances).toBe(
      "Interludios: la penalización de resistencias es ya de −40 % a −50 %. Mira tu hoja: apunta a un 30 % en fuego, hielo y rayo.",
    );
    // Entrar en la primera zona no lo vuelve a sacar: solo le quita una vida.
    expect(play(["P1_1"], refuge).resistDrop).toEqual({ into: 5, zonesLeft: 2 });
    const done = play(["P1_1", "P1_2", "P1_3", "P1_4", "P1_6", "P1_Town"], refuge);
    expect(done.resistDrop).toBeNull();
    expect(play(["P2_Town"], done).resistDrop).toBeNull();
    expect(play(["P2_Town", "P2_1", "P2_7", "P3_Town", "P3_1"], done).resistDrop).toBeNull();
    expect(resistanceNotice({ into: 6, zonesLeft: 3 })).toBeNull();
    expect(resistanceNotice({ into: 7, zonesLeft: 3 })).toBeNull();
  });

  it("«te dejaste…» sale al llegar a cada interludio, una vez, con lo del tramo anterior", () => {
    const heard = onReward(play(["G1_1", "G1_2"]), "hielo");
    const refuge = play([...ACT_FOUR, "P1_Town"], heard);
    expect(refuge.leftBehind?.act).toBe(4);
    // Acaba el interludio 1 sin entrar en el fuerte.
    const two = play(["P1_1", "P1_2", "P1_3", "P1_4", "P1_6", "P1_Town", "P2_Town"], refuge);
    expect(two.leftBehind).toEqual({ act: 5, items: [{ zone: "Fuerte de los lobos", reward: "2 puntos de pasiva" }], zonesLeft: 3 });
    // Volver al pueblo 2 más tarde no lo repite.
    expect(play(["P2_1", "P2_2", "P2_3", "P2_Town"], two).leftBehind).toBeNull();
    // Del 2 al 3: pisó el cruce y Qimah sin que el juego dijera nada, y no fue a por Akthi.
    const three = play(["P2_1", "P2_2", "P2_3", "P2_5", "P2_6", "P2_7", "P2_Town", "P3_Town"], two);
    expect(three.leftBehind?.act).toBe(6);
    expect(three.leftBehind?.items.map((item) => item.zone)).toEqual(["El cruce de Khari", "El cruce de Khari (Akthi y Anundr)", "Qimah"]);
    // Con todo cogido no hay aviso.
    const clean = onReward(play(["P1_5"], refuge), "puntos");
    expect(play(["P1_6", "P1_Town", "P2_Town"], clean).leftBehind).toBeNull();
  });

  it("las recompensas: la lista del interludio donde estás y, debajo, lo que falta de antes", () => {
    const heard = onReward(play(["G1_1", "G1_2"]), "hielo");
    const khari = play([...ACT_FOUR, "P1_Town", "P1_1", "P1_6", "P2_Town", "P2_1"], heard);
    const view = viewOf(khari, "completa");
    expect(view.act).toBe(6);
    expect(view.rewards.map((row) => [row.zone, row.state, row.optional])).toEqual([
      ["El cruce de Khari", "falta", false],
      ["El cruce de Khari (Akthi y Anundr)", "falta", true],
      ["Qimah", "pendiente", false],
    ]);
    expect(view.missedBefore.filter((item) => item.act === 5)).toEqual([
      { act: 5, zone: "Fuerte de los lobos", reward: "2 puntos de pasiva" },
    ]);
    expect(view.missedBefore.some((item) => item.act === 4)).toBe(true);
    expect(view.unseenActs).toEqual([2, 3]);
    expect(unseenSentence([2, 3])).toBe("De los actos 2 y 3 no vi nada en el registro: no sé qué te falta de ahí.");
    expect(unseenSentence([5])).toBe("Del interludio 1 no vi nada en el registro: no sé qué te falta de ahí.");
    expect(unseenSentence([3, 4, 5, 6])).toBe(
      "De los actos 3 y 4 y de los interludios 1 y 2 no vi nada en el registro: no sé qué te falta de ahí.",
    );
  });

  it("una partida guardada en un interludio se recupera tal cual", () => {
    const galai = play([...ACT_FOUR, "P1_Town", "P1_1", "P2_Town", "P2_5"]);
    expect(sanitizeRun(JSON.parse(JSON.stringify(galai))).progress).toEqual({ act: 6, index: 4, outside: false });
    expect(sanitize({ act: 7, index: 6 })).toEqual({ act: 7, index: 6, outside: false });
    expect(sanitize({ act: 7, index: 7 })).toEqual(START);
  });
});

describe("ventanita: tabla de zonas", () => {
  it("cada paso de las guías de los actos 1-4 tiene sus códigos, y no sobra ninguno", () => {
    for (const guide of GUIDES) {
      const zones = (guide.route ?? []).map((step) => step.zone);
      expect(Object.keys(ZONE_CODES[guide.act] ?? {}).sort()).toEqual([...new Set(zones)].sort());
      for (const zone of zones) expect(ZONE_CODES[guide.act]![zone]!.length).toBeGreaterThan(0);
    }
  });

  it("los códigos de cada acto son de ese acto", () => {
    for (const [act, table] of Object.entries(ZONE_CODES)) {
      // Con los interludios de la 0.5 puestos, los actos 5 y 6 de la 1.0 no son campaña.
      if (Number(act) > LAST_STORY_ACT) continue;
      for (const code of Object.values(table).flat()) expect(actOfCode(code)).toBe(Number(act));
    }
  });

  it("cada paso clave dice en dos o tres palabras qué da", () => {
    for (const guide of GUIDES) {
      for (const step of guide.route ?? []) if (step.priority === "clave") expect(step.reward, step.zone).toBeTruthy();
    }
  });
});

describe("ventanita: qué paso enseñar", () => {
  const walk = (codes: string[], from: Progress = START) => codes.reduce(enterZone, from);

  it("volver al pueblo del acto 4 no devuelve la guía al primer paso", () => {
    const zoneOf = (progress: Progress) => routeOf(progress.act)[progress.index]!.zone;
    expect(zoneOf(walk(["G4_town"]))).toBe("Marca del rey");
    expect(zoneOf(walk(["G4_town", "G4_5_1", "G4_town"]))).toBe("Prisión abandonada y Confinamiento solitario");
    // Volver a una zona que no es pueblo sí enseña su paso, aunque quede atrás.
    expect(zoneOf(walk(["G4_town", "G4_5_1", "G4_town", "G4_1_1"]))).toBe("Isla del clan y Madrigueras volcánicas");
  });

  it("Ngakanu en paz es el paso de la aleta (Kaimana), no el jefe final", () => {
    const zoneOf = (progress: Progress) => routeOf(progress.act)[progress.index]!.zone;
    // Con la aleta del gran blanco vas a Ngakanu antes de que la historia te lleve.
    expect(zoneOf(walk(["G4_town", "G4_3_1", "G4_3_2", "G4_town", "G4_11_1a"]))).toBe("Isla Whakapanu");
    // También si ya ibas más adelante por otras islas.
    expect(zoneOf(walk(["G4_town", "G4_4_2", "G4_town", "G4_11_1a"]))).toBe("Isla Whakapanu");
    // Ngakanu atacada, tras La excavación, sí es el final.
    expect(zoneOf(walk(["G4_town", "G4_10", "G4_11_1b"]))).toBe("Ngakanu y El corazón de la tribu");
    expect(zoneOf(walk(["G4_town", "G4_10", "G4_11_1b", "G4_11_2"]))).toBe("Ngakanu y El corazón de la tribu");
  });

  it("sigue el acto 1 zona a zona y el pueblo no mueve la guía", () => {
    let progress = walk(["G1_1", "G1_town", "G1_2"]);
    expect(routeOf(1)[progress.index]!.zone).toBe("Sierraclara");
    progress = walk(["G1_town", "G1_3"], progress);
    expect(routeOf(1)[progress.index]!.zone).toBe("Lodazal");
    expect(routeOf(1)[walk(["G1_8"], progress).index]!.zone).toBe("Cementerio de los eternos");
  });

  it("cambia de acto al entrar en una zona de otro acto, aunque sea el pueblo", () => {
    expect(walk(["G1_15", "G2_town"])).toEqual({ act: 2, index: 0, outside: false });
  });

  it("una zona que sale en dos pasos elige el que aún no ha pasado", () => {
    const toBay = walk(["G4_town", "G4_2_2"]);
    expect(routeOf(4)[toBay.index]!.zone).toBe("Bahía de las anclas y El final del viaje");
    expect(routeOf(4)[walk(["G4_1_1", "G4_2_2"], toBay).index]!.zone).toBe("El final del viaje");
    expect(stepsForCode(4, "G4_3_1")).toEqual([5, 6]);
  });

  it("volver a una zona anterior enseña su paso (las islas del acto 4 van en cualquier orden)", () => {
    const prison = walk(["G4_town", "G4_5_1"]);
    expect(routeOf(4)[walk(["G4_1_1"], prison).index]!.zone).toBe("Isla del clan y Madrigueras volcánicas");
  });

  it("fuera de la campaña (mapas, guarida) avisa sin perder el paso", () => {
    const before = walk(["G4_10"]);
    expect(walk(["MapRiverhold"], before)).toEqual({ ...before, outside: true });
    expect(walk(["G4_town"], walk(["HideoutShoreline"], before)).outside).toBe(false);
  });

  it("Re Pág y Av Pág pasan de paso y de acto", () => {
    expect(moveStep(START, -1)).toEqual(START);
    const lastOfOne = { act: 1, index: routeOf(1).length - 1, outside: false };
    expect(moveStep(lastOfOne, 1)).toEqual({ act: 2, index: 0, outside: false });
    expect(moveStep({ act: 2, index: 0, outside: false }, -1)).toEqual(lastOfOne);
    // Tras el acto 4 siguen los interludios; el tope es el final del tercero.
    const veryLast = { act: LAST_ACT, index: routeOf(LAST_ACT).length - 1, outside: false };
    expect(moveStep(veryLast, 1)).toEqual(veryLast);
  });

  it("un estado guardado raro vuelve al principio", () => {
    expect(sanitize({ act: 2, index: 3 })).toEqual({ act: 2, index: 3, outside: false });
    expect(sanitize({ act: 9, index: 0 })).toEqual(START);
    expect(sanitize("basura")).toEqual(START);
  });
});

describe("ventanita: ruta rápida", () => {
  it("se salta solo lo opcional que no da nada para siempre", () => {
    const skipped = GUIDES.flatMap((guide) => (guide.route ?? []).filter(skippedInFastRoute).map((step) => step.zone));
    expect(skipped).toEqual(["Lodazal", "La cámara fundida", "Punta del botín"]);
  });

  it("Av Pág salta Lodazal en la rápida y no en la completa", () => {
    const clearfell = { act: 1, index: 1, outside: false };
    expect(routeOf(1)[moveStep(clearfell, 1, "rapida").index]!.zone).toBe("El bosque singular");
    expect(routeOf(1)[moveStep(clearfell, 1, "completa").index]!.zone).toBe("Lodazal");
    expect(positionIn(clearfell, "rapida")).toEqual({ number: 2, total: routeOf(1).length - 1 });
  });

  it("si entras igualmente en Lodazal, lo enseña y avisa de que esa ruta no lo hace", () => {
    const view = viewOf(play(["G1_1", "G1_2", "G1_3"]), "rapida");
    expect(view).toMatchObject({ zone: "Lodazal", offRoute: true });
    expect(view.next?.zone).toBe("El bosque singular");
  });

  it("dice qué jefe opcional tiene la zona y qué gemas fijas da", () => {
    const grelwood = viewOf(play(["G1_1", "G1_2", "G1_4"]), "completa");
    expect(grelwood.skip).toBe("el Horror de espinas");
    expect(grelwood.gems).toEqual(routeOf(1)[3]!.gems);
    const redVale = viewOf(play(["G1_1", "G1_2", "G1_4", "G1_5"]), "completa");
    expect(redVale).toMatchObject({ skip: null, gems: [] });
  });

  it("«Luego» se salta lo que ya pisaste y no deja nada pendiente", () => {
    // Fuiste a Lodazal y vuelves por Sierraclara (con el hielo cogido): lo siguiente es El bosque singular.
    const back = play(["G1_2"], onReward(play(["G1_1", "G1_2", "G1_3"]), "hielo"));
    expect(viewOf(play(["G1_2"], play(["G1_1", "G1_2", "G1_3"])), "completa")).toMatchObject({ zone: "Sierraclara", next: { zone: "El bosque singular" } });
    expect(viewOf(back, "completa").next?.zone).toBe("El bosque singular");
    // Lo que pisaste pero dejaste sin coger sigue saliendo: Villafrey sin el espíritu.
    const skipped = play(["G1_1", "G1_2", "G1_4", "G1_5", "G1_6", "G1_7", "G1_11", "G1_12", "G1_11"]);
    expect(viewOf(skipped, "completa")).toMatchObject({ zone: "Terrenos de caza", next: { zone: "Villafrey" } });
    // Con el rey de las nieblas vencido y el espíritu cogido, ya no.
    const done = play(["G1_11"], onReward(onBoss(play(["G1_1", "G1_11", "G1_12"]), 1, "Villafrey"), "espiritu"));
    expect(viewOf(done, "completa").next?.zone).toBe("Tierras de cultivo de Ogham");
    // En las islas del acto 4, lo siguiente es una que aún no has pisado.
    const islands = play(["G4_town", "G4_2_1", "G4_2_2", "G4_7", "G4_town", "G4_2_1"]);
    expect(viewOf(islands, "completa").next?.zone).toBe("Isla del clan y Madrigueras volcánicas");
  });

  it("«Luego» dice la zona siguiente y su recompensa para siempre, si la tiene", () => {
    expect(viewOf(play(["G1_1"]), "completa").next).toEqual({ zone: "Sierraclara", reward: "+10 % resistencia al hielo" });
    expect(viewOf(play(["G1_1", "G1_2"]), "completa").next).toEqual({ zone: "Lodazal", reward: null });
  });
});

describe("ventanita: quitar un aviso con su ✕", () => {
  // Acto 1 por el camino obligatorio, sin Villafrey: al llegar al acto 2 salen los dos avisos.
  const arrived = play(["G1_1", "G1_2", "G1_4", "G1_5", "G1_6", "G1_7", "G1_8", "G1_9", "G1_11", "G1_13_1", "G1_13_2", "G1_14", "G1_15", ["G2_1", 16]]);

  it("la ✕ de resistencias quita solo ese aviso, y no vuelve en la misma zona", () => {
    expect(viewOf(arrived, "completa").resistances).not.toBeNull();
    expect(viewOf(arrived, "completa").leftBehind).not.toBeNull();
    const closed = onDismissResistNotice(arrived);
    expect(viewOf(closed, "completa").resistances).toBeNull();
    expect(viewOf(closed, "completa").leftBehind).not.toBeNull();
    // Entrar en otra zona del mismo acto no lo resucita.
    expect(viewOf(play([["G2_2", 17]], closed), "completa").resistances).toBeNull();
  });

  it("la ✕ de «te dejaste» quita solo ese aviso", () => {
    const closed = onDismissLeftBehind(arrived);
    expect(viewOf(closed, "completa").leftBehind).toBeNull();
    expect(viewOf(closed, "completa").resistances).not.toBeNull();
  });

  it("sin aviso que quitar no cambia nada", () => {
    const calm = play(["G1_1"]);
    expect(onDismissResistNotice(calm)).toBe(calm);
    expect(onDismissLeftBehind(calm)).toBe(calm);
  });
});

describe("ventanita: trozos de mapa del acto 4", () => {
  it("Ngakanu atacada avisa de su fosa abisal fija; la versión en paz y las demás zonas, no", () => {
    // Lo vio Luis jugando (25-11-2026): la fosa está siempre y la ventanita no lo decía.
    const attacked = viewOf(play([["G4_town", 53], ["G4_10", 52], ["G4_11_1b", 53]]), "completa");
    expect(attacked.zone).toBe("Ngakanu");
    expect(attacked.notes).toHaveLength(1);
    expect(attacked.notes[0]).toContain("Profundidades abisales");
    expect(viewOf(play([["G4_town", 53], ["G4_3_1", 51], ["G4_3_2", 51], ["G4_town", 53], ["G4_11_1a", 53]]), "completa").notes).toEqual([]);
    expect(viewOf(play(["G1_1"]), "completa").notes).toEqual([]);
    // Los rituales de los interludios vuelven a sacar al jefe anterior (registro de Luis, 1-12-2026).
    const gates = viewOf(play(["P2_Town", "P2_5"]), "completa");
    expect(gates.zone).toBe("Las puertas de Galai");
    expect(gates.notes).toEqual(["Rituales, opcionales: en sus altares puede salir Elzarah además de lo de la zona."]);
    // Cada nota está en un paso que existe, y es corta: se lee de un vistazo.
    for (const [act, table] of Object.entries(ZONE_NOTES)) {
      for (const [zone, notes] of Object.entries(table)) {
        expect(routeOf(Number(act)).some((step) => step.zone === zone), zone).toBe(true);
        for (const note of notes) expect(note.length, note).toBeLessThanOrEqual(110);
      }
    }
  });

  it("cada trozo de mapa está en un paso que existe en la guía", () => {
    const zones = new Set(GUIDES.find((guide) => guide.act === 4)!.route!.map((step) => step.zone));
    expect(Object.keys(PICKUPS[4]!)).toHaveLength(4);
    for (const zone of Object.keys(PICKUPS[4]!)) expect(zones.has(zone)).toBe(true);
  });

  it("la casilla marca y desmarca el trozo del paso, y cuenta cuántos llevas", () => {
    const clan = play([["G4_1_1", 51]]);
    expect(viewOf(clan, "completa").pickup).toEqual({ text: "Trozo de mapa (2 de 4)", got: false, count: "0 de 4" });
    const marked = onTogglePickup(clan);
    expect(viewOf(marked, "completa").pickup).toEqual({ text: "Trozo de mapa (2 de 4)", got: true, count: "1 de 4" });
    expect(viewOf(onTogglePickup(marked), "completa").pickup?.got).toBe(false);
  });

  it("un paso sin nada que recoger no tiene casilla ni cambia al pulsar", () => {
    const riverbank = play(["G1_1"]);
    expect(viewOf(riverbank, "completa").pickup).toBeNull();
    expect(onTogglePickup(riverbank)).toBe(riverbank);
  });

  it("con el trozo sin coger no dice «puedes seguir»", () => {
    const shrike = play([["G4_7", 52]]);
    expect(viewOf(shrike, "completa").ready).toBe(false);
    // En esta isla hay además un jefe del que el juego no avisa: no se pide (13-12-2026).
    expect(viewOf(onTogglePickup(shrike), "completa").ready).toBe(true);
    expect(viewOf(onToggleBoss(shrike), "completa").ready).toBe(false);
    expect(viewOf(onToggleBoss(onTogglePickup(shrike)), "completa").ready).toBe(true);
  });

  /** Llega al paso de Punta del botín con Av Pág, sin pisar la isla. */
  const atPlunder = (run: Run) => {
    const index = routeOf(4).findIndex((step) => step.zone === "Punta del botín");
    return { ...run, progress: { act: 4, index, outside: false } };
  };

  it("Punta del botín avisa de los trozos que faltan, y calla con los cuatro", () => {
    let run = onTogglePickup(play([["G4_1_1", 51]]));
    expect(viewOf(atPlunder(run), "completa").needs).toBe("Esta isla solo se abre con los 4 trozos de mapa: llevas 1 marcado.");
    for (const code of ["G4_2_1", "G4_3_1", "G4_7"]) run = onTogglePickup(play([[code, 51]], run));
    expect(viewOf(atPlunder(run), "completa").needs).toBeNull();
  });

  it("entrar en Punta del botín da por cogidos los cuatro trozos: sin ellos no se abre", () => {
    // Caso real (25-11-2026): un trozo marcado a mano, la isla ya hecha, y seguía diciendo «llevas 1 marcado».
    const oneMarked = onTogglePickup(play([["G4_1_1", 51]]));
    const inside = play([["G4_13", 53]], oneMarked);
    expect(viewOf(inside, "completa")).toMatchObject({ zone: "Punta del botín", needs: null });
    expect(pickupCount(inside, 4, "mapa")).toEqual({ got: 4, of: 4 });
    // Los trozos quedan cogidos también en sus islas, y otra zona no los toca.
    expect(viewOf(play([["G4_7", 52]], inside), "completa").pickup).toMatchObject({ got: true, count: "4 de 4" });
    expect(play([["G4_10", 52]], oneMarked).pickups).toEqual(oneMarked.pickups);
  });

  it("Punta del botín se marca sola con la última frase de Farrow, y entonces dice adónde vas", () => {
    const farrow = "No tengo dudas de que podremos usar esto. Lo llevaré a Marca del rey.";
    expect(parseLine(`2026/11/25 19:35:03 1 2caa22f9 [INFO Client 1] Farrow: <<set:F>><<set:S>><<set:FS>>${farrow}`)).toEqual({
      kind: "boss",
      act: 4,
      zone: "Punta del botín",
    });
    // No es un jefe: su línea dice «Objetivo».
    // Como en la partida real: la isla se hizo después de vencer a Benedictus en La excavación.
    const dig = onBoss(play([["G4_town", 53], ["G4_8b", 52], ["G4_10", 52]]), 4, "La excavación");
    const island = play([["G4_town", 53], ["G4_13", 53]], dig);
    expect(viewOf(island, "completa")).toMatchObject({
      boss: { name: "el tesoro enterrado (Farrow)", label: "Objetivo", dead: false, auto: true },
      ready: false,
    });
    // Lo que dice antes (al detonar) no la marca; fuera de la isla, tampoco.
    expect(bossSignOf("Farrow", "Así que todo esto... ¿explota?")).toBeNull();
    expect(onBoss(play([["G4_town", 53]], island), 4, "Punta del botín").bosses).toEqual(dig.bosses);
    // De vuelta en el pueblo con la isla hecha: zona hecha y lo siguiente, no otra vez la isla.
    const done = play([["G4_town", 53]], onBoss(island, 4, "Punta del botín"));
    expect(viewOf(done, "completa")).toMatchObject({
      zone: "Punta del botín",
      boss: { dead: true },
      ready: true,
      needs: null,
      next: { zone: "Ngakanu y El corazón de la tribu" },
    });
    // Con Fin también: por si el registro no lo dijo.
    expect(viewOf(onMarkStep(island), "completa")).toMatchObject({ boss: { dead: true }, ready: true });
  });

  it("los trozos marcados se guardan y una partida vieja sin ellos no se rompe", () => {
    const marked = onTogglePickup(play([["G4_1_1", 51]]));
    expect(sanitizeRun(JSON.parse(JSON.stringify(marked))).pickups).toEqual(marked.pickups);
    const { pickups: _old, ...older } = marked;
    expect(sanitizeRun(older).pickups).toEqual([]);
  });
});

describe("ventanita: recompensas y lo que te dejas", () => {
  it("Fin marca y desmarca la recompensa del paso, solo si la tiene", () => {
    const clearfell = play(["G1_1", "G1_2"]);
    expect(viewOf(clearfell, "completa").reward).toEqual({ text: "+10 % resistencia al hielo", checked: false, auto: true, partial: null });
    const marked = onToggleReward(clearfell);
    expect(viewOf(marked, "completa").reward?.checked).toBe(true);
    expect(viewOf(onToggleReward(marked), "completa").reward?.checked).toBe(false);
    const riverbank = play(["G1_1"]);
    expect(onToggleReward(riverbank)).toBe(riverbank);
  });

  // Acto 1 entero por el camino obligatorio, sin Villafrey (opcional, +30 de espíritu).
  const ACT_ONE_STORY = ["G1_1", "G1_2", "G1_4", "G1_5", "G1_6", "G1_7", "G1_8", "G1_9", "G1_11", "G1_13_1", "G1_13_2", "G1_14", "G1_15"];

  it("al pasar al acto 2 avisa de la zona clave que no pisaste", () => {
    const run = play([...ACT_ONE_STORY, "G2_town"]);
    expect(run.leftBehind).toEqual({
      act: 1,
      items: [{ zone: "Villafrey", reward: "+30 de espíritu" }],
      zonesLeft: 3,
    });
    expect(viewOf(run, "completa").leftBehind?.items).toHaveLength(1);
  });

  it("no avisa si la pisaste o la marcaste como cogida", () => {
    expect(play([...ACT_ONE_STORY.slice(0, 9), "G1_12", ...ACT_ONE_STORY.slice(9), "G2_town"]).leftBehind).toBeNull();
    const atFreythornStep = onMove(play(ACT_ONE_STORY.slice(0, 9)), 1, "completa");
    expect(routeOf(1)[atFreythornStep.progress.index]!.zone).toBe("Villafrey");
    const marked = onToggleReward(atFreythornStep);
    expect(missedRewards(marked, 1).map((item) => item.zone)).not.toContain("Villafrey");
    expect(missedRewards(atFreythornStep, 1).map((item) => item.zone)).toContain("Villafrey");
  });

  it("el aviso se va solo tras tres zonas, o con el resumen", () => {
    const warned = play([...ACT_ONE_STORY, "G2_town"]);
    expect(onDismissNotice(warned).leftBehind).toBeNull();
    expect(play(["G2_1", "G2_town"], warned).leftBehind?.zonesLeft).toBe(1);
    expect(play(["G2_1", "G2_town", "G2_10_1"], warned).leftBehind).toBeNull();
  });

  it("al salir del acto 4 a los interludios mira lo que quedó del acto 4", () => {
    const actFour = play(["G4_town", "G4_2_1", "G4_2_2", "G4_1_1", "G4_5_1", "G4_3_1", "G4_7", "G4_8a", "G4_10", "G4_11_2"]);
    const interlude = play(["P1_1"], actFour);
    const zones = interlude.leftBehind?.items.map((item) => item.zone);
    expect(zones).toEqual(["El ojo de Hinekora", "Salones de los muertos", "La prueba de los ancestros"]);
  });

  it("al pasar de acto avisa de cuánto bajan las resistencias, con la cifra de la guía", () => {
    const actTwo = play([...ACT_ONE_STORY, "G2_town"]);
    expect(actTwo.resistDrop).toEqual({ into: 2, zonesLeft: 3 });
    expect(viewOf(actTwo, "completa").resistances).toBe(
      "Acto 2: la penalización de resistencias es ya de −10 %. Mira tu hoja: apunta a un 30 % en fuego, hielo y rayo.",
    );
    // Las cifras son las tarjetas de «Resistencias» de la guía del acto 1, no otras.
    const cards = GUIDES[0]!.blocks.find((block) => block.id === "resistencias")!.cards!;
    expect(resistanceNotice({ into: 3, zonesLeft: 3 })).toContain(cards.find((card) => card.title === "Acto 3")!.text);
    expect(resistanceNotice({ into: 4, zonesLeft: 3 })).toContain("−30 %");
    expect(resistanceNotice({ into: 5, zonesLeft: 3 })).toBe(
      "Interludios: la penalización de resistencias es ya de −40 % a −50 %. Mira tu hoja: apunta a un 30 % en fuego, hielo y rayo.",
    );
    // En el acto 1 no se pierde nada: no hay aviso.
    expect(play(["G1_1", "G1_2"]).resistDrop ?? null).toBeNull();
    expect(viewOf(play(["G1_1", "G1_2"]), "completa").resistances).toBeNull();
    expect(resistanceNotice({ into: 1, zonesLeft: 3 })).toBeNull();
  });

  it("el aviso de resistencias se va solo tras tres zonas, o con el resumen, y no se guarda", () => {
    const warned = play([...ACT_ONE_STORY, "G2_town"]);
    expect(play(["G2_1", "G2_town"], warned).resistDrop?.zonesLeft).toBe(1);
    expect(play(["G2_1", "G2_town", "G2_10_1"], warned).resistDrop).toBeNull();
    expect(onDismissNotice(warned).resistDrop).toBeNull();
    expect(sanitizeRun(JSON.parse(JSON.stringify(warned))).resistDrop).toBeNull();
    // Volver al pueblo del mismo acto no lo vuelve a sacar.
    const later = play(["G2_1", "G2_town", "G2_10_1", "G2_town"], warned);
    expect(later.resistDrop).toBeNull();
  });

  it("al salir del acto 4 a los interludios también avisa", () => {
    const actFour = play(["G4_town", "G4_2_1", "G4_2_2", "G4_1_1"]);
    expect(play(["P1_1"], actFour).resistDrop).toEqual({ into: 5, zonesLeft: 3 });
  });

  it("el resumen del acto distingue cogida, pisada, dejada y pendiente", () => {
    const run = onToggleReward(play(["G1_1", "G1_2"]));
    const rows = viewOf(play(["G1_11", "G1_13_1"], run), "completa").rewards;
    expect(rows.find((row) => row.zone === "Sierraclara")?.state).toBe("cogida");
    expect(rows.find((row) => row.zone === "Terrenos de caza")?.state).toBe("pisada");
    // Villafrey quedó atrás sin pisar; la Mansión aún está por llegar.
    expect(rows.find((row) => row.zone === "Villafrey")).toMatchObject({ state: "dejada", optional: true });
    expect(rows.find((row) => row.zone === "Mansión de Ogham")?.state).toBe("pendiente");
  });

  it("un personaje nuevo en la orilla del río empieza la partida de cero", () => {
    const old = onToggleReward(play([...ACT_ONE_STORY, ["G3_12", 40]]));
    const fresh = play(["G1_1"], old);
    expect(fresh).toMatchObject({ progress: START, visited: ["G1_1"], checked: [], charLevel: null });
  });
});

describe("ventanita: tu nivel contra el de la zona", () => {
  it("avisa a partir de 3 niveles por debajo, y mucho a partir de 6", () => {
    expect(levelState(10, 10)).toBe("ok");
    expect(levelState(10, 8)).toBe("ok");
    expect(levelState(10, 7)).toBe("bajo");
    expect(levelState(10, 4)).toBe("muy-bajo");
    expect(levelState(null, 4)).toBeNull();
    expect(levelState(10, null)).toBeNull();
    // Tan lejos, casi seguro es otro personaje: no se avisa.
    expect(levelState(49, 30)).toBeNull();
  });

  it("el nivel de la zona sale del registro; el de los pueblos no cuenta", () => {
    const run = onLevel(play([["G1_1", 1], ["G1_2", 3], ["G1_town", 15]]), 2);
    expect(viewOf(run, "completa")).toMatchObject({ areaLevel: 3, charLevel: 2, level: "ok" });
    expect(viewOf(onLevel(play([["G2_6", 26]], run), 20), "completa").level).toBe("muy-bajo");
  });
});

describe("ventanita: estado guardado", () => {
  it("si se cierra estando fuera de las guías, al volver sigue fuera", () => {
    // «Pasaje oscuro» (Abyss_Intro) es de la liga: no es de ningún acto.
    const away = play(["G4_town", "G4_5_1", "Abyss_Intro"]);
    expect(viewOf(away, "completa").outside).toBe(true);
    const reopened = sanitizeRun(JSON.parse(JSON.stringify(away)));
    expect(viewOf(reopened, "completa")).toMatchObject({ outside: true, zone: "Prisión abandonada y Confinamiento solitario" });
    // Y al entrar otra vez en una zona de la guía, vuelve a enseñarla.
    expect(viewOf(play(["G4_town"], reopened), "completa").outside).toBe(false);
  });

  it("una partida o unos ajustes raros no rompen nada", () => {
    expect(sanitizeRun(null)).toEqual(NEW_RUN);
    expect(sanitizeRun({ progress: { act: 1, index: 1 }, visited: ["G1_1", 3], checked: "x", charLevel: 900 })).toEqual({
      ...NEW_RUN,
      progress: { act: 1, index: 1, outside: false },
      visited: ["G1_1"],
    });
    expect(sanitizeSettings({ route: "rapida", size: "enorme", compact: "sí" })).toEqual({ ...DEFAULT_SETTINGS, route: "rapida" });
  });

  it("los textos son los de la guía, sin tocar", () => {
    expect(viewOf(play(["G1_1", "G1_2"]), "completa").text).toBe(routeOf(1)[1]!.text);
  });
});

describe("ventanita: solo con PoE2 delante", () => {
  it("reconoce los ejecutables de PoE2 de Steam y del cliente independiente", () => {
    expect(isGameExecutable(String.raw`C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\PathOfExileSteam.exe`)).toBe(true);
    expect(isGameExecutable("D:/Juegos/PathOfExile_x64Steam.exe")).toBe(true);
    expect(isGameExecutable("C:/GGG/Path of Exile 2/PathOfExile.exe")).toBe(true);
    expect(isGameExecutable("C:/Windows/notepad.exe")).toBe(false);
    expect(isGameExecutable("C:/Windows/notepad.exe", "Notepad.exe")).toBe(true);
    expect(isGameExecutable(null)).toBe(false);
  });

  const base: VisibilityInput = {
    userHidden: false,
    onlyWithGame: true,
    dragging: false,
    starting: false,
    foreground: "C:/Steam/PathOfExileSteam.exe",
    ownExecutable: "C:/ventanita/electron.exe",
  };

  it("se ve con el juego delante y se esconde al cambiar de ventana", () => {
    expect(shouldBeVisible(base)).toBe(true);
    expect(shouldBeVisible({ ...base, foreground: "C:/Program Files/Google/Chrome/chrome.exe" })).toBe(false);
    expect(shouldBeVisible({ ...base, foreground: null })).toBe(false);
  });

  it("sigue viéndose mientras se arrastra, al tocar el asa y en el arranque", () => {
    const away = { ...base, foreground: "C:/x/discord.exe" };
    expect(shouldBeVisible({ ...away, dragging: true })).toBe(true);
    expect(shouldBeVisible({ ...away, starting: true })).toBe(true);
    expect(shouldBeVisible({ ...base, foreground: "c:/VENTANITA/Electron.exe" })).toBe(true);
  });

  it("ocultarla desde la bandeja manda; sin el ajuste o sin poder saberlo, siempre visible", () => {
    expect(shouldBeVisible({ ...base, userHidden: true })).toBe(false);
    expect(shouldBeVisible({ ...base, onlyWithGame: false, foreground: "C:/x/chrome.exe" })).toBe(true);
    expect(shouldBeVisible({ ...base, foreground: undefined })).toBe(true);
  });

  it("minimizada viene apagada y se recuerda", () => {
    expect(DEFAULT_SETTINGS.minimized).toBe(false);
    expect(sanitizeSettings({ minimized: true }).minimized).toBe(true);
    expect(sanitizeSettings({ minimized: "sí" }).minimized).toBe(false);
    expect(sanitizeSettings({}).minimized).toBe(false);
  });

  it("el ajuste viene activado y se puede quitar", () => {
    expect(DEFAULT_SETTINGS.onlyWithGame).toBe(true);
    expect(sanitizeSettings({ onlyWithGame: false }).onlyWithGame).toBe(false);
    expect(sanitizeSettings({}).onlyWithGame).toBe(true);
    // Buscar versiones nuevas (solo la instalada): puesto de serie, y se puede quitar.
    expect(DEFAULT_SETTINGS.autoUpdate).toBe(true);
    expect(sanitizeSettings({}).autoUpdate).toBe(true);
    expect(sanitizeSettings({ autoUpdate: false }).autoUpdate).toBe(false);
  });
});

describe("ventanita: siempre dentro de la pantalla", () => {
  const screen = { x: 0, y: 0, width: 1536, height: 960 };
  const box = { width: 340, height: 120 };

  it("dentro de la pantalla se queda donde la dejaste", () => {
    expect(keepInside({ x: 1100, y: 260, ...box }, screen)).toEqual({ x: 1100, y: 260 });
  });

  it("si se sale por un borde, vuelve entera", () => {
    expect(keepInside({ x: 1400, y: 900, ...box }, screen)).toEqual({ x: 1196, y: 840 });
    expect(keepInside({ x: -80, y: -15, ...box }, screen)).toEqual({ x: 0, y: 0 });
  });

  it("en una segunda pantalla a la izquierda respeta sus bordes", () => {
    const left = { x: -1920, y: 0, width: 1920, height: 1080 };
    expect(keepInside({ x: -2000, y: 1000, ...box }, left)).toEqual({ x: -1920, y: 960 });
  });

  it("si no cabe, manda la esquina del asa", () => {
    expect(keepInside({ x: 50, y: 50, width: 400, height: 300 }, { x: 0, y: 0, width: 300, height: 200 })).toEqual({ x: 0, y: 0 });
  });
});

// Líneas con el formato del Client.txt real (23-11-2026), con el nombre del personaje cambiado.
const info = (text: string) => `2026/11/23 21:06:17 1 3ef23348 [INFO Client 25188] ${text}`;
const MARKS = "<<set:F>><<set:S>><<set:FS>>";

describe("ventanita: objetivos que se marcan solos", () => {
  it("lee el mensaje de una recompensa para siempre, en español y en inglés", () => {
    const kind = (text: string) => parseLine(info(text));
    const mine = { kind: "reward", name: "Exiliada" };
    const unnamed = { kind: "reward", name: null };
    expect(kind(": Exiliada ha recibido +10% a la resistencia al [Resistances|hielo].")).toEqual({ ...mine, reward: "hielo" });
    expect(kind(": Exiliados han recibido +30 al [Spirit|espíritu].")).toEqual({ kind: "reward", name: "Exiliados", reward: "espiritu" });
    expect(kind(": Has recibido 2 puntos de habilidad pasiva de set de armas.")).toEqual({ ...unnamed, reward: "puntos" });
    expect(kind(": You have received +10% to [Resistances|Cold Resistance].")).toEqual({ ...unnamed, reward: "hielo" });
    expect(kind(": You have received 2 Weapon Set Passive Skill Points.")).toEqual({ ...unnamed, reward: "puntos" });
    expect(kind(": Exiliada has received +10% to [Resistances|Cold Resistance].")).toEqual({ ...mine, reward: "hielo" });
    expect(kind(": Exiliada ha recibido +20 a la vida máxima.")).toEqual({ ...mine, reward: "vida" });
    expect(kind(": Exiliada ha recibido Maná máximo aumentado un 5%.")).toEqual({ ...mine, reward: "mana" });
    expect(kind(": Exiliada ha recibido +1 espacio para [Charm|viales].")).toEqual({ ...mine, reward: "otra" });
  });

  it("no cuenta dos veces los puntos ni lo de fuera de la campaña", () => {
    expect(parseLine(info(": Has recibido 2 puntos de habilidades pasivas."))).toBeNull();
    expect(parseLine(info(": You have received 2 Passive Skill Points."))).toBeNull();
    expect(parseLine(info(": Has recibido 2 puntos de habilidad del atlas de expedición."))).toBeNull();
    expect(rewardKindOf("un punto de habilidad de anillos del árbol del génesis.")).toBeNull();
  });

  it("reconoce la frase de un jefe al caer, con marcas o sin ellas", () => {
    const villafrey = { kind: "boss", act: 1, zone: "Villafrey" };
    expect(parseLine(info(`El rey de las nieblas: ${MARKS}Nos volveremos a encontrar...`))).toEqual(villafrey);
    expect(parseLine(info("El rey de las nieblas: Nos volveremos a encontrar..."))).toEqual(villafrey);
    expect(parseLine(info(`Lachlann del lamento eterno: ${MARKS}Juntos… al fin…`))).toMatchObject({ zone: "Cementerio de los eternos" });
    const yama = `Yama el Blanco: ${MARKS}<if:MS>{¡Ahhh! Bien, bien. Yama puede verte. Eres digno.}<elif:FS>{¡Ahhh! Bien, bien. Yama puede verte. Eres digna.}`;
    expect(parseLine(info(yama))).toMatchObject({ act: 4, zone: "Salones de los muertos" });
    expect(parseLine(info("Yama el Blanco: ¡Ahhh! Bien, bien. Yama puede verte. Eres digna."))).toMatchObject({ act: 4 });
  });

  it("no se fía de otro que diga lo mismo, ni de los gritos del combate, ni del chat", () => {
    // Otros jefes repiten las frases de estos: solo vale si lo dice el de verdad.
    expect(parseLine(info(`Connal, el Atormentado: ${MARKS}Juntos… al fin…`))).toBeNull();
    expect(parseLine(info(`Malgor, el Señor náutico: ${MARKS}No... creas sus mentiras...`))).toBeNull();
    expect(parseLine(info(`El rey de las nieblas: ${MARKS}¡Prisión de espinas!`))).toBeNull();
    expect(parseLine(info("#Alguien: Nos volveremos a encontrar..."))).toBeNull();
    expect(parseLine(info("@De Alguien: El rey de las nieblas: Nos volveremos a encontrar..."))).toBeNull();
    expect(bossSignOf("Mortimer", "¡Tú, allí! ¡Por favor, ayúdanos!")).toBeNull();
  });

  it("quita las marcas del juego de una frase", () => {
    expect(cleanSpeech(`${MARKS}¡Debo hacer que <i>{sufran}!`)).toBe("¡Debo hacer que sufran!");
    expect(cleanSpeech("<if:MS>{¡Usurpador!}<elif:FS>{¡Usurpadora!}")).toBe("¡Usurpador!");
  });

  it("las tablas hablan de pasos que existen y de zonas de su acto", () => {
    for (const guide of GUIDES) {
      const steps = new Map((guide.route ?? []).map((step) => [step.zone, step]));
      for (const [zone, rule] of Object.entries(REWARD_RULES[guide.act] ?? {})) {
        expect(steps.get(zone)?.reward, zone).toBeTruthy();
        for (const code of [...(rule.where ?? []), ...(rule.anyIn ?? [])]) expect(actOfCode(code), code).toBe(guide.act);
      }
      for (const [zone, sign] of Object.entries(BOSS_SIGNS[guide.act] ?? {})) {
        expect(steps.has(zone), zone).toBe(true);
        // Sin frase, solo si se sabe qué zona abre su muerte: de su acto o la primera del siguiente (23-12-2026).
        expect(sign.lines.length + (sign.opens?.length ?? 0), zone).toBeGreaterThan(0);
        for (const code of sign.opens ?? []) {
          expect([guide.act, guide.act + 1], code).toContain(actOfCode(code) ?? LAST_STORY_ACT + 1);
          expect(codesOfStep(guide.act, routeOf(guide.act).findIndex((step) => step.zone === zone)), code).not.toContain(code);
        }
        for (const [who, text] of sign.lines) {
          expect(cleanSpeech(text)).toBe(text);
          expect(bossSignOf(who, text)).toEqual({ act: guide.act, zone });
        }
      }
    }
  });

  it("toda recompensa para siempre se marca sola, menos los puntos de la Prueba de Caos", () => {
    const byHand = GUIDES.flatMap((guide) =>
      (guide.route ?? []).filter((step) => step.reward && !REWARD_RULES[guide.act]?.[step.zone]).map((step) => step.zone),
    );
    expect(byHand).toEqual(["Prueba de Caos"]);
  });

  it("la ascendencia se marca sola cuando la clase deja de ser la de partida", () => {
    const witch = onLevel(play(["G2_1", "G2_13"]), 24, "Bruja");
    expect(witch.checked).toEqual([]);
    const lich = onLevel(witch, 25, "Liche");
    expect(lich.checked).toEqual(["2:3"]);
    // Cambiar de ascendencia más tarde no marca nada más.
    expect(onLevel(lich, 60, "Infernalista").checked).toEqual(["2:3"]);
    // Las dos clases de la 1.0 también: de «Duelista» o «Sombra» a otra cosa es ascender.
    expect(onLevel(onLevel(play(["G2_1", "G2_13"]), 24, "Duelista"), 25, "Caballero").checked).toEqual(["2:3"]);
    expect(onLevel(onLevel(play(["G2_1", "G2_13"]), 24, "Shadow"), 25, "Assassin").checked).toEqual(["2:3"]);
    // Vale en cualquier zona: la línea sale en la siguiente subida de nivel.
    expect(onLevel(onLevel(play(["G3_1"]), 30, "Witch"), 31, "Lich").checked).toEqual(["2:3"]);
  });

  it("cambiar el idioma del juego, o una clase que no conoce, no se toma por ascender", () => {
    expect(onLevel(onLevel(NEW_RUN, 4, "Warrior"), 5, "Guerrero").checked).toEqual([]);
    expect(onLevel(onLevel(NEW_RUN, 4, "Duelista"), 5, "Duelist").checked).toEqual([]);
    // Templario y Merodeador están en el árbol, pero aún no se pueden jugar.
    expect(onLevel(onLevel(NEW_RUN, 4, "Templario"), 30, "Inquisidor").checked).toEqual([]);
    // Sin clase en la línea, se conserva la última conocida.
    expect(onLevel(onLevel(NEW_RUN, 4, "Bruja"), 5)).toMatchObject({ className: "Bruja", charLevel: 5 });
  });

  it("si el registro ya dice sus recompensas, pisar la zona sin cogerla consta como que falta", () => {
    // Estuvo en la Mansión de Ogham (G1_14, G1_15) y nunca recibió el +20 de vida.
    const manor = play(["G1_1", "G1_2", "G1_14", "G1_15"]);
    const row = (run: Run, zone: string) => rewardRows(run, 1).find((item) => item.zone === zone)!.state;
    // Sin haber oído nunca una recompensa (otro idioma) no se puede saber.
    expect(row(manor, "Mansión de Ogham")).toBe("pisada");
    expect(missedRewards(manor, 1).map((item) => item.zone)).not.toContain("Mansión de Ogham");
    const heard = play(["G1_14", "G1_15"], onReward(play(["G1_1", "G1_2"]), "hielo"));
    expect(row(heard, "Sierraclara")).toBe("cogida");
    expect(row(heard, "Mansión de Ogham")).toBe("falta");
    expect(missedRewards(heard, 1).map((item) => item.zone)).toContain("Mansión de Ogham");
    // Al pasar de acto lo avisa, y en el acto 2 sigue constando en «de actos anteriores».
    const nextAct = play(["G2_1"], heard);
    expect(nextAct.leftBehind?.items.map((item) => item.zone)).toContain("Mansión de Ogham");
    expect(viewOf(nextAct, "completa").missedBefore).toContainEqual({ act: 1, zone: "Mansión de Ogham", reward: "+20 de vida" });
    expect(viewOf(nextAct, "completa").unseenActs).toEqual([]);
    expect(viewOf(heard, "completa").missedBefore).toEqual([]);
  });

  it("fuera de la campaña dice dónde estás; un interludio ya no es estar fuera", () => {
    expect(outsideSentence("HideoutShoreline")).toBe("En tu guarida");
    expect(outsideSentence("MapRiverhold")).toBe("En mapas");
    expect(outsideSentence("Sanctum_1")).toBe("Fuera de la campaña");
    expect(outsideSentence("G_Endgame_Town")).toBe("Fuera de la campaña");
    expect(outsideSentence(null)).toBe("Fuera de la campaña");
    expect(viewOf(play(["G4_town", "P1_Town"]), "completa").outside).toBe(false);
    expect(viewOf(play(["G4_town", "P1_Town", "P1_3"]), "completa").outside).toBe(false);
    expect(viewOf(play(["G4_town", "P1_3", "MapRiverhold"]), "completa")).toMatchObject({ outside: true, outsideText: "En mapas" });
  });

  it("de un acto que el registro no vio no afirma que falte nada", () => {
    // La ventanita se estrena con el personaje ya en el acto 4 (o se borró
    // Client.txt): de los actos 1 a 3 no hay ni una zona pisada.
    const late = play(["G4_town", "G4_5_1"]);
    const view = viewOf(late, "completa");
    expect(view.act).toBe(4);
    expect(view.missedBefore).toEqual([]);
    expect(view.unseenActs).toEqual([1, 2, 3]);
    expect(actSeen(late, 4)).toBe(true);
    expect(actSeen(late, 1)).toBe(false);
    // Con una sola zona del acto 3 pisada, de ese acto sí se puede hablar.
    const partly = play(["G4_town"], play(["G3_town", "G3_8"]));
    expect(viewOf(partly, "completa").unseenActs).toEqual([1, 2]);
    expect(viewOf(partly, "completa").missedBefore.every((item) => item.act === 3)).toBe(true);

    expect(unseenSentence([])).toBe("");
    expect(unseenSentence([1])).toBe("Del acto 1 no vi nada en el registro: no sé qué te falta de ahí.");
    expect(unseenSentence([1, 2, 3])).toBe("De los actos 1, 2 y 3 no vi nada en el registro: no sé qué te falta de ahí.");
  });

  it("la ascendencia nunca consta como que falta: solo se sabe si se le ve ascender", () => {
    const trial = play(["G2_1", "G2_13", "G2_3"], onReward(play(["G1_1", "G1_2"]), "hielo"));
    expect(rewardRows(trial, 2).find((item) => item.zone === "Prueba de las sekhemas")!.state).toBe("pisada");
  });

  it("marca la recompensa del paso al recibirla, y solo una vez", () => {
    const clearfell = onReward(play(["G1_1", "G1_2"]), "hielo");
    expect(viewOf(clearfell, "completa")).toMatchObject({ reward: { checked: true, auto: true }, boss: null, ready: true });
    expect(onReward(clearfell, "hielo")).toBe(clearfell);
    // Una recompensa que no es de este paso no lo marca.
    expect(onReward(play(["G1_1", "G1_2"]), "fuego").checked).toEqual([]);
  });

  it("con dos libros de puntos en el acto, marca el de donde estás", () => {
    const hunting = play(["G1_1", "G1_2", "G1_11", "G1_13_1", "G1_town"]);
    // En el pueblo: el libro de Una (Tierras de cultivo), no el del cuervo.
    const lute = onReward(hunting, "puntos");
    expect(lute.checked).toEqual(["1:9"]);
    // El otro libro, usado más tarde también en el pueblo, marca el que queda.
    expect(onReward(lute, "puntos").checked).toEqual(["1:9", "1:7"]);
    // En Terrenos de caza, el del cuervo.
    expect(onReward(play(["G1_1", "G1_11"]), "puntos").checked).toEqual(["1:7"]);
  });

  it("si la recompensa se elige entre varias, vale cualquiera recibida en su zona", () => {
    const titans = play(["G2_1", "G2_6"]);
    expect(onReward(titans, "otra").checked).toEqual(["2:8"]);
    // Los puntos nunca cuentan como «cualquiera»: son de un libro, y marcan el primer libro del acto.
    expect(onReward(titans, "puntos").checked).toEqual(["2:5"]);
  });

  it("los tres tatuajes de Salones de los muertos: hasta el tercero no está cogida", () => {
    // Caso real (24-11-2026): con el de rayo ya decía que estaban los tres.
    const one = onReward(play(["G4_town", "G4_4_2"]), "rayo");
    expect(one.checked).toEqual([]);
    expect(viewOf(one, "completa").reward).toMatchObject({ checked: false, partial: "1 de 3" });
    expect(viewOf(one, "completa").ready).toBe(false);
    expect(rewardRows(one, 4).find((row) => row.zone === "Salones de los muertos")).toMatchObject({ state: "falta", partial: "1 de 3" });
    const two = onReward(one, "hielo");
    expect(two.checked).toEqual([]);
    expect(viewOf(two, "completa").reward?.partial).toBe("2 de 3");
    // Si se va del acto a medias, se dice cuántos lleva.
    expect(missedRewards(two, 4).find((item) => item.zone === "Salones de los muertos")?.reward).toContain("llevas 2 de 3");
    const three = onReward(two, "fuego");
    expect(three.checked).toEqual(["4:8"]);
    expect(viewOf(three, "completa").reward).toMatchObject({ checked: true, partial: null });
    // Un tatuaje que no es de resistencia también cuenta: cada prueba deja elegir.
    expect(onReward(onReward(onReward(play(["G4_town", "G4_4_2"]), "otra"), "rayo"), "otra").checked).toEqual(["4:8"]);
    // Una partida guardada antes de este cambio no tiene la cuenta: empieza en cero sin romperse.
    expect(sanitizeRun({ ...one, partial: undefined }).partial).toEqual({});
    expect(sanitizeRun(JSON.parse(JSON.stringify(two))).partial).toEqual({ "4:8": 2 });
  });

  it("fuera de la campaña no marca nada", () => {
    const maps = play(["G4_10", "MapRiverhold"]);
    expect(onReward(maps, "espiritu")).toBe(maps);
    expect(onReward(NEW_RUN, "hielo")).toBe(NEW_RUN);
  });

  it("da por muerto al jefe solo si estás en su zona", () => {
    const freythorn = play(["G1_1", "G1_12"]);
    expect(viewOf(freythorn, "completa")).toMatchObject({ boss: { name: "el rey de las nieblas", dead: false }, ready: false });
    const dead = onBoss(freythorn, 1, "Villafrey");
    expect(viewOf(dead, "completa")).toMatchObject({ boss: { dead: true }, ready: false });
    // Con el jefe muerto y el espíritu recibido, la zona está hecha.
    expect(viewOf(onReward(dead, "espiritu"), "completa").ready).toBe(true);
    const elsewhere = play(["G1_1", "G1_2"]);
    expect(onBoss(elsewhere, 1, "Villafrey")).toBe(elsewhere);
  });

  it("si la zona sale en dos pasos y el primero ya está hecho, al volver toca el segundo", () => {
    const zoneOf = (run: Run) => routeOf(run.progress.act)[run.progress.index]!.zone;
    // El final del viaje: primero Hartlin (historia); después, la misión de Omnifobia.
    const fighting = play(["G4_town", "G4_2_1", "G4_2_2"]);
    expect(zoneOf(fighting)).toBe("Bahía de las anclas y El final del viaje");
    // Sin vencer a Hartlin, volver a entrar sigue siendo su paso.
    expect(zoneOf(play(["G4_town", "G4_2_2"], fighting))).toBe("Bahía de las anclas y El final del viaje");
    const won = onBoss(fighting, 4, "Bahía de las anclas y El final del viaje");
    expect(zoneOf(play(["G4_town", "G4_2_2"], won))).toBe("El final del viaje");
    // Isla Whakapanu: con Diamora vencida, la isla es ya la del gran blanco.
    const island = play(["G4_town", "G4_3_1", "G4_3_2"]);
    expect(zoneOf(play(["G4_town", "G4_3_1"], island))).toBe("Isla Whakapanu y Cavernas melodiosas");
    const diamora = onBoss(island, 4, "Isla Whakapanu y Cavernas melodiosas");
    expect(zoneOf(play(["G4_town", "G4_3_1"], diamora))).toBe("Isla Whakapanu");
    // Y las cavernas, que solo salen en el primer paso, siguen siendo las suyas.
    expect(zoneOf(play(["G4_3_2"], diamora))).toBe("Isla Whakapanu y Cavernas melodiosas");
  });

  it("una zona sin nada que comprobar no dice ni que sí ni que no", () => {
    // El bosque singular: sin recompensa y con un jefe opcional, que no tiene casilla.
    expect(viewOf(play(["G1_1", "G1_2", "G1_4"]), "completa")).toMatchObject({ reward: null, boss: null, ready: null });
  });

  it("el jefe también se puede marcar a mano, solo donde hay jefe que marcar", () => {
    const riverbank = play(["G1_1"]);
    const byHand = onToggleBoss(riverbank);
    expect(viewOf(byHand, "completa")).toMatchObject({ boss: { dead: true, auto: true }, ready: true });
    expect(onToggleBoss(byHand).bosses).toEqual([]);
    const forest = play(["G1_1", "G1_2", "G1_4"]);
    expect(onToggleBoss(forest)).toBe(forest);
  });

  it("el jefe del que el juego no avisa no se pide; marcado a mano, la zona dice «hecha»", () => {
    const burrow = play(["G1_1", "G1_2", "G1_3"]);
    // Sin marcar no se da por muerto ni se espera: el paso no tiene nada que comprobar.
    expect(viewOf(burrow, "completa")).toMatchObject({
      reward: null,
      boss: { name: "el devorador", dead: false, auto: false },
      ready: null,
    });
    const dead = onToggleBoss(burrow);
    expect(viewOf(dead, "completa")).toMatchObject({ boss: { dead: true }, ready: true });
    expect(viewOf(onToggleBoss(dead), "completa").ready).toBeNull();
    // Se guarda con la partida.
    expect(sanitizeRun(JSON.parse(JSON.stringify(dead))).bosses).toEqual(["1:2"]);
  });

  it("la tecla Fin marca al jefe que no avisa; donde no lo hay, la recompensa", () => {
    const burrow = play(["G1_1", "G1_2", "G1_3"]);
    expect(onMarkStep(burrow).bosses).toEqual(["1:2"]);
    expect(onMarkStep(onMarkStep(burrow)).bosses).toEqual([]);
    // Las torres de Deshar: Tor Gul se marca al entrar en El Acorazado (23-12-2026); Fin es para la resistencia,
    // que en la 1.0 el juego no avisa.
    const spires = play(["G2_1", "G2_9_2"]);
    expect(viewOf(spires, "completa")).toMatchObject({ boss: { name: "Tor Gul, el Profanador", auto: true, opens: "El Acorazado" } });
    expect(onMarkStep(spires)).toMatchObject({ bosses: [], checked: ["2:11"] });
    expect(play(["G2_12"], spires).bosses).toContain("2:11");
    // Un jefe que habla no cambia: Fin sigue siendo la recompensa.
    const freythorn = play(["G1_1", "G1_12"]);
    expect(onMarkStep(freythorn)).toMatchObject({ checked: ["1:8"], bosses: [] });
  });

  it("un jefe a mano sin marcar no mueve la guía: «Luego» no vuelve a su zona", () => {
    // Pasó por Lodazal sin marcar al devorador y sigue adelante.
    const onward = play(["G1_1", "G1_2", "G1_3", "G1_4"]);
    expect(stepReady(onward, 1, 2)).toBeNull();
    // De vuelta en Sierraclara, lo siguiente no es otra vez el valle.
    const back = play(["G1_2"], onward);
    expect(viewOf(back, "completa").next?.zone).not.toBe("Lodazal");
  });

  it("cada jefe que no habla está en un paso de la guía que lo nombra, y no repite a uno que habla", () => {
    let count = 0;
    for (const [act, table] of Object.entries(SILENT_BOSSES)) {
      for (const [zone, boss] of Object.entries(table)) {
        const step = routeOf(Number(act)).find((item) => item.zone === zone);
        expect(step, zone).toBeDefined();
        // Dos jefes a la vez («Isolde y Heldra»): el paso nombra a los dos, cada uno por su lado.
        const names = /^\S+ y \S+$/.test(boss) ? boss.split(" y ") : [boss];
        for (const name of names) expect(step!.text.toLowerCase(), zone).toContain(name.toLowerCase());
        expect(BOSS_SIGNS[Number(act)]?.[zone], zone).toBeUndefined();
        count += 1;
      }
    }
    // 6 de los actos 1-4 y 5 de los interludios. Los demás se marcan solos: con su frase o al entrar
    // en la zona que su muerte abre (23-12-2026: Matajefes, Ekbab, Zalmarath, Tor Gul, Zicoatl y Torvian).
    expect(count).toBe(11);
  });

  it("un personaje nuevo empieza sin nada marcado", () => {
    const old = onBoss(onReward(play(["G1_1", "G1_12"]), "espiritu"), 1, "Villafrey");
    const fresh = play(["G2_1", "G1_1"], old);
    expect(fresh).toMatchObject({ checked: [], bosses: [], area: "G1_1" });
  });
});

describe("ventanita: una partida por personaje", () => {
  const LOGIN = info("Async connecting to fra.login.pathofexile2.com:20481");
  const level = (name: string, n: number) => info(`: ${name} (Bruja) es ahora nivel ${n}`);
  const joined = (name: string) => info(`: ${name} se ha unido al área.`);
  const left = (name: string) => info(`: ${name} ha abandonado el área.`);
  const cold = (name: string) => info(`: ${name} ha recibido +10% a la resistencia al [Resistances|hielo].`);
  const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
    lines.reduce((roster, line) => {
      const event = parseLine(line);
      return event ? onLog(roster, event) : roster;
    }, from);
  const zoneOf = (run: Run) => routeOf(run.progress.act)[run.progress.index]!.zone;

  // Ana llega al acto 2 con el hielo de Sierraclara cogido.
  const ana = feed([LOGIN, area(1, "G1_1"), level("Ana", 2), area(3, "G1_2"), cold("Ana"), area(16, "G2_1"), level("Ana", 16)]);

  it("lee la vuelta a la entrada y a los otros jugadores sin guardar su nombre", () => {
    expect(parseLine(LOGIN)).toEqual({ kind: "login" });
    expect(parseLine(joined("Vecino"))).toEqual({ kind: "other", id: nameId("Vecino") });
    expect(parseLine(left("Vecino"))).toEqual({ kind: "other", id: nameId("vecino") });
    expect(parseLine(info(": Vecino has joined the area."))).toEqual({ kind: "other", id: nameId("Vecino") });
    expect(nameId("Vecino")).toMatch(/^[0-9a-f]{8}$/);
    expect(JSON.stringify(feed([joined("Vecino"), level("Vecino", 9)], ana))).not.toContain("Vecino");
  });

  it("el primer nombre que sale es el de tu personaje", () => {
    expect(ana).toMatchObject({ current: "Ana", unsure: null, runs: {} });
    expect(ana.run).toMatchObject({ charLevel: 16, checked: ["1:1"], area: "G2_1" });
  });

  it("al entrar con otro personaje, lo andado desde la entrada es suyo y el anterior queda como estaba", () => {
    const both = feed([LOGIN, area(1, "G1_1"), area(3, "G1_2"), level("Blas", 2)], ana);
    expect(both.current).toBe("Blas");
    expect(both.run).toMatchObject({ charLevel: 2, checked: [], visited: ["G1_1", "G1_2"] });
    expect(both.runs.Ana).toEqual(ana.run);
    // De vuelta con Ana: su partida, tal cual, y la de Blas guardada.
    const back = feed([LOGIN, area(18, "G2_10_1"), level("Ana", 17)], both);
    expect(back.current).toBe("Ana");
    expect(back.run).toMatchObject({ charLevel: 17, checked: ["1:1"] });
    expect(zoneOf(back.run)).toBe("Cantera y mina Mawdun");
    expect(zoneOf(back.runs.Blas!)).toBe("Sierraclara");
    expect(back.runs.Ana).toBeUndefined();
  });

  it("mientras no se sabe quién juega, se enseña lo que pasa sobre la partida de antes", () => {
    const waiting = feed([LOGIN, area(18, "G2_10_1")], ana);
    expect(waiting.current).toBe("Ana");
    expect(zoneOf(waiting.run)).toBe("Cantera y mina Mawdun");
    // Dos entradas seguidas sin nombre: se parte otra vez de la partida segura.
    expect(feed([LOGIN], waiting).run).toEqual(ana.run);
  });

  it("un personaje ya nombrado vuelve a la orilla del río sin perder su partida", () => {
    const sameSession = feed([area(1, "G1_1")], ana);
    expect(sameSession.run.checked).toEqual(["1:1"]);
    const nextDay = feed([LOGIN, area(1, "G1_1"), area(16, "G2_1"), level("Ana", 17)], ana);
    expect(nextDay.run).toMatchObject({ charLevel: 17, checked: ["1:1"] });
  });

  it("un personaje que llega a nivel 2 empieza limpio aunque repita el nombre", () => {
    const reborn = feed([LOGIN, area(1, "G1_1"), level("Ana", 2)], ana);
    expect(reborn.run).toMatchObject({ charLevel: 2, checked: [], visited: ["G1_1"] });
  });

  it("el nivel y las recompensas de otro jugador no cuentan", () => {
    const party = feed([joined("Vecino"), level("Vecino", 40), cold("Vecino")], feed([area(3, "G1_2")], feed([LOGIN, area(1, "G1_1"), level("Ana", 2)])));
    expect(party.current).toBe("Ana");
    expect(party.run).toMatchObject({ charLevel: 2, checked: [] });
    // Aunque ya estuviera en la zona y no se le viera entrar: no hubo vuelta a la entrada.
    const silent = feed([level("Vecino", 40)], ana);
    expect(silent).toMatchObject({ current: "Ana", others: [nameId("Vecino")] });
    expect(silent.run.charLevel).toBe(16);
  });

  it("si se tomó a un compañero por tu personaje, al verle salir se vuelve al tuyo con lo andado", () => {
    // Entras, tu compañero ya estaba en la zona y sube de nivel antes que tú.
    const fooled = feed([LOGIN, area(18, "G2_10_1"), level("Vecino", 30)], ana);
    expect(fooled.current).toBe("Vecino");
    const fixed = feed([area(19, "G2_10_2"), left("Vecino")], fooled);
    expect(fixed.current).toBe("Ana");
    expect(fixed.run).toMatchObject({ charLevel: 16, checked: ["1:1"] });
    expect(fixed.run.visited).toEqual(expect.arrayContaining(["G1_2", "G2_10_1", "G2_10_2"]));
    expect(fixed.runs).toEqual({});
    // Y si antes de verle salir subes tú, también se arregla.
    const byLevel = feed([area(19, "G2_10_2"), level("Ana", 17)], fooled);
    expect(byLevel).toMatchObject({ current: "Ana", others: [nameId("Vecino")], runs: {} });
    expect(byLevel.run).toMatchObject({ charLevel: 17, checked: ["1:1"] });
    expect(byLevel.run.visited).toContain("G2_10_2");
  });
});

describe("ventanita: el texto del paso, una frase por línea", () => {
  const KRUTOG =
    "Krutog, Señor del clan, pega con rayo. La bestia ciega es opcional: suelta una runa que Dannig te cambia por otra. " +
    "En la orilla, el cuerpo de un marinero suelta un Trozo de mapa rasgado (2 de 4).";

  it("parte por frases y no pierde ni una letra", () => {
    const sentences = stepSentences(KRUTOG);
    expect(sentences).toEqual([
      "Krutog, Señor del clan, pega con rayo.",
      "La bestia ciega es opcional: suelta una runa que Dannig te cambia por otra.",
      "En la orilla, el cuerpo de un marinero suelta un Trozo de mapa rasgado (2 de 4).",
    ]);
    expect(sentences.join(" ")).toBe(KRUTOG);
  });

  it("«nv. 5» y los dos puntos no parten una frase", () => {
    expect(stepSentences("Gema de habilidad nv. 5: tras el verdugo. Sigue al norte.")).toEqual([
      "Gema de habilidad nv. 5: tras el verdugo.",
      "Sigue al norte.",
    ]);
    expect(stepSentences("Una sola frase sin punto")).toEqual(["Una sola frase sin punto"]);
  });

  it("marca solo el daño que te pega, no cualquier «fuego»", () => {
    expect(sentencePieces("Krutog, Señor del clan, pega con rayo.")).toEqual([
      { text: "Krutog, Señor del clan, pega con " },
      { text: "rayo", element: "rayo" },
      { text: "." },
    ]);
    expect(sentencePieces("Pega con fuego y hielo: lleva las dos.").filter((piece) => piece.element).map((piece) => piece.element)).toEqual([
      "fuego",
      "hielo",
    ]);
    // «Quijada negra (+10 % de fuego para siempre)» es un premio, no un golpe.
    expect(sentencePieces("Quijada negra da +10 % de fuego para siempre.").some((piece) => piece.element)).toBe(false);
  });

  /** Los tipos pintados de una frase, en orden. */
  const painted = (sentence: string) => sentencePieces(sentence).flatMap((piece) => (piece.element ? [`${piece.text}:${piece.element}`] : []));

  it("pinta también el físico, que antes dejaba sin color a toda la lista", () => {
    expect(painted("Pega con físico y rayo.")).toEqual(["físico:fisico", "rayo:rayo"]);
    expect(painted("Elzarah, el Señor de las cobras, pega con físico, fuego y caos.")).toEqual(["físico:fisico", "fuego:fuego", "caos:caos"]);
    expect(painted("El final del interludio: Azmadi, el Príncipe faridun, pega con físico.")).toEqual(["físico:fisico"]);
    expect(painted("Pega con todo: físico, fuego, hielo, rayo y caos.")).toEqual([
      "físico:fisico",
      "fuego:fuego",
      "hielo:hielo",
      "rayo:rayo",
      "caos:caos",
    ]);
  });

  it("pinta el daño del segundo jefe de la frase, que no repite «pega»", () => {
    // Caso real (26-11-2026): «hielo» salía azul y «fuego» sin color.
    expect(painted("Dos jefas: Isolde, del velo blanco, pega con hielo y Heldra, de la pira negra, con fuego.")).toEqual(["hielo:hielo", "fuego:fuego"]);
    expect(painted("El final del interludio: Thane Wulfric pega con físico y fuego, y Lady Elswyth con físico y caos.")).toEqual([
      "físico:fisico",
      "fuego:fuego",
      "físico:fisico",
      "caos:caos",
    ]);
    // Un «con fuego» suelto, sin «pega con» delante, no es el daño de nadie.
    expect(painted("Enciende el brasero con fuego y sigue.")).toEqual([]);
    expect(painted("Con fuego en el suelo, pega con rayo.")).toEqual(["rayo:rayo"]);
    // Ni «rayos», ni un nombre propio.
    expect(painted("Pega con rayos de luna.")).toEqual([]);
    expect(painted("Tras vencer a Xyclucian puedes hacer la Prueba de Caos.")).toEqual([]);
  });

  it("en todos los pasos, cada jefe que «pega con» algo lleva todos sus tipos pintados", () => {
    const TYPE = /(?<!\p{L})(?:fuego|hielo|rayo|caos|físico)(?!\p{L})/giu;
    const hitting: string[] = [];
    for (let act = 1; act <= LAST_ACT; act += 1) {
      for (const step of routeOf(act)) {
        for (const sentence of stepSentences(step.text)) {
          const from = sentence.search(/(?<!\p{L})pegan? con /iu);
          if (from < 0) continue;
          // Desde el primer «pega con», todo tipo de daño que nombra la frase es un golpe.
          const named = [...sentence.slice(from).matchAll(TYPE)].map((match) => match[0].toLowerCase());
          const shown = sentencePieces(sentence).flatMap((piece) => (piece.element ? [piece.text.toLowerCase()] : []));
          expect(shown, `${stageName(act)} · ${step.zone}: ${sentence}`).toEqual(named);
          hitting.push(step.zone);
        }
      }
    }
    // Cinco en los actos 1 a 4 y trece en los interludios: el 30-11-2026 se
    // añadió con qué pegan Akthi y Anundr y el yeti, que no lo llevaban.
    expect(hitting).toHaveLength(18);
  });

  it("con la línea «Jefe:» encima, quita la frase que solo repite su nombre", () => {
    const boss = "Benedictus, Primer heraldo de Utopía";
    expect(withoutBossName(`${boss}. Busca el hueco seguro en los anillos de explosiones.`, boss)).toBe(
      "Busca el hueco seguro en los anillos de explosiones.",
    );
    // Si la frase dice algo más que el nombre, se queda.
    expect(withoutBossName("Tavakai, el Jefe de guerra, el jefe final.", "Tavakai, el Jefe de guerra")).toBe(
      "Tavakai, el Jefe de guerra, el jefe final.",
    );
    // Y si el nombre es todo lo que hay, también: la ventanita no se queda sin texto.
    expect(withoutBossName(`${boss}.`, boss)).toBe(`${boss}.`);
  });

  it("también quita «Jefe: …», que con la línea «Jefe:» encima se leía dos veces", () => {
    expect(withoutBossName("Jefe: el rey del óxido. La misión te deja reciclar objetos con Renly.", "el rey del óxido")).toBe(
      "La misión te deja reciclar objetos con Renly.",
    );
  });

  it("solo estos pasos de las guías repetían el nombre del jefe, y a ninguno le quita nada más", () => {
    const cut: string[] = [];
    for (const act of [1, 2, 3, 4]) {
      for (const step of routeOf(act)) {
        const boss = bossOf(act, step.zone);
        if (!boss) continue;
        const shown = withoutBossName(step.text, boss.name);
        if (shown === step.text) continue;
        cut.push(step.zone);
        expect(step.text.endsWith(shown), step.zone).toBe(true);
        expect(shown.length).toBeGreaterThan(10);
      }
    }
    expect(cut).toEqual([
      "El valle rojo",
      "El pasaje de la traidora",
      "Páramo de los mastodontes y La llanura de huesos",
      "Yermo infestado y Humedales de las quimerinas",
      "Santuario de Jiquani",
      "Ápice de la inmundicia",
      "Templo de Kopec",
      "Arastas",
      "La excavación",
    ]);
  });

  it("ningún paso de las guías ni de los interludios pierde texto al trocearlo", () => {
    let steps = 0;
    for (const act of [1, 2, 3, 4, 5, 6, 7]) {
      for (const step of routeOf(act)) {
        steps += 1;
        const rebuilt = stepLines(step.text)
          .map((pieces) => pieces.map((piece) => piece.text).join(""))
          .join(" ");
        expect(rebuilt, `${act}: ${step.zone}`).toBe(step.text.trim().replace(/\s+/g, " "));
      }
    }
    expect(steps).toBeGreaterThan(40);
  });
});
