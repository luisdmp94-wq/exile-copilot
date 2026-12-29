import type { LogEvent } from "./clientLog";
import { actOfCode, normalizeCode, type RouteMode } from "./progress";
import {
  MAPS_STAGE,
  NEW_RUN,
  frontOf,
  onAcceptDeathHelp,
  onArea,
  onBoss,
  onSpearBoss,
  onDeath,
  onDismissLeftBehind,
  onDismissResistNotice,
  onLevel,
  onMarkStep,
  onMove,
  onReward,
  onRewardSign,
  settleDeliveries,
  onToggleAtlas,
  onToggleBoss,
  onTogglePickup,
  onToggleReward,
  onToggleSkip,
  type Run,
} from "./run";

/**
 * Una partida por personaje. Client.txt no dice con quién entras, pero sí
 * nombra al personaje cuando sube de nivel o recibe una recompensa, y marca
 * cada vez que se vuelve a la pantalla de entrada. Con eso:
 *
 * - Tras entrar al juego no se sabe quién juega. Se sigue enseñando la
 *   partida de antes y se apunta lo que pasa.
 * - En cuanto sale un nombre: si es el mismo, se confirma; si es otro
 *   personaje tuyo, lo apuntado desde que entraste pasa a su partida y la del
 *   anterior queda como estaba.
 * - Si muere quien se creía que jugaba, ya se sabe: el registro nombra a quien
 *   muere, y dos personajes de la misma cuenta no juegan a la vez.
 * - Lo que el jugador marca a mano (Fin, las casillas, Re Pág y Av Pág) se
 *   apunta igual que lo que escribe el juego: así no se pierde al confirmarse
 *   quién juega.
 * - Si se vuelve a la pantalla de entrada sin haberse sabido quién jugaba, lo
 *   andado se queda cuando encaja con el personaje que se creía (ver
 *   `walkedFits`); si no, se tira.
 * - Los demás jugadores (los que el registro dice que se unen o salen de tu
 *   zona) no cuentan: ni su nivel ni sus recompensas. De ellos solo se guarda
 *   una huella del nombre, no el nombre.
 *
 * Puro: cada evento devuelve un estado nuevo.
 */

export interface Roster {
  /** Personaje al que se le apuntan los eventos; null si nunca se ha visto su nombre. */
  current: string | null;
  /** La partida que se ve. */
  run: Run;
  /** Las partidas de tus otros personajes. */
  runs: Record<string, Run>;
  /** Huellas de otros jugadores vistos. */
  others: string[];
  /**
   * Desde que se entró al juego no se sabe quién juega: quién era, su partida
   * entonces, lo ocurrido desde entonces y la primera zona en la que apareció.
   */
  unsure: {
    name: string | null;
    run: Run;
    events: RunEvent[];
    firstArea?: string | null;
    /** `name` no es el personaje de antes: se supuso por la zona en la que apareció. */
    guessed?: boolean;
    /** El personaje que se creía antes de suponer, por si la suposición no llega a confirmarse. */
    guessedFrom?: string;
  } | null;
  /** De qué personaje se vino en el último cambio, por si el nombre nuevo resulta ser de otro jugador. */
  cameFrom: string | null;
}

/** Lo que el jugador hace a mano en la ventanita, con una tecla o con el ratón. */
export type HandAction =
  | { do: "move"; delta: 1 | -1; mode: RouteMode }
  | { do: "atlas"; id: string }
  | { do: "mark" | "reward" | "boss" | "pickup" | "skip" | "dismiss-resist" | "dismiss-left" | "accept-death" | "reset" };

/** Lo que cambia una partida: lo que escribe el juego y lo que marca el jugador. */
export type RunEvent = LogEvent | { kind: "hand"; action: HandAction };

export const EMPTY_ROSTER: Roster = { current: null, run: NEW_RUN, runs: {}, others: [], unsure: null, cameFrom: null };

const MAX_OTHERS = 400;
const MAX_EVENTS = 300;

/** Las marcas de `before` añadidas a `run`; con `reached`, solo las de los actos a los que llegó. */
function addMarks(run: Run, before: Run, reached: boolean): Run {
  const last = frontOf(run).act;
  const fits = (key: string) => {
    const act = /^(\d+):/.exec(key)?.[1];
    return !reached || act === undefined || Number(act) <= last;
  };
  const both = (now: string[] | undefined, old: string[] | undefined) => [...new Set([...(now ?? []), ...(old ?? []).filter(fits)])];
  const atlas = both(run.atlas, before.atlas);
  return {
    ...run,
    checked: both(run.checked, before.checked),
    bosses: both(run.bosses, before.bosses),
    pickups: both(run.pickups, before.pickups),
    skips: both(run.skips, before.skips),
    ...(atlas.length > 0 ? { atlas } : {}),
  };
}

/**
 * Tras repasar el registro entero, lo que el jugador marcó a mano vuelve a su
 * personaje. En la 1.0 casi todas las recompensas se marcan así, y el registro no
 * las sabe. Hasta la 0.1.30 solo se guardaban las del personaje en pantalla, y se
 * apuntaban al que jugara al final del registro aunque fuera otro.
 *
 * A los demás personajes, solo lo de los actos a los que llegaron: sus partidas
 * viejas pueden llevar marcas de los interludios, que ocupaban el 5, el 6 y el 7.
 */
export function keepHandMarks(replayed: Roster, before: Pick<Roster, "current" | "run" | "runs">): Roster {
  const same = before.current === null || replayed.current === null || before.current === replayed.current;
  const old: Record<string, Run> = { ...before.runs, ...(same || before.current === null ? {} : { [before.current]: before.run }) };
  const runs = Object.fromEntries(
    Object.entries(replayed.runs).map(([name, run]) => [name, Object.hasOwn(old, name) ? addMarks(run, old[name]!, true) : run]),
  );
  const mine = replayed.current !== null && Object.hasOwn(old, replayed.current) ? old[replayed.current]! : null;
  const run = same ? addMarks(replayed.run, before.run, false) : mine ? addMarks(replayed.run, mine, true) : replayed.run;
  return { ...replayed, run, runs };
}

/** Huella corta de un nombre (FNV-1a): para recordar a otro jugador sin guardar cómo se llama. */
export function nameId(name: string): string {
  let hash = 0x811c9dc5;
  for (const char of name.toLowerCase()) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/**
 * Un evento del juego sobre una partida. `guessNew`: mientras no se sabe quién
 * juega, la orilla del río desde un acto posterior se toma por personaje nuevo.
 */
function byHand(run: Run, action: HandAction): Run {
  switch (action.do) {
    case "move":
      return onMove(run, action.delta, action.mode);
    case "mark":
      return onMarkStep(run);
    case "reward":
      return onToggleReward(run);
    case "boss":
      return onToggleBoss(run);
    case "pickup":
      return onTogglePickup(run);
    case "skip":
      return onToggleSkip(run);
    case "dismiss-resist":
      return onDismissResistNotice(run);
    case "dismiss-left":
      return onDismissLeftBehind(run);
    case "accept-death":
      return onAcceptDeathHelp(run);
    case "atlas":
      return onToggleAtlas(run, action.id);
    case "reset":
      return NEW_RUN;
  }
}

function step(run: Run, event: RunEvent, guessNew: boolean): Run {
  switch (event.kind) {
    case "hand":
      return byHand(run, event.action);
    case "area":
      return onArea(run, event.code, event.level, guessNew);
    case "level":
      return onLevel(run, event.level, event.className);
    case "reward":
      return onReward(run, event.reward);
    case "boss":
      return onBoss(run, event.act, event.zone);
    case "spearBoss":
      return onSpearBoss(run);
    case "rewardSign":
      return onRewardSign(run, event.act, event.zone, event.part);
    case "death":
      return onDeath(run);
    default:
      return run;
  }
}

/**
 * Recién entrado al juego, la primera zona dice mucho de quién juega: se
 * aparece donde se quedó el personaje. Si no es donde se quedó el que se creía
 * y sí donde se quedó otro tuyo, y solo uno, se pasa a creer que es ese. Sigue
 * siendo una suposición: el nombre, cuando salga, manda.
 *
 * Solo cuentan las zonas de la campaña. La guarida y los sitios de la liga son
 * los mismos para todos tus personajes; y en la orilla del río quien aparece
 * casi siempre acaba de nacer.
 *
 * Medido el 1-12-2026 con un registro real de dos años (617 entradas en las que
 * después salió el nombre): creer siempre en el anterior acertaba 530; con
 * esto, 565.
 *
 * Sirve para lo que se enseña, no para lo que se guarda: si se vuelve a la
 * pantalla de entrada sin que haya salido el nombre, lo andado se tira y se
 * vuelve a creer en el de antes, como si no se hubiera supuesto nada. De las
 * suposiciones que luego se pudieron comprobar acertaron 26 y fallaron 3: poco
 * para apuntar zonas a un personaje para siempre (`walkedFits` falla 3 de 320).
 */
function guessedAtFirstZone(roster: Roster, event: RunEvent): Roster {
  const pending = roster.unsure;
  if (!pending || pending.guessed === true || pending.name === null || event.kind !== "area") return roster;
  const alreadySawCampaign = pending.events.some(
    (entry) => entry.kind === "area" && actOfCode(normalizeCode(entry.code)) !== null,
  );
  if (alreadySawCampaign) return roster;
  const first = normalizeCode(event.code);
  const act = actOfCode(first);
  if (act === null || first === "G1_1") return roster;

  let chosen: [string, Run] | null = null;
  // Regla 1: coincidencia exacta de última zona de campaña.
  if (pending.run.area !== first) {
    const exact = Object.entries(roster.runs).filter(([name, run]) => name !== pending.name && run.area === first);
    if (exact.length === 1) chosen = exact[0]!;
  }

  // Regla 2: si se entró por una zona compartida (guarida) y se salta a un acto posterior
  // al del personaje que se creía, buscar el único personaje en ese acto de campaña.
  if (!chosen && frontOf(pending.run).act < act) {
    let candidates = Object.entries(roster.runs).filter(
      ([name, run]) => name !== pending.name && frontOf(run).act === act && run.mapsSeen !== true,
    );
    if (candidates.length > 1 && pending.firstArea) {
      const firstNorm = normalizeCode(pending.firstArea);
      const byFirst = candidates.filter(([, run]) => run.area !== null && normalizeCode(run.area) === firstNorm);
      if (byFirst.length >= 1) candidates = byFirst;
    }
    if (candidates.length > 1) {
      const byVisited = candidates.filter(([, run]) => run.visited.includes(first));
      if (byVisited.length >= 1) candidates = byVisited;
    }
    if (candidates.length === 1) chosen = candidates[0]!;
  }

  if (!chosen) return roster;
  const [name, theirs] = chosen;
  // Lo poco apuntado desde la entrada (guarida o tecla) se va con él.
  return {
    ...roster,
    current: name,
    run: replay(pending.events, theirs),
    runs: { ...without(roster.runs, name), [pending.name]: pending.run },
    unsure: { ...pending, name, run: theirs, guessed: true, guessedFrom: pending.name },
    cameFrom: null,
  };
}

/** Apunta el evento en la partida que se ve y, si aún no se sabe quién juega, lo recuerda. */
function here(seen: Roster, event: RunEvent): Roster {
  const roster = guessedAtFirstZone(seen, event);
  const unsure = roster.unsure
    ? {
        ...roster.unsure,
        events: [...roster.unsure.events, event].slice(-MAX_EVENTS),
        firstArea: roster.unsure.firstArea ?? (event.kind === "area" ? event.code : null),
      }
    : null;
  const run = step(roster.run, event, roster.unsure !== null || roster.current === null);
  // Recién entrado al juego y en un mapa, cuando el personaje que se creía nunca los
  // había pisado y otro tuyo sí: lo más probable es que juegues con ese otro. El aviso
  // de «primera vez en mapas» no sale; saldría en cada sesión hasta saberse quién es.
  const guessedMaps =
    roster.unsure !== null &&
    run.resistDrop?.into === MAPS_STAGE &&
    roster.unsure.run.mapsSeen !== true &&
    Object.values(roster.runs).some((other) => other.mapsSeen === true);
  // Lo mismo si, sin confirmarse quién juega, se salta a un acto posterior al que se creía
  // (p. ej. entrar por la guarida con otro personaje del acto 4): no sacar «te dejaste en el acto 1»
  // ni el aviso de resistencias de otro personaje.
  const areaAct = event.kind === "area" ? actOfCode(normalizeCode(event.code)) : null;
  const assumedFront = roster.unsure ? frontOf(roster.unsure.run).act : 0;
  const wrongActGuess =
    roster.unsure !== null &&
    areaAct !== null &&
    areaAct > assumedFront &&
    (areaAct > assumedFront + 1 || Object.values(roster.runs).some((other) => frontOf(other).act >= areaAct));
  if (wrongActGuess) {
    return { ...roster, run: { ...run, leftBehind: null, resistDrop: null }, unsure };
  }
  return { ...roster, run: guessedMaps ? { ...run, resistDrop: null } : run, unsure };
}

/** Lo ocurrido desde que se entró al juego, apuntado a la partida de quien resultó ser. */
const replay = (events: RunEvent[], onto: Run) => events.reduce((run, event) => step(run, event, false), onto);

const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** Lo andado bajo un nombre equivocado vuelve a la partida de verdad. El nivel no: era el del otro. */
function mergeRuns(mine: Run, strayed: Run): Run {
  return settleDeliveries({
    ...strayed,
    visited: union(mine.visited, strayed.visited),
    checked: union(mine.checked, strayed.checked),
    // Las entregas de una misma recompensa se suman: unas cayeron bajo un nombre y otras bajo el otro.
    partial: Object.fromEntries(
      union(Object.keys(mine.partial), Object.keys(strayed.partial)).map((key) => [
        key,
        (mine.partial[key] ?? 0) + (strayed.partial[key] ?? 0),
      ]),
    ),
    bosses: union(mine.bosses, strayed.bosses),
    ...(mine.signs || strayed.signs ? { signs: union(mine.signs ?? [], strayed.signs ?? []) } : {}),
    atlas: union(mine.atlas ?? [], strayed.atlas ?? []),
    front: laterFront(mine, strayed),
    charLevel: mine.charLevel,
    className: mine.className,
    hears: mine.hears || strayed.hears,
    ...(mine.hearsPoints || strayed.hearsPoints ? { hearsPoints: true } : {}),
  });
}

/** De dos partidas del mismo personaje, lo más lejos que llegó cualquiera. */
function laterFront(a: Run, b: Run): { act: number; index: number } {
  const [one, two] = [frontOf(a), frontOf(b)];
  return one.act > two.act || (one.act === two.act && one.index >= two.index) ? one : two;
}

function without(runs: Record<string, Run>, name: string | null): Record<string, Run> {
  if (name === null || !(name in runs)) return runs;
  return Object.fromEntries(Object.entries(runs).filter(([key]) => key !== name));
}

const addOther = (others: string[], id: string) => (others.includes(id) ? others : [...others, id].slice(-MAX_OTHERS));

/** Sale el nombre de un personaje (subió de nivel o recibió algo). */
function named(roster: Roster, name: string, event: LogEvent): Roster {
  if (roster.others.includes(nameId(name))) return roster;

  if (roster.unsure) {
    const { name: was, run: before, events } = roster.unsure;
    // Un personaje que llega a nivel 2 acaba de nacer, aunque repita el nombre de uno borrado.
    const newborn = event.kind === "level" && event.level <= 2;
    if (was === null) return here({ ...roster, current: name, unsure: null }, event);
    if (was === name) {
      // Era el mismo: lo andado se apunta sobre su partida de antes, ya sin adivinar.
      return here({ ...roster, run: replay(events, newborn ? NEW_RUN : before), unsure: null }, event);
    }
    // Otro personaje tuyo: el de antes se guarda como estaba y lo andado desde que entraste es de este.
    const runs = { ...without(roster.runs, name), [was]: before };
    const run = replay(events, newborn ? NEW_RUN : (roster.runs[name] ?? NEW_RUN));
    return here({ ...roster, current: name, run, runs, unsure: null, cameFrom: was }, event);
  }

  if (roster.current === null) return here({ ...roster, current: name }, event);
  if (roster.current === name) return here(roster, event);

  // Otro nombre sin haber vuelto a la pantalla de entrada.
  const known = roster.runs[name];
  if (known) {
    // Es un personaje tuyo: el nombre de ahora era de alguien de tu grupo.
    const cameBack = roster.cameFrom === name;
    return here(
      {
        ...roster,
        current: name,
        run: cameBack ? mergeRuns(known, roster.run) : known,
        runs: cameBack ? without(roster.runs, name) : { ...without(roster.runs, name), [roster.current]: roster.run },
        others: cameBack ? addOther(roster.others, nameId(roster.current)) : roster.others,
        cameFrom: null,
      },
      event,
    );
  }
  // Alguien de tu grupo que ya estaba en la zona: no cuenta.
  return { ...roster, others: addOther(roster.others, nameId(name)) };
}

/**
 * Se vuelve a la pantalla de entrada sin haberse sabido quién jugaba. ¿Lo
 * andado desde la entrada anterior era del personaje que se creía? Se da por
 * bueno si apareció en la misma zona donde ese personaje se quedó y no pisó
 * nada de otro acto que el suyo o el siguiente.
 *
 * Medido el 1-12-2026 con un registro real de dos años y 37 personajes, usando
 * de árbitro el nombre que salió después: acertó 328 veces y falló 3. Mirar
 * solo el acto fallaba 54 (varios personajes en el acto 1 a la vez). Antes se
 * tiraba siempre: a nivel alto, donde se sube poco, una sesión entera sin
 * subir de nivel se perdía al salir a cambiar de personaje.
 */
function walkedFits(pending: NonNullable<Roster["unsure"]>): boolean {
  const { firstArea, run, events } = pending;
  if (pending.guessed === true) return false;
  if (!firstArea || run.area === null || normalizeCode(firstArea) !== normalizeCode(run.area)) return false;
  const base = run.progress.act;
  return events.every((event) => {
    if (event.kind !== "area") return true;
    const act = actOfCode(event.code);
    return act === null || act === base || act === base + 1;
  });
}

/** El jugador marca algo a mano: cambia la partida que se ve y queda apuntado. */
export function onHand(roster: Roster, action: HandAction): Roster {
  return here(roster, { kind: "hand", action });
}

export function onLog(roster: Roster, event: LogEvent): Roster {
  switch (event.kind) {
    case "login": {
      const pending = roster.unsure;
      // Se supuso otro personaje por la primera zona y no llegó a salir el nombre: como si nada.
      if (pending?.guessed === true && pending.name !== null && pending.guessedFrom !== undefined) {
        const was = pending.guessedFrom;
        const run = roster.runs[was] ?? NEW_RUN;
        return {
          ...roster,
          current: was,
          run,
          runs: { ...without(roster.runs, was), [pending.name]: pending.run },
          unsure: { name: was, run, events: [], firstArea: null },
        };
      }
      // Dos entradas seguidas sin nombre: lo andado se queda si era suyo (`walkedFits`);
      // si no, se parte otra vez de la última partida segura.
      const base =
        pending === null
          ? { name: roster.current, run: roster.run }
          : walkedFits(pending)
            ? { name: pending.name, run: roster.run }
            : pending;
      return { ...roster, run: base.run, unsure: { name: base.name, run: base.run, events: [], firstArea: null } };
    }
    case "other": {
      const others = addOther(roster.others, event.id);
      if (roster.current === null || nameId(roster.current) !== event.id) return { ...roster, others };
      // El que se creía tu personaje era otro jugador: se vuelve al de antes, con lo andado.
      const back = roster.cameFrom;
      const mine = back !== null ? roster.runs[back] : undefined;
      return {
        ...roster,
        others,
        current: back,
        run: mine ? mergeRuns(mine, roster.run) : roster.run,
        runs: without(roster.runs, back),
        cameFrom: null,
      };
    }
    case "death": {
      // Solo las tuyas: la de otro del grupo no cuenta.
      const believed = roster.current !== null && roster.current === event.name;
      // Tras entrar al juego puede morir otro personaje tuyo, uno que ya se conocía.
      const anotherOfYours = roster.unsure !== null && Object.hasOwn(roster.runs, event.name);
      if (!believed && !anotherOfYours) return roster;
      // El registro nombra a quien muere: si aún no se sabía quién jugaba, ya se sabe.
      return roster.unsure ? named(roster, event.name, event) : here(roster, event);
    }
    case "level":
      return named(roster, event.name, event);
    case "reward":
      return event.name === null ? here(roster, event) : named(roster, event.name, event);
    default:
      return here(roster, event);
  }
}
