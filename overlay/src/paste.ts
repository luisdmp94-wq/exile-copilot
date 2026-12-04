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
  if (problem === "empty") return "No tienes nada copiado. Primero cópialo en la web: allí, botón «Copiar … para el overlay».";
  if (problem === "pob") return "Eso es el código de Path of Building. El overlay usa otro: en la web, botón «Copiar … para el overlay».";
  return "Lo que tienes copiado no es tu personaje. Primero cópialo en la web: allí, botón «Copiar … para el overlay».";
}
