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
    const MapVirtualKeyW = user32.func("uint32 __stdcall MapVirtualKeyW(uint32 uCode, uint32 uMapType)");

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
    const VK_LSHIFT = 0xA0;
    const VK_RSHIFT = 0xA1;
    const VK_LCONTROL = 0xA2;
    const VK_RCONTROL = 0xA3;
    const VK_LMENU = 0xA4;
    const VK_RMENU = 0xA5;
    const VK_C = 0x43;

    const keyEvent = (wVk: number, up: boolean) => ({
      type: INPUT_KEYBOARD,
      u: {
        ki: {
          wVk,
          wScan: Number(MapVirtualKeyW(wVk, 0)),
          dwFlags: up ? KEYEVENTF_KEYUP : 0,
          time: 0,
          dwExtraInfo: 0,
        },
      },
    });

    const sendKeys = (events: ReturnType<typeof keyEvent>[]) =>
      Number(SendInput(events.length, events, inputSize)) > 0;

    const waitForClipboardChange = async (before: number, timeoutMs: number): Promise<boolean> => {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        await wait(12);
        if (Number(GetClipboardSequenceNumber()) !== before) return true;
      }
      return Number(GetClipboardSequenceNumber()) !== before;
    };

    const tryChord = async (withAlt: boolean, timeoutMs: number): Promise<boolean> => {
      const before = Number(GetClipboardSequenceNumber());
      // Soltamos modificadores previos y esperamos un instante para que PoE2 procese
      // el estado limpio aunque el jugador mantenga Alt al pulsar Alt+A.
      sendKeys([
        keyEvent(VK_LMENU, true),
        keyEvent(VK_RMENU, true),
        keyEvent(VK_LCONTROL, true),
        keyEvent(VK_RCONTROL, true),
        keyEvent(VK_LSHIFT, true),
        keyEvent(VK_RSHIFT, true),
      ]);
      await wait(25);
      const down = withAlt ? [keyEvent(VK_LCONTROL, false), keyEvent(VK_LMENU, false)] : [keyEvent(VK_LCONTROL, false)];
      const up = withAlt ? [keyEvent(VK_LMENU, true), keyEvent(VK_LCONTROL, true)] : [keyEvent(VK_LCONTROL, true)];
      if (!sendKeys(down)) return false;
      await wait(15);
      const pressed = sendKeys([keyEvent(VK_C, false)]);
      await wait(15);
      sendKeys([keyEvent(VK_C, true)]);
      await wait(15);
      sendKeys(up);
      if (!pressed) return false;
      return waitForClipboardChange(before, timeoutMs);
    };

    return {
      clipboardSequence: () => Number(GetClipboardSequenceNumber()),
      copyHoveredItem: async (timeoutMs = 220) => {
        if (await tryChord(true, timeoutMs)) return true;
        // Respaldo: si PoE2 ignoró Ctrl+Alt+C mientras el jugador soltaba Alt, probamos Ctrl+C.
        return tryChord(false, timeoutMs);
      },
    };
  } catch {
    return null;
  }
}
