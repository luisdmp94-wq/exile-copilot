/**
 * «Pegar mi personaje» sin un personaje en lo copiado: qué decirle al jugador.
 *
 * Luis, 4-12-2026: pulsó el botón sin haber copiado nada en la web, porque el
 * overlay solo decía «⚙ → Pegar mi personaje». El aviso de entonces («No veo un
 * personaje en lo que tienes copiado») no decía qué hacer primero. Ahora cada
 * caso dice el paso que falta, y el aviso lleva el botón que abre la web.
 */

/** La página de la web que baja hasta el botón «Copiar … para el overlay». */
export const WEB_CHARACTER_URL = "https://exilecopilot.com/?open=personaje-overlay";

/**
 * Donde el overlay pide leer un código de Path of Building (4-12-2026). Es la única vez
 * que manda algo del jugador, y solo cuando él pulsa «Pegar mi personaje» con ese código
 * copiado: así el personaje se pone al día sin pasar por la página.
 */
export const WEB_FROM_POB_URL = "https://exilecopilot.com/api/overlay/from-pob";

/**
 * Donde el overlay pide a la web el personaje al día (5-12-2026). Solo con un código
 * copiado de la web, que lleva una clave (`sync`): la clave y nada más. Luis: «he
 * actualizado el personaje en la web pero no se actualiza el overlay».
 */
export const WEB_SYNC_URL = "https://exilecopilot.com/api/overlay/sync";

/** Medir una pieza necesita el personaje entero: con esto la web lo manda también (los overlays de antes no lo piden). */
export const WITH_BUILD = "?build=1";

/** Cada cuánto, como mucho, se pregunta a la web por el personaje al día. */
export const SYNC_EVERY_MS = 5 * 60_000;

export type PasteProblem = "empty" | "pob" | "other";

/**
 * Un código de Path of Building: texto largo y seguido que empieza como empieza
 * todo lo comprimido con zlib («eN…» o «eJ…»). Es lo que más a mano tiene quien
 * acaba de cargar su personaje en la web.
 */
const POB_CODE = /^e[NJ][A-Za-z0-9_-]{200,}={0,2}$/;

/** Qué hay en lo copiado cuando no es el código del overlay. */
export function pasteProblem(text: string): PasteProblem {
  const clean = text.trim();
  if (clean === "") return "empty";
  if (POB_CODE.test(clean)) return "pob";
  return "other";
}

/** La frase para cada caso. Corta: el botón «Abrir la web» va a su lado. */
export function pasteProblemText(problem: PasteProblem): string {
  const how = "Copia antes tu código de Path of Building 2, o tu personaje en la web («Copiar … para el overlay»).";
  if (problem === "empty") return `No tienes nada copiado. ${how}`;
  // Un código de PoB2 no es un problema: se lee en la web. Esta frase solo sale si esa lectura no se intenta.
  if (problem === "pob") return "Eso es un código de Path of Building: pulsa «Pegar mi personaje» y lo leo.";
  return `Lo que tienes copiado no es tu personaje. ${how}`;
}
