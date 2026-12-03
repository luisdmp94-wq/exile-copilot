import type { Element } from "./stepText";

/**
 * La forma de los datos que el overlay saca de los archivos del juego
 * (`overlay/scripts/refresh-game-data.mts` → `data/mapas.ts` y `data/atlas.ts`).
 * Nada de esto se escribe a mano.
 */

export type Ailment = "veneno" | "sangrado";

export interface MapBoss {
  name: string;
  /** Con qué pega, de más a menos habilidades suyas. Nunca vacío: un jefe del que no se sabe no entra. */
  damage: Element[];
  ailments: Ailment[];
}

export interface MapEntry {
  /** El nombre de la zona en español, como lo enseña el juego. */
  name: string;
  bosses: MapBoss[];
}

export interface MapData {
  source: string;
  patch: string;
  /** Por código de zona, como lo escribe Client.txt («MapCreek»). */
  maps: Record<string, MapEntry>;
}

export interface AtlasPlace {
  code: string;
  name: string;
}

export interface AtlasQuest {
  id: string;
  name: string;
  /** Dónde pasa la mayor parte de la misión. null: el juego no la ata a ninguna zona. */
  place: AtlasPlace | null;
  /** Todas las zonas que nombran sus pasos, en el orden en que salen. */
  places: AtlasPlace[];
  /** El último «Derrota a…» de la misión, tal como lo escribe el juego. null: no acaba en una pelea. */
  finale: string | null;
  /** Lo que el botón de ese sitio cuenta en el atlas («puntos de habilidad del Atlas de abismo»). */
  hubCounts: string | null;
}

export interface AtlasData {
  source: string;
  patch: string;
  quests: AtlasQuest[];
}
