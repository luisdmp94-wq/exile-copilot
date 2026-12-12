/**
 * Saca archivos sueltos del juego (las descripciones de efectos) a `files/`.
 *
 * Lo hacía el programa de `pathofexile-dat`, pero antes de leer nada abre
 * siempre tres listas de dibujos, y la 1.0 ya no trae una de ellas
 * (`Art/UIDivinationImages.txt`): fallaba con cualquier archivo que se pidiera.
 * Aquí se usan sus mismas piezas y solo se leen los archivos pedidos.
 *
 * Lo lanza `exportGame` (scripts/lib/gameFiles.ts) con la carpeta de trabajo en
 * `.tmp/juego`, que es donde está `config.json`.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

const config = JSON.parse(await readFile(join(process.cwd(), "config.json"), "utf8"));
const library = createRequire(import.meta.url).resolve("pathofexile-dat/dat.js");
const loaders = await import(pathToFileURL(join(dirname(library), "cli", "bundle-loaders.js")).href);
const loader = await loaders.FileLoader.create(
  new loaders.CachingBundleLoader(await loaders.CdnBundleLoader.create(join(process.cwd(), ".cache"), config.patch)),
);

const out = join(process.cwd(), "files");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const path of config.files) {
  const contents = await loader.tryGetFileContents(path);
  if (!contents) {
    // Mismo aviso que daba el programa: `exportGame` busca la ruta en este texto.
    console.error(`NoFileInfoError: The index bundle doesn't contain any information about the path. { path: '${path}' }`);
    process.exit(1);
  }
  await writeFile(join(out, path.replace(/\//g, "@")), contents);
}
