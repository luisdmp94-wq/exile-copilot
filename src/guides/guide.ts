import type { GuideCheckTargets } from "../lib/guideCheck";

/**
 * Forma de una guía de supervivencia por acto.
 *
 * Cada consejo lleva las fuentes que lo sostienen. Un consejo sin fuente no
 * entra: un dato falso en una guía para novatos hunde la confianza en todo lo
 * demás. `status: "borrador"` muestra el aviso de revisión pendiente.
 */

export interface GuideSource {
  id: string;
  label: string;
  url: string;
}

export interface GuideTip {
  /** Frase corta en negrita al inicio del consejo; opcional. */
  lead?: string;
  text: string;
  sourceIds: string[];
  /**
   * En el bloque de jefes: este consejo es de la pelea contra el jefe final
   * del acto. El Mentor lo usa para no mezclar jefes (tarea 15).
   */
  finalBoss?: boolean;
  /**
   * Preparación para el jefe final: qué llevar o coger ANTES de entrar (una
   * resistencia, una recompensa, una pieza). Vale en cualquier bloque. El
   * Mentor lo dice lo primero cuando preguntan cómo matar al jefe (3-12-2026:
   * una jugadora pidió justo eso y la respuesta solo contaba las fases).
   */
  bossPrep?: boolean;
}

export interface GuideBlock {
  id: string;
  title: string;
  intro: string;
  /** Tarjetas cortas (fases de un jefe); se muestran en rejilla. */
  cards?: Array<{ title: string; text: string; /** En el bloque de jefes: la tarjeta es de otro jefe, no del final. */ otherBoss?: boolean }>;
  /** Lo que se ve sin desplegar: dos o tres frases cortas como mucho. */
  tips: GuideTip[];
  /** Detalle plegado en «Más detalle», para quien quiera leer más. */
  more?: GuideTip[];
}

/** Un paso de la ruta del acto: una zona y lo que conviene hacer en ella. */
/**
 * Cuánto importa una zona de la ruta:
 * - `clave`: da algo para siempre (resistencia, puntos, espíritu, vida).
 * - `recomendable`: da una recompensa que se agradece, pero no permanente.
 * - `historia`: el juego te lleva allí; no hay nada que decidir.
 */
export type GuideRoutePriority = "clave" | "recomendable" | "historia";

/**
 * Huella que deja una recompensa permanente en un número del juego, para
 * poder comprobar si el jugador la tiene:
 * - `resistance`: suma a una resistencia de la hoja de personaje.
 * - `spirit`: suma al espíritu máximo.
 * - `weaponSetPoints`: suma a los puntos de pasiva de set de armas del árbol.
 * - `manual`: no deja huella en un número; se le pregunta al jugador.
 */
export type GuideRewardProof =
  | { kind: "resistance"; element: "fire" | "cold" | "lightning"; amount: number }
  | { kind: "spirit"; amount: number }
  | { kind: "weaponSetPoints"; amount: number }
  | { kind: "manual"; question: string };

export interface GuideRouteStep {
  zone: string;
  /** Lo que se ve sin desplegar: una o dos frases cortas, lo que hay que hacer. */
  text: string;
  /**
   * Lo que no cabe en esas dos frases (cifras, lo opcional, el porqué): va
   * plegado en «Más detalle» bajo el paso. El Mentor y la versión para
   * buscadores leen el paso entero (`routeStepFullText`).
   */
  detail?: string;
  /** Se puede saltar sin bloquear la historia. */
  optional?: boolean;
  priority: GuideRoutePriority;
  /** Solo en las zonas clave: la recompensa permanente, en dos o tres palabras. */
  reward?: string;
  /** Jefe u objetivo opcional de la zona que no da nada para siempre. */
  skip?: string;
  /**
   * Gemas sin tallar que la zona da SIEMPRE (un jefe, una misión o un cofre
   * fijo), una frase corta por gema: tipo, nivel y de dónde sale. Solo las
   * comprobadas en las fuentes; lo que cae al azar no va aquí.
   */
  gems?: string[];
  /** Solo en las zonas clave: cómo se nota en el juego que la recompensa está cogida. */
  proof?: GuideRewardProof;
  sourceIds: string[];
}

/** El paso entero, con lo plegado: lo que leen el Mentor y los buscadores. */
export function routeStepFullText(step: Pick<GuideRouteStep, "text" | "detail">): string {
  return step.detail ? `${step.text} ${step.detail}` : step.text;
}

export interface ActGuide {
  slug: string;
  /** Número del acto: fija la penalización de resistencias y el orden entre guías. */
  act: number;
  actLabel: string;
  title: string;
  summary: string;
  /** Descripción para buscadores (meta description): unos 150 caracteres. */
  description: string;
  status: "borrador" | "revisada";
  /** Parche contra el que se comprobaron los datos. */
  checkedPatch: string;
  checkedOn: string;
  readMinutes: number;
  /**
   * Los jefes del acto que no son el final, como los nombra un jugador y sin
   * artículo: «verdugo», «rey de las nieblas», «Yama». Con esto el Mentor sabe
   * que «el verdugo me mata» va de esta guía. Sin la lista no reconocía los
   * que la guía escribe en minúscula, al principio de una frase o con un
   * nombre corto (repaso del 3-12-2026). Cada nombre tiene que salir tal cual
   * en algún texto de la guía. El jefe final va aquí solo si su nombre sale
   * también en otro acto (Doryani, Tavakai, la Bestia: 12-12-2026); si no, lo
   * reconoce su nombre suelto.
   */
  bossNames?: string[];
  /** «Lo esencial»: cuatro líneas que bastan si no lees nada más. */
  essentials: GuideTip[];
  /** Zonas del acto en orden, una línea cada una; se pueden ir marcando. */
  route?: GuideRouteStep[];
  blocks: GuideBlock[];
  sources: GuideSource[];
  check: GuideCheckTargets;
}
