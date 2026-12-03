/**
 * LO ÚNICO ESCRITO A MANO de la guía del atlas. Todo lo demás (nombres de las
 * misiones, dónde se hacen, cuántos pasos tienen) sale de los archivos del
 * juego con `npm run datos` (en `overlay/`) y queda en `data/atlas.ts`.
 *
 * El día de la 1.0 (11-12-2026): pasar `npm run datos`. Si avisa de que una
 * misión de esta lista ya no existe, quitarla de aquí; si el final del juego
 * trae misiones nuevas, añadir su id (el informe las lista) y volver a pasarlo.
 *
 * `gives` es la frase de «qué te da». Solo se escribe lo que consta:
 * - los puntos del árbol del atlas salen del propio juego: el botón de cada
 *   sitio en el atlas dice «puntos de habilidad del Atlas de abismo
 *   adquiridos» (tabla EndgameQuickTravelHubs), y el registro del juego
 *   escribe «Has recibido 6 puntos de habilidad del atlas de expedición»;
 * - donde no consta (null), el overlay enseña en su lugar en qué consiste la
 *   misión, con el texto del juego. Pendiente de que Luis pegue desde el
 *   juego la recompensa de esas dos.
 */

export interface AtlasQuestText {
  /** Id de la misión en la tabla `Quest` del juego. */
  id: string;
  /** Una frase: qué te da. null: no consta. */
  gives: string | null;
}

/** Las misiones que tiene un jugador al empezar los mapas, en el orden en que las lista el juego. */
export const ATLAS_QUESTS: readonly AtlasQuestText[] = [
  { id: "EndgameQuestInvestigateTower", gives: null },
  { id: "EndgameLeagueAbyss", gives: "Puntos del árbol del atlas de abismo." },
  { id: "EndgameLeagueBreach", gives: "Puntos del árbol del atlas de fisura." },
  { id: "EndgameLeagueDelirium", gives: "Puntos del árbol del atlas de delirio." },
  { id: "EndgameLeagueRitual", gives: "Puntos del árbol del atlas de ritual." },
  { id: "EndgameLeagueExpedition", gives: "Puntos del árbol del atlas de expedición." },
  { id: "EndgameClassQuestHilda", gives: null },
];
