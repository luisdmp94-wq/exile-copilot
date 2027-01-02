import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { inflateSync } from "node:zlib";
import { BrowserWindow, Menu, Tray, app, clipboard, dialog, globalShortcut, ipcMain, nativeImage, screen, shell } from "electron";
import type { CraftingInspectorCatalog } from "../../shared/craftingInspectorCatalog";
import type { InstilRecipesCatalog } from "../../shared/instilLookup";
import type { ItemTranslations } from "../../shared/itemTranslation";
import { OverlayBuildSchema, type OverlayBuild } from "../../shared/overlayBuild";
import { decodeOverlayLink, type OverlayLink } from "../../shared/overlayLink";
import { EMPTY_ROSTER, keepHandMarks, onHand, onLog, type HandAction, type Roster } from "./characters";
import { ClientLogTail, findClientLog } from "./clientLog";
import { createInGameItemCopier, detectCopiedItemLanguage } from "./craftCopy";
import {
  INITIAL_CRAFT_SESSION,
  applyCraftSessionAction,
  buildOverlayCraftView,
  openCraftSessionWithText,
  type OverlayCraftSession,
} from "./craftState";
import {
  ATLAS_IDS,
  atlasGuide,
  bossCardOf,
  levelUpLine,
  markTodo,
  relink,
  adoptUnnamed,
  shownName,
  sanitizeLinks,
  sinceLast,
  sinceLine,
  todoRows,
  unmarkTodo,
  type Linked,
} from "./endgame";
import { createForegroundReader, isGameExecutable, shouldBeVisible } from "./foreground";
import { GearEngine } from "./gearEngine";
import { TIPS, notablesOf, readPiece, tipFor, xmlFor, type PieceTables, type Tip } from "./gearTry";
import { waystoneStashFilter } from "./waystoneCheck";
import {
  PAIR_EVERY_MS,
  PAIR_WAIT_MS,
  SYNC_EVERY_MS,
  WEB_FROM_POB_URL,
  WEB_HOME_URL,
  WEB_PAIR_URL,
  WEB_SYNC_URL,
  WITH_BUILD,
  freshCopy,
  pasteProblem,
  pasteProblemText,
  webPairUrl,
} from "./paste";
import { keepInside } from "./place";
import {
  NEW_RUN,
  isRestPlace,
  onDismissNotice,
  resistanceStages,
  sanitizeRun,
  viewOf,
  type Run,
} from "./run";
import { DEFAULT_SETTINGS, SIZE_SCALE, sanitizeSettings, type Settings } from "./settings";
import { checkForUpdatesNow, installUpdateNow, updateStatus, watchForUpdates } from "./updates";

/**
 * Ventanita guía de Exile Copilot. Una ventana aparte, siempre encima, que
 * deja pasar los clics al juego. Solo LEE Client.txt: no toca la memoria del
 * juego, no le inyecta nada y no le manda teclas ni clics. Las teclas las
 * escucha esta ventana para cambiar de paso, marcar recompensas y moverse.
 */

const BASE_WIDTH = 340;
/** Solo para pruebas: cuatro teclas que nadie usa (F13…F16) en lugar de las del jugador. */
const TEST_KEYS = (process.env.VENTANITA_TECLAS_PRUEBA ?? "").split(",").map((key) => key.trim()).filter(Boolean);
const KEYS =
  TEST_KEYS.length === 4
    ? { prev: TEST_KEYS[0]!, next: TEST_KEYS[1]!, reward: TEST_KEYS[2]!, summary: TEST_KEYS[3]! }
    : { prev: "PageUp", next: "PageDown", reward: "End", summary: "Control+Alt+R" };

/**
 * Qué sabe sacar la ventanita del registro. Si sube, la partida guardada se
 * rehace repasando Client.txt entero una vez (2: recompensas y jefes; 3: una
 * partida por personaje; 4: clase y ascendencia; 5: recompensas que llegan
 * en varias entregas, como los tres tatuajes; 6: Punta del botín se marca
 * sola con la frase de Farrow y entrar en ella da por cogidos los trozos;
 * 7: los interludios son tres actos más, con sus zonas P y sus recompensas;
 * 8: Siora, en Las piedras de Serle, se marca sola con su última frase;
 * 9: lo andado ya no se tira al volver a la pantalla de entrada sin haber
 * subido de nivel, y una muerte tuya dice quién juega; 10: se apunta si el
 * personaje ya pisó los mapas, para avisar de sus resistencias solo la primera vez; 11: se apunta
 * hasta dónde llegó cada personaje, para que volver atrás no mueva la guía de
 * sitio, y al entrar al juego la primera zona dice con quién se juega; 12: un premio de
 * puntos de pasiva ya no hace creer que el juego avisa de todas las recompensas, como en la 1.0;
 * 13: entrar en la zona que solo se abre con un jefe muerto marca a ese jefe;
 * 14: lo mismo con muchos más jefes, según la tabla de zonas del juego, y los de
 * las islas del acto 4 cuando aparece el Encapuchado).
 */
const LOG_FORMAT = 14;

interface Saved {
  /** La partida del personaje con el que juegas. */
  run: Run;
  /** Su nombre, cuando el registro lo ha dicho. */
  character?: string | null;
  /** Las partidas de tus otros personajes. */
  runs?: Record<string, Run>;
  /** Huellas de otros jugadores vistos: sus niveles y recompensas no cuentan. */
  others?: string[];
  /**
   * Los personajes pegados desde la web («código para el overlay»), por el nombre del
   * personaje del juego con el que se pegaron («» si aún no se sabía quién jugaba).
   */
  links?: Record<string, Linked>;
  settings: Settings;
  x?: number;
  y?: number;
  craftX?: number;
  craftY?: number;
  logPath?: string;
  /** Hasta dónde se leyó Client.txt, para repasar solo lo nuevo al volver. */
  logOffset?: number;
  logFormat?: number;
}

const statePath = () => join(app.getPath("userData"), "estado.json");

function loadSaved(): Saved {
  try {
    const raw = JSON.parse(readFileSync(statePath(), "utf8")) as Partial<Saved> & { progress?: unknown };
    const run = sanitizeRun(raw.run ?? { progress: raw.progress });
    const strings = (list: unknown) => (Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : []);
    const runs = Object.fromEntries(
      Object.entries(raw.runs && typeof raw.runs === "object" ? raw.runs : {}).map(([name, other]) => [name, sanitizeRun(other)]),
    );
    return {
      run,
      character: typeof raw.character === "string" ? raw.character : null,
      runs,
      others: strings(raw.others),
      links: sanitizeLinks(raw.links),
      settings: sanitizeSettings(raw.settings),
      ...(typeof raw.x === "number" && typeof raw.y === "number" ? { x: raw.x, y: raw.y } : {}),
      ...(typeof raw.craftX === "number" && typeof raw.craftY === "number" ? { craftX: raw.craftX, craftY: raw.craftY } : {}),
      ...(typeof raw.logPath === "string" ? { logPath: raw.logPath } : {}),
      ...(typeof raw.logOffset === "number" ? { logOffset: raw.logOffset } : {}),
      ...(typeof raw.logFormat === "number" ? { logFormat: raw.logFormat } : {}),
    };
  } catch {
    return { run: NEW_RUN, settings: DEFAULT_SETTINGS };
  }
}

let saved: Saved;
let win: BrowserWindow | null = null;
let craftWin: BrowserWindow | null = null;
let craftWinLoading: Promise<void> | null = null;
let craftSession: OverlayCraftSession = INITIAL_CRAFT_SESSION;
let craftCatalog: CraftingInspectorCatalog | null = null;
let instilCatalog: InstilRecipesCatalog | null = null;
let craftHeight = 320;
let craftPlace = { x: 0, y: 0 };
let craftDragging: { timer: NodeJS.Timeout } | null = null;
let craftInputFocused = false;
const CRAFT_WIDTH = 490;
/** Lo que quitan los mapas a las resistencias elementales. */
const RESIST_PENALTY_MAPS = 60;
const itemCopier = createInGameItemCopier();
let tray: Tray | null = null;
let tail: ClientLogTail | null = null;
let currentLog: string | null = null;
/** El panel abierto bajo el paso: las recompensas del acto, las resistencias por acto o los ajustes. Solo uno a la vez. */
type Panel = "resumen" | "resistencias" | "ajustes";
let panel: Panel | null = null;
/** Arrastre por el asa: el proceso principal sigue al ratón hasta soltar. */
let dragging: { timer: NodeJS.Timeout } | null = null;
/** Dónde quiere el jugador la ventanita (esquina de arriba a la izquierda). */
let place = { x: 0, y: 0 };
/** Lo que mide el contenido, en píxeles de la página (sin el tamaño elegido). */
let contentHeight = 110;
/** Y su ancho, que solo se usa minimizada (la línea ocupa lo justo). */
let contentWidth = BASE_WIDTH;
/** Capturas de prueba: se pinta fuera de la pantalla y no coge las teclas del jugador. */
const CAPTURE = process.env.VENTANITA_CAPTURA;
/** Solo en las capturas de prueba: el parón más largo del hilo principal y lo que tardó el repaso. */
const trace = { longestStallMs: 0, replayMs: 0, installAsked: false, webAsked: null as string | null };
if (CAPTURE) {
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    trace.longestStallMs = Math.max(trace.longestStallMs, Math.round(now - last - 10));
    last = now;
  }, 10).unref();
}
let userHidden = false;
const startedAt = Date.now();
/** Los primeros segundos se ve siempre, para que el jugador sepa que arrancó. */
const STARTING_MS = 8000;
const readForeground = createForegroundReader();
let problem: string | null = null;
/** Lo que se acaba de hacer a petición del jugador («ya no aviso de esto»): se enseña unos segundos. */
let flash: { text: string; off: string | null; offLabel: string | null; step: boolean } | null = null;
let flashTimer: NodeJS.Timeout | null = null;
/** «Luego» en el cartel de versión nueva: no se repite hasta que se abra otra vez. */
let updateLater = false;
/** La versión bajada que espera. Solo en una captura de prueba se puede fingir una. */
const readyVersion = (): string | null => updateStatus.ready ?? (CAPTURE ? (process.env.VENTANITA_VERSION_LISTA ?? null) : null);
/** La versión que se está bajando y cuánto lleva. En una captura de prueba se puede fingir: «0.1.99:40». */
function downloadingVersion(): { version: string; percent: number } | null {
  if (updateStatus.downloading) return updateStatus.downloading;
  const fake = CAPTURE ? process.env.VENTANITA_VERSION_BAJANDO : undefined;
  if (!fake) return null;
  const [version, percent] = fake.split(":");
  return { version, percent: Number(percent) || 0 };
}
const FLASH_MS = 8000;
/** «Desde la última vez» se queda más: son varios números y llega sin que el jugador lo pida. */
const SINCE_MS = 20_000;
/** La línea de subir de nivel se queda más: hay que abrir el árbol y buscar el notable. */
const LEVEL_MS = 20_000;
/** El último pendiente del Mentor que se marcó o se apagó, por si se pulsa «deshacer». */
let lastTodo: string | null = null;

/**
 * Bajo qué nombre está el personaje de la web que toca ahora: el del personaje con el que se
 * juega, o «» si el registro aún no ha dicho ningún nombre (`adoptUnnamed` se lo da después).
 */
const linkKey = (): string => saved.character ?? "";

/** El personaje de la web pegado para el personaje con el que se juega, si lo hay. */
const linkedNow = (): Linked | null => saved.links?.[linkKey()] ?? null;

/** Guarda lo marcado del personaje pegado, o lo quita (null). Uno nuevo va con `pasteCharacter`. */
function keepLinked(next: Linked | null): void {
  const links = { ...(saved.links ?? {}) };
  if (next) links[linkKey()] = next;
  else delete links[linkKey()];
  saved = { ...saved, links };
  persist();
}
/**
 * El repaso de Client.txt en marcha, del 0 al 100. Mientras dura, la partida
 * que se ve es la de antes: no se guarda hasta dónde se leyó ni se marcan
 * cosas a mano (se perderían al acabar).
 */
let replaying: number | null = null;

/**
 * Los clics pasan al juego. Con `forward`, además, Windows avisa a la ventanita
 * de cada movimiento del ratón (así nota el asa), y lo hace por este mismo
 * hilo: si el hilo se para, se para el ratón de todo el equipo. Por eso no se
 * pide mientras se repasa Client.txt, ni en una captura de prueba, que corre
 * con el jugador jugando.
 */
function passThrough(): void {
  if (!win || win.isDestroyed()) return;
  win.setIgnoreMouseEvents(true, { forward: !CAPTURE && replaying === null });
}
/** Lo que no se guarda de los personajes: si aún no se sabe quién juega y de cuál se vino. */
let unsure: Roster["unsure"] = null;
let cameFrom: Roster["cameFrom"] = null;

const roster = (): Roster => ({
  current: saved.character ?? null,
  run: saved.run,
  runs: saved.runs ?? {},
  others: saved.others ?? [],
  unsure,
  cameFrom,
});

function keepRoster(next: Roster): void {
  unsure = next.unsure;
  cameFrom = next.cameFrom;
  saved = { ...saved, run: next.run, character: next.current, runs: next.runs, others: next.others };
  // Lo que se trajo antes de saber ningún nombre ya tiene dueño.
  if (next.current !== null && saved.links?.[""]) {
    saved = { ...saved, links: adoptUnnamed(saved.links, next.current) };
    saveBuilds(adoptUnnamed(builds(), next.current));
  }
}
/** Teclas que otro programa ya tenía: se avisa aparte para que no lo borre el registro. */
let keyProblem: string | null = null;

function persist(): void {
  try {
    mkdirSync(dirname(statePath()), { recursive: true });
    // A medio repaso se guarda lo de antes (registro, posición y formato): si la
    // ventanita se cierra ahí, la próxima vez repasa otra vez en lugar de seguir
    // desde la mitad con una partida a medias.
    const log = replaying === null && currentLog && tail ? { logPath: currentLog, logOffset: tail.offset, logFormat: LOG_FORMAT } : {};
    writeFileSync(statePath(), JSON.stringify({ ...saved, ...log }, null, 2));
  } catch {
    // Sin poder guardar, la ventanita sigue; solo olvida la partida al cerrarla.
  }
}

const scale = () => SIZE_SCALE[saved.settings.size];

/** Cuánto se queda desplegada sola tras una muerte: lo que se tarda en volver al jefe. */
const DEATH_OPEN_MS = 25_000;
/** Hasta cuándo está desplegada por una muerte, aunque el jugador la lleve minimizada. */
let deathOpenUntil = 0;
let deathTimer: NodeJS.Timeout | null = null;
/** Cuánto se queda desplegada sola al entrar a un mapa, para leer la ficha de su jefe. */
const CARD_OPEN_MS = 20_000;
let cardOpenUntil = 0;
let cardTimer: NodeJS.Timeout | null = null;
/** Minimizada de verdad: lo que eligió el jugador, salvo el rato que se abre sola al morir o al entrar a un mapa. */
const minimizedNow = () => saved.settings.minimized && Date.now() >= deathOpenUntil && Date.now() >= cardOpenUntil;

/** Recién entrado a un mapa con jefe conocido, en vivo: si va minimizada, se despliega un rato con su ficha. */
function openOnMap(): void {
  cardOpenUntil = 0;
  if (cardTimer) clearTimeout(cardTimer);
  cardTimer = null;
  if (!saved.settings.bossCard || !saved.settings.minimized) return;
  if (bossCardOf(saved.run.area, null) === null) return;
  cardOpenUntil = Date.now() + CARD_OPEN_MS;
  cardTimer = setTimeout(() => {
    cardTimer = null;
    render();
  }, CARD_OPEN_MS + 50);
}

/** Una muerte más en la zona, en vivo: si ya hay algo que decir, se despliega un rato. */
function openOnDeath(): void {
  if (!saved.settings.deathHelp || !saved.settings.minimized) return;
  if (viewOf(saved.run, saved.settings.route).deathHelp === null) return;
  deathOpenUntil = Date.now() + DEATH_OPEN_MS;
  if (deathTimer) clearTimeout(deathTimer);
  deathTimer = setTimeout(() => {
    deathTimer = null;
    render();
  }, DEATH_OPEN_MS + 50);
}

/**
 * Lo más alta que puede ser la ventana: la pantalla donde está. Eran 600 píxeles fijos, y en
 * la guarida, con los consejos, las misiones y los ajustes abiertos, lo de abajo se quedaba
 * escondido sin forma de verlo (Luis, 4-12-2026).
 */
function maxHeight(): number {
  if (CAPTURE) {
    const forced = Number(process.env.VENTANITA_ALTO_MAX);
    return Number.isFinite(forced) && forced > 0 ? forced : 2000;
  }
  return screen.getDisplayNearestPoint({ x: Math.round(place.x), y: Math.round(place.y) }).bounds.height;
}

const boxSize = () => ({
  // Minimizada mide lo que su línea; desplegada, el ancho de siempre.
  width: Math.round((minimizedNow() ? Math.min(BASE_WIDTH, Math.max(120, Math.ceil(contentWidth))) : BASE_WIDTH) * scale()),
  height: Math.min(maxHeight(), Math.max(24, Math.ceil(contentHeight * scale()))),
});

/** Donde se pinta de verdad: el sitio elegido, pero siempre entera dentro de la pantalla. */
function shownPlace(): { x: number; y: number } {
  if (CAPTURE) return place;
  const size = boxSize();
  const center = { x: Math.round(place.x + size.width / 2), y: Math.round(place.y + size.height / 2) };
  // La pantalla entera, no el «área de trabajo»: PoE2 sin bordes tapa la barra de tareas.
  return keepInside({ ...place, ...size }, screen.getDisplayNearestPoint(center).bounds);
}

/**
 * Coloca la ventana. Siempre con ancho y alto: con la pantalla al 125 %,
 * mover solo la posición (setPosition) la hace crecer un píxel cada vez.
 */
function applyBounds(): void {
  if (!win || win.isDestroyed()) return;
  win.setBounds({ ...shownPlace(), ...boxSize() });
}

function render(): void {
  if (!win) return;
  win.webContents.setZoomFactor(scale());
  applyBounds();
  const view = viewOf(saved.run, saved.settings.route);
  const s = saved.settings;
  const linked = linkedNow();
  win.webContents.send("estado", {
    view,
    settings: { ...saved.settings, minimized: minimizedNow() },
    // El final del juego: la ficha del jefe del mapa, lo que aconseja el Mentor y la guía del atlas.
    card: s.bossCard && view.outside ? bossCardOf(view.area, linked?.link) : null,
    todo: s.mentorTodo && view.endgame ? todoRows(linked) : [],
    atlas: s.atlasGuide && view.atlasPlace ? atlasGuide(view.atlasDone, linked) : null,
    gearSkill: gearSkills()[0]?.name ?? null,
    linked: linked
      ? { name: shownName(linked.link, saved.character), level: linked.link.level, day: linked.link.day, auto: Boolean(linked.link.sync), since: linked.since ?? null }
      : null,
    bring: bringing ? "esperando" : !linked && s.linkHint && problem === null && replaying === null ? "ofrecer" : null,
    showSummary: panel === "resumen",
    showResistances: panel === "resistencias",
    showSettings: panel === "ajustes",
    character: saved.character ?? null,
    problem,
    keyProblem,
    replaying,
    version: app.getVersion(),
    installed: app.isPackaged,
    updateReady: readyVersion(),
    // El cartel a la vista: hasta ahora solo lo decían los ajustes y nadie se enteraba.
    updateNotice: (readyVersion() !== null || downloadingVersion() !== null) && !updateLater,
    // Desde que empieza a bajar: antes el overlay callaba hasta tenerla entera.
    updateDownloading: readyVersion() ? null : downloadingVersion(),
    updateChecking: updateStatus.checking,
    updateChecked: updateStatus.checked,
    waitingForGame: !CAPTURE && saved.settings.onlyWithGame && readForeground !== null && isStarting() && !gameInFront(),
    flash,
  });
}

/**
 * Lo que el jugador marca a mano (teclas, casillas, cambiar de paso). Pasa por
 * los personajes, igual que lo que escribe el juego: mientras no se sabe quién
 * juega queda apuntado, y no se pierde cuando por fin sale su nombre. Antes
 * solo cambiaba la partida que se ve, y un jefe marcado con Fin se desmarcaba
 * solo en la primera subida de nivel de la sesión.
 */
function hand(action: HandAction): void {
  // Durante el repaso la partida es la de antes: lo que se marcara se perdería al acabar.
  if (replaying !== null) return;
  keepRoster(onHand(roster(), action));
  persist();
  render();
}

function updateSettings(patch: Partial<Settings>): void {
  const keyChanged =
    (patch.craftKey !== undefined && patch.craftKey !== saved.settings.craftKey) ||
    (patch.gearKey !== undefined && patch.gearKey !== saved.settings.gearKey) ||
    (patch.craftInspector !== undefined && patch.craftInspector !== saved.settings.craftInspector);
  saved = { ...saved, settings: { ...saved.settings, ...patch } };
  if (!saved.settings.craftInspector && craftSession.open) {
    craftSession = { ...craftSession, open: false };
  }
  if (keyChanged && shortcutsOn) {
    setShortcuts(false);
    syncVisibility();
  }
  persist();
  render();
  renderCraft();
  buildTrayMenu();
}

/**
 * «No avisar más», pulsado en el propio aviso: se apaga ese tipo de aviso y se dice dónde
 * volver a encenderlo, unos segundos. Sin eso parecería que el aviso se ha roto.
 */
function say(text: string, off: string | null = null, offLabel: string | null = null, ms = FLASH_MS, step = false): void {
  // `step`: no es algo hecho, es un paso que falta; su botón (`off`) lo da.
  flash = { text, off, offLabel, step };
  if (flashTimer) clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    flash = null;
    flashTimer = null;
    render();
  }, ms);
}

/** Abre una página de la web en el navegador. Las direcciones son fijas; solo cambia la clave de «Traer mi personaje». */
function openWeb(url: string): void {
  // En las capturas de prueba no se abre nada: solo se apunta qué se pidió.
  if (CAPTURE) trace.webAsked = url;
  else void shell.openExternal(url).catch(() => undefined);
}

/** «Traer mi personaje» en marcha: la clave con la que se abrió la web y hasta cuándo se espera. */
let bringing: { key: string; until: number } | null = null;

/**
 * «Traer mi personaje», el único botón (2-1-2027). Si en el portapapeles hay un personaje recién
 * copiado de la web, es ese. Si no, abre la web con una clave de un solo uso: allí se elige el
 * personaje y aquí llega solo. Antes eran dos pasos: ir a buscar el botón de copiar, volver,
 * abrir los ajustes y pegar.
 */
async function bringCharacter(): Promise<void> {
  const copied = decodeOverlayLink(await copiedText());
  if (freshCopy(copied, linkedNow()?.link ?? null)) return receiveCharacter(copied, null);
  const key = (CAPTURE && process.env.VENTANITA_CLAVE) || randomBytes(16).toString("hex");
  const mine = { key, until: Date.now() + PAIR_WAIT_MS };
  bringing = mine;
  flash = null;
  // Pedido desde los ajustes, se cierran: lo que toca hacer se lee fuera.
  panel = null;
  openWeb(webPairUrl(key));
  render();
  while (bringing === mine) {
    await pause(PAIR_EVERY_MS);
    if (bringing !== mine) return;
    const answer = await askWeb(`${CAPTURE ? process.env.VENTANITA_WEB_PAR : WEB_PAIR_URL}/${key}${WITH_BUILD}`);
    if (bringing !== mine) return;
    if (typeof answer === "object") {
      bringing = null;
      return receiveCharacter(answer.link, answer.build);
    }
    // Un corte de red no acaba la espera: se vuelve a preguntar hasta que pase el rato.
    if (Date.now() < mine.until) continue;
    bringing = null;
    say("No ha llegado ningún personaje de la web.", "traer-personaje", "Probar otra vez", 60_000, true);
    render();
  }
}

/** Lo que contesta la web sobre un personaje: él, «todavía no», «ya no está» o que no se ha podido preguntar. */
async function askWeb(url: string): Promise<{ link: OverlayLink; build: OverlayBuild | null } | "espera" | "borrado" | "sin-web"> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (response.status === 404) return "borrado";
    if (!response.ok) return "sin-web";
    const body = (await response.json()) as { code?: unknown; build?: unknown };
    const link = typeof body.code === "string" ? decodeOverlayLink(body.code) : null;
    return link ? { link, build: readBuild(body.build) } : "espera";
  } catch {
    return "sin-web";
  }
}

/** Lo que hay en el portapapeles. Solo se lee cuando el jugador pulsa un botón que lo pide. */
async function copiedText(): Promise<string> {
  try {
    // Solo para pruebas: el texto viene de un archivo (o de ninguno), para no tocar el portapapeles del jugador.
    const testFile = process.env.VENTANITA_PEGAR;
    if (testFile) return readFileSync(testFile, "utf8");
    return CAPTURE ? "" : await clipboard.readText();
  } catch {
    return "";
  }
}

/**
 * Manda a la web el código de Path of Building que el jugador acaba de pegar y devuelve su
 * personaje para el overlay; si no sale, la frase que se le dice. No se guarda en la web.
 */
async function linkFromPob(code: string): Promise<{ link: OverlayLink; build: OverlayBuild | null } | string> {
  // En las capturas de prueba solo se llama a una web de prueba, nunca a la de verdad.
  const url = CAPTURE ? process.env.VENTANITA_WEB : WEB_FROM_POB_URL;
  if (!url) return "Prueba sin web: el código de Path of Building no se ha leído.";
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: code, build: true, ...(saved.character ? { name: saved.character.slice(0, 60) } : {}) }),
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 429) return "La web está ocupada ahora mismo. Prueba otra vez en un minuto.";
    if (!response.ok) return "La web no ha podido leer ese código de Path of Building. Cópialo otra vez en PoB2 y vuelve a pegarlo.";
    const body = (await response.json()) as { code?: unknown; build?: unknown };
    const link = typeof body.code === "string" ? decodeOverlayLink(body.code) : null;
    return link ? { link, build: readBuild(body.build) } : "La web ha contestado algo que no entiendo. Prueba otra vez.";
  } catch {
    return "No he podido hablar con exilecopilot.com. Mira tu conexión y prueba otra vez.";
  }
}

/**
 * «Pegar código de PoB2»: lee el portapapeles, solo ahora que el jugador lo pide. Vale un código
 * de Path of Building 2 (se lee en la web) y también el código que se copia en la web.
 */
async function pasteCharacter(): Promise<void> {
  const text = await copiedText();
  let link = decodeOverlayLink(text);
  let build: OverlayBuild | null = null;
  if (!link && pasteProblem(text) === "pob") {
    say("Leyendo tu código de Path of Building…", null, null, 25_000);
    render();
    const read = await linkFromPob(text.trim());
    if (typeof read === "string") {
      say(read, null, null, 25_000, true);
      return render();
    }
    ({ link, build } = read);
  }
  if (!link) {
    // Falta el paso de antes: copiarlo. Se dice dónde, y se da el camino que no necesita copiar nada.
    say(pasteProblemText(pasteProblem(text)), "traer-personaje", "Traer mi personaje", 30_000, true);
    return render();
  }
  receiveCharacter(link, build);
}

/** Cuánto se queda «Personaje traído»: el jugador puede tardar en volver del navegador al juego. */
const BROUGHT_MS = 45_000;

/** Ha llegado un personaje (de la web, copiado o de PoB2): se apunta al que se está jugando. */
function receiveCharacter(link: OverlayLink, build: OverlayBuild | null): void {
  bringing = null;
  // Se apunta al personaje con el que se juega: con otro tuyo no se usa.
  const before = linkedNow();
  // Qué números han cambiado desde el que había (el mismo personaje, traído otra vez).
  const changed = sinceLast(before?.link, link);
  saved = { ...saved, links: { ...(saved.links ?? {}), [linkKey()]: relink(before, link) } };
  persist();
  // La build de otro equipo no vale: o la que acaba de llegar, o ninguna hasta que la dé la web.
  keepBuild(linkKey(), build);
  const name = shownName(link, saved.character);
  const who = saved.character && saved.character !== name ? ` Lo uso con ${saved.character}.` : "";
  const brought = `Ya tengo a ${name}${link.level === null ? "" : `, nivel ${link.level}`}.`;
  // Con cambios, lo que importa es qué ha mejorado. La primera vez, qué se puede hacer ahora.
  if (changed) say(`${brought} ${sinceLine(changed)}`, null, null, BROUGHT_MS);
  else say(`${brought}${who}${gearHint()}`, null, null, BROUGHT_MS);
  render();
  buildTrayMenu();
  // Un código copiado en la web no trae la build: se pide ya, para que Alt+A funcione a la primera.
  if (link.sync && !build) void syncLinked(true);
}

/** Para qué sirve haberlo traído, en una frase; nada si se quitó la tecla. */
const gearHint = (): string =>
  saved.settings.gearKey === "ninguna" ? "" : ` Pon el cursor en una pieza y pulsa ${saved.settings.gearKey}: te digo si te mejora.`;

/** «Ponerlo al día»: pregunta ya a la web y dice qué ha pasado, también si no había nada nuevo. */
async function refreshCharacter(): Promise<void> {
  const linked = linkedNow();
  if (!linked?.link.sync) return bringCharacter();
  say("Preguntando a la web…", null, null, 20_000);
  render();
  const result = await syncLinked(true);
  if (result === "nuevo") return;
  if (result === "igual") {
    const day = linked.link.day.split("-").reverse().slice(0, 2).map(Number).join("-");
    say(`En la web sigue como el ${day}. Actualízalo allí y vuelve a pulsar.`, "abrir-web", "Abrir la web", 30_000, true);
  } else if (result === "borrado") {
    say("Ese personaje ya no está en la web.", "traer-personaje", "Traer otro", 30_000, true);
  } else {
    say("No he podido hablar con exilecopilot.com. Mira tu conexión y prueba otra vez.", null, null, 20_000, true);
  }
  render();
}

/** Cuándo se preguntó por última vez a la web por el personaje al día (0: aún no). */
let lastSync = 0;

/**
 * Pide a la web el personaje pegado, al día: lo que el jugador haya actualizado allí desde
 * que lo pegó. Solo si el código vino de la web (lleva clave); manda la clave y nada más.
 * Al abrirse, al pegar y al entrar en la guarida, como mucho cada `SYNC_EVERY_MS`.
 * Si no hay red o la web no contesta, se queda con el que tiene, sin avisar.
 */
async function syncLinked(force = false): Promise<"nuevo" | "igual" | "borrado" | "sin-web"> {
  const key = linkKey();
  const token = saved.links?.[key]?.link.sync;
  if (!token || replaying !== null) return "igual";
  if (!force && Date.now() - lastSync < SYNC_EVERY_MS) return "igual";
  lastSync = Date.now();
  // En las capturas de prueba solo se llama a una web de prueba, nunca a la de verdad.
  const base = CAPTURE ? process.env.VENTANITA_WEB_SYNC : WEB_SYNC_URL;
  if (!base) return "sin-web";
  const answer = await askWeb(`${base}/${token}${WITH_BUILD}`);
  if (typeof answer === "string") return answer === "espera" ? "sin-web" : answer;
  const { link: fresh, build } = answer;
  // Mientras se preguntaba pudo cambiar de personaje o traer otro: entonces no se toca nada.
  const current = saved.links?.[key];
  if (fresh.sync !== token || !current || current.link.sync !== token) return "igual";
  if (build) keepBuild(key, build);
  if (JSON.stringify(fresh) === JSON.stringify(current.link)) return "igual";
  // Qué números han cambiado desde la versión que había: lo que el jugador ha mejorado.
  const changed = sinceLast(current.link, fresh);
  saved = { ...saved, links: { ...(saved.links ?? {}), [key]: relink(current, fresh) } };
  persist();
  const who = `${shownName(fresh, saved.character)}${fresh.level === null ? "" : `, nivel ${fresh.level}`}.`;
  // Con cambios va delante lo que ha mejorado, en corto: «Arquera, nivel 79. Desde la última vez: …».
  if (changed) say(`${who} ${sinceLine(changed)}`, null, null, SINCE_MS);
  else say(`Personaje al día con la web: ${who}`);
  render();
  buildTrayMenu();
  return "nuevo";
}

/** Marca un pendiente del Mentor como hecho o lo apaga («no avisar más»); unos segundos se puede deshacer. */
function todoAction(id: unknown, how: "done" | "muted"): void {
  const linked = linkedNow();
  if (!linked || typeof id !== "string" || !linked.link.todo.some((item) => item.id === id)) return;
  lastTodo = id;
  keepLinked(markTodo(linked, id, how));
  say(how === "done" ? "Hecha." : "Ya no aviso de eso.", "deshacer-pendiente", "deshacer");
  render();
}

function silence(patch: Partial<Settings>): void {
  say("Ya no aviso de esto. Se vuelve a encender en Ajustes (⚙), en «Avisos».");
  updateSettings(patch);
}

/** La ✕ de un aviso: se quita y, unos segundos, se ofrece no volver a verlo («Quitado. no avisar más»). */
function dismiss(action: HandAction, off: string): void {
  if (replaying !== null) return;
  say("Quitado.", off);
  hand(action);
}

function defaultPosition(): { x: number; y: number } {
  // A la derecha, bajo el minimapa de PoE2, en la pantalla principal.
  const area = screen.getPrimaryDisplay().workArea;
  return {
    x: area.x + area.width - BASE_WIDTH - Math.round(area.width * 0.015),
    y: area.y + Math.round(area.height * 0.27),
  };
}

async function startTail(path: string, from: number | null): Promise<void> {
  tail?.stop();
  problem = null;
  currentLog = path;
  // Repasar desde el principio es reconstruir la partida desde cero;
  // lo que el jugador marcó a mano se conserva, a cada personaje lo suyo.
  const before = roster();
  let replayed = from === null ? EMPTY_ROSTER : roster();
  const mine = new ClientLogTail(path, (event, isReplay) => {
    if (isReplay) {
      replayed = onLog(replayed, event);
    } else {
      const diedBefore = saved.run.deaths?.count ?? 0;
      const areaBefore = saved.run.area;
      keepRoster(onLog(roster(), event));
      if (event.kind === "death" && (saved.run.deaths?.count ?? 0) > diedBefore) openOnDeath();
      // Al irse a otra zona, lo que se abrió por una muerte se cierra.
      if (event.kind === "area" && !saved.run.deaths) deathOpenUntil = 0;
      // Al entrar a un mapa (no al volver a él tras morir): la ficha de su jefe.
      if (event.kind === "area" && saved.run.area !== areaBefore) openOnMap();
      // Al entrar en la guarida: si el personaje se actualizó en la web, se trae.
      if (event.kind === "area" && saved.run.area !== areaBefore && isRestPlace(saved.run.area)) void syncLinked();
      // Sube de nivel el personaje con el que se juega: la pasiva siguiente, si hay consejo.
      if (event.kind === "level" && saved.settings.levelLine && saved.character === event.name && saved.run.charLevel === event.level) {
        const line = levelUpLine(linkedNow(), event.level);
        if (line) say(line, "apagar-nivel", "no avisar más", LEVEL_MS);
      }
      persist();
      render();
    }
  });
  tail = mine;
  replaying = 0;
  passThrough();
  render();
  const began = performance.now();
  try {
    // A trozos y soltando el hilo: con 194 MB de registro, leerlo de un tirón
    // dejaba el ratón de todo el equipo parado mientras duraba.
    const finished = await mine.start(from, (done, total) => {
      const percent = total > 0 ? Math.min(100, Math.floor((done / total) * 100)) : 100;
      // Se pinta de cinco en cinco: pintar en cada trozo alargaría el repaso.
      if (replaying !== null && percent >= replaying + 5) {
        replaying = percent;
        render();
      }
    });
    // Se eligió otro registro o se cerró la ventanita a medias: este repaso ya no cuenta.
    if (!finished || tail !== mine) return;
    trace.replayMs = Math.round(performance.now() - began);
    if (from === null) replayed = keepHandMarks(replayed, before);
    replaying = null;
    // Lo repasado al arrancar no avisa de nada: ya pasó.
    keepRoster({ ...replayed, run: onDismissNotice(replayed.run) });
    persist();
    // Al abrirse, el personaje pegado al día con la web.
    void syncLinked(true);
  } catch {
    if (tail !== mine) return;
    replaying = null;
    problem = "No puedo leer Client.txt.";
  }
  passThrough();
  render();
}

async function chooseLog(): Promise<void> {
  const result = await dialog.showOpenDialog({
    title: "Elige el Client.txt de Path of Exile 2 (carpeta logs del juego)",
    filters: [{ name: "Client.txt", extensions: ["txt"] }],
    properties: ["openFile"],
  });
  const path = result.filePaths[0];
  if (result.canceled || !path) return;
  // Otro archivo: se repasa entero, y ya no vale hasta dónde se leyó el anterior.
  const rest = { ...saved };
  delete rest.logPath;
  delete rest.logOffset;
  saved = { ...rest, run: NEW_RUN };
  void startTail(path, null);
}

const isStarting = () => Date.now() - startedAt < STARTING_MS;
const gameInFront = () => isGameExecutable(readForeground?.() ?? null, process.env.VENTANITA_JUEGO ?? null);

/** Cada cuarto de segundo: visible solo con PoE2 delante (si el jugador lo quiere así). */
/** Las teclas, cogidas o sueltas ahora mismo. */
let shortcutsOn = false;

/**
 * Coge o suelta las teclas. Re Pág, Av Pág y Fin son teclas corrientes: la
 * ventanita solo se las queda mientras se ve con el juego delante. Antes las
 * tenía siempre, y dejaban de funcionar en el navegador o en otro juego.
 */
function setShortcuts(on: boolean): void {
  // Una captura de prueba no coge teclas (se las quitaría a la ventanita del jugador), salvo las de prueba.
  if ((CAPTURE && TEST_KEYS.length !== 4) || on === shortcutsOn) return;
  shortcutsOn = on;
  if (!on) {
    globalShortcut.unregisterAll();
    return;
  }
  const shortcuts: Array<[string, () => void]> = [
    [KEYS.prev, () => hand({ do: "move", delta: -1, mode: saved.settings.route })],
    [KEYS.next, () => hand({ do: "move", delta: 1, mode: saved.settings.route })],
    [KEYS.reward, () => hand({ do: "mark" })],
    [KEYS.summary, toggleSummary],
    ...(saved.settings.craftInspector && saved.settings.craftKey !== "ninguna"
      ? ([[saved.settings.craftKey, () => void inspectItemNow(true)]] as Array<[string, () => void]>)
      : []),
    ...(saved.settings.gearKey !== "ninguna" ? ([[saved.settings.gearKey, () => void tryItemNow().catch(hideTip)]] as Array<[string, () => void]>) : []),
  ];
  const taken = shortcuts.filter(([key, action]) => !globalShortcut.register(key, action)).map(([key]) => key);
  const next = taken.length > 0 ? `Otro programa ya usa ${taken.join(", ")}: esa tecla no funcionará aquí.` : null;
  if (next !== keyProblem) {
    keyProblem = next;
    render();
  }
}

function syncVisibility(): void {
  if (!win || win.isDestroyed()) return;
  const now = {
    userHidden,
    onlyWithGame: saved.settings.onlyWithGame,
    dragging: dragging !== null,
    starting: isStarting(),
    foreground: readForeground ? readForeground() : undefined,
    ownExecutable: process.execPath,
    extraGame: process.env.VENTANITA_JUEGO ?? null,
  };
  // En una captura de prueba no se esconde nunca: una ventana escondida no se puede
  // capturar, y la prueba se quedaba abierta para siempre esperando la imagen.
  const visible = CAPTURE ? true : shouldBeVisible(now);
  if (!visible) hideTip();
  // Los segundos de arranque se ve sobre lo que haya delante, pero sin teclas.
  setShortcuts(shouldBeVisible({ ...now, starting: false, dragging: false }));
  if (visible && !win.isVisible()) {
    win.showInactive();
    win.setAlwaysOnTop(true, "screen-saver");
  } else if (!visible && win.isVisible()) {
    win.hide();
  }
  if (craftWin && !craftWin.isDestroyed()) {
    const craftVisible =
      craftSession.open &&
      saved.settings.craftInspector &&
      (CAPTURE ? true : visible || craftDragging !== null || craftInputFocused);
    if (craftVisible && !craftWin.isVisible()) {
      craftWin.showInactive();
      craftWin.setAlwaysOnTop(true, "screen-saver");
    } else if (!craftVisible && craftWin.isVisible()) {
      craftWin.hide();
    }
  }
}

function savePlace(): void {
  saved = { ...saved, x: place.x, y: place.y };
  persist();
}

function endDrag(): void {
  if (!dragging || !win) return;
  clearInterval(dragging.timer);
  dragging = null;
  // Se guarda donde quedó a la vista, no donde apuntaba el ratón fuera de la pantalla.
  place = shownPlace();
  savePlace();
  passThrough();
}

function resetPosition(): void {
  place = defaultPosition();
  applyBounds();
  savePlace();
}

function setUserHidden(hidden: boolean): void {
  userHidden = hidden;
  syncVisibility();
  buildTrayMenu();
}

function togglePanel(which: Panel): void {
  panel = panel === which ? null : which;
  if (panel === "resumen") saved = { ...saved, run: onDismissNotice(saved.run) };
  // Abrir un panel con la ventanita minimizada la despliega: si no, no se vería.
  if (panel !== null && saved.settings.minimized) saved = { ...saved, settings: { ...saved.settings, minimized: false } };
  render();
  buildTrayMenu();
}

const toggleSummary = () => togglePanel("resumen");

/** Minimizar: se queda en una línea con la zona. Los paneles se cierran. */
function toggleMinimized(): void {
  // Abierta sola por una muerte o al entrar a un mapa: el botón la vuelve a su línea, no cambia lo que el jugador eligió.
  if (saved.settings.minimized && !minimizedNow()) {
    deathOpenUntil = 0;
    cardOpenUntil = 0;
    return render();
  }
  if (!saved.settings.minimized) panel = null;
  updateSettings({ minimized: !saved.settings.minimized });
}

/**
 * El icono de la bandeja: el logo de Exile Copilot (el mismo del programa y de
 * la web). Si el archivo faltase, el círculo ámbar de siempre.
 */
function trayIcon(): Electron.NativeImage {
  const logo = nativeImage.createFromPath(join(__dirname, "icono-bandeja.png"));
  if (!logo.isEmpty()) return logo;
  const size = 16;
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const inside = (x - 7.5) ** 2 + (y - 7.5) ** 2 <= 49;
      // BGRA
      pixels.set(inside ? [0x27, 0x9f, 0xef, 0xff] : [0, 0, 0, 0], (y * size + x) * 4);
    }
  }
  return nativeImage.createFromBitmap(pixels, { width: size, height: size });
}

function buildTrayMenu(): void {
  const s = saved.settings;
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      { label: `Exile Copilot · overlay ${app.getVersion()}`, enabled: false },
      ...(readyVersion() ? [{ label: `Instalar la versión ${readyVersion()} ahora (el overlay se reinicia)`, click: installNow }] : []),
      { type: "separator" },
      { label: "Ruta completa", type: "radio", checked: s.route === "completa", click: () => updateSettings({ route: "completa" }) },
      { label: "Ruta rápida (sin lo que no da nada para siempre)", type: "radio", checked: s.route === "rapida", click: () => updateSettings({ route: "rapida" }) },
      { type: "separator" },
      { label: panel === "resumen" ? "Cerrar recompensas del acto (Ctrl+Alt+R)" : "Ver recompensas del acto (Ctrl+Alt+R)", click: toggleSummary },
      {
        label: "Mostrar solo con PoE2 delante",
        type: "checkbox",
        checked: s.onlyWithGame,
        click: () => updateSettings({ onlyWithGame: !s.onlyWithGame }),
      },
      {
        label: "Ayuda al morir: a la segunda muerte en una zona, se abre sola un rato",
        type: "checkbox",
        checked: s.deathHelp,
        click: () => {
          deathOpenUntil = 0;
          updateSettings({ deathHelp: !s.deathHelp });
        },
      },
      {
        label: "Avisos",
        submenu: [
          { label: "Resistencias, al llegar a un acto", type: "checkbox", checked: s.resistNotice, click: () => updateSettings({ resistNotice: !s.resistNotice }) },
          { label: "Resistencias que pide tu acto, siempre a la vista", type: "checkbox", checked: s.resistLine, click: () => updateSettings({ resistLine: !s.resistLine }) },
          { label: "Lo que te dejas, al llegar a un acto", type: "checkbox", checked: s.leftNotice, click: () => updateSettings({ leftNotice: !s.leftNotice }) },
          { label: "Pendiente: lo que quedó sin coger atrás", type: "checkbox", checked: s.pendingLine, click: () => updateSettings({ pendingLine: !s.pendingLine }) },
          { type: "separator" },
          { label: "Ficha del jefe, al entrar a un mapa", type: "checkbox", checked: s.bossCard, click: () => updateSettings({ bossCard: !s.bossCard }) },
          { label: "Pendientes del Mentor, en mapas y en la guarida", type: "checkbox", checked: s.mentorTodo, click: () => updateSettings({ mentorTodo: !s.mentorTodo }) },
          { label: "Pasiva siguiente, al subir de nivel", type: "checkbox", checked: s.levelLine, click: () => updateSettings({ levelLine: !s.levelLine }) },
          { label: "Guía del atlas, en la guarida", type: "checkbox", checked: s.atlasGuide, click: () => updateSettings({ atlasGuide: !s.atlasGuide }) },
        ],
      },
      {
        label: "Inspector de crafteo",
        submenu: [
          {
            label: "Activar inspector de crafteo",
            type: "checkbox",
            checked: s.craftInspector,
            click: () => updateSettings({ craftInspector: !s.craftInspector }),
          },
          { label: "Inspeccionar pieza copiada ahora", click: () => void inspectItemNow(false) },
          { type: "separator" },
          { label: "Tecla: Alt+V", type: "radio", checked: s.craftKey === "Alt+V", click: () => updateSettings({ craftKey: "Alt+V" }) },
          { label: "Tecla: Ctrl+Alt+D", type: "radio", checked: s.craftKey === "Control+Alt+D", click: () => updateSettings({ craftKey: "Control+Alt+D" }) },
          { label: "Tecla: Alt+C", type: "radio", checked: s.craftKey === "Alt+C", click: () => updateSettings({ craftKey: "Alt+C" }) },
          { label: "Sin tecla", type: "radio", checked: s.craftKey === "ninguna", click: () => updateSettings({ craftKey: "ninguna" }) },
          { type: "separator" },
          { label: "Idioma automático (según objeto)", type: "radio", checked: s.craftLang === "auto", click: () => updateSettings({ craftLang: "auto" }) },
          { label: "Español", type: "radio", checked: s.craftLang === "es", click: () => updateSettings({ craftLang: "es" }) },
          { label: "English", type: "radio", checked: s.craftLang === "en", click: () => updateSettings({ craftLang: "en" }) },
        ],
      },
      {
        label: "¿Me lo pongo? (medir la pieza bajo el cursor)",
        submenu: [
          { label: "Tecla: Alt+A", type: "radio", checked: s.gearKey === "Alt+A", click: () => updateSettings({ gearKey: "Alt+A" }) },
          { label: "Tecla: Alt+S", type: "radio", checked: s.gearKey === "Alt+S", click: () => updateSettings({ gearKey: "Alt+S" }) },
          { label: "Sin tecla", type: "radio", checked: s.gearKey === "ninguna", click: () => updateSettings({ gearKey: "ninguna" }) },
        ],
      },
      {
        label: "Tu personaje",
        submenu: [
          ...(linkedNow()
            ? [
                { label: `Traído: ${shownName(linkedNow()!.link, saved.character)}`, enabled: false },
                { label: "Ponerlo al día", click: () => void refreshCharacter() },
                { label: "Cambiar de personaje", click: () => void bringCharacter() },
              ]
            : [{ label: "Traer mi personaje", click: () => void bringCharacter() }]),
          { label: "Pegar código de PoB2", click: () => void pasteCharacter() },
        ],
      },
      { label: "Volver a su sitio (bajo el minimapa)", click: resetPosition },
      {
        label: "Aspecto",
        submenu: [
          { label: "Pequeña", type: "radio", checked: s.size === "pequena", click: () => updateSettings({ size: "pequena" }) },
          { label: "Normal", type: "radio", checked: s.size === "normal", click: () => updateSettings({ size: "normal" }) },
          { label: "Grande", type: "radio", checked: s.size === "grande", click: () => updateSettings({ size: "grande" }) },
          { type: "separator" },
          { label: "Compacta (solo el paso actual)", type: "checkbox", checked: s.compact, click: () => updateSettings({ compact: !s.compact }) },
          { type: "separator" },
          { label: "Fondo claro", type: "radio", checked: s.opacity === "clara", click: () => updateSettings({ opacity: "clara" }) },
          { label: "Fondo normal", type: "radio", checked: s.opacity === "normal", click: () => updateSettings({ opacity: "normal" }) },
          { label: "Fondo opaco", type: "radio", checked: s.opacity === "opaca", click: () => updateSettings({ opacity: "opaca" }) },
        ],
      },
      { label: s.minimized ? "Desplegar" : "Minimizar (una línea)", click: toggleMinimized },
      { label: userHidden ? "Mostrar" : "Ocultar", click: () => setUserHidden(!userHidden) },
      { type: "separator" },
      { label: "Re Pág / Av Pág: paso anterior / siguiente", enabled: false },
      { label: "Fin: marcar la recompensa, o el jefe que no habla", enabled: false },
      { label: "Para moverla: arrastra el asa ⠿ de la izquierda", enabled: false },
      { type: "separator" },
      { label: "Empezar de cero (personaje nuevo)", click: () => hand({ do: "reset" }) },
      { label: "Elegir Client.txt…", click: () => void chooseLog() },
      { label: "Salir", click: () => app.quit() },
    ]),
  );
}

async function createWindow(): Promise<void> {
  // En las capturas de prueba se pinta fuera de la pantalla, para no salir encima del juego.
  place = CAPTURE
    ? { x: -4000, y: -4000 }
    : saved.x !== undefined && saved.y !== undefined
      ? { x: saved.x, y: saved.y }
      : defaultPosition();
  win = new BrowserWindow({
    ...shownPlace(),
    ...boxSize(),
    transparent: true,
    frame: false,
    resizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: { preload: join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  win.setAlwaysOnTop(true, "screen-saver");
  passThrough();
  // No tiene botón en la barra de tareas: si «Mostrar escritorio» (Win+D) la
  // minimiza, no habría forma de recuperarla. Vuelve sola, sin robar el foco.
  win.on("minimize", () => {
    win?.restore();
    win?.showInactive();
  });
  await win.loadFile(join(__dirname, "overlay.html"));
  win.showInactive();
  render();
}

function getCraftCatalog(): CraftingInspectorCatalog | null {
  if (craftCatalog) return craftCatalog;
  try {
    craftCatalog = JSON.parse(
      readFileSync(join(__dirname, "craftingInspector.json"), "utf8"),
    ) as CraftingInspectorCatalog;
    return craftCatalog;
  } catch {
    return null;
  }
}

function getInstilCatalog(): InstilRecipesCatalog | null {
  if (instilCatalog) return instilCatalog;
  try {
    instilCatalog = JSON.parse(
      readFileSync(join(__dirname, "instilRecipes.json"), "utf8"),
    ) as InstilRecipesCatalog;
    return instilCatalog;
  } catch {
    return null;
  }
}

function defaultCraftPosition(): { x: number; y: number } {
  const area = screen.getPrimaryDisplay().workArea;
  const width = Math.round(CRAFT_WIDTH * scale());
  const nextToOverlay = place.x - width - 12;
  return {
    x: nextToOverlay >= area.x ? nextToOverlay : area.x + Math.round(area.width * 0.03),
    y: Math.max(area.y + 24, place.y),
  };
}

const craftBoxSize = () => ({
  width: Math.round(CRAFT_WIDTH * scale()),
  height: Math.min(maxHeight(), Math.max(120, Math.ceil(craftHeight * scale()))),
});

function shownCraftPlace(): { x: number; y: number } {
  if (CAPTURE) return craftPlace;
  const size = craftBoxSize();
  const center = { x: Math.round(craftPlace.x + size.width / 2), y: Math.round(craftPlace.y + size.height / 2) };
  return keepInside({ ...craftPlace, ...size }, screen.getDisplayNearestPoint(center).bounds);
}

function applyCraftBounds(): void {
  if (!craftWin || craftWin.isDestroyed()) return;
  craftWin.setBounds({ ...shownCraftPlace(), ...craftBoxSize() });
}

function endCraftDrag(): void {
  if (!craftDragging) return;
  clearInterval(craftDragging.timer);
  craftDragging = null;
  craftPlace = shownCraftPlace();
  saved = { ...saved, craftX: craftPlace.x, craftY: craftPlace.y };
  persist();
}

async function ensureCraftWindow(): Promise<void> {
  if (craftWin && !craftWin.isDestroyed()) return;
  if (craftWinLoading) return craftWinLoading;
  craftWinLoading = (async () => {
    craftPlace = CAPTURE
      ? { x: -4600, y: -4000 }
      : saved.craftX !== undefined && saved.craftY !== undefined
        ? { x: saved.craftX, y: saved.craftY }
        : defaultCraftPosition();
    craftWin = new BrowserWindow({
      ...shownCraftPlace(),
      ...craftBoxSize(),
      transparent: true,
      frame: false,
      resizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      show: false,
      webPreferences: {
        preload: join(__dirname, "craftPreload.cjs"),
        contextIsolation: true,
        sandbox: true,
      },
    });
    craftWin.setAlwaysOnTop(true, "screen-saver");
    craftWin.on("minimize", () => {
      craftWin?.restore();
      craftWin?.showInactive();
    });
    await craftWin.loadFile(join(__dirname, "craft.html"));
  })();
  try {
    await craftWinLoading;
  } finally {
    craftWinLoading = null;
  }
}

function renderCraft(): void {
  if (!craftWin || craftWin.isDestroyed()) return;
  craftWin.webContents.setZoomFactor(scale());
  applyCraftBounds();
  const view = buildOverlayCraftView(craftSession, getCraftCatalog(), saved.settings, getInstilCatalog());
  craftWin.webContents.send("craft-estado", view);
  syncVisibility();
  void fetchCraftMarketPrices(view.neededMarketNames);
}

let craftPricesInFlight = "";
async function fetchCraftMarketPrices(names: string[]): Promise<void> {
  const missing = names.filter((n) => n && !(n in craftSession.quotes));
  if (missing.length === 0) return;
  const baseUrl = CAPTURE
    ? process.env.VENTANITA_WEB_PRECIOS
    : "https://exilecopilot.com/api/market/prices";
  if (!baseUrl) return;
  const key = missing.slice().sort().join("|");
  if (craftPricesInFlight === key) return;
  craftPricesInFlight = key;
  try {
    const url = new URL(baseUrl);
    if (!url.searchParams.has("league")) url.searchParams.set("league", "Conquerors of Wraeclast");
    if (!url.searchParams.has("patch")) url.searchParams.set("patch", "1.0");
    url.searchParams.set("names", missing.join(","));
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return;
    const body = (await res.json()) as {
      quotes?: Array<{ itemName?: unknown; value?: unknown; currency?: unknown }>;
    };
    const nextQuotes = { ...craftSession.quotes };
    let changed = false;
    for (const q of body.quotes ?? []) {
      if (
        typeof q.itemName === "string" &&
        typeof q.value === "number" &&
        typeof q.currency === "string"
      ) {
        nextQuotes[q.itemName] = { value: q.value, currency: q.currency };
        changed = true;
      }
    }
    if (changed) {
      craftSession = { ...craftSession, quotes: nextQuotes };
      if (craftWin && !craftWin.isDestroyed()) {
        const view = buildOverlayCraftView(craftSession, getCraftCatalog(), saved.settings, getInstilCatalog());
        craftWin.webContents.send("craft-estado", view);
      }
    }
  } catch {
    // Sin red o en pruebas aisladas no interrumpe nada.
  } finally {
    if (craftPricesInFlight === key) craftPricesInFlight = "";
  }
}

async function inspectItemNow(fromShortcut: boolean): Promise<void> {
  if (!saved.settings.craftInspector) return;
  let text = "";
  try {
    const testItemFile = process.env.VENTANITA_INSPECTOR_PIEZA;
    if (testItemFile) {
      text = readFileSync(testItemFile, "utf8");
    } else {
      if (fromShortcut && !CAPTURE && gameInFront()) {
        await itemCopier?.copyHoveredItem(220);
      }
      text = await clipboard.readText();
    }
  } catch {
    text = "";
  }
  craftSession = openCraftSessionWithText(craftSession, text, fromShortcut, getCraftCatalog());
  if (CAPTURE && process.env.VENTANITA_CRAFT_TAB) {
    craftSession = applyCraftSessionAction(craftSession, "tab", process.env.VENTANITA_CRAFT_TAB, getCraftCatalog(), saved.settings.craftLang);
  }
  if (CAPTURE && process.env.VENTANITA_INSTIL_SEARCH) {
    craftSession = applyCraftSessionAction(craftSession, "ungir-buscar", process.env.VENTANITA_INSTIL_SEARCH, getCraftCatalog(), saved.settings.craftLang);
  }
  if (craftSession.open) {
    await ensureCraftWindow();
  }
  renderCraft();
}

// ---------------------------------------------------------------------------
// ¿Me pongo esta pieza? (Alt+A)
// ---------------------------------------------------------------------------

const gearEngine = new GearEngine();

/**
 * La build de cada personaje traído, por el mismo nombre que `links`. En un archivo
 * aparte: `estado.json` se escribe a cada paso y esto pesa y casi nunca cambia.
 */
type SavedBuild = OverlayBuild & {
  /** Con qué habilidad quiere medir el jugador; sin elegir, la primera. */
  chosen?: string;
};
const buildsPath = () => join(app.getPath("userData"), "builds.json");
let buildsCache: Record<string, SavedBuild> | null = null;

function readBuild(value: unknown): OverlayBuild | null {
  const read = OverlayBuildSchema.safeParse(value);
  return read.success ? read.data : null;
}

function builds(): Record<string, SavedBuild> {
  if (buildsCache) return buildsCache;
  buildsCache = {};
  try {
    for (const [name, value] of Object.entries(JSON.parse(readFileSync(buildsPath(), "utf8")) as Record<string, { chosen?: unknown }>)) {
      const build = readBuild(value);
      if (build) buildsCache[name] = { ...build, ...(typeof value.chosen === "string" ? { chosen: value.chosen } : {}) };
    }
  } catch {
    // Aún no hay ninguna, o el archivo está roto: se vuelve a pedir a la web.
  }
  return buildsCache;
}

function saveBuilds(next: Record<string, SavedBuild>): void {
  buildsCache = next;
  try {
    writeFileSync(buildsPath(), JSON.stringify(next));
  } catch {
    // Sin disco, vale mientras el overlay siga abierto.
  }
}

function keepBuild(key: string, build: OverlayBuild | null): void {
  const { [key]: before, ...rest } = builds();
  if (!build) {
    if (before) saveBuilds(rest);
    return;
  }
  // La habilidad elegida se conserva mientras el personaje la siga teniendo.
  const chosen = before?.chosen && build.skills.some((skill) => skill.name === before.chosen) ? { chosen: before.chosen } : {};
  const next: SavedBuild = { ...build, ...chosen };
  if (JSON.stringify(next) !== JSON.stringify(before)) saveBuilds({ ...rest, [key]: next });
}

/** Las habilidades con las que se puede medir, la elegida delante. */
function gearSkills(): OverlayBuild["skills"] {
  const build = builds()[linkKey()];
  if (!build) return [];
  const at = Math.max(0, build.skills.findIndex((skill) => skill.name === build.chosen));
  return [...build.skills.slice(at), ...build.skills.slice(0, at)];
}

function nextGearSkill(): void {
  const next = gearSkills()[1];
  const build = builds()[linkKey()];
  if (!next || !build) return;
  saveBuilds({ ...builds(), [linkKey()]: { ...build, chosen: next.name } });
  render();
}

let gearTables: PieceTables | null = null;
function getGearTables(): PieceTables {
  const read = <T>(name: string) => JSON.parse(readFileSync(join(__dirname, "pob", name), "utf8")) as T;
  gearTables ??= {
    translations: read<ItemTranslations>("item-translations.json"),
    spanishGems: read<Record<string, string>>("spanish-gems.json"),
    notables: notablesOf(getInstilCatalog()?.recipes ?? []),
  };
  return gearTables;
}

/** El cartelito junto al cursor. Se crea la primera vez que hace falta. */
let tipWin: BrowserWindow | null = null;
let tipTimer: NodeJS.Timeout | null = null;
/** Dónde estaba el cursor al pulsar: el cartelito no lo persigue mientras mide. */
let tipAt = { x: 0, y: 0 };
const TIP_MS = 12_000;
const TIP_WIDTH = 320;
/** Solo en las pruebas: dónde guardar la imagen del cartelito. */
const TIP_CAPTURE = process.env.VENTANITA_CAPTURA_AVISO;

function hideTip(): void {
  if (tipTimer) clearTimeout(tipTimer);
  tipTimer = null;
  if (tipWin && !tipWin.isDestroyed()) {
    tipWin.setIgnoreMouseEvents(true);
    if (tipWin.isVisible()) tipWin.hide();
  }
}

async function showTip(tip: Tip, ms = TIP_MS): Promise<void> {
  if (!tipWin || tipWin.isDestroyed()) {
    tipWin = new BrowserWindow({
      x: -4000,
      y: -4000,
      width: TIP_WIDTH,
      height: 120,
      transparent: true,
      frame: false,
      resizable: false,
      maximizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      hasShadow: false,
      show: false,
      webPreferences: { preload: join(__dirname, "tipPreload.cjs"), contextIsolation: true, sandbox: true },
    });
    // Solo la ✕ coge el ratón; el resto del cartel deja pasar los clics al juego.
    tipWin.setIgnoreMouseEvents(true);
    await tipWin.loadFile(join(__dirname, "tip.html"));
  }
  const target = tipWin;
  target.webContents.setZoomFactor(scale());
  const size = (await target.webContents.executeJavaScript(`window.pintarAviso(${JSON.stringify(tip)})`)) as { width: number; height: number };
  const box = { width: Math.ceil(size.width * scale()), height: Math.ceil(size.height * scale()) };
  // Junto al cursor, abajo a la derecha, y siempre entero dentro de la pantalla.
  const spot = CAPTURE ? { x: -4000, y: -3000 } : keepInside({ x: tipAt.x + 26, y: tipAt.y + 26, ...box }, screen.getDisplayNearestPoint(tipAt).bounds);
  target.setBounds({ ...spot, ...box });
  target.setIgnoreMouseEvents(true, { forward: !CAPTURE });
  target.showInactive();
  target.setAlwaysOnTop(true, "screen-saver");
  if (tipTimer) clearTimeout(tipTimer);
  tipTimer = setTimeout(hideTip, ms);
  if (TIP_CAPTURE) {
    // Solo en las pruebas. Recién movida, la ventana a veces no se deja capturar: se reintenta.
    writeFileSync(`${TIP_CAPTURE}.json`, JSON.stringify({ tip, bounds: target.getBounds(), visible: target.isVisible(), enginePid: gearEngine.pid ?? null }));
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await pause(300);
      try {
        writeFileSync(TIP_CAPTURE, (await target.webContents.capturePage()).toPNG());
        break;
      } catch {
        // Otro intento.
      }
    }
  }
}

ipcMain.on("aviso-raton", (_event, over: unknown) => {
  if (!tipWin || tipWin.isDestroyed() || !tipWin.isVisible()) return;
  if (over === true) tipWin.setIgnoreMouseEvents(false);
  else tipWin.setIgnoreMouseEvents(true, { forward: !CAPTURE });
});

ipcMain.on("aviso-cerrar", () => {
  gearTurn += 1;
  hideTip();
});

/** Cuenta las veces que se pulsa: si llega otra mientras se mide, solo se enseña la última. */
let gearTurn = 0;

/** La tecla: una pulsación, una lectura de la pieza bajo el cursor, y qué cambia si se la pone. */
async function tryItemNow(): Promise<void> {
  const turn = ++gearTurn;
  const current = () => turn === gearTurn;
  tipAt = screen.getCursorScreenPoint();
  let text = "";
  try {
    // Solo para pruebas: la pieza viene de un archivo, para no tocar el portapapeles ni el teclado del jugador.
    const testFile = process.env.VENTANITA_PIEZA;
    if (testFile) text = readFileSync(testFile, "utf8");
    else if (!CAPTURE && gameInFront() && (await itemCopier?.copyHoveredItem(220))) text = await clipboard.readText();
  } catch {
    text = "";
  }
  if (!current()) return;
  // En qué idioma tiene el juego: lo usa el filtro del alijo.
  if (text.trim()) craftSession = { ...craftSession, detectedLang: detectCopiedItemLanguage(text) };
  const tables = getGearTables();
  const mine = linkedNow()?.link;
  const piece = readPiece(text, tables, mine ? { ...mine, name: shownName(mine, saved.character) } : null);
  if ("tip" in piece) return showTip(piece.tip, piece.tip.lines.length > 0 ? TIP_MS : 4000);

  // Quien trajo su personaje con un overlay de antes aún no tiene la build: se pide ahora.
  if (!builds()[linkKey()] && linkedNow()?.link.sync) {
    await showTip(TIPS.measuring, 30_000);
    await syncLinked(true);
    if (!current()) return;
  }
  const build = builds()[linkKey()];
  const linked = linkedNow();
  if (!build || !linked) return showTip(TIPS.noCharacter);

  await showTip(gearEngine.running ? TIPS.measuring : TIPS.starting, 45_000);
  const penalty = resistancePenaltyNow();
  const xml = inflateSync(Buffer.from(build.xml, "base64")).toString("utf8");
  const skills = gearSkills();
  const options = skills.length > 0 ? skills.map(({ name, group }) => ({ skill: name, xml: xmlFor(xml, group, penalty) })) : [{ skill: null, xml: xmlFor(xml, 1, penalty) }];
  const answer = await gearEngine.measure({
    build: `${linkKey()}|${penalty}|${skills[0]?.name ?? ""}|${build.xml}`,
    options,
    item: piece.english,
  });
  if (!current()) return;
  if (CAPTURE && !answer.ok) console.error(answer.message);
  await showTip(
    answer.ok
      ? tipFor(answer.tried, {
          item: piece.item,
          untranslated: piece.untranslated,
          skill: answer.skill,
          level: saved.run.charLevel ?? linked.link.level,
          day: linked.link.day,
          translations: tables.translations,
        })
      : TIPS.failed,
  );
}

/** Lo que quita el juego a las resistencias en el acto en que está; null si no se sabe (vale lo que diga su PoB2). */
function resistancePenaltyNow(): number | null {
  if (saved.run.mapsSeen || viewOf(saved.run, saved.settings.route).campaignDone) return RESIST_PENALTY_MAPS;
  // Sin haber visto ninguna zona suya, el acto es una suposición.
  if (saved.run.visited.length === 0) return null;
  // Por el acto y no por la vista: en la guarida también cuenta el acto por el que va.
  return resistanceStages(saved.run.progress.act).find((stage) => stage.now)?.penalty ?? null;
}

// El ratón entra o sale del asa, del engranaje o de los ajustes: solo ahí la ventanita coge los clics.
ipcMain.on("asa", (_event, over: unknown) => {
  if (!win || dragging) return;
  if (over === true) win.setIgnoreMouseEvents(false);
  else passThrough();
});

// Arrastre por el asa: se sigue el cursor desde aquí, que no se pierde aunque el ratón vaya rápido.
ipcMain.on("arrastre", (_event, phase: unknown) => {
  if (!win) return;
  if (phase === "inicio" && !dragging) {
    let last = screen.getCursorScreenPoint();
    const shown = shownPlace();
    const offset = { x: last.x - shown.x, y: last.y - shown.y };
    const started = Date.now();
    const timer = setInterval(() => {
      const point = screen.getCursorScreenPoint();
      if (point.x !== last.x || point.y !== last.y) {
        last = point;
        place = { x: point.x - offset.x, y: point.y - offset.y };
        applyBounds();
      }
      // Por si nunca llega el «soltar»: como mucho un minuto.
      if (Date.now() - started > 60_000) endDrag();
    }, 8);
    dragging = { timer };
  } else if (phase === "fin") {
    endDrag();
  }
});

ipcMain.on("altura", (_event, height: unknown, width: unknown) => {
  if (!win || typeof height !== "number" || !Number.isFinite(height)) return;
  contentHeight = height;
  if (typeof width === "number" && Number.isFinite(width)) contentWidth = width;
  applyBounds();
});

ipcMain.on("craft-altura", (_event, height: unknown) => {
  if (!craftWin || typeof height !== "number" || !Number.isFinite(height)) return;
  craftHeight = height;
  applyCraftBounds();
});

ipcMain.on("craft-arrastre", (_event, phase: unknown) => {
  if (!craftWin) return;
  if (phase === "inicio" && !craftDragging) {
    let last = screen.getCursorScreenPoint();
    const shown = shownCraftPlace();
    const offset = { x: last.x - shown.x, y: last.y - shown.y };
    const started = Date.now();
    const timer = setInterval(() => {
      const point = screen.getCursorScreenPoint();
      if (point.x !== last.x || point.y !== last.y) {
        last = point;
        craftPlace = { x: point.x - offset.x, y: point.y - offset.y };
        applyCraftBounds();
      }
      if (Date.now() - started > 60_000) endCraftDrag();
    }, 8);
    craftDragging = { timer };
  } else if (phase === "fin") {
    endCraftDrag();
  }
});

ipcMain.on("craft-foco-texto", (_event, focused: unknown) => {
  if (!craftWin || craftWin.isDestroyed()) return;
  const want = focused === true;
  if (want === craftInputFocused) return;
  craftInputFocused = want;
  craftWin.setFocusable(want);
  if (want) craftWin.focus();
});

ipcMain.on("craft-accion", (_event, name: unknown, value: unknown) => {
  if (typeof name !== "string") return;
  if (name === "releer") {
    void inspectItemNow(false);
    return;
  }
  craftSession = applyCraftSessionAction(
    craftSession,
    name,
    typeof value === "string" ? value : undefined,
    getCraftCatalog(),
    saved.settings.craftLang,
  );
  if (!craftSession.open) craftInputFocused = false;
  renderCraft();
});

// Los botones de la propia ventanita (engranaje, ajustes, casilla). Solo estas órdenes, nada más.
ipcMain.on("accion", (_event, name: unknown, value: unknown) => {
  const s = saved.settings;
  switch (name) {
    case "ajustes":
      return togglePanel("ajustes");
    case "resumen":
      return togglePanel("resumen");
    case "resistencias":
      return togglePanel("resistencias");
    case "recompensa":
      return hand({ do: "reward" });
    case "jefe":
      return hand({ do: "boss" });
    case "objeto":
      return hand({ do: "pickup" });
    case "opcional":
      return hand({ do: "skip" });
    case "cerrar-resistencias":
      return dismiss({ do: "dismiss-resist" }, "apagar-resistencias");
    case "cerrar-dejado":
      return dismiss({ do: "dismiss-left" }, "apagar-dejado");
    case "ruta":
      return updateSettings(sanitizeSettings({ ...s, route: value }));
    case "tamano":
      return updateSettings(sanitizeSettings({ ...s, size: value }));
    case "fondo":
      return updateSettings(sanitizeSettings({ ...s, opacity: value }));
    case "compacta":
      return updateSettings({ compact: !s.compact });
    case "minimizar":
      return toggleMinimized();
    case "solo-juego":
      return updateSettings({ onlyWithGame: !s.onlyWithGame });
    case "al-morir":
      deathOpenUntil = 0;
      return updateSettings({ deathHelp: !s.deathHelp });
    case "aviso-resistencias":
      return updateSettings({ resistNotice: !s.resistNotice });
    case "linea-resistencias":
      if (panel === "resistencias") panel = null;
      return updateSettings({ resistLine: !s.resistLine });
    case "aviso-dejado":
      return updateSettings({ leftNotice: !s.leftNotice });
    case "aviso-pendiente":
      return updateSettings({ pendingLine: !s.pendingLine });
    case "apagar-resistencias":
      return silence({ resistNotice: false });
    case "apagar-dejado":
      return silence({ leftNotice: false });
    case "apagar-pendiente":
      return silence({ pendingLine: false });
    case "aviso-ficha":
      cardOpenUntil = 0;
      return updateSettings({ bossCard: !s.bossCard });
    case "aviso-mentor":
      return updateSettings({ mentorTodo: !s.mentorTodo });
    case "aviso-nivel":
      return updateSettings({ levelLine: !s.levelLine });
    case "aviso-atlas":
      return updateSettings({ atlasGuide: !s.atlasGuide });
    case "apagar-ficha":
      cardOpenUntil = 0;
      return silence({ bossCard: false });
    case "apagar-nivel":
      return silence({ levelLine: false });
    case "apagar-atlas":
      return silence({ atlasGuide: false });
    case "apagar-pista":
      say("Vale. Cuando quieras traerlo, está en ⚙.");
      return updateSettings({ linkHint: false });
    case "craft-activo":
      return updateSettings({ craftInspector: !s.craftInspector });
    case "craft-tecla":
      return updateSettings(sanitizeSettings({ ...s, craftKey: value }));
    case "craft-idioma":
      return updateSettings(sanitizeSettings({ ...s, craftLang: value }));
    case "craft-abrir":
      return void inspectItemNow(false);
    case "pieza-tecla":
      return updateSettings(sanitizeSettings({ ...s, gearKey: value }));
    case "pieza-habilidad":
      return nextGearSkill();
    case "copiar-filtro-piedras": {
      // El buscador del alijo solo entiende el idioma del juego: el elegido o, en «Auto», el de la última pieza copiada.
      const lang = s.craftLang === "auto" ? craftSession.detectedLang : s.craftLang;
      if (!CAPTURE) clipboard.writeText(waystoneStashFilter(lang));
      say(
        lang === "en"
          ? "Filtro copiado, en inglés: pégalo en el buscador del alijo."
          : "Filtro copiado, en español: pégalo en el buscador del alijo. ¿Juegas en inglés? Elige EN en «Crafteo» y cópialo otra vez.",
        null,
        null,
        15_000,
      );
      render();
      return;
    }
    // Las flechas de la cabecera: lo mismo que Re Pág y Av Pág.
    case "paso-atras":
      return hand({ do: "move", delta: -1, mode: saved.settings.route });
    case "paso-adelante":
      return hand({ do: "move", delta: 1, mode: saved.settings.route });
    case "traer-personaje":
      return void bringCharacter();
    case "cancelar-traer":
      bringing = null;
      return render();
    case "actualizar-personaje":
      return void refreshCharacter();
    case "abrir-web":
      return openWeb(WEB_HOME_URL);
    case "pegar-personaje":
      return void pasteCharacter();
    case "quitar-personaje":
      if (!linkedNow()) return undefined;
      keepBuild(linkKey(), null);
      keepLinked(null);
      say("Personaje quitado.");
      render();
      return buildTrayMenu();
    case "pendiente-hecha":
      return todoAction(value, "done");
    case "pendiente-callar":
      return todoAction(value, "muted");
    case "deshacer-pendiente": {
      const linked = linkedNow();
      if (!linked || lastTodo === null) return undefined;
      keepLinked(unmarkTodo(linked, lastTodo));
      lastTodo = null;
      flash = null;
      return render();
    }
    case "atlas":
      // Solo las misiones de la lista: nada más entra en la partida guardada.
      return typeof value === "string" && ATLAS_IDS.includes(value) ? hand({ do: "atlas", id: value }) : undefined;
    case "aceptar-muerte":
      // Leída: se cierra ya (también lo que se desplegó sola) y no se repite en esta zona.
      deathOpenUntil = 0;
      return hand({ do: "accept-death" });
    case "apagar-muerte":
      deathOpenUntil = 0;
      return silence({ deathHelp: false });
    case "instalar-version":
      return installNow();
    case "version-luego":
      updateLater = true;
      say("Vale. Se instala sola cuando cierres el overlay.");
      return render();
    case "buscar-version":
      // Si aquí no se buscan versiones, el botón no está a la vista: no hay nada que decir.
      checkForUpdatesNow();
      return render();
    case "versiones":
      // Quitarlo vale para la próxima vez que se abra; ponerlo, desde ya.
      updateSettings({ autoUpdate: !s.autoUpdate });
      return startUpdates();
    case "sitio":
      return resetPosition();
    case "cero":
      return hand({ do: "reset" });
    case "registro":
      return void chooseLog();
    case "salir":
      return app.quit();
    default:
      return undefined;
  }
});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Solo para pruebas: ratón simulado dentro de la página (no mueve el ratón de
 * verdad), para comprobar los botones y el asa sin tener la ventanita en pantalla.
 */
async function mouseForWindow(
  targetWin: BrowserWindow | null,
  selector: string,
  steps: Array<"mouseDown" | "mouseUp">,
): Promise<void> {
  if (!targetWin || targetWin.isDestroyed()) return;
  const point = (await targetWin.webContents.executeJavaScript(
    `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`,
  )) as { x: number; y: number } | null;
  if (!point) return;
  const at = { x: Math.round(point.x * scale()), y: Math.round(point.y * scale()) };
  targetWin.webContents.sendInputEvent({ type: "mouseMove", ...at });
  for (const type of steps) targetWin.webContents.sendInputEvent({ type, ...at, button: "left", clickCount: 1 });
  await pause(250);
}

async function mouseForTest(selector: string, steps: Array<"mouseDown" | "mouseUp">): Promise<void> {
  await mouseForWindow(win, selector, steps);
}

/** Solo para pruebas: acciones simuladas antes de una captura. */
async function runTestActions(list: string): Promise<void> {
  for (const action of list.split(",").map((item) => item.trim())) {
    if (action === "siguiente") hand({ do: "move", delta: 1, mode: saved.settings.route });
    if (action === "anterior") hand({ do: "move", delta: -1, mode: saved.settings.route });
    if (action === "recompensa") hand({ do: "reward" });
    // Lo mismo que hace la tecla Fin.
    if (action === "fin") hand({ do: "mark" });
    if (action === "resumen") toggleSummary();
    if (action === "rapida") updateSettings({ route: "rapida" });
    if (action === "compacta") updateSettings({ compact: true });
    if (action === "minimizada") updateSettings({ minimized: true });
    if (action === "grande") updateSettings({ size: "grande" });
    if (action === "clara") updateSettings({ opacity: "clara" });
    if (action === "pegar") await pasteCharacter();
    if (action === "craft") await inspectItemNow(false);
    if (action === "pieza") await tryItemNow();
    if (action === "cerrar-pieza") {
      if (tipWin && !tipWin.isDestroyed()) await tipWin.webContents.executeJavaScript('document.getElementById("cerrar")?.click()');
    }
    if (action === "habilidad") nextGearSkill();
    if (action.startsWith("craft-idioma:")) {
      craftSession = applyCraftSessionAction(craftSession, "idioma", action.slice(13), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-orbe:")) {
      craftSession = applyCraftSessionAction(craftSession, "orbe", action.slice(11), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-variante:")) {
      craftSession = applyCraftSessionAction(craftSession, "variante", action.slice(15), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-augurio:")) {
      craftSession = applyCraftSessionAction(craftSession, "augurio", action.slice(14), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-hueso:")) {
      craftSession = applyCraftSessionAction(craftSession, "hueso", action.slice(12), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-esencia:")) {
      craftSession = applyCraftSessionAction(craftSession, "esencia", action.slice(14), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-tab:")) {
      craftSession = applyCraftSessionAction(craftSession, "tab", action.slice(10), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-ungir:")) {
      craftSession = applyCraftSessionAction(craftSession, "ungir-buscar", action.slice(12), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-receta:")) {
      craftSession = applyCraftSessionAction(craftSession, "receta", action.slice(13), getCraftCatalog(), saved.settings.craftLang);
      renderCraft();
    }
    if (action.startsWith("craft-clic:")) await mouseForWindow(craftWin, action.slice(11), ["mouseDown", "mouseUp"]);
    if (action.startsWith("clic:")) await mouseForTest(action.slice(5), ["mouseDown", "mouseUp"]);
    if (action.startsWith("pulsa:")) await mouseForTest(action.slice(6), ["mouseDown"]);
    if (action.startsWith("suelta:")) await mouseForTest(action.slice(7), ["mouseUp"]);
    if (action === "espera") await pause(1000);
  }
}

/**
 * La carpeta de la partida, siempre la misma: instalada, el programa se llama
 * «Exile Copilot Overlay» (antes «Exile Copilot Ventanita») y Electron guardaría en otra carpeta, perdiendo la
 * partida y el sitio de quien venía de abrirla desde el código.
 * Para pruebas: otra carpeta, y no se pisa la del jugador.
 */
app.setPath("userData", process.env.VENTANITA_DATOS ?? join(app.getPath("appData"), "exile-copilot-ventanita"));

/**
 * «Instalar ahora»: lo dice, y medio segundo después se cierra, se instala la
 * versión bajada y se abre otra vez. La partida se guarda al cerrar, como siempre.
 */
function installNow(): void {
  if (!readyVersion()) return;
  // Una captura de prueba no instala nada: solo apunta que se pidió.
  if (CAPTURE) {
    trace.installAsked = true;
    return;
  }
  say("Instalando la versión nueva. Vuelvo en unos segundos.");
  render();
  setTimeout(() => {
    if (!installUpdateNow()) say("No he podido instalarla ahora. Se instala sola al cerrar el overlay.");
    render();
  }, 500);
}

/** Solo la versión instalada, y solo si el jugador no lo ha quitado. */
function startUpdates(): void {
  if (!saved.settings.autoUpdate) return;
  watchForUpdates({
    onChange: () => {
      render();
      buildTrayMenu();
    },
    // Una captura de prueba baja la versión nueva, pero no la instala.
    installOnQuit: !CAPTURE,
    feedUrl: process.env.VENTANITA_ACTUALIZAR_URL ?? null,
    everyMs: CAPTURE ? Number(process.env.VENTANITA_ACTUALIZAR_MS) || null : null,
  });
}

/**
 * Solo una ventanita a la vez. Si ya hay una abierta, se le pide que se cierre
 * y se espera a que suelte el sitio: así, abrirla otra vez (el acceso directo)
 * deja siempre la última versión compilada. La vieja se cierra sola; aquí no
 * se relanza nada.
 */
async function takeOver(): Promise<boolean> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (app.requestSingleInstanceLock()) return true;
    await pause(300);
  }
  return false;
}
let leaving = false;

void takeOver().then((mine) => {
  if (!mine) {
    app.quit();
    return;
  }

  // Otra ventanita quiere abrirse: esta guarda y se cierra. Con un respiro,
  // para que la otra reciba la respuesta antes de que esta desaparezca.
  app.on("second-instance", () => {
    if (leaving) return;
    leaving = true;
    setTimeout(() => app.quit(), 50);
  });

  void app.whenReady().then(async () => {
    saved = loadSaved();
    await createWindow();
    tray = new Tray(trayIcon());
    tray.setToolTip("Exile Copilot · overlay");
    // El clic izquierdo abre el mismo menú: en Windows solo salía con el derecho.
    tray.on("click", () => tray?.popUpContextMenu());
    buildTrayMenu();

    // Las teclas no se cogen aquí: las coge y las suelta `syncVisibility`, según haya juego delante.

    const envLog = process.env.VENTANITA_CLIENT_TXT;
    const known = saved.logPath && existsSync(saved.logPath) ? saved.logPath : null;
    const logPath = envLog ?? known ?? findClientLog();
    let replay: Promise<void> = Promise.resolve();
    if (logPath) {
      // Mismo archivo que la última vez: se sigue donde se dejó. Si no, se repasa entero.
      const upToDate = logPath === saved.logPath && saved.logFormat === LOG_FORMAT;
      replay = startTail(logPath, upToDate ? (saved.logOffset ?? null) : null);
    } else {
      problem = "No encuentro Client.txt. Elígelo desde el icono de la bandeja.";
      render();
      void chooseLog();
    }

    setInterval(syncVisibility, 250);
    // Mirar si hay versión nueva espera al repaso: primero, que la guía esté al día.
    void replay.then(startUpdates);
    // Al terminar el arranque, el aviso «saldrá con PoE2 delante» se va.
    setTimeout(render, STARTING_MS + 100);

    // Las acciones de prueba esperan al repaso: durante él no se puede cambiar de paso ni marcar.
    const actions = process.env.VENTANITA_ACCIONES;
    if (actions) void replay.then(() => runTestActions(actions));
    const capture = CAPTURE;
    if (capture) {
      const after = Number(process.env.VENTANITA_CAPTURA_MS ?? 2500);
      setTimeout(async () => {
        try {
          // Fuera de la pantalla Chromium no siempre repinta al crecer: se le pide, o la foto sale a medias.
          win!.webContents.invalidate();
          await pause(400);
          const image = await win!.webContents.capturePage();
          writeFileSync(capture, image.toPNG());
          // Junto a la imagen, dónde está y cuánto mide la ventana de verdad.
          writeFileSync(`${capture}.json`, JSON.stringify({ bounds: win!.getBounds(), place, dragging: dragging !== null, replaying, tipVisible: tipWin ? !tipWin.isDestroyed() && tipWin.isVisible() : false, ...trace, installed: app.isPackaged, version: app.getVersion(), update: updateStatus, foreground: readForeground !== null }));
          const craftCapture = process.env.VENTANITA_CAPTURA_INSPECTOR;
          if (craftCapture && craftWin && !craftWin.isDestroyed()) {
            const craftImg = await craftWin.webContents.capturePage();
            writeFileSync(craftCapture, craftImg.toPNG());
            writeFileSync(
              `${craftCapture}.json`,
              JSON.stringify({
                bounds: craftWin.getBounds(),
                craftPlace,
                open: craftSession.open,
                lang: craftSession.langOverride ?? craftSession.detectedLang,
              }),
            );
          }
        } finally {
          app.quit();
        }
      }, after);
      // Pase lo que pase, una prueba no se queda abierta en el equipo del jugador.
      setTimeout(() => app.exit(0), after + 15_000).unref();
    }
  });

  app.on("will-quit", () => {
    // Si estaba midiendo una pieza, ya no hay dónde enseñarla.
    gearTurn += 1;
    gearEngine.stop();
    globalShortcut.unregisterAll();
    tail?.stop();
    persist();
  });
});
