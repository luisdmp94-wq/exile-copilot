import { renderOverlayCraftInnerHtml } from "./craftRenderHtml";
import type { OverlayCraftView } from "./craftState";

declare global {
  interface Window {
    ventanitaCraft: {
      onState: (callback: (state: OverlayCraftView) => void) => void;
      reportHeight: (height: number) => void;
      drag: (phase: "inicio" | "fin") => void;
      focusInput: (focused: boolean) => void;
      action: (name: string, value?: string) => void;
    };
  }
}

const root = document.getElementById("craft-caja")!;
let lastSearchValue = "";
let lastInstilSearchValue = "";

const isSearchInputId = (id: string) => id === "craft-buscar" || id === "craft-ungir-buscar";

function draw(view: OverlayCraftView): void {
  document.documentElement.lang = view.lang;
  document.body.className = `fondo-${view.opacity}`;

  const activeEl = document.activeElement;
  const focusedId =
    activeEl instanceof HTMLInputElement && isSearchInputId(activeEl.id) ? activeEl.id : null;
  const selectionStart = focusedId && activeEl instanceof HTMLInputElement ? activeEl.selectionStart : null;
  const selectionEnd = focusedId && activeEl instanceof HTMLInputElement ? activeEl.selectionEnd : null;

  root.innerHTML = renderOverlayCraftInnerHtml(view);
  lastSearchValue = view.search;
  lastInstilSearchValue = view.instil.search;

  if (focusedId) {
    const nextInput = document.getElementById(focusedId);
    if (nextInput instanceof HTMLInputElement) {
      nextInput.focus();
      if (selectionStart !== null && selectionEnd !== null) {
        nextInput.setSelectionRange(selectionStart, selectionEnd);
      }
    }
  }
}

window.ventanitaCraft.onState(draw);

// Arrastre desde el asa ⠿ de la cabecera.
let dragging = false;
document.addEventListener("pointerdown", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const grip = target?.closest("#craft-asa");
  if (!grip || !(grip instanceof HTMLElement)) return;
  grip.setPointerCapture(event.pointerId);
  dragging = true;
  window.ventanitaCraft.drag("inicio");
});

const stopDrag = () => {
  if (!dragging) return;
  dragging = false;
  window.ventanitaCraft.drag("fin");
};
document.addEventListener("pointerup", stopDrag);
document.addEventListener("lostpointercapture", stopDrag);

// Foco temporal solo al tocar los buscadores para no quitar nunca el foco al juego con botones.
document.addEventListener("pointerdown", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target && isSearchInputId(target.id)) {
    window.ventanitaCraft.focusInput(true);
  } else if (document.activeElement && isSearchInputId(document.activeElement.id)) {
    window.ventanitaCraft.focusInput(false);
  }
});

document.addEventListener("focusout", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target && isSearchInputId(target.id)) {
    window.ventanitaCraft.focusInput(false);
  }
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) return;
  if (target.id === "craft-buscar" && target.value !== lastSearchValue) {
    lastSearchValue = target.value;
    window.ventanitaCraft.action("buscar", target.value);
  } else if (target.id === "craft-ungir-buscar" && target.value !== lastInstilSearchValue) {
    lastInstilSearchValue = target.value;
    window.ventanitaCraft.action("ungir-buscar", target.value);
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) return;
  if (target.id === "craft-esencia-select") {
    window.ventanitaCraft.action("esencia", target.value);
  } else if (target.id === "craft-emo-0" || target.id === "craft-emo-1" || target.id === "craft-emo-2") {
    const idx = target.id.slice(-1);
    window.ventanitaCraft.action("ungir-emo", `${idx}:${target.value}`);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    window.ventanitaCraft.focusInput(false);
    window.ventanitaCraft.action("cerrar");
  }
});

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const el = target?.closest<HTMLElement>("[data-accion]");
  if (!el) return;
  window.ventanitaCraft.action(el.dataset.accion ?? "", el.dataset.valor);
});

new ResizeObserver(() => {
  const rect = root.getBoundingClientRect();
  window.ventanitaCraft.reportHeight(Math.ceil(rect.height + 2));
}).observe(root);
