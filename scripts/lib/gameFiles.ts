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
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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

/** `--patch 0.5.5.10` en la línea de órdenes, o la última versión que conoce RePoE. */
export async function resolvePatch(argv: string[] = process.argv): Promise<string> {
  const flag = argv.indexOf("--patch");
  const given = flag >= 0 ? argv[flag + 1] : undefined;
  if (given) {
    if (!/^\d+(\.\d+){2,3}$/.test(given)) throw new Error(`«${given}» no es un número de versión (ejemplo: 0.5.5.10)`);
    return given;
  }
  const response = await fetch(VERSION_URL);
  if (!response.ok) throw new Error(`No se pudo leer la versión del juego (${response.status} en ${VERSION_URL}). Dala a mano con --patch.`);
  const version = (await response.text()).trim();
  if (!/^\d+(\.\d+){2,3}$/.test(version)) throw new Error(`Versión rara en ${VERSION_URL}: «${version.slice(0, 40)}». Dala a mano con --patch.`);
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
  try {
    execFileSync(process.execPath, [cli], { cwd: CACHE, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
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
