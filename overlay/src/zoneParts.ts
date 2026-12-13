/**
 * Pasos de la guía que juntan varias zonas (`zones.ts`): qué decir en cada una.
 *
 * Luis, 13-12-2026: en Las murallas de la mansión el overlay ponía «Mansión de
 * Ogham», «Cirio… da +20 de vida» y «Al final espera el conde Geonor», y no se
 * sabía si el jefe estaba en ese mapa o en otro. Ahora la cabecera dice la zona
 * de verdad (`areaNames.ts`), y aquí va el texto de cada zona: en una zona de
 * paso, «Cruza X hasta Y: allí…»; en la del jefe, dónde espera.
 *
 * Dónde está cada jefe y cada recompensa, comprobado:
 * - en el Client.txt de Luis (2024-2026), la zona donde habla cada jefe:
 *   Lachlann G1_7, Geonor G1_15, Rudja G2_10_2, Azarian G2_4_3, Hartlin G4_2_2,
 *   Krutog G4_1_2, Diamora G4_3_2, el prisionero G4_5_2, Kaimana G4_11_1b,
 *   Tavakai G4_11_2; y dónde se recibe cada premio: +20 de vida en G1_15,
 *   resistencia al rayo en G2_9_2, mejora de frascos en G4_5_1;
 * - en la wiki y guías de la comunidad (13-12-2026): Ekbab en La llanura de
 *   huesos, Xyclucian en los Humedales de las quimerinas, Tor Gul en Las torres
 *   de Deshar.
 * Lo que no se sabe (dónde está la reliquia del clan del sol, dónde se habla
 * con Ange) se dice como en la guía, sin zona.
 *
 * No van los pasos cuyas zonas se llaman igual (Las puertas de Halani, Arastas,
 * El Acorazado en la 1.0).
 */
import { AREA_NAMES } from "./areaNames";

export interface StepParts {
  /** Dónde está el jefe del paso: su zona y cómo se dice («en la Mansión de Ogham»). */
  boss?: { code: string; where: string };
  /** Dónde se coge la recompensa para siempre del paso, igual. */
  reward?: { code: string; where: string };
  /** El texto del paso en cada una de sus zonas, por código. */
  texts: Record<string, string>;
}

export const STEP_PARTS: Record<number, Record<string, StepParts>> = {
  1: {
    "Cementerio de los eternos": {
      boss: { code: "G1_7", where: "en el Cementerio de los eternos" },
      texts: {
        G1_7: "Lachlann del lamento eterno espera aquí, en el Cementerio, pero antes pasa por el Mausoleo del pretor y la Tumba de la consorte. Da una gema de asistencia.",
        G1_8: "El Mausoleo del pretor es parte del camino: pasa también por la Tumba de la consorte y vuelve al Cementerio de los eternos, donde espera Lachlann del lamento eterno.",
        G1_9: "La Tumba de la consorte es parte del camino: pasa también por el Mausoleo del pretor y vuelve al Cementerio de los eternos, donde espera Lachlann del lamento eterno.",
      },
    },
    "Mansión de Ogham": {
      boss: { code: "G1_15", where: "en la Mansión de Ogham" },
      reward: { code: "G1_15", where: "en la Mansión de Ogham" },
      texts: {
        G1_14: "Cruza las murallas hasta la Mansión de Ogham: allí están Cirio, el Ritual viviente (+20 de vida), y, al final, el conde Geonor.",
        G1_15: "Cirio, el Ritual viviente, da +20 de vida. Al final de la mansión espera el conde Geonor.",
      },
    },
  },
  2: {
    "Cantera y mina Mawdun": {
      boss: { code: "G2_10_2", where: "en la Mina Mawdun" },
      texts: {
        G2_10_1: "Cruza la cantera hasta la Mina Mawdun: allí espera Rudja, Ingeniera del terror. Sal del alquitrán antes de que lo encienda.",
        G2_10_2: "Rudja, Ingeniera del terror, espera en esta mina. Sal del alquitrán antes de que lo encienda.",
      },
    },
    "La ciudad perdida y Santuarios enterrados": {
      boss: { code: "G2_4_3", where: "en los Santuarios enterrados" },
      texts: {
        G2_4_2: "Cruza la ciudad perdida hasta los Santuarios enterrados: al fondo espera Azarian, el Hijo abandonado.",
        G2_4_3: "Azarian, el Hijo abandonado, espera al fondo de los santuarios.",
      },
    },
    "Páramo de los mastodontes y La llanura de huesos": {
      boss: { code: "G2_5_2", where: "en La llanura de huesos" },
      texts: {
        G2_5_1: "Cruza el páramo hasta La llanura de huesos: allí está Ekbab, Montura ancestral. En esta ruta está la reliquia del clan del sol: no te vayas sin ella.",
        G2_5_2: "Ekbab, Montura ancestral, está en esta llanura. En esta ruta está la reliquia del clan del sol: no te vayas sin ella.",
      },
    },
    "Las torres de Deshar": {
      boss: { code: "G2_9_2", where: "en Las torres de Deshar" },
      reward: { code: "G2_9_2", where: "en Las torres de Deshar" },
      texts: {
        G2_9_1: "Cruza el Camino del luto hasta Las torres de Deshar: allí están el santuario de las Hermanas de Garukhan (+10 % de resistencia al rayo para siempre) y Tor Gul, el Profanador.",
        G2_9_2: "Santuario de las Hermanas de Garukhan: +10 % de resistencia al rayo para siempre. Después, Tor Gul, el Profanador, en estas torres.",
      },
    },
  },
  3: {
    "Yermo infestado y Humedales de las quimerinas": {
      boss: { code: "G3_5", where: "en los Humedales de las quimerinas" },
      texts: {
        G3_2_1: "Cruza el yermo hasta los Humedales de las quimerinas: allí está Xyclucian, la Quimera. Tras vencerla puedes hacer la Prueba de Caos.",
        G3_5: "Xyclucian, la Quimera, está en estos humedales. Tras vencerla puedes hacer la Prueba de Caos.",
      },
    },
    "Prueba de Caos": {
      reward: { code: "G3_10", where: "en la Prueba de Caos" },
      texts: {
        G3_10_Airlock: "Desde el templo de Caos se entra en la Prueba de Caos. Da los puntos de ascendencia 3 y 4. Si se te atraganta, vuelve con más nivel.",
        G3_10: "Esta prueba da los puntos de ascendencia 3 y 4. Si se te atraganta, vuelve con más nivel.",
      },
    },
  },
  4: {
    "Bahía de las anclas y El final del viaje": {
      boss: { code: "G4_2_2", where: "en El final del viaje" },
      texts: {
        G4_2_1: "El juego te manda aquí antes que a ninguna otra isla. En el cofre de esta bahía hay un Trozo de mapa rasgado (1 de 4). Después, El final del viaje: allí espera el capitán Hartlin.",
        G4_2_2: "El capitán Hartlin espera aquí. El Trozo de mapa rasgado (1 de 4) está en el cofre de la Bahía de las anclas.",
      },
    },
    "Isla del clan y Madrigueras volcánicas": {
      boss: { code: "G4_1_2", where: "en las Madrigueras volcánicas" },
      texts: {
        G4_1_1: "En la orilla, el cuerpo de un marinero suelta un Trozo de mapa rasgado (2 de 4). Después, las Madrigueras volcánicas: allí está Krutog, Señor del clan, que pega con rayo.",
        G4_1_2: "Krutog, Señor del clan, está en estas madrigueras y pega con rayo. El Trozo de mapa rasgado (2 de 4) está en la orilla de la Isla del clan.",
      },
    },
    "Prisión abandonada y Confinamiento solitario": {
      boss: { code: "G4_5_2", where: "en el Confinamiento solitario" },
      texts: {
        G4_5_1: "En la capilla de esta prisión, la Diosa de la justicia te deja elegir una mejora de frascos. Después, el Confinamiento solitario: allí está el prisionero.",
        G4_5_2: "El prisionero se cura tres veces: dispárale con la balista para cortarle la cura. La mejora de frascos está en la capilla de la Prisión abandonada.",
      },
    },
    "Isla Whakapanu y Cavernas melodiosas": {
      boss: { code: "G4_3_2", where: "en las Cavernas melodiosas" },
      texts: {
        G4_3_1: "En esta isla hay un Trozo de mapa rasgado (3 de 4). Después, las Cavernas melodiosas: allí está Diamora, Canción de muerte. Luego habla con Ange: abre el intercambio de monedas y el escondite.",
        G4_3_2: "Diamora, Canción de muerte: mientras canta, no la mires de frente (petrifica). Después habla con Ange: abre el intercambio de monedas y el escondite.",
      },
    },
    "Isla Whakapanu": {
      reward: { code: "G4_11_1a", where: "en Ngakanu, con Kaimana" },
      texts: {
        G4_3_1: "El gran blanco es un jefe opcional de esta isla. Lleva su Aleta de tiburón a Kaimana, en Ngakanu, y elige una mejora para siempre.",
        G4_11_1a: "Dale a Kaimana la Aleta de tiburón del gran blanco (Isla Whakapanu) y elige una mejora para siempre.",
      },
    },
    "Ngakanu y El corazón de la tribu": {
      boss: { code: "G4_11_2", where: "en El corazón de la tribu" },
      texts: {
        G4_11_1b: "Cruza Ngakanu hasta El corazón de la tribu: allí espera Tavakai, el Jefe de guerra, el jefe final.",
        G4_11_2: "Tavakai, el Jefe de guerra, el jefe final, espera aquí.",
      },
    },
  },
};

/** Lo que cambia por estar en una zona concreta de un paso que junta varias. */
export interface StepPart {
  /** El nombre de la zona en la que está («Las murallas de la mansión»). */
  zone: string;
  /** El texto del paso para esta zona; null, el de la guía. */
  text: string | null;
  /** El jefe del paso está en otra zona: dónde («en la Mansión de Ogham»). */
  bossWhere: string | null;
  /** La recompensa del paso se coge en otra zona: dónde. */
  rewardWhere: string | null;
}

/**
 * Si está en una de las zonas de un paso que junta varias con nombres distintos,
 * cuál es y qué decir en ella. Si el paso es de una sola zona, o no está en
 * ninguna de las suyas (en el pueblo), null: se enseña el paso como en la guía.
 */
export function stepPart(act: number, stepZone: string, codes: string[], area: string | null): StepPart | null {
  if (area === null || !codes.includes(area)) return null;
  const names = new Set(codes.map((code) => AREA_NAMES[code] ?? stepZone));
  if (names.size < 2) return null;
  const parts = STEP_PARTS[act]?.[stepZone];
  return {
    zone: AREA_NAMES[area] ?? stepZone,
    text: parts?.texts[area] ?? null,
    bossWhere: parts?.boss && parts.boss.code !== area ? parts.boss.where : null,
    rewardWhere: parts?.reward && parts.reward.code !== area ? parts.reward.where : null,
  };
}
