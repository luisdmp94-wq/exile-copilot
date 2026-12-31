/**
 * Las misiones de Varric y los puntos con tropas de la liga de la 1.0
 * (Conquerors of Wraeclast, 11-12-2026), sacados de los archivos del juego.
 *
 * - Misiones: tabla `ConquerorsMissions`, las que tienen zona de un acto (1 a 6).
 *   Las de nivel 65 y los castillos son del final del juego: no van.
 * - Puntos con tropas: tabla `ConquerorsRecruits`. El nombre interno lleva la
 *   zona de la campaña donde está («CountKnight_G1_7_SlainKnight» → G1_7) y el
 *   encuentro («SlainKnight»). Un mismo encuentro puede dar dos tropas.
 *
 * El registro del juego (Client.txt) no dice cuándo se hace ninguno de los dos:
 * mirado en el de Luis, del 11 al 13-12-2026. Por eso aquí no hay frases.
 *
 * Uso: npm run data:conquerors [-- --patch 1.0.0.3]
 * Escribe `src/guides/conquerorsData.ts`. Proceso OFFLINE.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { exportGame, plainGameText, resolvePatch, type GameRow } from "./lib/gameFiles";

const OUT = fileURLToPath(new URL("../src/guides/conquerorsData.ts", import.meta.url));

const patch = await resolvePatch();
const game = exportGame(patch, [
  { name: "ConquerorsMissions", columns: ["Id", "Name", "Description", "WorldArea"] },
  { name: "ConquerorsRecruits", columns: ["Id", "Name", "ConquerorsTroopTypes"] },
  { name: "ConquerorsTroopTypes", columns: ["Name"] },
  { name: "WorldAreas", columns: ["Id", "Name", "Act", "AreaLevel"] },
]);

const both = (name: string) => ({ es: game.table("Spanish", name), en: game.table("English", name) });
const missions = both("ConquerorsMissions");
const recruits = both("ConquerorsRecruits");
const troops = both("ConquerorsTroopTypes");
const areas = both("WorldAreas");

const text = (row: GameRow | undefined, column: string) => (typeof row?.[column] === "string" ? (row[column] as string) : "");

/** «<size:28>{"La Vanguardia del Conde… ¡Ataca!"}» → la primera frase, sin comillas. */
function firstSentence(raw: string): string {
  const plain = plainGameText(raw).replace(/^["«“]+|["»”]+$/g, "").trim();
  const match = /^.+?[.!?](?=\s|$)/.exec(plain);
  return (match ? match[0] : plain).replace(/^¡?["«“]/, "").trim();
}

interface Mission {
  id: string;
  act: number;
  area: string;
  level: number;
  name: { es: string; en: string };
  summary: { es: string; en: string };
}

const missionList: Mission[] = missions.es.flatMap((row, index) => {
  const area = areas.es[row.WorldArea as number];
  const areaEn = areas.en[row.WorldArea as number];
  const act = area?.Act as number | undefined;
  if (!area || !act || act < 1 || act > 6) return [];
  const en = missions.en[index]!;
  return [
    {
      id: String(row.Id),
      act,
      area: String(area.Id),
      level: Number(area.AreaLevel),
      name: { es: text(row, "Name"), en: text(en, "Name") },
      summary: { es: firstSentence(text(row, "Description")), en: firstSentence(text(en, "Description")) },
    },
  ].filter(() => text(row, "Name") !== "" && areaEn !== undefined);
});

interface RecruitPoint {
  /** Encuentro, como lo llama el juego por dentro: «SlainKnight». */
  event: string;
  act: number;
  /** Código de la zona de la campaña: «G1_7». */
  area: string;
  zone: { es: string; en: string };
  name: { es: string; en: string };
  troops: { es: string[]; en: string[] };
}

const CAMPAIGN = /(?:^|_)(G(\d)(?:_\d+)+)_([A-Za-z]\w*)$/;
const areaByCode = new Map(areas.es.map((row, index) => [String(row.Id), index]));
const points = new Map<string, RecruitPoint>();
recruits.es.forEach((row, index) => {
  const match = CAMPAIGN.exec(String(row.Id));
  if (!match) return;
  const [, code, act, event] = match as unknown as [string, string, string, string];
  // Ngakanu tiene dos zonas, en paz y atacada (G4_11_1a y G4_11_1b): la tropa dice solo «G4_11_1».
  const at = areaByCode.get(code) ?? areaByCode.get(`${code}a`);
  if (at === undefined) throw new Error(`La tropa ${String(row.Id)} es de la zona ${code}, que el juego no tiene.`);
  const key = `${code}:${event}`;
  const en = recruits.en[index]!;
  const troopIds = (row.ConquerorsTroopTypes as number[] | null) ?? [];
  const point = points.get(key) ?? {
    event,
    act: Number(act),
    area: code,
    zone: { es: text(areas.es[at], "Name"), en: text(areas.en[at], "Name") },
    name: { es: text(row, "Name"), en: text(en, "Name") },
    troops: { es: [], en: [] },
  };
  for (const troop of troopIds) {
    const es = text(troops.es[troop], "Name");
    const enName = text(troops.en[troop], "Name");
    if (es && !point.troops.es.includes(es)) point.troops.es.push(es);
    if (enName && !point.troops.en.includes(enName)) point.troops.en.push(enName);
  }
  points.set(key, point);
});

const pointList = [...points.values()].sort((a, b) => a.act - b.act);
if (missionList.length < 15 || pointList.length < 40) {
  throw new Error(`Pocas misiones (${missionList.length}) o puntos (${pointList.length}): ¿ha cambiado la tabla?`);
}

const body = `/**
 * Misiones de Varric y puntos con tropas de la liga de la 1.0, por acto.
 * GENERADO por \`npm run data:conquerors\` (scripts/refresh-conquerors-data.ts)
 * desde los archivos del juego ${patch}. No editar a mano.
 */

export const CONQUERORS_PATCH = ${JSON.stringify(patch)};

export interface ConquerorsMission {
  id: string;
  act: number;
  /** Código de la zona de la misión: «Conquerors_ForestCamp». */
  area: string;
  level: number;
  name: { es: string; en: string };
  /** La primera frase de su descripción en el juego. */
  summary: { es: string; en: string };
}

export interface ConquerorsRecruitPoint {
  /** El encuentro, como lo llama el juego por dentro: «SlainKnight». */
  event: string;
  act: number;
  /** Código de la zona de la campaña: «G1_7». */
  area: string;
  zone: { es: string; en: string };
  name: { es: string; en: string };
  troops: { es: string[]; en: string[] };
}

export const CONQUERORS_MISSIONS: ConquerorsMission[] = ${JSON.stringify(missionList, null, 2)};

export const CONQUERORS_RECRUIT_POINTS: ConquerorsRecruitPoint[] = ${JSON.stringify(pointList, null, 2)};
`;
writeFileSync(OUT, body);
const perAct = (list: Array<{ act: number }>) =>
  [1, 2, 3, 4, 5, 6].map((act) => `${act}: ${list.filter((item) => item.act === act).length}`).join(", ");
console.log(`Juego ${patch}: ${missionList.length} misiones (${perAct(missionList)}), ${pointList.length} puntos con tropas (${perAct(pointList)}).`);
