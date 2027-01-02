import { z } from "zod";
import { OverlayBuildSchema } from "./overlayBuild.js";
import { isOverlaySyncToken } from "./overlayLink.js";

/**
 * La descarga de la ventanita (el overlay que acompaña mientras se juega),
 * ofrecida «en pruebas» desde el 29-11-2026 (plan de lanzamiento, paso V).
 *
 * El instalador pesa unos 120 MB y no cabe en el repositorio de la web: vive
 * en una «release» de GitHub. La web no lo sirve; redirige. Así la dirección
 * que lleva dentro cada ventanita instalada (`https://exilecopilot.com/ventanita`)
 * no cambia aunque un día se mude a otro sitio.
 */

/**
 * Los únicos archivos que se redirigen: nada más pasa por aquí. Desde el
 * 1-12-2026 el programa se llama «Overlay» (a Luis no le gustaba «ventanita»):
 * la 0.1.8 trae el instalador con el nombre nuevo, y el viejo se sigue dejando
 * pasar para las versiones ya publicadas.
 */
/**
 * El «código para el overlay» de un personaje (`shared/overlayLink.ts`): lo que
 * devuelve la web a su dueño para que lo copie y lo pegue en el overlay.
 */
export const OverlayLinkResponseSchema = z.object({
  code: z.string(),
  name: z.string(),
  level: z.number().int().nullable(),
  /** Cuántos pendientes y cuántas pasivas lleva dentro, para decirlo al copiar. */
  todo: z.number().int(),
  passives: z.number().int(),
  /** Solo si el overlay la pide (desde la 0.1.34): el personaje entero, para medir piezas con PoB2. */
  build: OverlayBuildSchema.optional(),
});
export type OverlayLinkResponse = z.infer<typeof OverlayLinkResponseSchema>;

/**
 * `POST /api/overlay/from-pob`: el overlay manda el código de Path of Building
 * que el jugador acaba de pegar y recibe su «código para el overlay». Así el
 * personaje se pone al día sin pasar por la página. No se guarda nada.
 */
export const OverlayFromPobRequestSchema = z.object({
  /** El código de PoB2, tal cual. El mismo tope que al importarlo en la web. */
  content: z.string().min(1).max(2_000_000),
  /** El nombre del personaje en el juego, para que la ficha no diga «importado desde PoB». */
  name: z.string().trim().min(1).max(60).optional(),
  /** El overlay quiere también la build entera, para medir piezas. */
  build: z.boolean().optional(),
});

/**
 * `POST /api/overlay/pair`: qué personaje se lleva el overlay que abrió la web
 * con esa clave (`#clave=…`). La clave la inventa el overlay y caduca sola.
 */
export const OverlayPairRequestSchema = z.object({
  key: z.string().refine(isOverlaySyncToken),
  characterId: z.string().min(1).max(200),
});
export const OverlayPairResponseSchema = z.object({ ok: z.boolean() });

export const VENTANITA_FILES = [
  "latest.yml",
  "ExileCopilotOverlay-Setup.exe",
  "ExileCopilotOverlay-Setup.exe.blockmap",
  "ExileCopilotVentanita-Setup.exe",
  "ExileCopilotVentanita-Setup.exe.blockmap",
] as const;

/** Los instaladores que puede nombrar `latest.yml`, el nuevo primero. */
export const VENTANITA_INSTALLERS = ["ExileCopilotOverlay-Setup.exe", "ExileCopilotVentanita-Setup.exe"] as const;

/** El de las versiones hasta la 0.1.7: lo que se baja si `latest.yml` no dice otro. */
export const VENTANITA_INSTALLER = "ExileCopilotVentanita-Setup.exe";

/**
 * Lo que pulsa el jugador en la web: `/overlay/<instalador>`. El instalador es
 * el que nombra el `latest.yml` de la última versión, así la web no hay que
 * tocarla al publicar una versión con otro nombre de archivo.
 */
export function overlayDownloadPath(file: string | null): string {
  return `/overlay/${file ?? VENTANITA_INSTALLER}`;
}

/** El instalador que anuncia `latest.yml` («path: …-Setup.exe»); null si no es uno de los conocidos. */
export function ventanitaInstallerOf(latestYml: string): string | null {
  const match = /^path:[ \t]*["']?([^"'\r\n]+?)["']?[ \t]*$/m.exec(latestYml);
  const file = match?.[1] ?? null;
  return file !== null && (VENTANITA_INSTALLERS as readonly string[]).includes(file) ? file : null;
}

/** Donde están hoy los archivos: la última «release» publicada del repositorio. */
export const VENTANITA_RELEASE_BASE = "https://github.com/luisdmp94-wq/exile-copilot/releases/latest/download";

/** A dónde redirige `/ventanita/<archivo>`; null si no es uno de los tres. */
export function ventanitaTarget(file: string): string | null {
  return (VENTANITA_FILES as readonly string[]).includes(file) ? `${VENTANITA_RELEASE_BASE}/${file}` : null;
}

/** La versión que anuncia `latest.yml` («version: 0.1.1»); null si no la trae. */
export function ventanitaVersionOf(latestYml: string): string | null {
  const match = /^version:\s*["']?(\d+\.\d+\.\d+(?:[-+][\w.]+)?)["']?\s*$/m.exec(latestYml);
  return match ? (match[1] ?? null) : null;
}

export const VentanitaStatusSchema = z.object({
  /** Hay una versión publicada que se puede descargar. */
  available: z.boolean(),
  version: z.string().nullable(),
  /** El instalador de esa versión; null si no se sabe (se baja el de siempre). */
  file: z.string().nullable(),
});
export type VentanitaStatus = z.infer<typeof VentanitaStatusSchema>;
