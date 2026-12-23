import type { GuideRoutePriority } from "../../src/guides/guide";
import { missionAt, recruitNote } from "../../src/guides/conquerors";
import { deathHelpOf, mapDeathHelp, mapsResistancePenalty, type DeathHelp } from "./deaths";
import { stepPart } from "./zoneParts";
import {
  BASE_CLASSES,
  BOSS_SIGNS,
  NEEDS_PICKUPS,
  PICKUPS,
  REWARD_RULES,
  REWARD_SIGNS,
  SILENT_BOSSES,
  SPEAR_ZONES,
  ZONE_NOTES,
  bossOf,
  bossesOpenedBy,
  type RewardKind,
  type RewardRule,
} from "./objectives";
import {
  FIRST_ACT,
  GUIDES,
  INTERLUDES,
  LAST_ACT,
  LAST_STORY_ACT,
  START,
  actOfCode,
  codesOfStep,
  enterZoneKnowing,
  interludeOf,
  isNewCharacter,
  moveStep,
  nextShown,
  normalizeCode,
  positionIn,
  routeOf,
  sanitize,
  skippedInFastRoute,
  stageName,
  stepsForCode,
  type Progress,
  type RouteMode,
} from "./progress";

/**
 * La partida de un personaje tal como la ve la ventanita: por dónde va, qué
 * zonas ha pisado, qué recompensas ha marcado y su nivel. Puro: cada evento
 * devuelve una partida nueva.
 */

export interface LeftBehind {
  act: number;
  items: Array<{ zone: string; reward: string }>;
  /** Se va solo tras unas cuantas zonas. */
  zonesLeft: number;
}

export interface Run {
  progress: Progress;
  /** Códigos de zona de la campaña (actos e interludios, pueblos incluidos) que ha pisado este personaje. */
  visited: string[];
  /** Recompensas marcadas como cogidas (por el registro o a mano): «acto:paso». */
  checked: string[];
  /** Entregas recibidas de las recompensas que llegan en varias (tres tatuajes): «acto:paso» → cuántas. */
  partial: Record<string, number>;
  /**
   * Entregas notadas por la frase que las acompaña (`REWARD_SIGNS`), desde la 1.0:
   * «acto:paso:entrega». Van aparte de `partial` para no contar dos veces una entrega
   * cuando el registro trae las dos señales (las partidas de la 0.5).
   */
  signs?: string[];
  /** Pasos cuyo jefe ya cayó: «acto:paso». */
  bosses: string[];
  /** Objetos recogidos que hacen falta más adelante (trozos de mapa), marcados a mano: «acto:paso». */
  pickups?: string[];
  /** Jefes u objetivos opcionales que el jugador ha marcado como hechos, a mano: «acto:paso». */
  skips?: string[];
  /** Código de la zona donde está ahora, también fuera de las guías. */
  area: string | null;
  areaLevel: number | null;
  charLevel: number | null;
  /** La clase que dice la última subida de nivel («Bruja», «Liche»). */
  className: string | null;
  /**
   * El registro ha dicho alguna recompensa de este personaje que no son puntos de pasiva
   * (resistencia, vida, espíritu…): el juego avisa de todas, y si una no consta, es que no la tiene.
   * Así era hasta la 0.5.
   */
  hears: boolean;
  /**
   * El registro ha dicho algún premio de puntos de pasiva de este personaje. La 1.0 sigue
   * escribiendo esos («Has recibido 2 puntos de habilidad pasiva de set de armas»), pero no
   * los demás: esto solo dice que no consta un premio de puntos, nada del resto.
   */
  hearsPoints?: boolean;
  leftBehind: LeftBehind | null;
  /** Acaba de pasar de acto (o al interludio 1): cuánto le baja la resistencia. Se va solo tras unas zonas. */
  resistDrop?: ResistDrop | null;
  /** Cuántas veces ha muerto en la zona donde está (`code`). Se olvida al irse a otra que no sea el pueblo. */
  /** `accepted`: pulsó «Aceptar» en la ayuda al morir; en esta zona no se le repite. */
  deaths?: { code: string; count: number; accepted?: true } | null;
  /** Ya pisó un mapa o el pueblo del final del juego: el aviso de sus resistencias sale solo la primera vez. */
  mapsSeen?: boolean;
  /** Misiones del atlas marcadas a mano como hechas (su id en los archivos del juego). */
  atlas?: string[];
  /**
   * Hasta dónde llegó: su último paso en el acto más lejano que ha pisado. La
   * guía puede estar más atrás (ha vuelto a por algo que se dejó); al regresar
   * a ese acto sigue desde aquí.
   */
  front?: { act: number; index: number };
}

/**
 * Lo que dice la ventanita cuando se acaba la guía. Con los interludios (0.5)
 * se acababa la campaña con el interludio 3; en la 1.0, con el acto 6. Luego vienen los mapas.
 */
export function guideEndTexts(): { done: string; short: string; after: string; end: string } {
  return INTERLUDES
    ? {
        done: "✓ Campaña acabada: aquí termina la guía.",
        short: "✓ Campaña acabada",
        after: "Luego: nada más (campaña acabada)",
        end: "Fin de la guía (actos e interludios)",
      }
    : {
        done: `✓ Acto ${LAST_STORY_ACT} hecho: campaña acabada. Ahora, los mapas.`,
        short: "✓ Campaña acabada",
        after: "Luego: los mapas (campaña acabada)",
        end: `Fin de la guía (actos 1 a ${LAST_STORY_ACT})`,
      };
}

/** El último paso con guía está hecho (su jefe y su recompensa): no queda guía. Con los interludios, no queda campaña. */
export function campaignFinished(run: Pick<Run, "checked" | "bosses"> & Partial<Pick<Run, "hears">>): boolean {
  return stepReady(run, LAST_ACT, routeOf(LAST_ACT).length - 1) === true;
}

/** Hasta dónde llegó (`Run.front`); en una partida que aún no lo tiene apuntado, donde va la guía. */
export function frontOf(run: Pick<Run, "progress" | "front" | "checked" | "bosses">): { act: number; index: number } {
  // Con la campaña acabada, lo más lejos es el final: aunque la guía vuelva a un paso anterior de
  // ese mismo interludio (a por una recompensa que se saltó), ya no hay «donde ibas» al que regresar.
  if (campaignFinished(run)) return { act: LAST_ACT, index: routeOf(LAST_ACT).length - 1 };
  const front = run.front;
  if (front && (front.act > run.progress.act || (front.act === run.progress.act && front.index === run.progress.index))) return front;
  // En el mismo acto la guía manda (zonas en otro orden, una tecla); y nunca va por delante de lo más lejano.
  return { act: run.progress.act, index: run.progress.index };
}

/**
 * ¿Va la guía por detrás de lo más lejos que llegó? En un acto anterior, siempre. Dentro del
 * mismo acto la guía manda y no hay «detrás»… salvo con la campaña acabada: ahí el final es
 * fijo, y un paso anterior del último interludio es tan «volver atrás» como uno del acto 1.
 * Caso real (16-9-2026): acabó, volvió a Cavernas aulladoras a por sus 2 puntos y desde
 * entonces cada pueblo decía «Interludio 3 · paso 4» y cada prueba «vuelve a Cavernas aulladoras».
 */
function isBehind(progress: Progress, front: { act: number; index: number }, finished: boolean): boolean {
  return progress.act < front.act || (finished && progress.act === front.act && progress.index !== front.index);
}

/** Con la guía donde está, hasta dónde ha llegado: lo de antes, o el paso de ahora si está igual de lejos o más. */
function frontAfter(front: { act: number; index: number }, progress: Progress): { act: number; index: number } {
  return progress.act >= front.act ? { act: progress.act, index: progress.index } : front;
}

/**
 * «Acto» que hace de los mapas en el aviso de resistencias. Era el que iba tras
 * el último interludio (4 + 3 + 1); se queda en 8 aunque la 1.0 los quitara,
 * para que un aviso guardado siga siendo el de los mapas.
 */
export const MAPS_STAGE = 8;

/** El acto al que se llega (5 = el interludio 1) y cuántas zonas le quedan al aviso. */
export interface ResistDrop {
  into: number;
  zonesLeft: number;
}

/**
 * Cómo se llama en la guía la tarjeta de ese acto. Los tres interludios
 * comparten una («Interludios») y solo se avisa al entrar en el primero: en
 * el 2 y el 3 no hay tarjeta, luego no hay aviso.
 */
function resistanceCard(into: number): string | null {
  if (into === MAPS_STAGE) return "Mapas";
  const interlude = interludeOf(into);
  if (interlude === null) return `Acto ${into}`;
  return interlude === 1 ? "Interludios" : null;
}

/**
 * Lo que la guía del acto 1 dice que quita cada acto («Acto 2» → «−10 %»).
 * Sale de sus tarjetas de «Resistencias»: aquí no se escribe ninguna cifra.
 */
function resistancePenalty(into: number): string | null {
  if (into === MAPS_STAGE) return mapsResistancePenalty();
  const cards = GUIDES.flatMap((guide) => guide.blocks).find((block) => block.id === "resistencias")?.cards ?? [];
  const title = resistanceCard(into);
  return title === null ? null : (cards.find((card) => card.title === title)?.text ?? null);
}

/**
 * El aviso al cambiar de acto: «Acto 3: la penalización de resistencias es ya
 * de −20 %. Mira tu hoja: apunta a un 30 % en fuego, hielo y rayo». Null si la
 * guía no dice nada de ese acto.
 */
export function resistanceNotice(drop: ResistDrop | null | undefined): string | null {
  if (!drop) return null;
  const penalty = resistancePenalty(drop.into);
  if (!penalty) return null;
  const target = GUIDES[0]?.check.elemental;
  const where = resistanceCard(drop.into);
  // El «apunta a un 30 %» de la guía es para la campaña: de los mapas no da cifra, y no se inventa.
  const aim =
    typeof target === "number" && drop.into !== MAPS_STAGE
      ? ` Mira tu hoja: apunta a un ${target} % en fuego, hielo y rayo.`
      : " Mira tus resistencias de fuego, hielo y rayo en tu hoja.";
  return `${where}: la penalización de resistencias es ya de ${penalty}.${aim}`;
}

/** El tope normal de una resistencia: el que hay que llevar a los mapas. */
const RESIST_CAP = 75;

/** Una fila de la tabla «Resistencias por acto». Todo en puntos: 30 = 30 %. */
export interface ResistStage {
  label: string;
  /** Lo que el juego quita en ese tramo. */
  penalty: number;
  /** Lo que conviene leer en la hoja del personaje (fuego, hielo y rayo, cada una). */
  sheet: number;
  /** Lo que tienen que sumar equipo, árbol y recompensas para leer eso. */
  gear: number;
  /** Es el tramo donde está. */
  now: boolean;
}

/**
 * Las resistencias que hacen falta en cada acto y en los mapas. Las cifras de lo
 * que quita cada uno salen de las tarjetas de la guía del acto 1, y el 30 %, de
 * lo que cada guía pide para su jefe final: aquí solo se suman. El 75 % de los
 * mapas es el tope del juego. Vacía con las tablas de la 0.5 (los interludios).
 */
export function resistanceStages(now: number | null): ResistStage[] {
  if (INTERLUDES) return [];
  const row = (into: number, label: string, sheet: number): ResistStage => {
    const penalty = Number(/\d+/.exec(resistancePenalty(into) ?? "")?.[0] ?? 0);
    return { label, penalty, sheet, gear: sheet + penalty, now: now === into };
  };
  return [
    ...GUIDES.map((guide) => row(guide.act, `Acto ${guide.act}`, guide.check.elemental)),
    row(MAPS_STAGE, "Mapas", RESIST_CAP),
  ];
}

/** Lo que pide tu tramo, para la línea fija («Resistencias, acto 2: 30 % en fuego, hielo y rayo»). Null fuera de la campaña. */
export function resistanceLine(stages: ResistStage[]): string | null {
  const here = stages.find((stage) => stage.now);
  return here ? `${here.sheet} % en fuego, hielo y rayo` : null;
}

export const NEW_RUN: Run = {
  progress: START,
  visited: [],
  checked: [],
  partial: {},
  bosses: [],
  pickups: [],
  skips: [],
  area: null,
  areaLevel: null,
  charLevel: null,
  className: null,
  hears: false,
  leftBehind: null,
  resistDrop: null,
  deaths: null,
};

const LEFT_BEHIND_ZONES = 3;
/** El pueblo, la primera zona y la segunda: lo justo para verlo y mirar la hoja. */
const RESIST_DROP_ZONES = 3;

const stepKey = (act: number, index: number) => `${act}:${index}`;

/** La recompensa del paso son solo puntos de pasiva: el juego avisa de esos también en la 1.0. */
function onlyPoints(rule: RewardRule): boolean {
  const kinds = rule.kinds ?? [];
  return rule.anyIn === undefined && kinds.length > 0 && kinds.every((kind) => kind === "puntos");
}

/**
 * ¿Se sabría si este personaje tiene la recompensa del paso? Sí cuando el
 * juego la anuncia con un mensaje y el registro ya ha dicho alguna de las
 * suyas. La ascendencia no cuenta: solo se nota si se le ve cambiar de clase.
 * Con solo premios de puntos oídos (la 1.0), solo se saben los de puntos.
 */
function wouldBeKnown(run: Pick<Run, "hears" | "hearsPoints">, act: number, zone: string): boolean {
  const rule = REWARD_RULES[act]?.[zone];
  if (!rule) return false;
  if (run.hears) return rule.anyIn !== undefined || (rule.kinds ?? []).some((kind) => kind !== "ascendencia");
  return run.hearsPoints === true && onlyPoints(rule);
}

/**
 * Lo permanente de un acto que se quedó sin hacer: zonas clave que no pisaste
 * y, cuando se sabe, las que pisaste sin llevarte la recompensa.
 */
export function missedRewards(
  run: Pick<Run, "visited" | "checked" | "hears"> & Partial<Pick<Run, "hearsPoints" | "partial" | "signs">>,
  act: number,
  /** Solo hasta este paso: lo de más adelante aún no se ha dejado. Sin él, el acto entero. */
  upTo?: number,
): LeftBehind["items"] {
  const visited = new Set(run.visited);
  return routeOf(act).flatMap((step, index) => {
    if (upTo !== undefined && index > upTo) return [];
    if (step.priority !== "clave" || !step.reward) return [];
    if (run.checked.includes(stepKey(act, index))) return [];
    const stepped = codesOfStep(act, index).some((code) => visited.has(code));
    if (stepped && !wouldBeKnown(run, act, step.zone)) return [];
    // A medias (dos tatuajes de tres) se dice cuántas lleva: no es lo mismo que no tener ninguna.
    const got = deliveries(run, act, index);
    const times = REWARD_RULES[act]?.[step.zone]?.times ?? 1;
    const reward = times > 1 && got > 0 ? `${step.reward}: llevas ${Math.min(got, times)} de ${times}` : step.reward;
    return [{ zone: step.zone, reward }];
  });
}

/**
 * Lo que quedó sin coger hasta donde llegó el personaje, vaya por donde vaya
 * ahora la guía: quien ya acabó vuelve a un pueblo del acto 1 a comprar, y la
 * guía se va con él. Cuenta los actos de los que el registro sabe algo,
 * enteros, y el último hasta el paso anterior al más lejano que pisó: ese aún
 * lo está haciendo. Con la campaña acabada (pisó el último paso del último
 * interludio), todo.
 */
export function leftInCampaign(
  run: Pick<Run, "visited" | "checked" | "hears"> & Partial<Pick<Run, "hearsPoints" | "partial" | "signs">>,
): Array<{ act: number; zone: string; reward: string }> {
  const visited = new Set(run.visited);
  const acts = Array.from({ length: LAST_ACT - FIRST_ACT + 1 }, (_, offset) => FIRST_ACT + offset).filter((act) =>
    actSeen(run, act),
  );
  const last = acts.at(-1);
  if (last === undefined) return [];
  const furthest = routeOf(last).reduce(
    (far, _, index) => (codesOfStep(last, index).some((code) => visited.has(code)) ? index : far),
    -1,
  );
  const finished = last === LAST_ACT && furthest === routeOf(last).length - 1;
  return acts.flatMap((act) =>
    missedRewards(run, act, act !== last || finished ? undefined : furthest - 1).map((item) => ({ act, ...item })),
  );
}

/**
 * ¿Está hecho todo lo que se puede comprobar de ese paso (recompensa cogida,
 * jefe vencido)? Null si el paso no tiene nada que comprobar. Los jefes que no
 * hablan no cuentan aquí: una casilla a mano que se olvida no debe mover la guía.
 * Tampoco la recompensa que el registro no puede ver (la 1.0 ya no avisa de la
 * mayoría): sin marcarla nadie, el paso no se queda esperando una tecla (13-12-2026).
 * El jefe sin frase que se sabe muerto al entrar en la zona que abre (`opens`) cuenta solo ya
 * marcado: entre matarlo y llegar allí (el rey del óxido: valle, bosque, enredo) no
 * se sabe nada, y «Luego» no debe mandar otra vez a su zona.
 */
export function stepReady(
  run: Pick<Run, "checked" | "bosses"> & Partial<Pick<Run, "hears">>,
  act: number,
  index: number,
): boolean | null {
  const step = routeOf(act)[index];
  if (!step) return null;
  const key = stepKey(act, index);
  const rewardSeen = run.checked.includes(key) || rewardMarksItself({ hears: run.hears === true }, act, step.zone);
  const sign = BOSS_SIGNS[act]?.[step.zone];
  const bossDead = run.bosses.includes(key);
  const goals = [
    ...(step.reward && rewardSeen ? [run.checked.includes(key)] : []),
    ...(sign && (sign.lines.length > 0 || bossDead) ? [bossDead] : []),
  ];
  return goals.length > 0 ? goals.every(Boolean) : null;
}

/**
 * Entrar en una zona que solo se abre con todos los objetos de un grupo los da
 * por cogidos: nadie pisa Punta del botín sin los cuatro trozos de mapa. Caso
 * real (25-11-2026): con la isla ya hecha seguía diciendo «llevas 1 marcado».
 */
function provenPickups(had: string[], act: number | null, code: string): string[] {
  if (act === null) return had;
  const groups = stepsForCode(act, code).flatMap((index) => NEEDS_PICKUPS[act]?.[routeOf(act)[index]!.zone] ?? []);
  if (groups.length === 0) return had;
  const missing = routeOf(act).flatMap((step, index) => {
    const group = PICKUPS[act]?.[step.zone]?.group;
    return group !== undefined && groups.includes(group) && !had.includes(stepKey(act, index)) ? [stepKey(act, index)] : [];
  });
  return missing.length > 0 ? [...had, ...missing] : had;
}

/**
 * Entra en una zona (línea «Generating level N area "X"» de Client.txt).
 * `guessNew`: sin saber quién juega, volver a la orilla del río desde un acto
 * posterior se toma por un personaje nuevo. Con el personaje ya nombrado no
 * hace falta adivinar: puede volver allí sin perder su partida.
 */
export function onArea(original: Run, code: string, level: number, guessNew = true): Run {
  if (guessNew && isNewCharacter(original.progress, code)) {
    // El nivel se sabrá con su primera subida; hasta entonces, en blanco.
    return onArea(NEW_RUN, code, level);
  }
  // Antes que nada: si esta zona solo se abre con un jefe muerto, ese jefe ya está hecho.
  const run = onOpened(original, code);
  const act = actOfCode(code);
  const front = frontOf(run);
  const finished = campaignFinished(run);
  const isDone = (stepAct: number, index: number) => stepReady(run, stepAct, index) === true;
  const frontProgress: Progress = { ...front, outside: false };
  // Ha vuelto atrás (a por una recompensa que se dejó, a una prueba de ascendencia) y la guía se fue con él:
  // - al regresar al acto donde iba, sigue desde donde lo dejó, no desde su primer paso;
  // - en un pueblo o una zona de paso de un acto ya pasado, sin estar haciendo nada en ese acto, también;
  // - y en su guarida, en un mapa o en el pueblo del final, lo mismo: lo de atrás ya está hecho.
  // - con la campaña acabada, igual dentro del último interludio: su pueblo vuelve al final.
  const behind = isBehind(run.progress, front, finished);
  const progress =
    act === null
      ? { ...(behind && (isEndgamePlace(code) || isRestPlace(code)) ? frontProgress : run.progress), outside: true }
      : act === front.act && behind
        ? enterZoneKnowing(frontProgress, code, isDone)
        : act < front.act && act !== run.progress.act && (/_town$/i.test(code) || stepsForCode(act, code).length === 0)
          ? frontProgress
          : enterZoneKnowing(run.progress, code, isDone);
  const visited =
    act !== null && !run.visited.includes(normalizeCode(code))
      ? [...run.visited, normalizeCode(code)]
      : run.visited;

  // Al dejar un acto (pasar al siguiente, o de un interludio al otro), se mira
  // qué recompensa para siempre se quedó atrás.
  // En los actos, «llegar» es que la guía cambie de acto. En los interludios el
  // pueblo no mueve la guía, así que «llegar» es pisar por primera vez
  // cualquier zona suya (el pueblo, casi siempre): se avisa una vez y de lo
  // que quedó en el tramo de justo antes.
  const firstOfItsAct = act !== null && !run.visited.some((seen) => actOfCode(seen) === act);
  // Solo al llegar más lejos que nunca: volver a un acto por el que ya pasó no es llegar a él.
  const leftAct =
    act === null || act <= front.act
      ? null
      : act <= LAST_STORY_ACT
        ? front.act
        : firstOfItsAct
          ? act - 1
          : null;
  let leftBehind = run.leftBehind
    ? run.leftBehind.zonesLeft > 1
      ? { ...run.leftBehind, zonesLeft: run.leftBehind.zonesLeft - 1 }
      : null
    : null;
  if (leftAct !== null) {
    // De un tramo que el registro no vio (se cortó, otro equipo) no se afirma nada.
    const known = leftAct < LAST_STORY_ACT || actSeen({ visited }, leftAct);
    const items = known
      ? missedRewards({ visited, checked: run.checked, hears: run.hears, hearsPoints: run.hearsPoints, partial: run.partial, signs: run.signs }, leftAct)
      : [];
    leftBehind = items.length > 0 ? { act: leftAct, items, zonesLeft: LEFT_BEHIND_ZONES } : null;
  }
  // Y se avisa de cuánto baja la resistencia en el acto al que llega: es
  // cuando un novato empieza a morir sin saber por qué. Dura unas zonas.
  let resistDrop = run.resistDrop
    ? run.resistDrop.zonesLeft > 1
      ? { ...run.resistDrop, zonesLeft: run.resistDrop.zonesLeft - 1 }
      : null
    : null;
  if (leftAct !== null && act !== null) {
    resistDrop = resistancePenalty(act) ? { into: act, zonesLeft: RESIST_DROP_ZONES } : null;
  }
  // Lo mismo la primera vez que llega al final del juego (un mapa o su pueblo): ahí quita más que nunca.
  const inEndgame = act === null && isEndgamePlace(code);
  if (inEndgame && run.mapsSeen !== true && resistancePenalty(MAPS_STAGE)) {
    resistDrop = { into: MAPS_STAGE, zonesLeft: RESIST_DROP_ZONES };
  }
  // El nivel de un pueblo no dice nada de lo duro que es el acto: se queda el de la última zona.
  // Salvo que el pueblo sea de otro acto que esa zona (vuelves de la mansión del acto 1 al
  // interludio): ese nivel ya no viene a cuento, y no se enseña ninguno hasta la zona siguiente.
  const sameActAsBefore = run.area !== null && actOfCode(run.area) === act;
  const areaLevel = act === null ? run.areaLevel : /_town$/i.test(code) ? (sameActAsBefore ? run.areaLevel : null) : level;
  const pickups = provenPickups(run.pickups ?? [], act, code);
  // Tras morir, el juego vuelve a apuntar la misma zona; y entre intento e intento
  // se pasa por el pueblo. Las muertes solo se olvidan al entrar en otra zona.
  // En un mapa lo que hay entre intento e intento es la guarida (88 de 143 muertes en mapas del
  // registro real; las otras vuelven al mismo mapa).
  const between = /_town$/i.test(code) || (run.deaths !== null && run.deaths !== undefined && isMap(run.deaths.code) && /^Hideout/i.test(code));
  const deaths = run.deaths && (run.deaths.code === normalizeCode(code) || between) ? run.deaths : null;
  return {
    ...run,
    progress,
    visited,
    pickups,
    area: normalizeCode(code),
    areaLevel,
    leftBehind,
    resistDrop,
    deaths,
    ...(inEndgame || run.mapsSeen === true ? { mapsSeen: true } : {}),
    front: act === null || finished ? front : frontAfter(front, progress),
  };
}

/** El personaje ha muerto (línea «Fulano ha muerto.» de Client.txt): una más en la zona donde está. */
export function onDeath(run: Run): Run {
  // En el pueblo o en la guarida no se muere peleando: no cuenta.
  if (!run.area || /_town$/i.test(run.area) || /^Hideout/i.test(run.area)) return run;
  const here = run.deaths?.code === run.area ? run.deaths : null;
  return { ...run, deaths: { code: run.area, count: (here?.count ?? 0) + 1, ...(here?.accepted ? { accepted: true as const } : {}) } };
}

/**
 * El juego dice que recibiste una recompensa para siempre: se marca sola la
 * del paso al que corresponde, en el acto donde estás. Si hay dos pasos con
 * la misma (dos libros de 2 puntos), gana el de la zona donde estás; si no,
 * el primero que ya pisaste.
 */
export function onReward(run: Run, kind: RewardKind): Run {
  const area = run.area;
  if (!area) return run;
  // Fuera de la campaña solo cuenta lo que se entrega allí: el libro de la Bestia
  // se lee muchas veces ya en el Refugio del zigurat (`where` del paso).
  const areaAct = actOfCode(area);
  const visited = new Set(run.visited);
  const openIn = (act: number) =>
    routeOf(act).flatMap((step, index) => {
      const rule = REWARD_RULES[act]?.[step.zone];
      if (!rule || !step.reward || run.checked.includes(stepKey(act, index))) return [];
      return [{ act, index, rule, codes: codesOfStep(act, index) }];
    });
  // Lo que se entrega en el pueblo de otro acto: los 2 puntos del final de los
  // interludios los da El Encapuchado en Marca del rey. Solo si ya pisaste la
  // zona de ese paso; si no, el mensaje es de un paso del acto donde estás.
  const elsewhere = Array.from({ length: LAST_ACT - FIRST_ACT + 1 }, (_, offset) => FIRST_ACT + offset)
    .filter((act) => act !== areaAct)
    .flatMap(openIn)
    .find(
      (item) => item.rule.kinds?.includes(kind) && item.rule.where?.includes(area) && item.codes.some((code) => visited.has(code)),
    );
  if (areaAct === null && !elsewhere) return run;
  const open = elsewhere || areaAct === null ? [] : openIn(areaAct);
  const sameKind = open.filter((item) => item.rule.kinds?.includes(kind));
  const pick =
    elsewhere ??
    sameKind.find((item) => item.codes.includes(area) || item.rule.where?.includes(area)) ??
    sameKind.find((item) => item.codes.some((code) => visited.has(code))) ??
    sameKind[0] ??
    (kind === "puntos" ? undefined : open.find((item) => item.rule.anyIn?.includes(area)));
  // Un premio de puntos solo dice que el juego avisa de los puntos: la 1.0 calla los demás.
  const heard: Partial<Run> = kind === "puntos" ? { hearsPoints: true } : { hears: true };
  if (!pick) return (kind === "puntos" ? run.hearsPoints : run.hears) ? run : { ...run, ...heard };
  const key = stepKey(pick.act, pick.index);
  const times = pick.rule.times ?? 1;
  if (times === 1) return { ...run, ...heard, checked: [...run.checked, key] };
  // Llega en varias entregas (los tres tatuajes): se cuenta cada mensaje y
  // solo el último la da por cogida. Caso real (24-11-2026): con el primer
  // tatuaje la ventanita decía que ya estaban los tres.
  const partial = { ...run.partial, [key]: (run.partial[key] ?? 0) + 1 };
  const got = deliveries({ partial, signs: run.signs }, pick.act, pick.index);
  return { ...run, ...heard, partial, checked: got >= times ? [...run.checked, key] : run.checked };
}

/**
 * Entregas de la recompensa de un paso: por mensaje o por frase, la cuenta mayor.
 * Una partida de la 0.5 tiene las dos por cada tatuaje; una de la 1.0, solo frases.
 */
function deliveries(run: Partial<Pick<Run, "partial" | "signs">>, act: number, index: number): number {
  const key = stepKey(act, index);
  const heard = (run.signs ?? []).filter((sign) => sign.startsWith(`${key}:`)).length;
  return Math.max(run.partial?.[key] ?? 0, heard);
}

/**
 * Se oyó la frase que acompaña a una entrega de la recompensa de un paso (`REWARD_SIGNS`),
 * estando en su zona. No toca `hears`: que se oiga una frase no dice que el juego avise de las demás.
 */
export function onRewardSign(run: Run, act: number, zone: string, part: string): Run {
  const index = routeOf(act).findIndex((step) => step.zone === zone);
  if (index < 0 || !run.area || !codesOfStep(act, index).includes(run.area)) return run;
  const key = stepKey(act, index);
  const sign = `${key}:${part}`;
  if (run.checked.includes(key) || (run.signs ?? []).includes(sign)) return run;
  const signs = [...(run.signs ?? []), sign];
  const times = REWARD_RULES[act]?.[zone]?.times ?? 1;
  const done = deliveries({ partial: run.partial, signs }, act, index) >= times;
  return { ...run, signs, checked: done ? [...run.checked, key] : run.checked };
}

/** Tras juntar dos partidas del mismo personaje: la que llega en varias entregas y ya las suma todas, cogida. */
export function settleDeliveries(run: Run): Run {
  const done = Object.keys(REWARD_RULES).flatMap((actKey) => {
    const act = Number(actKey);
    return routeOf(act).flatMap((step, index) => {
      const times = REWARD_RULES[act]?.[step.zone]?.times ?? 1;
      const key = stepKey(act, index);
      return times > 1 && !run.checked.includes(key) && deliveries(run, act, index) >= times ? [key] : [];
    });
  });
  return done.length > 0 ? { ...run, checked: [...run.checked, ...done] } : run;
}

/** Cuántas entregas lleva y cuántas son, si la recompensa del paso llega en varias. */
export function rewardProgress(
  run: Partial<Pick<Run, "partial" | "signs">>,
  act: number,
  index: number,
): { got: number; of: number } | null {
  const times = REWARD_RULES[act]?.[routeOf(act)[index]?.zone ?? ""]?.times ?? 1;
  return times > 1 ? { got: Math.min(deliveries(run, act, index), times), of: times } : null;
}

/**
 * ¿Se marca sola la recompensa de este paso? Hasta la 0.5, todas las de la tabla (el juego
 * avisaba al darlas); en la 1.0, los puntos de pasiva (aún los avisa), la ascendencia y las
 * que tienen frase. Si el registro ya ha dicho de este personaje una recompensa que no son
 * puntos, el juego vuelve a avisar de todo: todas.
 */
export function rewardMarksItself(run: Pick<Run, "hears">, act: number, zone: string): boolean {
  const rule = REWARD_RULES[act]?.[zone];
  if (!rule) return false;
  if (INTERLUDES || run.hears || REWARD_SIGNS[act]?.[zone] || onlyPoints(rule)) return true;
  return rule.kinds?.includes("ascendencia") === true;
}

/**
 * Entró en una zona que el juego solo abre con un jefe ya muerto (`opens`): el
 * rey del óxido no dice nada al caer, pero sin él no se llega al enredo sombrío.
 * Solo si el personaje pisó antes la zona de ese jefe: llegar por el portal de
 * otro del grupo no dice nada de su propio jefe.
 */
function onOpened(run: Run, code: string): Run {
  let bosses = run.bosses;
  for (const { act, zone } of bossesOpenedBy(normalizeCode(code))) {
    const index = routeOf(act).findIndex((step) => step.zone === zone);
    if (index < 0) continue;
    const key = stepKey(act, index);
    if (bosses.includes(key) || !codesOfStep(act, index).some((seen) => run.visited.includes(seen))) continue;
    bosses = [...bosses, key];
  }
  return bosses === run.bosses ? run : { ...run, bosses };
}

/** Se oyó la frase que solo se dice con el jefe de ese paso vencido, y estás en su zona. */
export function onBoss(run: Run, act: number, zone: string): Run {
  const index = routeOf(act).findIndex((step) => step.zone === zone);
  if (index < 0 || !run.area || !codesOfStep(act, index).includes(run.area)) return run;
  const key = stepKey(act, index);
  return run.bosses.includes(key) ? run : { ...run, bosses: [...run.bosses, key] };
}

/** El Encapuchado apareció junto a un jefe recién muerto: es el de la isla donde estás. */
export function onSpearBoss(run: Run): Run {
  return SPEAR_ZONES.zones.reduce((next, zone) => onBoss(next, SPEAR_ZONES.act, zone), run);
}

/**
 * ¿Aparecerá el Encapuchado al caer el jefe de esta isla? Solo en las tres
 * primeras: con los tres trozos del arma ya no vuelve.
 */
function spearComes(run: Pick<Run, "bosses">, act: number, zone: string): boolean {
  if (act !== SPEAR_ZONES.act || !SPEAR_ZONES.zones.includes(zone)) return false;
  const dead = SPEAR_ZONES.zones.filter((other) =>
    run.bosses.includes(stepKey(act, routeOf(act).findIndex((step) => step.zone === other))),
  );
  return dead.length < SPEAR_ZONES.pieces;
}

/**
 * Marca o desmarca a mano el jefe del paso que se ve: el que no habla (no hay
 * otra forma de saberlo) o el que sí, por si el registro no lo dijo.
 */
export function onToggleBoss(run: Run): Run {
  const { act, index } = run.progress;
  if (!bossOf(act, routeOf(act)[index]?.zone ?? "")) return run;
  const key = stepKey(act, index);
  const bosses = run.bosses.includes(key) ? run.bosses.filter((item) => item !== key) : [...run.bosses, key];
  return { ...run, bosses };
}

/**
 * La tecla Fin: marca lo que el paso deja marcar a mano. Si su jefe no habla,
 * el jefe (su recompensa, si la tiene, ya se marca sola); si no, la recompensa.
 * Y si el paso no tiene recompensa, su jefe u objetivo aunque se marque solo:
 * por si el registro no lo dijo (Punta del botín con el juego en inglés).
 * Así se marca sin ratón, también con la ventanita minimizada.
 */
export function onMarkStep(run: Run): Run {
  const { act, index } = run.progress;
  const step = routeOf(act)[index];
  // Sin recompensa ni jefe que marcar, lo único que deja marcar el paso es su opcional.
  if (step?.skip && !step.reward && !bossOf(act, step.zone)) return onToggleSkip(run);
  return SILENT_BOSSES[act]?.[step?.zone ?? ""] || !step?.reward ? onToggleBoss(run) : onToggleReward(run);
}

/**
 * Marca o desmarca a mano el jefe u objetivo opcional del paso que se ve. El
 * registro no dice cuándo caen (no dan nada), así que solo se sabe si lo marca
 * el jugador. Nunca frena la guía: sin marcar, el paso se puede dar por hecho igual.
 */
export function onToggleSkip(run: Run): Run {
  const { act, index } = run.progress;
  if (!routeOf(act)[index]?.skip) return run;
  const key = stepKey(act, index);
  const had = run.skips ?? [];
  return { ...run, skips: had.includes(key) ? had.filter((item) => item !== key) : [...had, key] };
}

/** Marca o desmarca a mano el objeto que se recoge en el paso que se ve (un trozo de mapa). */
export function onTogglePickup(run: Run): Run {
  const { act, index } = run.progress;
  if (!PICKUPS[act]?.[routeOf(act)[index]?.zone ?? ""]) return run;
  const key = stepKey(act, index);
  const had = run.pickups ?? [];
  return { ...run, pickups: had.includes(key) ? had.filter((item) => item !== key) : [...had, key] };
}

/** Cuántos objetos de ese grupo lleva marcados y cuántos son («2 de 4» trozos de mapa). */
export function pickupCount(run: Pick<Run, "pickups">, act: number, group: string): { got: number; of: number } {
  const had = new Set(run.pickups ?? []);
  const steps = routeOf(act).flatMap((step, index) => (PICKUPS[act]?.[step.zone]?.group === group ? [stepKey(act, index)] : []));
  return { got: steps.filter((key) => had.has(key)).length, of: steps.length };
}

/** El primer paso de ascendencia sin marcar, en cualquier acto. */
function ascendancyStep(run: Run): string | null {
  for (let act = FIRST_ACT; act <= LAST_ACT; act += 1) {
    const index = routeOf(act).findIndex(
      (step, at) => REWARD_RULES[act]?.[step.zone]?.kinds?.includes("ascendencia") && !run.checked.includes(stepKey(act, at)),
    );
    if (index >= 0) return stepKey(act, index);
  }
  return null;
}

/**
 * Sube de nivel (línea «Exiliada (Liche) es ahora nivel 33»). Si la clase
 * pasa de una sin ascender a otra que no lo es, ha ascendido: se marca sola.
 */
export function onLevel(run: Run, level: number, className: string | null = null): Run {
  const ascended =
    run.className !== null && className !== null && BASE_CLASSES.has(run.className) && !BASE_CLASSES.has(className);
  const key = ascended ? ascendancyStep(run) : null;
  return {
    ...run,
    charLevel: level,
    className: className ?? run.className,
    checked: key ? [...run.checked, key] : run.checked,
  };
}

export function onMove(run: Run, delta: 1 | -1, mode: RouteMode): Run {
  const progress = moveStep(run.progress, delta, mode);
  // Corregir la guía a mano hacia delante mueve también hasta dónde llegó; hojear hacia atrás, no.
  return { ...run, progress, front: frontAfter(frontOf(run), progress) };
}

/** Marca o desmarca la recompensa del paso que se ve. */
export function onToggleReward(run: Run): Run {
  const { act, index } = run.progress;
  if (!routeOf(act)[index]?.reward) return run;
  const key = stepKey(act, index);
  const checked = run.checked.includes(key) ? run.checked.filter((item) => item !== key) : [...run.checked, key];
  return { ...run, checked };
}

/** Marca o desmarca a mano una misión del atlas: el registro no dice cuándo se completa. */
export function onToggleAtlas(run: Run, id: string): Run {
  const had = run.atlas ?? [];
  return { ...run, atlas: had.includes(id) ? had.filter((item) => item !== id) : [...had, id] };
}

/** La ✕ del aviso de resistencias: ya lo ha leído. */
export function onDismissResistNotice(run: Run): Run {
  return run.resistDrop ? { ...run, resistDrop: null } : run;
}

/** «Aceptar» en la ayuda al morir: leída. No vuelve a salir en esta zona; en otra, sí. */
export function onAcceptDeathHelp(run: Run): Run {
  return run.deaths && !run.deaths.accepted ? { ...run, deaths: { ...run.deaths, accepted: true } } : run;
}

/** La ✕ del aviso «te dejaste…»: ya lo ha leído (las recompensas siguen en el resumen del acto). */
export function onDismissLeftBehind(run: Run): Run {
  return run.leftBehind ? { ...run, leftBehind: null } : run;
}

export function onDismissNotice(run: Run): Run {
  return { ...run, leftBehind: null, resistDrop: null };
}

function validFront(value: unknown): value is { act: number; index: number } {
  const front = value as { act?: unknown; index?: unknown } | null | undefined;
  const act = Number(front?.act);
  const index = Number(front?.index);
  return Number.isInteger(act) && Number.isInteger(index) && index >= 0 && index < routeOf(act).length;
}

/** Una partida guardada que ya no encaja vuelve a empezar sin romper nada. */
export function sanitizeRun(value: unknown): Run {
  const raw = (value ?? {}) as Partial<Run> & { progress?: unknown };
  const strings = (list: unknown) => (Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : []);
  const level = (item: unknown) => (typeof item === "number" && Number.isInteger(item) && item > 0 && item <= 100 ? item : null);
  return {
    progress: sanitize(raw.progress),
    visited: strings(raw.visited),
    checked: strings(raw.checked),
    partial: Object.fromEntries(
      Object.entries(raw.partial && typeof raw.partial === "object" ? raw.partial : {}).filter(
        (entry): entry is [string, number] => Number.isInteger(entry[1]) && (entry[1] as number) > 0,
      ),
    ),
    bosses: strings(raw.bosses),
    ...(strings(raw.signs).length > 0 ? { signs: strings(raw.signs) } : {}),
    pickups: strings(raw.pickups),
    skips: strings(raw.skips),
    area: typeof raw.area === "string" ? raw.area : null,
    areaLevel: level(raw.areaLevel),
    charLevel: level(raw.charLevel),
    className: typeof raw.className === "string" ? raw.className : null,
    hears: raw.hears === true,
    ...(raw.hearsPoints === true ? { hearsPoints: true } : {}),
    ...(raw.mapsSeen === true ? { mapsSeen: true } : {}),
    ...(strings(raw.atlas).length > 0 ? { atlas: strings(raw.atlas).slice(0, 60) } : {}),
    ...(validFront(raw.front) ? { front: { act: raw.front.act, index: raw.front.index } } : {}),
    leftBehind: null,
    resistDrop: null,
    deaths:
      raw.deaths && typeof raw.deaths.code === "string" && Number.isInteger(raw.deaths.count) && raw.deaths.count > 0
        ? { code: raw.deaths.code, count: raw.deaths.count, ...(raw.deaths.accepted === true ? { accepted: true as const } : {}) }
        : null,
  };
}

// ---------------------------------------------------------------------------
// Lo que pinta la ventanita
// ---------------------------------------------------------------------------

/**
 * Diferencia de nivel: 3 o más por debajo de la zona ya se nota; 6, mucho.
 * 15 o más casi siempre es otro personaje (el registro no dice con cuál
 * juegas): mejor no decir nada que avisar mal.
 */
export type LevelState = "ok" | "bajo" | "muy-bajo";

export function levelState(areaLevel: number | null, charLevel: number | null): LevelState | null {
  if (areaLevel === null || charLevel === null) return null;
  const gap = areaLevel - charLevel;
  if (gap >= 15) return null;
  return gap >= 6 ? "muy-bajo" : gap >= 3 ? "bajo" : "ok";
}

export interface RewardRow {
  zone: string;
  reward: string;
  /**
   * cogida: la tienes · falta: estuviste y el registro no dice que la cogieras ·
   * pisada: estuviste, no se puede saber · dejada: quedó atrás sin pisar · pendiente: más adelante.
   */
  state: "cogida" | "falta" | "pisada" | "dejada" | "pendiente";
  optional: boolean;
  /** «1 de 3» cuando llega en varias entregas y ya tiene alguna. */
  partial: string | null;
}

/** «1 de 3», o null si no llega en varias entregas, no tiene ninguna o ya las tiene todas. */
function partialText(run: Partial<Pick<Run, "partial" | "signs">>, act: number, index: number): string | null {
  const progress = rewardProgress(run, act, index);
  return progress && progress.got > 0 && progress.got < progress.of ? `${progress.got} de ${progress.of}` : null;
}

export interface StepView {
  act: number;
  number: number;
  total: number;
  zone: string;
  text: string;
  priority: GuideRoutePriority;
  optional: boolean;
  /** Fuera de la ruta rápida (estás en una zona que esa ruta no hace). */
  offRoute: boolean;
  /**
   * `auto`: el registro la marca sola al recibirla; si no, el juego no avisa de ella (la 1.0) y
   * solo se sabe si el jugador la marca, sin que se le pida. `partial`: «1 de 3».
   */
  reward: { text: string; checked: boolean; auto: boolean; partial: string | null; where?: string } | null;
  /**
   * El jefe de la zona. `auto`: el registro deja saber cuándo cae; si no, el juego no avisa y
   * solo cuenta si el jugador lo marca, sin que se le pida. `spear`: se marca cuando el Encapuchado habla a su lado. `opens`: se sabe al entrar en esa
   * zona (la que su muerte abre). `label`: «Jefe», u «Objetivo» cuando lo que se acaba no es un jefe.
   */
  boss: { name: string; dead: boolean; auto: boolean; label: string; opens?: string; spear?: boolean; where?: string } | null;
  /** Lo que se recoge aquí y hace falta más adelante (un trozo de mapa); se marca a mano. `count`: «2 de 4». */
  pickup: { text: string; got: boolean; count: string } | null;
  /** Este paso pide objetos de otros pasos y aún faltan: la frase que lo dice. Si no, null. */
  needs: string | null;
  /** Todo lo que se puede comprobar del paso está hecho: se puede seguir. Null si no hay nada que comprobar. */
  ready: boolean | null;
  /** Gemas sin tallar que la zona da siempre, una frase por gema. */
  gems: string[];
  /** Jefe u objetivo opcional de la zona: no da nada para siempre. */
  skip: string | null;
  /** El jugador ha marcado ese opcional como hecho. */
  skipDone: boolean;
  /** Cosas fijas de la zona que la guía no cuenta (una fosa abisal que siempre está), una frase por línea. */
  notes: string[];
  /**
   * El paso siguiente: la zona y, si la tiene, su recompensa para siempre.
   * `back`: no es el siguiente de la lista, es donde ibas antes de volver atrás («Interludio 2»).
   */
  next: { zone: string; reward: string | null; back?: string } | null;
  outside: boolean;
  /** Qué decir en esa única línea de «fuera»: interludio, guarida, mapas… */
  outsideText: string;
  /** El código de la zona donde está, también fuera de la campaña («MapCreek»): con él se busca la ficha del jefe. */
  area: string | null;
  /**
   * En la guarida o en el pueblo del final del juego, con los mapas ya pisados o la campaña
   * acabada: ahí va la guía del atlas. A mitad de campaña, en la guarida, no.
   */
  atlasPlace: boolean;
  /** Ya juega el final del juego (pisó un mapa o acabó la campaña) y está fuera de la campaña. */
  endgame: boolean;
  /** Misiones del atlas que ha marcado como hechas. */
  atlasDone: string[];
  areaLevel: number | null;
  charLevel: number | null;
  level: LevelState | null;
  leftBehind: LeftBehind | null;
  /** «Acto 3: tus resistencias bajan a −20 %…», recién cambiado de acto; si no, null. */
  resistances: string | null;
  /** Las resistencias que hacen falta en cada acto, con el tuyo señalado. Vacía fuera de la campaña. */
  resistStages: ResistStage[];
  /** Ha muerto varias veces en esta zona: cómo pelea el jefe y qué mirar. Si no, null. */
  deathHelp: DeathHelp | null;
  /** Las recompensas para siempre del acto, para el resumen. */
  rewards: RewardRow[];
  /** Lo que se quedó sin coger en los actos anteriores. */
  missedBefore: Array<{ act: number; zone: string; reward: string }>;
  /** Actos anteriores de los que el registro no dice nada: de esos no se afirma que falte algo. */
  unseenActs: number[];
  /**
   * En la guarida o en el pueblo del final del juego, y al acabar el último
   * paso de la campaña: todo lo que quedó sin coger hasta donde llegó el
   * personaje (`leftInCampaign`). En cualquier otro sitio, null.
   */
  restMissing: Array<{ act: number; zone: string; reward: string }> | null;
  /**
   * Lo que quedó sin coger en los actos de antes, mientras sigue en la campaña: el
   * recordatorio fijo («Pendiente»). Solo actos ya pasados: dentro del acto en curso las
   * zonas se hacen en cualquier orden (las islas del acto 4) y «pendiente» sería casi todo.
   * Vacío en la guarida, en mapas y con la campaña acabada: ahí sale la lista entera (`restMissing`).
   */
  pending: Array<{ act: number; zone: string; reward: string }>;
  /** El último paso del último interludio está hecho: no hay más guía. */
  campaignDone: boolean;
  /**
   * La campaña ya está acabada y el paso que se ve es uno de antes (volvió a por algo):
   * si no queda «luego», no es que la guía acabe en este paso.
   */
  afterCampaign: boolean;
}

/**
 * ¿Pisó este personaje alguna zona de ese acto, que se sepa? Si el registro no
 * tiene nada de un acto (se jugó en otro equipo, se borró Client.txt), decir
 * «te falta» de todas sus recompensas sería inventárselo.
 */
export function actSeen(run: Pick<Run, "visited">, act: number): boolean {
  const visited = new Set(run.visited);
  return routeOf(act).some((_, index) => codesOfStep(act, index).some((code) => visited.has(code)));
}

/**
 * Dónde está el jugador cuando no está en la campaña (actos e interludios),
 * dicho con sus palabras.
 */
/**
 * Los sitios donde se para a decidir qué hacer, ya fuera de la campaña: tu
 * guarida y el pueblo del final del juego (`G_Endgame_Town` en Client.txt).
 * Ahí la ventanita recuerda lo que te dejaste; en un mapa, peleando, no.
 */
const isMap = (code: string) => /^Map/i.test(code);

/** El final del juego: un mapa o su pueblo. Ahí las resistencias bajan más que en toda la campaña. */
export function isEndgamePlace(code: string): boolean {
  return isMap(code) || /^G_Endgame_Town$/i.test(code);
}

export function isRestPlace(code: string | null): boolean {
  return code !== null && (/^Hideout/i.test(code) || /^G_Endgame_Town$/i.test(code));
}

export function outsideSentence(code: string | null): string {
  if (code && /^Hideout/i.test(code)) return "En tu guarida";
  if (code && /^Map/i.test(code)) return "En mapas";
  // Las misiones de Varric de la liga de la 1.0 tienen su propia zona, fuera de la ruta.
  const mission = missionAt(code);
  if (mission) return `Misión de Varric: ${mission.name.es}`;
  return "Fuera de la campaña";
}

/** «1», «1 y 2», «1, 2 y 3». */
const numberList = (numbers: number[]) =>
  numbers.length <= 1 ? numbers.join("") : `${numbers.slice(0, -1).join(", ")} y ${numbers.at(-1)}`;

/**
 * «Del acto 1 no vi nada…» / «De los actos 1, 2 y 3 no vi nada…» / «De los
 * actos 3 y 4 y del interludio 1 no vi nada…».
 */
export function unseenSentence(acts: number[]): string {
  if (acts.length === 0) return "";
  const story = acts.filter((act) => interludeOf(act) === null);
  const interludes = acts.flatMap((act) => interludeOf(act) ?? []);
  const parts = [
    story.length === 0 ? "" : `de${story.length === 1 ? "l acto" : " los actos"} ${numberList(story)}`,
    interludes.length === 0 ? "" : `de${interludes.length === 1 ? "l interludio" : " los interludios"} ${numberList(interludes)}`,
  ].filter(Boolean);
  const list = parts.join(" y ");
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} no vi nada en el registro: no sé qué te falta de ahí.`;
}

export function rewardRows(run: Run, act: number): RewardRow[] {
  const visited = new Set(run.visited);
  // «Más adelante» se mide desde lo más lejos que llegó, no desde donde está ahora la guía.
  const far = frontOf(run);
  const ahead = (index: number) => act > far.act || (act === far.act && index > far.index);
  return routeOf(act).flatMap((step, index) => {
    if (step.priority !== "clave" || !step.reward) return [];
    const state: RewardRow["state"] = run.checked.includes(stepKey(act, index))
      ? "cogida"
      : codesOfStep(act, index).some((code) => visited.has(code))
        ? wouldBeKnown(run, act, step.zone)
          ? "falta"
          : "pisada"
        : ahead(index)
          ? "pendiente"
          : "dejada";
    const partial = state === "cogida" ? null : partialText(run, act, index);
    return [{ zone: step.zone, reward: step.reward, state, optional: step.optional === true, partial }];
  });
}

/**
 * «Luego»: el siguiente paso de la ruta que aún tiene algo que hacer. Los que
 * ya pisaste y no dejan nada pendiente se saltan: al volver por Sierraclara
 * desde Lodazal, lo siguiente es El bosque singular, no otra vez Lodazal. Si
 * no queda ninguno así, el siguiente de la lista sin más.
 */
function nextToDo(run: Run, mode: RouteMode): { act: number; index: number; back?: boolean } | null {
  const front = frontOf(run);
  const finished = campaignFinished(run);
  if (isBehind(run.progress, front, finished)) {
    // Ha vuelto atrás. Lo siguiente es lo que aún le falta para siempre en este acto, si queda
    // algo más adelante; si no, volver a donde iba (salvo que ya lo acabara todo).
    const missing = new Set(missedRewards(run, run.progress.act).map((item) => item.zone));
    const index = routeOf(run.progress.act).findIndex((step, at) => at > run.progress.index && missing.has(step.zone));
    if (index >= 0) return { act: run.progress.act, index };
    return finished ? null : { ...front, back: true };
  }
  const first = nextShown(run.progress, mode);
  const visited = new Set(run.visited);
  let at = first;
  for (let guard = 0; at !== null && guard < 80; guard += 1) {
    const stepped = codesOfStep(at.act, at.index).some((code) => visited.has(code));
    if (!stepped || stepReady(run, at.act, at.index) === false) return at;
    at = nextShown({ act: at.act, index: at.index, outside: false }, mode);
  }
  return first;
}

export function viewOf(run: Run, mode: RouteMode): StepView {
  const { progress } = run;
  const route = routeOf(progress.act);
  const step = route[progress.index] ?? route[0]!;
  const next = nextToDo(run, mode);
  const nextStep = next ? routeOf(next.act)[next.index]! : null;
  const { number, total } = positionIn(progress, mode);
  const key = stepKey(progress.act, progress.index);
  const earlierActs = Array.from({ length: progress.act - FIRST_ACT }, (_, offset) => FIRST_ACT + offset);
  // Un paso puede juntar zonas («Mansión de Ogham» = las murallas y la mansión): en cuál está,
  // qué decir allí, y dónde esperan el jefe y la recompensa si es en otra.
  const part = progress.outside ? null : stepPart(progress.act, step.zone, codesOfStep(progress.act, progress.index), run.area);
  const reward = step.reward
    ? {
        text: step.reward,
        checked: run.checked.includes(key),
        auto: rewardMarksItself(run, progress.act, step.zone),
        partial: run.checked.includes(key) ? null : partialText(run, progress.act, progress.index),
        ...(part?.rewardWhere ? { where: part.rewardWhere } : {}),
      }
    : null;
  const known = bossOf(progress.act, step.zone);
  const boss = known
    ? { ...known, ...(!known.auto && spearComes(run, progress.act, step.zone) ? { auto: true, spear: true } : {}), dead: run.bosses.includes(key), ...(part?.bossWhere ? { where: part.bossWhere } : {}) }
    : null;
  const toPick = PICKUPS[progress.act]?.[step.zone];
  const picked = toPick ? pickupCount(run, progress.act, toPick.group) : null;
  const pickup = toPick && picked
    ? { text: toPick.text, got: (run.pickups ?? []).includes(key), count: `${picked.got} de ${picked.of}` }
    : null;
  const neededGroup = NEEDS_PICKUPS[progress.act]?.[step.zone];
  const needed = neededGroup ? pickupCount(run, progress.act, neededGroup) : null;
  const needs =
    needed && needed.got < needed.of
      ? `Esta isla solo se abre con los ${needed.of} trozos de mapa: llevas ${needed.got} marcado${needed.got === 1 ? "" : "s"}.`
      : null;
  // Lo que se marca a mano no frena la guía (volver a una zona sigue eligiendo
  // bien el paso), pero «puedes seguir» no se dice con el trozo sin coger. El
  // jefe del que el juego no avisa solo cuenta si el jugador lo marcó: sin
  // marcar, ni se pide ni se da por muerto (13-12-2026, como las recompensas).
  const checkable = stepReady(run, progress.act, progress.index);
  const byHand = [...(pickup ? [pickup.got] : []), ...(boss && !boss.auto && boss.dead ? [true] : [])];
  const checked = byHand.length > 0 ? (checkable ?? true) && byHand.every(Boolean) : checkable;
  // El opcional marcado es lo único que hay que hacer en un paso sin nada más que comprobar:
  // entonces la zona está hecha. Sin marcar no cuenta: es opcional.
  const skipDone = Boolean(step.skip) && (run.skips ?? []).includes(key);
  const ready = checked === null && skipDone ? true : checked;
  // Las muertes cuentan para el paso que se ve solo si es el de la zona donde ha muerto.
  const diedHere =
    !progress.outside && run.deaths && run.deaths.code === run.area && codesOfStep(progress.act, progress.index).includes(run.deaths.code)
      ? run.deaths.count
      : 0;
  const lastBossStep = route.map((entry) => bossOf(progress.act, entry.zone) !== null).lastIndexOf(true);
  // En un mapa no hay paso de guía: solo se sabe cuánta resistencia quitan los mapas.
  const diedInMap =
    progress.outside && run.deaths && run.area !== null && isMap(run.area) && run.deaths.code === run.area ? run.deaths.count : 0;
  const deathHelp =
    run.deaths?.accepted
      ? null
      : diedInMap > 0
      ? mapDeathHelp(diedInMap)
      : diedHere > 0
      ? deathHelpOf({
          deaths: diedHere,
          act: progress.act,
          // En una zona de paso (las murallas) el jefe está en la siguiente: no se explica su pelea.
          step: part?.text ? { ...step, text: part.text } : step,
          boss: part?.bossWhere ? null : boss,
          finalStep: progress.act <= LAST_STORY_ACT && progress.index === lastBossStep,
          done: ready === true,
          areaLevel: run.areaLevel,
          charLevel: run.charLevel,
        })
      : null;
  const campaignDone = !progress.outside && progress.act === LAST_ACT && progress.index === route.length - 1 && ready === true;
  const reachedEndgame = run.mapsSeen === true || campaignFinished(run);
  const missedBefore = earlierActs
    .filter((act) => actSeen(run, act))
    .flatMap((act) => missedRewards(run, act).map((item) => ({ act, ...item })));
  return {
    act: progress.act,
    number,
    total,
    zone: part?.zone ?? step.zone,
    text: part?.text ?? step.text,
    priority: step.priority,
    optional: step.optional === true,
    offRoute: mode === "rapida" && skippedInFastRoute(step),
    reward,
    boss,
    pickup,
    needs,
    ready,
    gems: step.gems ?? [],
    skip: step.skip ?? null,
    skipDone,
    // Las tropas para Varric de la zona (liga de la 1.0): no van con las tablas de la 0.5.
    notes: [
      ...(ZONE_NOTES[progress.act]?.[step.zone] ?? []),
      ...(INTERLUDES ? [] : [recruitNote(codesOfStep(progress.act, progress.index))].flatMap((note) => note ?? [])),
    ],
    next: nextStep
      ? { zone: nextStep.zone, reward: nextStep.reward ?? null, ...(next?.back ? { back: stageName(next.act) } : {}) }
      : null,
    outside: progress.outside,
    outsideText: outsideSentence(run.area),
    area: run.area,
    atlasPlace: progress.outside && isRestPlace(run.area) && reachedEndgame,
    endgame: progress.outside && reachedEndgame,
    atlasDone: run.atlas ?? [],
    areaLevel: run.areaLevel,
    charLevel: run.charLevel,
    level: levelState(run.areaLevel, run.charLevel),
    leftBehind: run.leftBehind,
    resistances: resistanceNotice(run.resistDrop),
    // Con la campaña acabada, lo que toca ya son los mapas.
    resistStages: progress.outside ? [] : resistanceStages(campaignDone ? MAPS_STAGE : progress.act),
    deathHelp,
    rewards: rewardRows(run, progress.act),
    missedBefore,
    unseenActs: earlierActs.filter((act) => !actSeen(run, act)),
    restMissing: campaignDone || (progress.outside && isRestPlace(run.area)) ? leftInCampaign(run) : null,
    pending: progress.outside || campaignDone ? [] : missedBefore,
    campaignDone,
    afterCampaign: campaignFinished(run) && !(progress.act === LAST_ACT && progress.index === route.length - 1),
  };
}
