import { contextBridge, ipcRenderer } from "electron";

/** Puente aislado de la ventana flotante de crafteo. */
contextBridge.exposeInMainWorld("ventanitaCraft", {
  onState: (callback: (state: unknown) => void) =>
    ipcRenderer.on("craft-estado", (_event, state) => callback(state)),
  reportHeight: (height: number) => ipcRenderer.send("craft-altura", height),
  drag: (phase: "inicio" | "fin") => ipcRenderer.send("craft-arrastre", phase),
  focusInput: (focused: boolean) => ipcRenderer.send("craft-foco-texto", focused),
  action: (name: string, value?: string) => ipcRenderer.send("craft-accion", name, value),
});
