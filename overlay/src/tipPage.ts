import type { Tip } from "./gearTry";

declare global {
  interface Window {
    ventanitaAviso?: {
      over: (active: boolean) => void;
      close: () => void;
    };
  }
}

/** La página del cartelito: solo pinta lo que le dan, deja cerrar con la ✕ y dice cuánto mide. */
const byId = (id: string) => document.getElementById(id)!;

let mouseActive = false;
const setMouse = (over: boolean): void => {
  if (mouseActive === over) return;
  mouseActive = over;
  window.ventanitaAviso?.over(over);
};

document.addEventListener("mousemove", (event) => {
  const over = event.target instanceof Element && event.target.closest("[data-raton]") !== null;
  setMouse(over);
});
document.documentElement.addEventListener("mouseleave", () => setMouse(false));

byId("cerrar").addEventListener("click", () => {
  mouseActive = false;
  window.ventanitaAviso?.close();
});

function paint(tip: Tip): { width: number; height: number } {
  mouseActive = false;
  const box = byId("aviso");
  box.className = `aviso ${tip.tone}`;
  byId("titulo").textContent = tip.title;
  byId("piezas").textContent = tip.subtitle ?? "";
  byId("piezas").hidden = tip.subtitle === null;
  byId("lineas").replaceChildren(
    ...tip.lines.map((line) => {
      const row = document.createElement("li");
      row.className = line.tone;
      row.textContent = line.text;
      return row;
    }),
  );
  byId("lineas").hidden = tip.lines.length === 0;
  byId("pista").textContent = tip.hint ?? "";
  byId("pista").hidden = tip.hint === null;
  const { width, height } = box.getBoundingClientRect();
  return { width, height };
}

Object.assign(window, { pintarAviso: paint });
