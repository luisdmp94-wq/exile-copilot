import { z } from "zod";

/**
 * La descarga de la ventanita (el overlay que acompaña mientras se juega),
 * ofrecida «en pruebas» desde el 29-11-2026 (plan de lanzamiento, paso V).
 *
 * El instalador pesa unos 120 MB y no cabe en el repositorio de la web: vive
 * en una «release» de GitHub. La web no lo sirve; redirige. Así la dirección
 * que lleva dentro cada ventanita instalada (`https://exilecopilot.com/ventanita`)
 * no cambia aunque un día se mude a otro sitio.
 */

/** Los únicos tres archivos que se redirigen: nada más pasa por aquí. */
export const VENTANITA_FILES = [
  "latest.yml",
  "ExileCopilotVentanita-Setup.exe",
  "ExileCopilotVentanita-Setup.exe.blockmap",
] as const;

export const VENTANITA_INSTALLER = "ExileCopilotVentanita-Setup.exe";

/** Lo que pulsa el jugador en la web. */
export const VENTANITA_DOWNLOAD_PATH = `/ventanita/${VENTANITA_INSTALLER}`;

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
});
export type VentanitaStatus = z.infer<typeof VentanitaStatusSchema>;
