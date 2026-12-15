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

function draw(view: OverlayCraftView): void {
  document.documentElement.lang = view.lang;
  document.body.className = `fondo-${view.opacity}`;

  const activeEl = document.activeElement;
  const searchFocused = activeEl instanceof HTMLInputElement && activeEl.id === "craft-buscar";
  const selectionStart = searchFocused ? activeEl.selectionStart : null;
  const selectionEnd = searchFocused ? activeEl.selectionEnd : null;

  root.innerHTML = renderOverlayCraftInnerHtml(view);
  lastSearchValue = view.search;

  if (searchFocused) {
    const nextInput = document.getElementById("craft-buscar");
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

// Foco temporal solo al tocar el buscador para no quitar nunca el foco al juego con botones.
document.addEventListener("pointerdown", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.id === "craft-buscar") {
    window.ventanitaCraft.focusInput(true);
  } else if (document.activeElement?.id === "craft-buscar") {
    window.ventanitaCraft.focusInput(false);
  }
});

document.addEventListener("focusout", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (target?.id === "craft-buscar") {
    window.ventanitaCraft.focusInput(false);
  }
});

document.addEventListener("input", (event) => {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.id === "craft-buscar") {
    if (target.value !== lastSearchValue) {
      lastSearchValue = target.value;
      window.ventanitaCraft.action("buscar", target.value);
    }
  }
});

document.addEventListener("change", (event) => {
  const target = event.target;
  if (target instanceof HTMLSelectElement && target.id === "craft-esencia-select") {
    window.ventanitaCraft.action("esencia", target.value);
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
