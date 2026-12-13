import type { GuideBlock, GuideSource } from "./guide";
import { CONQUERORS_MISSIONS, CONQUERORS_PATCH, CONQUERORS_RECRUIT_POINTS, type ConquerorsMission, type ConquerorsRecruitPoint } from "./conquerorsData";

/**
 * Lo nuevo de la liga de la 1.0 (Conquerors of Wraeclast) en la campaña: las
 * misiones de Varric, cada una en su zona aparte, y los puntos de las zonas de
 * siempre donde Varric gana tropas. Los datos salen de los archivos del juego
 * (`conquerorsData.ts`); aquí solo se cuentan. Lo usan las guías de la web y
 * el overlay.
 *
 * No dan nada para siempre: tropas para Varric y botín. El registro del juego
 * no dice cuándo se hacen (mirado el 13-12-2026), así que no se marcan solas.
 */

type Lang = "es" | "en";

export const CONQUERORS_SOURCE_ID = "juego-conquerors";

export function conquerorsSource(lang: Lang): GuideSource {
  return {
    id: CONQUERORS_SOURCE_ID,
    label:
      lang === "es"
        ? `Archivos del juego ${CONQUERORS_PATCH} de Grinding Gear Games (misiones de Varric y tropas de la liga), leídos con la herramienta abierta pathofexile-dat`
        : `Grinding Gear Games game files ${CONQUERORS_PATCH} (Varric's missions and league troops), read with the open pathofexile-dat tool`,
    url: "https://github.com/SnosMe/poe-dat-viewer",
  };
}

/**
 * Qué hacer en un punto, cuando hace falta un objeto que se encuentra en la
 * zona. Solo los comprobados jugando: la Espada del caballero (12-12-2026, Luis
 * se la dio a su dueño en el mismo cementerio y le dio un orbe de alquimia).
 */
const HOW: Record<string, { es: string; en: string }> = {
  SlainKnight: {
    es: "si encuentras la Espada del caballero, llévasela a su dueño, en esta misma zona",
    en: "if you find the Knight's Sword, take it to its owner, in this same area",
  },
};

export function missionsOfAct(act: number): ConquerorsMission[] {
  return CONQUERORS_MISSIONS.filter((mission) => mission.act === act);
}

export function recruitPointsOfAct(act: number): ConquerorsRecruitPoint[] {
  return CONQUERORS_RECRUIT_POINTS.filter((point) => point.act === act);
}

/** ¿Es esta zona la del punto? Ngakanu tiene dos (G4_11_1a y G4_11_1b) y el punto dice «G4_11_1». */
function inArea(point: ConquerorsRecruitPoint, code: string): boolean {
  return code === point.area || (code.startsWith(point.area) && /^[a-z]$/.test(code.slice(point.area.length)));
}

/** Los puntos con tropas de una de estas zonas de la campaña. */
export function recruitPointsIn(codes: string[]): ConquerorsRecruitPoint[] {
  return CONQUERORS_RECRUIT_POINTS.filter((point) => codes.some((code) => inArea(point, code)));
}

/** La misión de Varric que se juega en esta zona, si lo es. */
export function missionAt(code: string | null): ConquerorsMission | null {
  return CONQUERORS_MISSIONS.find((mission) => mission.area === code) ?? null;
}

/** «Tumba restaurada (Caballero errante): si encuentras la Espada…». */
export function recruitPointText(point: ConquerorsRecruitPoint, lang: Lang): string {
  const troops = point.troops[lang].join(lang === "es" ? " y " : " and ");
  const how = HOW[point.event]?.[lang];
  return `${point.name[lang]}${troops ? ` (${troops})` : ""}${how ? `: ${how}` : ""}`;
}

/** Una línea por zona para el overlay: «Tropas para Varric: Tumba restaurada (Caballero errante)…». */
export function recruitNote(codes: string[]): string | null {
  const points = recruitPointsIn(codes);
  if (points.length === 0) return null;
  return `Tropas para Varric: ${points.map((point) => recruitPointText(point, "es")).join("; ")}.`;
}

const listJoin = (items: string[], lang: Lang) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} ${lang === "es" ? "y" : "and"} ${items.at(-1)}`;

/**
 * El bloque plegado de la guía del acto: «Misiones de Varric». Nada en «Lo
 * esencial»: son opcionales y no dan nada para siempre. Sin misiones ni puntos
 * en el acto (el 6), ningún bloque.
 */
export function conquerorsBlocks(act: number, lang: Lang): GuideBlock[] {
  const missions = missionsOfAct(act);
  const points = recruitPointsOfAct(act);
  if (missions.length === 0 && points.length === 0) return [];
  const source = [CONQUERORS_SOURCE_ID];
  const es = lang === "es";
  // En el orden de la campaña: «G1_2» antes que «G1_13_2».
  const order = (point: ConquerorsRecruitPoint) => point.area.replace(/\d+/g, (digits) => digits.padStart(3, "0"));
  const zones = [...new Set([...points].sort((a, b) => order(a).localeCompare(order(b))).map((point) => point.zone[lang]))];
  return [
    {
      id: "varric",
      title: es ? "Misiones de Varric (liga de la 1.0)" : "Varric's missions (1.0 league)",
      intro: es
        ? "Opcionales. La liga de la 1.0 trae misiones de Varric y puntos donde gana tropas para su ejército. Dan tropas y botín, nada para siempre."
        : "Optional. The 1.0 league adds Varric's missions and spots where he gains troops for his army. They give troops and loot, nothing permanent.",
      tips: [
        ...(missions.length > 0
          ? [
              {
                lead: es ? `Misiones (${missions.length}):` : `Missions (${missions.length}):`,
                text: `${listJoin(missions.map((mission) => mission.name[lang]), lang)}.`,
                sourceIds: source,
              },
            ]
          : []),
        ...(points.length > 0
          ? [
              {
                lead: es ? `Puntos con tropas (${points.length}):` : `Troop spots (${points.length}):`,
                text: es
                  ? `en ${zones.length === 1 ? "una zona" : `${zones.length} zonas`} de la ruta. Cuáles, en «Más detalle».`
                  : `in ${zones.length === 1 ? "one area" : `${zones.length} areas`} of the route. Which ones, under "More detail".`,
                sourceIds: source,
              },
            ]
          : []),
      ],
      more: [
        ...missions.map((mission) => ({
          lead: es ? `${mission.name.es} (nivel ${mission.level}).` : `${mission.name.en} (level ${mission.level}).`,
          text: mission.summary[lang],
          sourceIds: source,
        })),
        ...zones.map((zone) => ({
          lead: `${zone}:`,
          text: `${points
            .filter((point) => point.zone[lang] === zone)
            .map((point) => recruitPointText(point, lang))
            .join("; ")}.`,
          sourceIds: source,
        })),
      ],
    },
  ];
}
