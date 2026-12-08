import { useSyncExternalStore } from "react";
import { buildIconFinder, type IconFinder } from "@shared/gameIcons.js";
import { api } from "@/lib/api";

/**
 * El buscador de iconos del juego, pedido una sola vez por visita (8-12-2026).
 *
 * Mientras llega la lista, o si no llega, la web enseña el texto tal cual: los
 * iconos son un adorno que ayuda a reconocer el objeto, nunca una condición.
 */
let finder: IconFinder | null = null;
let asked = false;
const listeners = new Set<() => void>();

function load(): void {
  if (asked) return;
  asked = true;
  api
    .gameIcons()
    .then((response) => {
      // Un navegador antiguo puede no entender el patrón: se queda sin iconos.
      finder = buildIconFinder(response);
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
export function useIconFinder(): IconFinder | null {
  return useSyncExternalStore(
    subscribe,
    () => finder,
    () => null,
  );
}
