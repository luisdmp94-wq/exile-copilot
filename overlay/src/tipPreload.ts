import { contextBridge, ipcRenderer } from "electron";

/** Puente del cartelito de Alt+A: solo coger ratón sobre la ✕ y cerrarse. */
contextBridge.exposeInMainWorld("ventanitaAviso", {
  over: (active: boolean) => ipcRenderer.send("aviso-raton", active),
  close: () => ipcRenderer.send("aviso-cerrar"),
});
