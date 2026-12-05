import { app } from "electron";

/**
 * Versiones nuevas de la ventanita instalada. Solo corre en la versión
 * instalada con el instalador: abierta desde la carpeta del código
 * (`ventanita.cmd`) no mira nada, porque ahí «actualizar» es compilar.
 *
 * Qué hace: al arrancar, y cada diez minutos, pregunta a la dirección de
 * `publish` (package.json) si hay una versión más nueva. Si la hay, lo dice a
 * la vista desde que empieza a bajarla («Bajando la versión X… 40 %») y la
 * baja de fondo; se instala sola al cerrar la ventanita: nunca reinicia nada
 * a media partida por su cuenta. Con la versión ya bajada, el jugador puede
 * ponerla en el momento («Instalar ahora»). No manda ningún dato del jugador:
 * es una descarga de dos archivos (`latest.yml` y el instalador).
 *
 * Antes (hasta la 0.1.16) miraba cada seis horas y callaba hasta acabar de
 * bajar. Luis, 5-12-2026, con una versión recién publicada y el overlay
 * abierto: «cuando sale una versión nueva no es al momento… y como que le
 * cuesta salir lo de hay una nueva versión».
 *
 * Se puede quitar en los ajustes («Buscar versiones nuevas»).
 */

export interface UpdateStatus {
  /** La versión ya bajada, que se instalará al cerrar; null si no hay. */
  ready: string | null;
  /** La versión que se está bajando y cuánto lleva, de 0 a 100; null si no se baja nada. */
  downloading: { version: string; percent: number } | null;
  /** Se está preguntando ahora mismo si hay versión nueva. */
  checking: boolean;
  /** Cómo acabó la última vez que se miró y cuándo; null si aún no ha acabado ninguna. */
  checked: { ok: boolean; at: number } | null;
  /** Lo último que pasó, para las pruebas: «buscando», «al día», «bajando 0.1.1», un error… */
  last: string;
}

export const updateStatus: UpdateStatus = { ready: null, downloading: null, checking: false, checked: null, last: "sin mirar" };

const TEN_MINUTES = 10 * 60 * 1000;
/** Cada cuántos puntos del tanto por ciento se redibuja mientras baja. */
const PERCENT_STEP = 5;
let started = false;
let installer: (() => void) | null = null;
let checker: (() => void) | null = null;

/**
 * El jugador ha pulsado «Instalar ahora»: el overlay se cierra, se pone la
 * versión bajada sin ventanas del instalador y se abre otra vez. Devuelve
 * false si no hay nada bajado.
 */
export function installUpdateNow(): boolean {
  if (!updateStatus.ready || !installer) return false;
  installer();
  return true;
}

/** El jugador ha pulsado «Buscar ahora». Devuelve false si aquí no se buscan versiones (abierta desde el código, o quitado en los ajustes). */
export function checkForUpdatesNow(): boolean {
  if (!checker) return false;
  checker();
  return true;
}

export function watchForUpdates(options: {
  onChange: () => void;
  installOnQuit: boolean;
  feedUrl?: string | null;
  /** Solo para pruebas: cada cuánto mirar, en milisegundos. */
  everyMs?: number | null;
}): void {
  if (started || !app.isPackaged) return;
  started = true;
  // Se carga aquí y no arriba: abierta desde el código no hace falta, y así un fallo suyo no impide arrancar.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { autoUpdater } = require("electron-updater") as typeof import("electron-updater");
  autoUpdater.logger = null;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = options.installOnQuit;
  // Solo para pruebas: otra dirección de la que bajar (un servidor en este mismo equipo).
  if (options.feedUrl) autoUpdater.setFeedURL({ provider: "generic", url: options.feedUrl });

  const note = (last: string, change: Partial<UpdateStatus> = {}) => {
    Object.assign(updateStatus, change, { last });
    options.onChange();
  };
  autoUpdater.on("checking-for-update", () => note("buscando", { checking: true }));
  autoUpdater.on("update-not-available", () => note("al día", { checking: false, checked: { ok: true, at: Date.now() } }));
  autoUpdater.on("update-available", (info) =>
    note(`bajando ${info.version}`, { checking: false, checked: { ok: true, at: Date.now() }, downloading: { version: info.version, percent: 0 } }),
  );
  autoUpdater.on("download-progress", (progress) => {
    const now = updateStatus.downloading;
    if (!now) return;
    const percent = Math.max(0, Math.min(100, Math.floor(progress.percent)));
    // Llegan muchos avisos por segundo: solo se redibuja de cinco en cinco puntos.
    if (Math.floor(percent / PERCENT_STEP) === Math.floor(now.percent / PERCENT_STEP)) return;
    note(`bajando ${now.version}`, { downloading: { version: now.version, percent } });
  });
  autoUpdater.on("update-downloaded", (info) => note(`lista ${info.version}`, { downloading: null, ready: info.version }));
  // Sin red, o sin nada publicado todavía: no es un problema del jugador, no se le avisa
  // (solo lo cuenta la línea de la versión, en los ajustes).
  autoUpdater.on("error", (error) =>
    note(`error: ${String(error?.message ?? error).split("\n")[0]}`, { checking: false, downloading: null, checked: { ok: false, at: Date.now() } }),
  );

  // En silencio (sin el asistente del instalador) y abriendo el overlay al acabar.
  installer = () => autoUpdater.quitAndInstall(true, true);

  // Con una versión ya bajada o bajándose no se mira otra vez: lo siguiente es instalarla.
  const check = () => {
    if (updateStatus.ready || updateStatus.downloading || updateStatus.checking) return;
    void autoUpdater.checkForUpdates().catch(() => undefined);
  };
  checker = check;
  check();
  setInterval(check, options.everyMs && options.everyMs > 0 ? options.everyMs : TEN_MINUTES).unref();
}
