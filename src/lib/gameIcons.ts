import { useSyncExternalStore } from "react";
import { buildIconMatcher, type IconMatcher } from "@shared/gameIcons.js";
import { api } from "@/lib/api";

/**
 * El buscador de iconos del juego, pedido una sola vez por visita (8-12-2026).
 *
 * Mientras llega la lista, o si no llega, la web enseña el texto tal cual: los
 * iconos son un adorno que ayuda a reconocer el objeto, nunca una condición.
 */
let matcher: IconMatcher | null = null;
let asked = false;
const listeners = new Set<() => void>();

function load(): void {
  if (asked) return;
  asked = true;
  api
    .gameIcons()
    .then((response) => {
      // Un navegador antiguo puede no entender el patrón: se queda sin iconos.
      matcher = buildIconMatcher(response.icons);
      for (const listener of listeners) listener();
    })
    .catch(() => {
      // Sin lista no hay iconos; el texto ya está en pantalla.
    });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
}

/** El buscador de iconos, o null mientras no se ha cargado la lista. */
export function useIconMatcher(): IconMatcher | null {
  return useSyncExternalStore(
    subscribe,
    () => matcher,
    () => null,
  );
}
