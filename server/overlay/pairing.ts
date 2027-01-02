/**
 * «Traer mi personaje» sin copiar ni pegar (2-1-2027). El overlay inventa una
 * clave de un solo uso y abre la web con ella; el jugador dice allí qué
 * personaje lleva, y el overlay, que está preguntando por su clave, lo recibe.
 *
 * Se guarda solo en memoria y caduca a los diez minutos: no es un dato del
 * jugador, es el rato que tarda en pulsar un botón. Lo que queda después es la
 * clave de siempre (`overlay_sync`), la misma que lleva el código copiado.
 */

export const PAIRING_TTL_MS = 10 * 60_000;
/** Cuántas esperas caben a la vez: por encima se olvida la más vieja. */
const MAX_PAIRINGS = 5_000;

interface Pairing {
  ownerId: string;
  /** La clave de `overlay_sync` del personaje elegido. */
  token: string;
  until: number;
}

export interface OverlayPairings {
  /** Apunta el personaje elegido para esa clave. False: ya la usó otra persona. */
  claim(key: string, ownerId: string, token: string): boolean;
  /** El personaje elegido para esa clave; null si aún no se ha elegido o caducó. */
  tokenFor(key: string): string | null;
}

export function createOverlayPairings(now: () => number = Date.now): OverlayPairings {
  const waiting = new Map<string, Pairing>();
  const alive = (key: string): Pairing | null => {
    const found = waiting.get(key);
    if (!found) return null;
    if (found.until > now()) return found;
    waiting.delete(key);
    return null;
  };
  return {
    claim(key, ownerId, token) {
      const before = alive(key);
      if (before && before.ownerId !== ownerId) return false;
      waiting.delete(key);
      // El mapa guarda el orden de llegada: los primeros son los que antes caducan.
      for (const [old, { until }] of waiting) {
        if (until > now() && waiting.size < MAX_PAIRINGS) break;
        waiting.delete(old);
      }
      waiting.set(key, { ownerId, token, until: now() + PAIRING_TTL_MS });
      return true;
    },
    tokenFor: (key) => alive(key)?.token ?? null,
  };
}
