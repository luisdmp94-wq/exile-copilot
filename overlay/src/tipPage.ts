import type { Tip } from "./itemTip";

/**
 * La página del cartelito de comparar. No tiene botones ni recibe clics: el
 * proceso principal le pasa lo que hay que pintar y ella dice cuánto mide.
 * Todo se escribe como texto (`textContent`): lo copiado del juego nunca se
 * interpreta como HTML.
 */
declare global {
  interface Window {
    pintarAviso: (tip: Tip) => { width: number; height: number };
  }
}

const byId = (id: string) => document.getElementById(id)!;
/** «+99 %» y «17,5 → 34,8» no se parten entre dos líneas. */
const unbroken = (text: string) => text.replace(/ %/g, " %").replace(/ → /g, " → ");

window.pintarAviso = (tip) => {
  const box = byId("aviso");
  box.className = `aviso ${tip.tone}`;
  byId("titulo").textContent = unbroken(tip.title);
  const pieces = byId("piezas");
  pieces.hidden = tip.subtitle === null;
  pieces.textContent = tip.subtitle ?? "";
  const list = byId("lineas");
  list.replaceChildren(
    ...tip.lines.map((line) => {
      const item = document.createElement("li");
      item.className = line.tone;
      item.textContent = line.text.replace(/ %/g, " %");
      return item;
    }),
  );
  list.hidden = tip.lines.length === 0;
  const hint = byId("pista");
  hint.hidden = tip.hint === null;
  hint.textContent = tip.hint ?? "";
  const size = box.getBoundingClientRect();
  return { width: Math.ceil(size.width), height: Math.ceil(size.height) };
};

export {};
