// Compila la ventanita a overlay/dist con el esbuild del proyecto.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "dist");
mkdirSync(out, { recursive: true });

const common = { bundle: true, logLevel: "warning", target: "es2022", charset: "utf8" };
await build({ ...common, entryPoints: [join(here, "src/main.ts")], outfile: join(out, "main.cjs"), platform: "node", format: "cjs", external: ["electron", "koffi", "electron-updater"] });
await build({ ...common, entryPoints: [join(here, "src/preload.ts")], outfile: join(out, "preload.cjs"), platform: "node", format: "cjs", external: ["electron"] });
await build({ ...common, entryPoints: [join(here, "src/renderer.ts")], outfile: join(out, "renderer.js"), platform: "browser", format: "iife" });
await build({ ...common, entryPoints: [join(here, "src/craftPreload.ts")], outfile: join(out, "craftPreload.cjs"), platform: "node", format: "cjs", external: ["electron"] });
await build({ ...common, entryPoints: [join(here, "src/craftRenderer.ts")], outfile: join(out, "craftRenderer.js"), platform: "browser", format: "iife" });
// Path of Building para medir piezas (Alt+A): el proceso aparte, su motor y las tablas del español al inglés.
await build({ ...common, entryPoints: [join(here, "src/gearWorker.ts")], outfile: join(out, "gearWorker.cjs"), platform: "node", format: "cjs", loader: { ".lua": "text" } });
await build({ ...common, entryPoints: [join(here, "src/tipPreload.ts")], outfile: join(out, "tipPreload.cjs"), platform: "node", format: "cjs", external: ["electron"] });
await build({ ...common, entryPoints: [join(here, "src/tipPage.ts")], outfile: join(out, "tip.js"), platform: "browser", format: "iife" });
copyFileSync(join(here, "src/tip.html"), join(out, "tip.html"));
const pob = join(out, "pob");
mkdirSync(pob, { recursive: true });
copyFileSync(join(here, "../server/data/pob/engine.json.gz"), join(pob, "engine.json.gz"));
copyFileSync(join(here, "../server/data/pob/LICENSE-PathOfBuilding.md"), join(pob, "LICENSE-PathOfBuilding.md"));
copyFileSync(join(here, "../server/data/pob/item-translations.json"), join(pob, "item-translations.json"));
copyFileSync(createRequire(import.meta.url).resolve("lua-wasm-bindings/dist/glue/glue-lua-5.2.4.wasm"), join(pob, "lua.wasm"));
const { spanish } = JSON.parse(readFileSync(join(here, "../server/data/pob/gems.json"), "utf8"));
writeFileSync(join(pob, "spanish-gems.json"), JSON.stringify(spanish));
copyFileSync(join(here, "src/overlay.html"), join(out, "overlay.html"));
copyFileSync(join(here, "src/craft.html"), join(out, "craft.html"));
copyFileSync(join(here, "src/icono-bandeja.png"), join(out, "icono-bandeja.png"));
copyFileSync(join(here, "../server/data/craftingInspector.json"), join(out, "craftingInspector.json"));
copyFileSync(join(here, "../server/data/instilRecipes.json"), join(out, "instilRecipes.json"));
console.log("Overlay compilado en overlay/dist");
