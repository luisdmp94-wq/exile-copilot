/**
 * Saber que el jugador ha copiado algo, sin leerlo.
 *
 * Windows lleva la cuenta de las veces que cambia el portapapeles
 * (`GetClipboardSequenceNumber`). Preguntar ese número no abre ni lee el
 * portapapeles: solo dice «ha cambiado». La ventanita lo mira y, cuando
 * cambia con PoE2 delante, lee el texto UNA vez: es la copia que acaba de
 * hacer el jugador con Ctrl+C sobre una pieza.
 *
 * Así se cumple la norma de GGG para herramientas («API Policies and
 * Third-Party Requirements»): leer el portapapeles solo una vez por cada
 * tecla que pulsa el jugador, nunca con un temporizador.
 */
export type ClipboardCounter = () => number;

/** null si no se puede saber (otro sistema, librería que no carga): entonces no se compara nada. */
export function createClipboardCounter(): ClipboardCounter | null {
  if (process.platform !== "win32") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require("koffi") as typeof import("koffi");
    const user32 = koffi.load("user32.dll");
    const GetClipboardSequenceNumber = user32.func("uint32 __stdcall GetClipboardSequenceNumber()");
    return () => GetClipboardSequenceNumber() as number;
  } catch {
    return null;
  }
}

/**
 * ¿Toca leer el portapapeles? Solo si el número ha cambiado, la opción está
 * puesta y el juego está delante. Si ha cambiado con otra ventana delante, se
 * apunta el número y no se lee: eso no es una pieza del juego.
 */
export function shouldReadClipboard(input: { previous: number; current: number; enabled: boolean; gameInFront: boolean; busy: boolean }): boolean {
  return input.current !== input.previous && input.enabled && input.gameInFront && !input.busy;
}
