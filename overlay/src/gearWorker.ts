/**
 * Path of Building 2 en un proceso aparte (31-12-2026). Ocupa memoria y arrancarlo
 * tarda unos segundos: fuera del overlay no para nada, y al cerrarse la devuelve toda.
 * Solo lee los archivos que van con el overlay: no usa la red ni toca el juego.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import glue from "lua-wasm-bindings/dist/glue/glue-lua-5.2.4.js";
import boot from "../../src/pob/engine/boot.lua";
import commands from "../../src/pob/engine/commands.lua";
import { PobEngine, type GlueFactory } from "../../src/pob/pobEngine";
import type { PobBundle } from "../../src/pob/pobTypes";
import type { GearRequest, GearResponse } from "./gearProtocol";

const file = (name: string) => readFileSync(join(__dirname, "pob", name));

const engine = PobEngine.start({
  glue: glue as unknown as GlueFactory,
  wasm: { binary: file("lua.wasm") },
  bundle: JSON.parse(gunzipSync(file("engine.json.gz")).toString("utf8")) as PobBundle,
  boot,
  commands,
});

let open: { build: string; skill: string | null } | null = null;

async function answer(request: GearRequest): Promise<GearResponse> {
  try {
    const pob = await engine;
    if (open?.build !== request.build) {
      open = null;
      let skill: string | null = null;
      for (const option of request.options) {
        // Una habilidad sin daño (un grito, una marca) no sirve para medir: se prueba la siguiente.
        if (pob.openGear(option.xml).main.dps <= 0) continue;
        skill = option.skill;
        break;
      }
      if (skill === null && request.options.length > 1) pob.openGear(request.options[0]!.xml);
      open = { build: request.build, skill };
    }
    return { id: request.id, ok: true, tried: pob.tryItem(request.item), skill: open.skill };
  } catch (error) {
    open = null;
    return { id: request.id, ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

// De una en una: el motor solo tiene una build abierta.
let queue: Promise<void> = Promise.resolve();
process.parentPort.on("message", (event) => {
  queue = queue.then(async () => process.parentPort.postMessage(await answer(event.data as GearRequest)));
});
