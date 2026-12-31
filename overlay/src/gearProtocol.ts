import type { PobGearTried } from "../../src/pob/pobTypes";

/** Lo que el overlay le pide al proceso de Path of Building (`gearWorker.ts`). */
export interface GearRequest {
  id: number;
  /** Una huella de la build: si es la misma que la de antes, no se vuelve a abrir. */
  build: string;
  /** La misma build preparada para cada habilidad posible, por orden: se mide con la primera que haga daño. */
  options: Array<{ skill: string | null; xml: string }>;
  /** El texto de la pieza, en inglés. */
  item: string;
}

export type GearResponse =
  | { id: number; ok: true; tried: PobGearTried; skill: string | null }
  | { id: number; ok: false; message: string };
