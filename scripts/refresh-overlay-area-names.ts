/**
 * El nombre en español de cada zona de la campaña que conoce el overlay
 * (`overlay/src/zones.ts`), sacado de la tabla de zonas de los archivos del
 * juego. El overlay lo enseña en la cabecera: un paso de la guía puede juntar
 * varias zonas («Mansión de Ogham» = Las murallas de la mansión + la mansión),
 * y la cabecera dice en cuál estás.
 *
 * Uso: npx tsx scripts/refresh-overlay-area-names.ts [--patch 1.0.0.3]
 * Escribe `overlay/src/areaNames.ts`. Proceso OFFLINE.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ZONE_CODES } from "../overlay/src/zones";
import { exportGame, resolvePatch } from "./lib/gameFiles";

const OUT = fileURLToPath(new URL("../overlay/src/areaNames.ts", import.meta.url));

const patch = await resolvePatch();
const game = exportGame(patch, [{ name: "WorldAreas", columns: ["Id", "Name"] }]);
const byCode = new Map(game.table("Spanish", "WorldAreas").map((row) => [String(row.Id), String(row.Name ?? "")]));

const codes = [...new Set(Object.values(ZONE_CODES).flatMap((steps) => Object.values(steps).flat()))].sort();
// Algunos códigos son de un Client.txt de la 0.5 y la 1.0 ya no los tiene (G2_12_1 y G2_12_2,
// dentro del Acorazado): se quedan sin nombre y el overlay enseña el del paso.
const names: Record<string, string> = {};
const missing: string[] = [];
for (const code of codes) {
  const name = byCode.get(code);
  if (name) names[code] = name;
  else missing.push(code);
}

writeFileSync(
  OUT,
  `/**
 * Nombre en español de cada zona de la campaña del overlay.
 * GENERADO por \`npx tsx scripts/refresh-overlay-area-names.ts\` desde los
 * archivos del juego ${patch}. No editar a mano.
 */
export const AREA_NAMES: Record<string, string> = ${JSON.stringify(names, null, 2)};
`,
);
console.log(`Juego ${patch}: ${Object.keys(names).length} zonas con nombre; sin nombre: ${missing.join(", ") || "ninguna"}.`);
