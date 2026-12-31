/**
 * Qué entradas de la lista de gemas son gemas de verdad.
 *
 * Los archivos del juego (y antes los listados de poe2db) siguen trayendo
 * gemas que el juego retiró y alguna entrada que no es una gema. Sin este
 * filtro la web las ofrecía en el desplegable de habilidades como si existieran.
 */

/**
 * Gemas fundidas en otra en el parche 0.3.0 (historial de versiones de
 * poe2db, 18-11-2026): las tres maldiciones pasaron a «Debilidad elemental» y
 * las tres «Lanzar al…» a «Lanzar al infligir estado alterado elemental».
 */
export const RETIRED_GEM_SLUGS: ReadonlySet<string> = new Set([
  "Conductivity",
  "Flammability",
  "Hypothermia",
  "Cast_on_Freeze",
  "Cast_on_Ignite",
  "Cast_on_Shock",
]);

/**
 * Nombres en español que una gema tuvo en la web y ya no tiene, con el
 * identificador de la gema. Sirven para reconocer lo que un jugador guardó
 * antes del cambio. El 3-12-2026 las gemas pasaron a salir de los archivos del
 * juego, que llama «Retención» a las tres; poe2db traía «Retener II» y «III».
 */
export const FORMER_GEM_NAMES: Readonly<Record<string, string>> = {
  "Retener II": "Pin_II",
  "Retener III": "Pin_III",
  // 1.0.0.3.3 quitó «Asistencia de» del nombre en español.
  "Asistencia de decaimiento": "Decay",
};

/** Plantillas sin rellenar («Compañero: {0}»), contenido interno del juego («[DNT-UNUSED] …») y huecos («Coming Soon»). */
export function isPlaceholderGemName(name: string): boolean {
  return /[{}]/.test(name) || /^\[DNT[^\]]*\]/i.test(name.trim()) || /^(Coming Soon|Próximamente)$/i.test(name.trim());
}

export function isRealGem(gem: { slug: string; name: string }): boolean {
  return !RETIRED_GEM_SLUGS.has(gem.slug) && !isPlaceholderGemName(gem.name);
}
