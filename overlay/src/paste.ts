import { overlayPairHash, type OverlayLink } from "../../shared/overlayLink";

/**
 * «Pegar mi código» sin un personaje en lo copiado: qué decirle al jugador.
 *
 * Luis, 4-12-2026: pulsó el botón sin haber copiado nada en la web, porque el
 * overlay solo decía «⚙ → Pegar mi personaje». El aviso de entonces («No veo un
 * personaje en lo que tienes copiado») no decía qué hacer primero. Ahora cada
 * caso dice el paso que falta, y el aviso lleva el botón que abre la web.
 */

/** La web, tal cual: para actualizar allí un personaje que ya se trajo. */
export const WEB_HOME_URL = "https://exilecopilot.com/";

/**
 * «Traer mi personaje» (2-1-2027): la web se abre con una clave de un solo uso y pregunta
 * qué personaje lleva. Nada que copiar ni que pegar: el overlay espera a que se elija.
 */
export const webPairUrl = (key: string): string => `${WEB_HOME_URL}?open=personaje-overlay${overlayPairHash(key)}`;

/** Donde el overlay pregunta, con su clave, si ya se ha elegido el personaje. */
export const WEB_PAIR_URL = "https://exilecopilot.com/api/overlay/pair";

/** Cada cuánto pregunta mientras espera, y cuánto espera (lo mismo que guarda la web la clave). */
export const PAIR_EVERY_MS = 3_000;
export const PAIR_WAIT_MS = 10 * 60_000;

/**
 * ¿Lo copiado en la web es algo nuevo? Al pulsar «Traer mi personaje» se usa si trae otro
 * personaje, o el mismo más al día. Lo que ya se trajo antes sigue en el portapapeles y no cuenta.
 */
export function freshCopy(copied: OverlayLink | null, current: OverlayLink | null): copied is OverlayLink {
  if (!copied) return false;
  if (!current) return true;
  if (copied.name !== current.name || copied.sync !== current.sync) return true;
  return copied.day >= current.day && JSON.stringify(copied) !== JSON.stringify(current);
}

/**
 * Donde el overlay pide leer un código de Path of Building (4-12-2026). Es la única vez
 * que manda algo del jugador, y solo cuando él pulsa «Pegar código de PoB2» con ese código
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

/** La frase para cada caso. Corta: el botón «Traer mi personaje» va a su lado. */
export function pasteProblemText(problem: PasteProblem): string {
  const how = "En Path of Building 2: Importar/Exportar → Generar → Copiar. ¿No lo usas? Tráelo de la web:";
  if (problem === "empty") return `No tienes nada copiado. ${how}`;
  // Un código de PoB2 no es un problema: se lee en la web. Esta frase solo sale si esa lectura no se intenta.
  if (problem === "pob") return "Eso es un código de Path of Building: pulsa «Pegar código de PoB2» y lo leo.";
  return `Lo que tienes copiado no es un código de Path of Building. ${how}`;
}
