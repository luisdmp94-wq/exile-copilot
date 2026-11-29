import { Router } from "express";
import { VENTANITA_RELEASE_BASE, ventanitaTarget, ventanitaVersionOf, type VentanitaStatus } from "../shared/ventanita.js";

/** Con respuesta se recuerda diez minutos; sin ella, dos: publicar una versión se nota pronto. */
const FOUND_TTL_MS = 10 * 60 * 1000;
const MISSING_TTL_MS = 2 * 60 * 1000;
const TIMEOUT_MS = 5000;

type Fetch = (input: string, init?: { signal?: AbortSignal; redirect?: "follow" }) => Promise<{ ok: boolean; text: () => Promise<string> }>;

export type VentanitaStatusReader = () => Promise<VentanitaStatus>;

/** Sin mirar fuera: para las pruebas, que no deben depender de la red. */
export const ventanitaNotPublished: VentanitaStatusReader = () => Promise.resolve({ available: false, version: null });

/**
 * ¿Hay ventanita publicada, y qué versión? Lo dice el `latest.yml` de la
 * última «release». La web lo pregunta antes de enseñar el botón de descarga:
 * sin nada publicado, un botón que lleva a un 404 de GitHub no ayuda a nadie.
 *
 * No manda ningún dato del visitante: es el servidor quien pregunta, y la
 * respuesta se comparte entre todos.
 */
export function createVentanitaStatus(options: { fetchImpl?: Fetch; now?: () => number } = {}): VentanitaStatusReader {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as unknown as Fetch);
  const now = options.now ?? Date.now;
  let cached: { status: VentanitaStatus; until: number } | null = null;
  let pending: Promise<VentanitaStatus> | null = null;

  const look = async (): Promise<VentanitaStatus> => {
    try {
      const response = await fetchImpl(`${VENTANITA_RELEASE_BASE}/latest.yml`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: "follow",
      });
      const version = response.ok ? ventanitaVersionOf(await response.text()) : null;
      return { available: version !== null, version };
    } catch {
      return { available: false, version: null };
    }
  };

  return async () => {
    if (cached !== null && cached.until > now()) return cached.status;
    pending ??= look().then((status) => {
      cached = { status, until: now() + (status.available ? FOUND_TTL_MS : MISSING_TTL_MS) };
      pending = null;
      return status;
    });
    return pending;
  };
}

/**
 * Las direcciones de la ventanita en la web, fuera de `/api`:
 *
 * - `/ventanita` lleva a su tarjeta (un enlace corto para compartir).
 * - `/ventanita/<archivo>` redirige a la «release», solo para los tres
 *   archivos conocidos. Es la dirección que lleva dentro cada ventanita
 *   instalada para buscar versiones nuevas: no se cambia.
 *
 * No crea sesión ni cookie: quien pregunta suele ser un programa.
 */
export function ventanitaRoutes(): Router {
  const router = Router();
  router.get("/ventanita", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.redirect(302, "/?open=ventanita");
  });
  router.get("/ventanita/:file", (req, res) => {
    const target = ventanitaTarget(req.params.file);
    res.setHeader("Cache-Control", "no-store");
    if (target === null) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.redirect(302, target);
  });
  return router;
}
