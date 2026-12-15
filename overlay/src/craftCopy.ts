/**
 * Lectura de una pieza bajo el cursor en PoE2 al pulsar manualmente el atajo
 * del inspector (p. ej. Alt+V).
 *
 * Respeta la norma de herramientas externas de GGG («una lectura por pulsación
 * manual de tecla, nunca con temporizador»): solo pide al cliente el texto
 * avanzado de la pieza (`Ctrl+Alt+C`) cuando el jugador pulsa su tecla con
 * PoE2 delante, y espera el cambio de secuencia del portapapeles de Windows.
 * En capturas de prueba (`VENTANITA_CAPTURA`) jamás sintetiza teclas.
 */

export function detectCopiedItemLanguage(rawText: string): "es" | "en" {
  const text = rawText.trim();
  if (
    /^(?:Clase de objeto|Rareza)\s*:/im.test(text) ||
    /\bNivel de objeto\s*:/i.test(text) ||
    /\{\s*Mod\.\s+de\s+(?:prefijo|sufijo)/i.test(text)
  ) {
    return "es";
  }
  if (
    /^(?:Item Class|Rarity)\s*:/im.test(text) ||
    /\bItem Level\s*:/i.test(text) ||
    /\{\s*(?:Prefix|Suffix)\s+Modifier/i.test(text)
  ) {
    return "en";
  }
  return "es";
}

export interface InGameItemCopier {
  /** Número de secuencia actual del portapapeles de Windows (sin leer su texto). */
  clipboardSequence: () => number;
  /**
   * Pide a PoE2 copiar la pieza bajo el cursor (`Ctrl+Alt+C`) y espera hasta
   * `timeoutMs` a que cambie la secuencia del portapapeles. Devuelve `true` si
   * el juego copió algo nuevo.
   */
  copyHoveredItem: (timeoutMs?: number) => Promise<boolean>;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function createInGameItemCopier(): InGameItemCopier | null {
  if (process.platform !== "win32") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require("koffi") as typeof import("koffi");
    const user32 = koffi.load("user32.dll");

    const GetClipboardSequenceNumber = user32.func("uint32 __stdcall GetClipboardSequenceNumber()");

    const MOUSEINPUT = koffi.struct("CRAFT_MOUSEINPUT", {
      dx: "int32",
      dy: "int32",
      mouseData: "uint32",
      dwFlags: "uint32",
      time: "uint32",
      dwExtraInfo: "uintptr_t",
    });
    const KEYBDINPUT = koffi.struct("CRAFT_KEYBDINPUT", {
      wVk: "uint16",
      wScan: "uint16",
      dwFlags: "uint32",
      time: "uint32",
      dwExtraInfo: "uintptr_t",
    });
    const INPUT_UNION = koffi.union("CRAFT_INPUT_UNION", {
      mi: MOUSEINPUT,
      ki: KEYBDINPUT,
    });
    const INPUT = koffi.struct("CRAFT_INPUT", {
      type: "uint32",
      u: INPUT_UNION,
    });

    const inputSize = koffi.sizeof(INPUT);
    const SendInput = user32.func("uint32 __stdcall SendInput(uint32 cInputs, CRAFT_INPUT* pInputs, int32 cbSize)");

    const INPUT_KEYBOARD = 1;
    const KEYEVENTF_KEYUP = 0x0002;
    const VK_CONTROL = 0x11;
    const VK_MENU = 0x12; // Alt
    const VK_LCONTROL = 0xA2;
    const VK_LMENU = 0xA4;
    const VK_C = 0x43;

    const keyEvent = (wVk: number, up: boolean) => ({
      type: INPUT_KEYBOARD,
      u: {
        ki: {
          wVk,
          wScan: 0,
          dwFlags: up ? KEYEVENTF_KEYUP : 0,
          time: 0,
          dwExtraInfo: 0,
        },
      },
    });

    return {
      clipboardSequence: () => Number(GetClipboardSequenceNumber()),
      copyHoveredItem: async (timeoutMs = 140) => {
        const before = Number(GetClipboardSequenceNumber());
        // Soltamos modificadores previos y mandamos Ctrl+Alt+C limpio (texto avanzado con Grado/Tier).
        const batch = [
          keyEvent(VK_MENU, true),
          keyEvent(VK_CONTROL, true),
          keyEvent(VK_LCONTROL, false),
          keyEvent(VK_LMENU, false),
          keyEvent(VK_C, false),
          keyEvent(VK_C, true),
          keyEvent(VK_LMENU, true),
          keyEvent(VK_LCONTROL, true),
        ];
        const sent = Number(SendInput(batch.length, batch, inputSize));
        if (sent === 0) return false;
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
          await wait(12);
          if (Number(GetClipboardSequenceNumber()) !== before) return true;
        }
        return Number(GetClipboardSequenceNumber()) !== before;
      },
    };
  } catch {
    return null;
  }
}
