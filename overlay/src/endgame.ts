import { UNNAMED_IMPORT, sanitizeOverlayLink, type OverlayLink } from "../../shared/overlayLink";
import { ATLAS_QUESTS } from "./atlasTexts";
import { ATLAS_DATA } from "./data/atlas";
import { MAP_DATA } from "./data/mapas";
import type { Ailment, AtlasData, MapData } from "./gameData";
import type { Element } from "./stepText";

/**
 * Lo que el overlay enseña en el final del juego (3-12-2026):
 *
 * - la ficha del jefe al entrar a un mapa (`bossCardOf`);
 * - los pendientes del Mentor y la línea al subir de nivel, con el personaje
 *   que el jugador pegó desde la web (`todoRows`, `levelUpLine`);
 * - la guía del atlas en pequeño (`atlasGuide`).
 *
 * Puro: recibe datos y devuelve lo que hay que pintar. Los datos del juego
 * salen de `data/` (generados con `npm run datos`); lo del personaje, del
 * código de la web (`shared/overlayLink.ts`). Aquí no se inventa nada: donde
 * falta un dato, no sale la línea.
 */

export const ELEMENT_LABEL: Record<Element, string> = { fuego: "fuego", hielo: "hielo", rayo: "rayo", caos: "caos", fisico: "físico" };

/** El tope de resistencia: el mismo 75 % que usan las guías de la web. */
const CAP = 75;

/** «físico», «físico y caos», «físico, fuego y rayo». */
export const listEs = (parts: readonly string[]) =>
  parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`;

// ---------------------------------------------------------------------------
// El personaje pegado desde la web
// ---------------------------------------------------------------------------

/** Lo que cambió en los números del personaje la última vez que llegó una versión nueva. */
export interface Since {
  /** El día de la versión que trajo el cambio (AAAA-MM-DD). */
  day: string;
  /** Lo que subió: «fuego 60 → 75 % ✓». */
  better: string[];
  /** Lo que bajó: «rayo 75 → 62 %». */
  worse: string[];
}

export interface Linked {
  link: OverlayLink;
  /** Pendientes marcados como hechos (su `id`). */
  done: string[];
  /** Pendientes con «no avisar más». */
  muted: string[];
  /** El último cambio de números visto al llegar una versión nueva; sin él, aún no ha habido ninguno. */
  since?: Since;
}

/** Cuatro resistencias y la vida: no hay más que comparar. */
const MAX_CHANGES = 5;

function sanitizeSince(value: unknown): Since | null {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const day = typeof raw.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.day) ? raw.day : null;
  const lines = (list: unknown) =>
    (Array.isArray(list) ? list : []).filter((item): item is string => typeof item === "string" && item.length > 0 && item.length <= 40).slice(0, MAX_CHANGES);
  const better = lines(raw.better);
  const worse = lines(raw.worse);
  return day !== null && better.length + worse.length > 0 ? { day, better, worse } : null;
}

export function sanitizeLinked(value: unknown): Linked | null {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const link = sanitizeOverlayLink(raw.link);
  if (link === null) return null;
  const ids = new Set(link.todo.map((item) => item.id));
  const strings = (list: unknown) => (Array.isArray(list) ? list.filter((item): item is string => typeof item === "string" && ids.has(item)) : []);
  const since = sanitizeSince(raw.since);
  return { link, done: strings(raw.done), muted: strings(raw.muted), ...(since ? { since } : {}) };
}

/** Los personajes pegados, por el nombre del personaje del juego con el que se pegaron. */
export function sanitizeLinks(value: unknown): Record<string, Linked> {
  if (typeof value !== "object" || value === null) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([name, entry]) => {
      const linked = sanitizeLinked(entry);
      return linked ? [[name, linked] as const] : [];
    }),
  );
}

/** Cómo se llama al jugador su personaje traído. El de un código de PoB2 no trae nombre: vale el del juego. */
export const shownName = (link: OverlayLink, character: string | null | undefined): string =>
  link.name === UNNAMED_IMPORT ? (character ?? "tu personaje") : link.name;

/**
 * Lo traído antes de que el registro dijera ningún nombre (guardado como «») pasa al primer
 * personaje que nombre. Hasta la 0.1.37 se quedaba suelto y salía con cualquier otro
 * personaje que no tuviera el suyo: los consejos eran de otro.
 */
export function adoptUnnamed<T>(byName: Record<string, T>, name: string | null): Record<string, T> {
  const lost = byName[""];
  if (!name || lost === undefined) return byName;
  const rest = Object.fromEntries(Object.entries(byName).filter(([key]) => key !== ""));
  return Object.hasOwn(rest, name) ? rest : { ...rest, [name]: lost };
}

/**
 * «Desde la última vez» (7-12-2026): qué números del personaje han cambiado entre la versión
 * que había y la que llega. Solo compara lo que trae el código de la web: las cuatro
 * resistencias en mapas y la vida. Lo que no se sabe en una de las dos, no se compara.
 * El ✓ dice que ese número está donde tiene que estar: la resistencia en el tope, la vida en
 * la cifra orientativa de su nivel. Null si es otro personaje o no ha cambiado ningún número.
 */
export function sinceLast(previous: OverlayLink | null | undefined, next: OverlayLink): Since | null {
  // Otro personaje de la web pegado encima: comparar sus números no dice nada.
  if (!previous || previous.name !== next.name) return null;
  const better: string[] = [];
  const worse: string[] = [];
  const note = (label: string, before: number | null, after: number | null, unit: string, goal: number | null) => {
    if (before === null || after === null || before === after) return;
    const reached = goal !== null && after >= goal ? " ✓" : "";
    (after > before ? better : worse).push(`${label} ${before} → ${after}${unit}${reached}`);
  };
  note(ELEMENT_LABEL.fuego, previous.res.fire, next.res.fire, " %", CAP);
  note(ELEMENT_LABEL.hielo, previous.res.cold, next.res.cold, " %", CAP);
  note(ELEMENT_LABEL.rayo, previous.res.lightning, next.res.lightning, " %", CAP);
  note(ELEMENT_LABEL.caos, previous.res.chaos, next.res.chaos, " %", CAP);
  note("vida", previous.life, next.life, "", next.lifeTarget);
  return better.length + worse.length > 0 ? { day: next.day, better, worse } : null;
}

/**
 * La línea que se enseña: «Desde la última vez: fuego 60 → 75 % ✓, vida 1872 → 2050.»
 * Lo que baja se dice aparte y sin alarma: «Ha bajado: rayo 75 → 62 %.»
 */
export function sinceLine(since: Since, lead = "Desde la última vez"): string {
  if (since.better.length === 0) return `${lead}: ha bajado ${since.worse.join(", ")}.`;
  return `${lead}: ${since.better.join(", ")}.${since.worse.length > 0 ? ` Ha bajado: ${since.worse.join(", ")}.` : ""}`;
}

/**
 * Se pega un código nuevo: lo marcado se conserva en los consejos que siguen siendo los mismos.
 * Si han cambiado los números del personaje se apunta el cambio; si no, se queda el último
 * apuntado, con su día (otro personaje distinto lo borra).
 */
export function relink(previous: Linked | null | undefined, link: OverlayLink): Linked {
  const ids = new Set(link.todo.map((item) => item.id));
  const since = sinceLast(previous?.link, link) ?? (previous?.link.name === link.name ? previous.since : undefined);
  return {
    link,
    done: (previous?.done ?? []).filter((id) => ids.has(id)),
    muted: (previous?.muted ?? []).filter((id) => ids.has(id)),
    ...(since ? { since } : {}),
  };
}

// ---------------------------------------------------------------------------
// Pendientes del Mentor
// ---------------------------------------------------------------------------

export interface TodoRow {
  id: string;
  text: string;
}

export const MAX_TODO_ROWS = 3;

/** Lo que el Mentor aconseja y aún no está hecho ni apagado, de más a menos urgente. */
export function todoRows(linked: Linked | null | undefined, max = MAX_TODO_ROWS): TodoRow[] {
  if (!linked) return [];
  const hidden = new Set([...linked.done, ...linked.muted]);
  return linked.link.todo.filter((item) => !hidden.has(item.id)).slice(0, max).map(({ id, text }) => ({ id, text }));
}

export function markTodo(linked: Linked, id: string, how: "done" | "muted"): Linked {
  if (!linked.link.todo.some((item) => item.id === id)) return linked;
  const other = how === "done" ? "muted" : "done";
  return { ...linked, [how]: [...new Set([...linked[how], id])], [other]: linked[other].filter((item) => item !== id) };
}

/** Deshacer: vuelve a estar pendiente. */
export function unmarkTodo(linked: Linked, id: string): Linked {
  return { ...linked, done: linked.done.filter((item) => item !== id), muted: linked.muted.filter((item) => item !== id) };
}

// ---------------------------------------------------------------------------
// Subir de nivel
// ---------------------------------------------------------------------------

/**
 * «Nivel 77: un punto. Siguiente: Chacra de vida». El notable sale del
 * consejero del árbol de la web, tal como estaba el árbol al copiar el
 * personaje. Cada nivel da un punto: los ganados desde entonces se descuentan
 * de la lista en orden, como si se hubiera seguido el consejo. Null sin
 * personaje pegado o sin consejo de árbol: entonces no se dice nada.
 */
export function levelUpLine(linked: Linked | null | undefined, level: number): string | null {
  if (!linked || linked.link.passives.length === 0) return null;
  const { link } = linked;
  // Los puntos ganados antes de este, desde que se copió el personaje.
  let spent = link.level === null ? 0 : Math.max(0, level - 1 - link.level);
  for (const passive of link.passives) {
    if (spent < passive.points) {
      const left = passive.points - spent;
      return `Nivel ${level}: un punto. Siguiente: ${passive.name}${left > 1 ? ` (a ${left} puntos)` : ""}.`;
    }
    spent -= passive.points;
  }
  return `Nivel ${level}: un punto. Lo que te aconsejé ya lo tendrás: copia otra vez tu personaje en la web.`;
}

// ---------------------------------------------------------------------------
// La ficha del jefe
// ---------------------------------------------------------------------------

export interface BossLine {
  name: string;
  damage: Element[];
  ailments: Ailment[];
}

export interface Verdict {
  /** bien: nada flojo contra esto · ojo: algo por debajo · mal: muy por debajo. */
  tone: "bien" | "ojo" | "mal";
  text: string;
}

/**
 * Mapas que se pueden fallar desde la 1.0: si mueres dentro, el mapa se pierde y no se repite.
 * Son los seis de las notas del parche 1.0.0 (poe2db, traducidas del chino, NO oficiales:
 * confirmar con las de GGG el 11-12-2026): The Jade Isles, Sacred Reservoir, Derelict Mansion,
 * Sealed Vault, The Patriarch Halls y The Matriarch Halls. Los códigos se cruzaron con el
 * nombre en inglés de `WorldAreas` (archivos del juego, 0.5.5.10); los salones tienen dos
 * cada uno, el del mapa y el de la misión. Ojo: «Embalse» (MapReservoir) es otro mapa.
 */
export const ONE_TRY_MAPS: ReadonlySet<string> = new Set([
  "MapUberBoss_JadeCitadel",
  "MapCavernCity",
  "MapDerelictMansion",
  "MapVaalVault",
  "MapMothersoul_Male",
  "MapMothersoul_Male_Quest",
  "MapMothersoul_Female",
  "MapMothersoul_Female_Quest",
]);

/** La línea de la ficha en esos mapas, y lo mismo en corto para la línea minimizada. */
export const ONE_TRY_TEXT = "Ojo: si mueres aquí, pierdes el mapa.";
export const ONE_TRY_SHORT = "1 intento";

export interface BossCard {
  code: string;
  /** El nombre del mapa, como lo enseña el juego. */
  map: string;
  /** Como mucho dos: con la línea de «cómo vas» son las tres de la ficha. */
  bosses: BossLine[];
  /** Jefes que no caben en la ficha (las tres formas de Manoki). */
  more: number;
  /** Con qué pegan entre todos, sin repetir. */
  damage: Element[];
  ailments: Ailment[];
  /** Cómo va el personaje pegado contra eso. Null: no hay personaje o no se sabe nada que venga a cuento. */
  verdict: Verdict | null;
  /** El mapa se puede fallar: si mueres, se pierde (`ONE_TRY_MAPS`). */
  oneTry: boolean;
}

const RES_KEY = { fuego: "fire", hielo: "cold", rayo: "lightning", caos: "chaos" } as const;

/** Lo más que ocupa la línea de «cómo vas»: lo que cabe en un renglón del overlay. */
const VERDICT_CHARS = 52;

/** «el doble», «el triple», «3,4 veces». Cuánto daño entra con esa resistencia frente a tenerla al tope. */
function timesText(resistance: number): string {
  const times = (100 - resistance) / (100 - CAP);
  if (Math.abs(times - 2) < 0.05) return "el doble";
  if (Math.abs(times - 3) < 0.05) return "el triple";
  return `${times.toFixed(1).replace(".", ",").replace(/,0$/, "")} veces más`;
}

interface Issue {
  long: string;
  short: string;
  bad: boolean;
}

/**
 * Cómo va el personaje contra lo que pega el jefe. Solo se miran las
 * resistencias de los tipos con los que pega, y la vida: contra el físico no
 * hay resistencia, lo que cuenta es la vida.
 */
export function verdictOf(damage: readonly Element[], link: OverlayLink): Verdict | null {
  const issues: Issue[] = [];
  const fine: string[] = [];
  for (const kind of damage) {
    if (kind === "fisico") continue;
    const value = link.res[RES_KEY[kind]];
    if (value === null) continue;
    const label = `${ELEMENT_LABEL[kind]} ${value} %`;
    if (value >= CAP) {
      fine.push(label);
    } else if (kind === "caos") {
      // Del caos las guías no piden el tope: se dice el hecho, cuánto más entra.
      issues.push({ long: `${label}: te entra ${timesText(value)}`, short: label, bad: value < 0 });
    } else {
      issues.push({ long: `${label}: te faltan ${CAP - value}`, short: label, bad: CAP - value >= 25 });
    }
  }
  if (link.life !== null && link.lifeTarget !== null) {
    if (link.life < link.lifeTarget) {
      issues.push({ long: `vida ${link.life} de ${link.lifeTarget}`, short: "vida baja", bad: link.life < link.lifeTarget * 0.7 });
    } else if (damage.includes("fisico")) {
      fine.push(`vida ${link.life}`);
    }
  }
  if (issues.length === 0) return fine.length > 0 ? { tone: "bien", text: `Vas bien: ${fine.join(" · ")}.` } : null;
  // Si no cabe en un renglón, lo de detrás va en corto.
  const parts = issues.map((issue) => issue.long);
  for (let at = issues.length - 1; at >= 1 && parts.join(" · ").length > VERDICT_CHARS; at -= 1) parts[at] = issues[at]!.short;
  const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  return { tone: issues.some((issue) => issue.bad) ? "mal" : "ojo", text: `${capital(parts.join(" · "))}.` };
}

/**
 * La ficha del jefe del mapa donde estás. Null si de ese sitio los archivos
 * del juego no dicen jefe: entonces el overlay no enseña nada.
 */
export function bossCardOf(code: string | null, link: OverlayLink | null | undefined, data: MapData = MAP_DATA): BossCard | null {
  const entry = code ? data.maps[code] : undefined;
  if (!code || !entry || entry.bosses.length === 0) return null;
  const unique = <T>(list: T[]) => [...new Set(list)];
  const damage = unique(entry.bosses.flatMap((boss) => boss.damage));
  return {
    code,
    map: entry.name,
    bosses: entry.bosses.slice(0, 2).map((boss) => ({ name: boss.name, damage: [...boss.damage], ailments: [...boss.ailments] })),
    more: Math.max(0, entry.bosses.length - 2),
    damage,
    ailments: unique(entry.bosses.flatMap((boss) => boss.ailments)),
    verdict: link ? verdictOf(damage, link) : null,
    oneTry: ONE_TRY_MAPS.has(code),
  };
}

/** «envenena», «hace sangrar», «envenena y hace sangrar». */
export function ailmentText(ailments: readonly Ailment[]): string {
  return listEs(ailments.map((ailment) => (ailment === "veneno" ? "envenena" : "hace sangrar")));
}

// ---------------------------------------------------------------------------
// La guía del atlas, en pequeño
// ---------------------------------------------------------------------------

export interface AtlasRow {
  id: string;
  name: string;
  /** Dónde se hace, o null si el juego no la ata a un sitio. */
  place: string | null;
  /** Una frase: qué te da. Si no consta, en qué acaba, con el texto del juego. Null: ninguna de las dos. */
  gives: string | null;
  done: boolean;
}

export interface AtlasView {
  /** «Tu siguiente paso», una línea. */
  next: string;
  /** Lo mismo en dos o tres palabras, para la línea minimizada. Null: no queda nada. */
  nextShort: string | null;
  /** Lo que va delante en la línea minimizada: «Atlas:», o «Mapas:» si antes toca subir resistencias. */
  shortLabel: string;
  rows: AtlasRow[];
  doneCount: number;
}

/**
 * La lista de misiones del atlas y el siguiente paso. Se marcan a mano: el
 * registro del juego no dice cuándo se completa una. El siguiente paso es
 * llenar las resistencias si el personaje pegado no las tiene al tope (en
 * mapas es lo primero) y, si no, la primera misión sin marcar.
 */
export function atlasGuide(done: readonly string[], linked: Linked | null | undefined, data: AtlasData = ATLAS_DATA): AtlasView {
  const rows: AtlasRow[] = ATLAS_QUESTS.flatMap((text): AtlasRow[] => {
    const quest = data.quests.find((entry) => entry.id === text.id);
    if (!quest) return [];
    return [
      {
        id: quest.id,
        name: quest.name,
        place: quest.place?.name ?? null,
        // Donde no consta qué da, el final de la misión con las palabras del juego.
        gives: text.gives ?? (quest.finale ? `Final: ${quest.finale}` : null),
        done: done.includes(quest.id),
      },
    ];
  });
  const res = linked?.link.res;
  const short = res
    ? (["fuego", "hielo", "rayo"] as const).filter((kind) => {
        const value = res[RES_KEY[kind]];
        return value !== null && value < CAP;
      })
    : [];
  const first = rows.find((row) => !row.done);
  const next =
    short.length > 0
      ? `Sube ${listEs(short.map((kind) => ELEMENT_LABEL[kind]))} al ${CAP} %: en mapas es lo primero.`
      : first
        ? `«${first.name}»${first.place ? `, en ${first.place}` : ""}.`
        : "Las misiones de la lista, hechas.";
  const nextShort = short.length > 0 ? `sube ${listEs(short.map((kind) => ELEMENT_LABEL[kind]))} al ${CAP} %` : (first?.name ?? null);
  // Delante, de qué va: Luis veía «En tu guarida → Legado de los precursores» y no sabía que era la guía del atlas.
  const shortLabel = short.length > 0 ? "Mapas:" : "Atlas:";
  return { next, nextShort, shortLabel, rows, doneCount: rows.filter((row) => row.done).length };
}

export const ATLAS_IDS: readonly string[] = ATLAS_QUESTS.map((quest) => quest.id);
