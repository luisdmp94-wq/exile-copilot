import type { Tip } from "./gearTry";

/** La página del cartelito: solo pinta lo que le dan y dice cuánto mide. */
const byId = (id: string) => document.getElementById(id)!;

function paint(tip: Tip): { width: number; height: number } {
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
