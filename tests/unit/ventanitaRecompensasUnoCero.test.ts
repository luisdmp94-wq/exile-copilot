import { describe, expect, it } from "vitest";
import { EMPTY_ROSTER, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { INTERLUDES, codesOfStep, routeOf } from "../../overlay/src/progress";
import { leftInCampaign, missedRewards, rewardMarksItself, rewardProgress, rewardRows, sanitizeRun, stepReady, viewOf } from "../../overlay/src/run";

/**
 * Desde la 1.0 (11-12-2026) el juego no escribe «Fulano ha recibido…» al dar una
 * recompensa para siempre. Comprobado en el Client.txt de Luis: Redention mató a
 * Beira el 12-12 a las 02:35, ganó la resistencia según su hoja y el registro no
 * dice nada. Lo que aún se nota son frases de Hinekora y Navali en el acto 4,
 * y los premios de puntos de pasiva, que sí siguen escribiéndose («Has recibido
 * 2 puntos…», el 12-12 a las 13:50 tras el cuervo repicador y a las 14:40 al
 * darle el laúd a Una). Las líneas de aquí son copias de su registro (1.0 y 0.5).
 */

const line = (time: string, text: string) => `2026/12/12 ${time} 51795953 3ef23181 [INFO Client 38348] ${text}`;
const area = (level: number, code: string) =>
  `2026/12/12 02:27:14 51290125 2caa05ff [DEBUG Client 38348] Generating level ${level} area "${code}" with seed 454955774`;
const level = (name: string, className: string, n: number) => line("02:31:04", `: ${name} (${className}) es ahora nivel ${n}`);
const say = (who: string, text: string) => line("02:35:40", `${who}: <<set:F>><<set:S>><<set:FS>>${text}`);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, text) => {
    const event = parseLine(text);
    return event ? onLog(roster, event) : roster;
  }, from);

const at = (act: number, zone: string) => routeOf(act).findIndex((step) => step.zone === zone);
const HALLS = at(4, "Salones de los muertos");
const ANCESTORS = at(4, "La prueba de los ancestros");
const CLEARFELL = at(1, "Sierraclara");
const HUNTING = at(1, "Terrenos de caza");
const FARMLANDS = at(1, "Tierras de cultivo de Ogham");
const MANSION = at(1, "Mansión de Ogham");

// Las dos líneas que escribe la 1.0 con cada premio de puntos, tal cual.
const POINTS = [
  line("13:50:04", ": Has recibido 2 puntos de habilidades pasivas."),
  line("13:50:04", ": Has recibido 2 puntos de habilidad pasiva de set de armas."),
];

const TRIAL_ENDS = [
  "El ciclo de la vida continúa. El viajero solitario sigue avanzando.",
  "El mar guarda muchos secretos para quienes quieren encontrarlos.",
  "El guerrero emerge de la caldera, completamente renacido.",
];
// Lo que dice Hinekora al EMPEZAR cada prueba: también sale en los intentos perdidos.
const TRIAL_STARTS = [
  "La muerte no es el final. Siempre queda otra más.",
  "El latido del mundo fluye calmo y constante.",
  "Un volcán encolerizado desgarra el cielo nocturno.",
];

const inActFour = (code: string) => feed([area(1, "G1_1"), level("Redention", "Exploradora", 2), area(45, "G4_town"), area(46, code)]);

describe("recompensas en la 1.0, sin el mensaje «ha recibido»", () => {
  it("son las reglas de la 1.0", () => {
    expect(INTERLUDES).toBe(false);
    expect([HALLS, ANCESTORS, CLEARFELL].every((index) => index >= 0)).toBe(true);
  });

  it("Beira en la 1.0: grita peleando y el registro no dice nada al morir; no se marca y se dice que va a mano", () => {
    const fought = feed([
      area(1, "G1_1"),
      level("Redention", "Exploradora", 2),
      area(2, "G1_2"),
      say("Beira, de la manada putrefacta", "¡Hinchazón!"),
      say("Beira, de la manada putrefacta", "¡Podredumbre!"),
      say("Beira, de la manada putrefacta", "¡Mis mascotas están hambrientas!"),
    ]);
    expect(fought.run.checked).not.toContain(`1:${CLEARFELL}`);
    expect(fought.run.hears).toBe(false);
    const view = viewOf(fought.run, "completa");
    expect(view.zone).toBe("Sierraclara");
    expect(view.reward).toMatchObject({ checked: false, auto: false });
  });

  it("lo pisado y sin marcar no se da por perdido: el registro ya no puede saberlo", () => {
    const later = feed([area(1, "G1_1"), level("Redention", "Exploradora", 2), area(2, "G1_2"), area(15, "G1_town"), area(30, "G2_1")]);
    expect(missedRewards(later.run, 1).map((item) => item.zone)).not.toContain("Sierraclara");
    expect(leftInCampaign(later.run).map((item) => item.zone)).not.toContain("Sierraclara");
  });

  it("Salones de los muertos: cada prueba que cierra Hinekora es un tatuaje; al tercero, cogida", () => {
    let roster = inActFour("G4_4_2");
    expect(viewOf(roster.run, "completa").reward).toMatchObject({ auto: true, checked: false });
    roster = feed([say("Hinekora", TRIAL_STARTS[0]!), say("Hinekora", TRIAL_ENDS[0]!)], roster);
    expect(rewardProgress(roster.run, 4, HALLS)).toEqual({ got: 1, of: 3 });
    expect(viewOf(roster.run, "completa").reward?.partial).toBe("1 de 3");
    // La misma frase otra vez (vuelve a la sala) no es otro tatuaje.
    roster = feed([say("Hinekora", TRIAL_ENDS[0]!), say("Hinekora", TRIAL_ENDS[1]!)], roster);
    expect(rewardProgress(roster.run, 4, HALLS)).toEqual({ got: 2, of: 3 });
    expect(roster.run.checked).not.toContain(`4:${HALLS}`);
    roster = feed([say("Hinekora", TRIAL_ENDS[2]!)], roster);
    expect(roster.run.checked).toContain(`4:${HALLS}`);
    // Que se oiga una frase no dice que el juego avise de las demás recompensas.
    expect(roster.run.hears).toBe(false);
  });

  it("empezar las tres pruebas sin acabarlas no marca nada", () => {
    const tried = feed(TRIAL_STARTS.map((text) => say("Hinekora", text)), inActFour("G4_4_2"));
    expect(rewardProgress(tried.run, 4, HALLS)).toEqual({ got: 0, of: 3 });
    expect(tried.run.signs ?? []).toEqual([]);
  });

  it("la frase de Hinekora fuera de Salones de los muertos no cuenta", () => {
    const elsewhere = feed([say("Hinekora", TRIAL_ENDS[0]!)], inActFour("G4_4_1"));
    expect(rewardProgress(elsewhere.run, 4, HALLS)).toEqual({ got: 0, of: 3 });
  });

  it("La prueba de los ancestros: Navali en la sala de Hinekora la marca", () => {
    const done = feed([say("Navali", "Puedes avanzar. Contempla a la Madre.")], inActFour("G4_4_3"));
    expect(done.run.checked).toContain(`4:${ANCESTORS}`);
    // En otra zona, no.
    const elsewhere = feed([say("Navali", "Puedes avanzar. Contempla a la Madre.")], inActFour("G4_4_2"));
    expect(elsewhere.run.checked).not.toContain(`4:${ANCESTORS}`);
  });

  it("partida de la 0.5 con mensaje y frase por cada tatuaje: cuenta tres, no seis", () => {
    const got = (kind: string) => line("21:01:26", `: Redention ha recibido +5% a la resistencia al [Resistances|${kind}].`);
    const two = feed([say("Hinekora", TRIAL_ENDS[0]!), got("rayo"), say("Hinekora", TRIAL_ENDS[1]!), got("hielo")], inActFour("G4_4_2"));
    expect(rewardProgress(two.run, 4, HALLS)).toEqual({ got: 2, of: 3 });
    expect(two.run.checked).not.toContain(`4:${HALLS}`);
    const three = feed([say("Hinekora", TRIAL_ENDS[2]!), got("fuego")], two);
    expect(three.run.checked).toContain(`4:${HALLS}`);
  });

  it("si el juego vuelve a avisar (mensaje «ha recibido»), todas se marcan solas otra vez", () => {
    const heard = feed([line("16:01:46", ": Redention ha recibido +10% a la resistencia al [Resistances|hielo].")], inActFour("G4_4_2"));
    expect(heard.run.hears).toBe(true);
    expect(rewardMarksItself(heard.run, 1, "Sierraclara")).toBe(true);
    expect(rewardMarksItself({ hears: false }, 1, "Sierraclara")).toBe(false);
  });

  it("la ascendencia sigue marcándose sola: la clase cambia en la línea de nivel", () => {
    expect(rewardMarksItself({ hears: false }, 2, "Prueba de las sekhemas")).toBe(true);
    const ascended = feed([level("Redention", "Rastreadora", 31)], feed([area(30, codesOfStep(2, 0)[0]!), level("Redention", "Exploradora", 30)], inActFour("G4_town")));
    const index = at(2, "Prueba de las sekhemas");
    expect(ascended.run.checked).toContain(`2:${index}`);
  });

  it("lo oído se guarda con la partida", () => {
    const one = feed([say("Hinekora", TRIAL_ENDS[0]!)], inActFour("G4_4_2"));
    const saved = sanitizeRun(JSON.parse(JSON.stringify(one.run)));
    expect(saved.signs).toEqual(one.run.signs);
    expect(rewardProgress(saved, 4, HALLS)).toEqual({ got: 1, of: 3 });
  });
});

describe("premios de puntos en la 1.0: el juego aún los escribe", () => {
  // Redention pisa Sierraclara (Beira: sin mensaje) y mata al cuervo repicador.
  const crowbell = () =>
    feed([area(1, "G1_1"), level("Redention", "Exploradora", 2), area(2, "G1_2"), area(15, "G1_town"), area(10, "G1_11"), ...POINTS]);

  it("se marcan solos y lo dicen desde el principio", () => {
    expect(rewardMarksItself({ hears: false }, 1, "Terrenos de caza")).toBe(true);
    expect(rewardMarksItself({ hears: false }, 1, "Tierras de cultivo de Ogham")).toBe(true);
    expect(rewardMarksItself({ hears: false }, 5, "La gran arena")).toBe(true);
    const before = feed([area(1, "G1_1"), level("Redention", "Exploradora", 2), area(10, "G1_11")]);
    expect(viewOf(before.run, "completa").reward).toMatchObject({ checked: false, auto: true });
  });

  it("el cuervo repicador: las dos líneas marcan su premio una vez", () => {
    const run = crowbell().run;
    expect(run.checked).toContain(`1:${HUNTING}`);
    expect(run.checked.filter((key) => key.startsWith("1:"))).toEqual([`1:${HUNTING}`]);
  });

  it("un premio de puntos no hace creer que el juego avisa de los demás", () => {
    const run = crowbell().run;
    expect(run.hears).toBe(false);
    expect(run.hearsPoints).toBe(true);
    // Sierraclara sigue sin marcarse sola: el juego no avisa de ella.
    expect(rewardMarksItself(run, 1, "Sierraclara")).toBe(false);
    // Y la resistencia de Beira no se da por dejada: puede que la cogiera.
    expect(missedRewards(run, 1).map((item) => item.zone)).not.toContain("Sierraclara");
    expect(leftInCampaign(run).map((item) => item.zone)).not.toContain("Sierraclara");
    expect(rewardRows(run, 1).find((row) => row.zone === "Sierraclara")?.state).toBe("pisada");
  });

  it("al volver a Sierraclara tras el cuervo, su recompensa sigue a mano", () => {
    const back = feed([area(2, "G1_2")], crowbell());
    expect(viewOf(back.run, "completa").reward).toMatchObject({ checked: false, auto: false });
  });

  it("con un premio de puntos oído, otro de puntos pisado y sin coger sí se echa en falta", () => {
    // Pisa Terrenos de caza sin matar al cuervo; luego Una le da los puntos del laúd en el pueblo.
    const run = feed([
      area(1, "G1_1"),
      level("Redention", "Exploradora", 2),
      area(10, "G1_11"),
      area(12, "G1_13_1"),
      area(15, "G1_town"),
      ...POINTS,
    ]).run;
    expect(run.checked).toContain(`1:${FARMLANDS}`);
    expect(run.checked).not.toContain(`1:${HUNTING}`);
    expect(missedRewards(run, 1).map((item) => item.zone)).toContain("Terrenos de caza");
    expect(rewardRows(run, 1).find((row) => row.zone === "Terrenos de caza")?.state).toBe("falta");
  });

  it("sin ningún premio oído, lo pisado de puntos no se da por perdido", () => {
    const run = feed([area(1, "G1_1"), level("Redention", "Exploradora", 2), area(10, "G1_11"), area(15, "G1_town")]).run;
    expect(missedRewards(run, 1).map((item) => item.zone)).not.toContain("Terrenos de caza");
  });

  it("lo oído de puntos se guarda con la partida", () => {
    const saved = sanitizeRun(JSON.parse(JSON.stringify(crowbell().run)));
    expect(saved.hearsPoints).toBe(true);
    expect(saved.hears).toBe(false);
    expect(sanitizeRun({}).hearsPoints).toBeUndefined();
  });

  it("partida de la 0.5: un mensaje de resistencia sigue diciendo que el juego avisa de todo", () => {
    const old = feed([line("16:01:46", ": Redention ha recibido +10% a la resistencia al [Resistances|hielo].")], crowbell());
    expect(old.run.hears).toBe(true);
    expect(rewardMarksItself(old.run, 1, "Mansión de Ogham")).toBe(true);
  });
});

/**
 * Luis (13-12-2026): «yo no quiero que el jugador tenga que pulsar nada». En la
 * 1.0 Cirio dio +20 de vida en la Mansión de Ogham a las 02:37 y el registro no
 * escribió nada; Geonor murió a las 02:50 y su frase sí sale. Lo que el registro
 * no puede ver no se marca, pero tampoco se pide marcar ni frena la guía.
 */
describe("recompensas de las que la 1.0 no avisa: ni se marcan ni se piden", () => {
  const mansion = () =>
    feed([
      area(1, "G1_1"),
      level("Vaalsecz", "Exploradora", 2),
      area(14, "G1_14"),
      area(15, "G1_15"),
      say("Conde Geonor", "Podrán descansar cuando mueran. ¡Sigan cavando!"),
      say("Geonor, el Lobo pútrido", "Sí… encuéntrala. Mátala… Pero primero, por favor ponle fin a la locura."),
    ]);

  it("Mansión de Ogham: Geonor muerto se marca; la vida de Cirio no se da por cogida", () => {
    const run = mansion().run;
    expect(run.bosses).toContain(`1:${MANSION}`);
    expect(run.checked).not.toContain(`1:${MANSION}`);
    const view = viewOf(run, "completa");
    expect(view.reward).toMatchObject({ text: expect.stringContaining("vida"), checked: false, auto: false });
    // El paso no espera una tecla: con el jefe muerto, se puede seguir.
    expect(stepReady(run, 1, MANSION)).toBe(true);
    expect(view.ready).toBe(true);
  });

  it("una zona pisada cuya única recompensa no avisa no frena «luego»", () => {
    // Sierraclara pisada sin marcar Beira, y vuelta al pueblo: lo siguiente no es Sierraclara.
    const run = feed([area(1, "G1_1"), level("Redention", "Exploradora", 2), area(2, "G1_2"), area(15, "G1_town")]).run;
    expect(stepReady(run, 1, CLEARFELL)).toBeNull();
    expect(viewOf(run, "completa").next?.zone).not.toBe("Sierraclara");
  });

  it("marcada a mano sigue contando como cogida", () => {
    const run = { ...mansion().run, checked: [`1:${MANSION}`] };
    expect(stepReady(run, 1, MANSION)).toBe(true);
    expect(viewOf(run, "completa").reward?.checked).toBe(true);
  });

  it("partida de la 0.5 (el juego avisaba): la recompensa sin mensaje sí frena el paso", () => {
    const heard = feed([line("16:01:46", ": Vaalsecz ha recibido +10% a la resistencia al [Resistances|hielo].")], mansion()).run;
    expect(heard.hears).toBe(true);
    expect(stepReady(heard, 1, MANSION)).toBe(false);
  });
});
