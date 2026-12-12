/**
 * Datos sacados de los archivos del propio juego (3-12-2026).
 *
 * Hasta ahora los scripts `data:*` leían las páginas de poe2db. Aquí se leen
 * las tablas del cliente de Path of Exile 2 tal como las publica Grinding Gear
 * Games en sus servidores de actualización, en inglés y en español a la vez.
 * No se pide nada a la web de nadie.
 *
 * La lectura la hace `pathofexile-dat` (herramienta abierta de la comunidad,
 * licencia MIT), con el esquema de tablas de `poe-tool-dev/dat-schema`. Lo que
 * descarga se guarda en `.tmp/juego/` (fuera de git) y se reutiliza.
 *
 * El número de versión se puede dar con `--patch 0.5.5.10`. Si no, se toma el
 * que publica RePoE (`repoe-fork/poe2`, `version.txt`), que sigue los parches.
 *
 * Proceso OFFLINE: nunca se ejecuta al servir la web.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { connect } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export type GameLang = "English" | "Spanish";

/** Una tabla del juego y las columnas que hacen falta de ella (nombres del esquema). */
export interface TableRequest {
  name: string;
  columns: string[];
}

export type GameRow = Record<string, unknown> & { _index: number };

export interface GameExport {
  /** Versión del juego de la que salen los datos. */
  patch: string;
  /** Texto para el campo `source` de los archivos de datos. */
  source: string;
  /** Las filas de una tabla, en el idioma pedido. Una columna que apunta a otra tabla trae el número de fila. */
  table: (lang: GameLang, name: string) => GameRow[];
  /** Un archivo suelto del juego (las descripciones de efectos, por ejemplo), ya como texto. */
  file: (path: string) => string;
}

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const CACHE = join(ROOT, ".tmp", "juego");
const VERSION_URL = "https://raw.githubusercontent.com/repoe-fork/poe2/master/version.txt";

// Los arreglos rápidos llevan cinco números (1.0.0.2.4, 12-12-2026).
const VERSION = /^\d+(\.\d+){2,4}$/;

/**
 * La versión que reparte ahora el servidor de parches del juego: le contesta
 * así al propio juego («https://patch-poe2.poecdn.com/1.0.0.2.4/»). RePoE va
 * por detrás horas o días (el 12-12-2026 seguía en 0.5.5.10), y GGG quita de
 * la CDN trozos de la versión anterior tras cada arreglo rápido.
 */
function patchServerVersion(): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = connect(13060, "patch.pathofexile2.com", () => socket.write(Buffer.from([1, 7])));
    const finish = (version: string | null) => {
      socket.destroy();
      resolve(version);
    };
    socket.setTimeout(8000, () => finish(null));
    socket.on("error", () => finish(null));
    socket.on("data", (data) => {
      const version = /poecdn\.com\/([\d.]+)\//.exec(data.toString("latin1").replace(/\0/g, ""))?.[1] ?? null;
      finish(version && VERSION.test(version) ? version : null);
    });
  });
}

/** `--patch 0.5.5.10` en la línea de órdenes, la del servidor de parches o la última que conoce RePoE. */
export async function resolvePatch(argv: string[] = process.argv): Promise<string> {
  const flag = argv.indexOf("--patch");
  const given = flag >= 0 ? argv[flag + 1] : undefined;
  if (given) {
    if (!VERSION.test(given)) throw new Error(`«${given}» no es un número de versión (ejemplo: 0.5.5.10)`);
    return given;
  }
  const live = await patchServerVersion();
  if (live) return live;
  const response = await fetch(VERSION_URL);
  if (!response.ok) throw new Error(`No se pudo leer la versión del juego (${response.status} en ${VERSION_URL}). Dala a mano con --patch.`);
  const version = (await response.text()).trim();
  if (!VERSION.test(version)) throw new Error(`Versión rara en ${VERSION_URL}: «${version.slice(0, 40)}». Dala a mano con --patch.`);
  return version;
}

/**
 * Descarga y convierte las tablas pedidas. Tarda unos segundos la primera vez;
 * después los trozos del juego ya están en `.tmp/juego/.cache`.
 */
export function exportGame(patch: string, tables: TableRequest[], files: string[] = []): GameExport {
  mkdirSync(CACHE, { recursive: true });
  const config = { patch, translations: ["English", "Spanish"], files, tables };
  writeFileSync(join(CACHE, "config.json"), `${JSON.stringify(config, null, 2)}\n`);

  // El paquete solo deja importar sus bibliotecas: de una de ellas se saca dónde está su programa.
  const library = createRequire(import.meta.url).resolve("pathofexile-dat/dat.js");
  const cli = join(dirname(library), "cli", "run.js");
  // Los archivos sueltos se sacan con un lector propio (11-12-2026): el programa abre antes
  // tres listas de dibujos y la 1.0 ya no trae una de ellas, así que fallaba siempre.
  const filesCli = fileURLToPath(new URL("./gameFilesExport.mjs", import.meta.url));
  const run = (script: string) =>
    execFileSync(process.execPath, [script], { cwd: CACHE, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
  try {
    if (tables.length) {
      writeFileSync(join(CACHE, "config.json"), `${JSON.stringify({ ...config, files: [] }, null, 2)}\n`);
      run(cli);
      writeFileSync(join(CACHE, "config.json"), `${JSON.stringify(config, null, 2)}\n`);
    }
    if (files.length) run(filesCli);
  } catch (error) {
    const detail = error instanceof Error && "stderr" in error ? String((error as { stderr: unknown }).stderr) : String(error);
    const missing = /path: '([^']+)'/.exec(detail)?.[1];
    throw new Error(
      missing
        ? `El juego ${patch} no trae «${missing}». O la tabla ha cambiado de nombre o el esquema aún no conoce este parche.`
        : `pathofexile-dat falló con el juego ${patch}:\n${detail.slice(-1500)}`,
    );
  }

  return {
    patch,
    source: `Archivos del juego (servidores de actualización de Grinding Gear Games), versión ${patch}`,
    table: (lang, name) => JSON.parse(readFileSync(join(CACHE, "tables", lang, `${name}.json`), "utf8")) as GameRow[],
    file: (path) => {
      const raw = readFileSync(join(CACHE, "files", path.replace(/\//g, "@")));
      // Las descripciones vienen en UTF-16 con marca de orden; lo demás, en UTF-8.
      return raw[0] === 0xff && raw[1] === 0xfe ? raw.subarray(2).toString("utf16le") : raw.toString("utf8");
    },
  };
}

interface SchemaColumn {
  name: string | null;
  type: string;
  array: boolean;
  interval: boolean;
}

/**
 * Una columna que el esquema de tablas todavía no nombra. `pathofexile-dat`
 * solo exporta columnas con nombre, así que esta se lee aparte, con sus mismas
 * piezas y de los mismos trozos del juego que ya descargó `exportGame`.
 *
 * Se señala por la columna con nombre que tiene delante (`after`) y cuántos
 * puestos hay que avanzar (`steps`): así aguanta que el juego añada columnas
 * en otra parte de la tabla. Si el esquema ya le ha puesto nombre, falla y
 * dice cuál, para pedirla por su nombre en `exportGame`.
 *
 * Quien la use debe comprobar el resultado contra algo que conozca: nada
 * garantiza que una columna sin nombre siga significando lo mismo.
 */
export async function readUnnamedColumn(patch: string, table: string, after: string, steps: number): Promise<unknown[]> {
  const library = createRequire(import.meta.url).resolve("pathofexile-dat/dat.js");
  const here = (path: string) => pathToFileURL(path).href;
  const dat = (await import(here(library))) as typeof import("pathofexile-dat/dat.js");
  const loaders = (await import(here(join(dirname(library), "cli", "bundle-loaders.js")))) as {
    FileLoader: { create: (loader: unknown) => Promise<{ getFileContents: (path: string) => Promise<Uint8Array> }> };
    CachingBundleLoader: new (loader: unknown) => unknown;
    CdnBundleLoader: { create: (cacheRoot: string, patch: string) => Promise<unknown> };
  };
  const schemaModule = createRequire(library).resolve("pathofexile-dat-schema");
  const { SCHEMA_URL, ValidFor } = (await import(here(schemaModule))) as { SCHEMA_URL: string; ValidFor: { PoE2: number } };
  const response = await fetch(SCHEMA_URL);
  if (!response.ok) throw new Error(`No se pudo leer el esquema de tablas (${response.status} en ${SCHEMA_URL}).`);
  const schema = (await response.json()) as { tables: Array<{ name: string; validFor: number; columns: SchemaColumn[] }> };
  const candidates = schema.tables.filter((entry) => entry.name === table);
  const definition = candidates.find((entry) => entry.validFor & ValidFor.PoE2) ?? candidates[0];
  if (!definition) throw new Error(`El esquema no conoce la tabla «${table}».`);
  const anchor = definition.columns.findIndex((column) => column.name === after);
  const wanted = definition.columns[anchor + steps];
  if (anchor < 0 || !wanted) throw new Error(`La tabla «${table}» ya no tiene la columna «${after}» o lo que venía ${steps} puestos después.`);
  if (wanted.name) throw new Error(`La columna de «${table}» que estaba sin nombre ahora se llama «${wanted.name}»: pídela por su nombre.`);

  mkdirSync(join(CACHE, ".cache"), { recursive: true });
  const loader = await loaders.FileLoader.create(new loaders.CachingBundleLoader(await loaders.CdnBundleLoader.create(join(CACHE, ".cache"), patch)));
  const file = dat.readDatFile(".datc64", await loader.getFileContents(`Data/Balance/${table}.datc64`));
  let offset = 0;
  for (const [index, column] of definition.columns.entries()) {
    const integer =
      column.type === "u16" ? { unsigned: true, size: 2 }
      : column.type === "u32" ? { unsigned: true, size: 4 }
      : column.type === "i16" ? { unsigned: false, size: 2 }
      : column.type === "i32" || column.type === "enumrow" ? { unsigned: false, size: 4 }
      : undefined;
    const header = {
      name: column.name ?? "",
      offset,
      type: {
        array: column.array,
        interval: column.interval,
        integer,
        decimal: column.type === "f32" ? { size: 4 } : undefined,
        string: column.type === "string" ? {} : undefined,
        boolean: column.type === "bool" ? {} : undefined,
        key: column.type === "row" || column.type === "foreignrow" ? { foreign: column.type === "foreignrow" } : undefined,
      },
    };
    if (index === anchor + steps) return dat.readColumn(header, file) as unknown[];
    offset += dat.getHeaderLength(header, file);
  }
  throw new Error(`No se llegó a la columna pedida de «${table}».`);
}

/**
 * El texto que ve el jugador. El juego marca las palabras clave como
 * `[Strike|golpe]` o `[Pierce]` y los colores como `<italic>{texto}`: se quita
 * la marca y se deja la palabra. Los saltos de línea pasan a ser un espacio.
 */
export function plainGameText(text: string): string {
  return text
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, "$2")
    .replace(/\[([^\]|]+)\]/g, "$1")
    .replace(/<[^<>{}]+>\{([^{}]*)\}/g, "$1")
    .replace(/\\n|\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Busca una fila por una columna de texto; falla con un mensaje claro si no está o hay más de una. */
export function rowBy(rows: GameRow[], column: string, value: string, what: string): GameRow {
  const found = rows.filter((row) => row[column] === value);
  if (found.length !== 1) throw new Error(`${what}: «${value}» aparece ${found.length} veces en el juego (se esperaba una).`);
  return found[0]!;
}
