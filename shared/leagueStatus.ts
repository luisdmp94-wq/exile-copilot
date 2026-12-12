/**
 * Liga guardada que ya no existe.
 *
 * Las ligas de desafío acaban: el personaje guardado sigue diciendo «Runes of
 * Aldur» cuando el juego ya lo ha pasado a Standard. Sin esto la web seguía
 * pidiendo precios a la liga muerta y el desplegable la enseñaba en gris, sin
 * explicar nada.
 *
 * Solo se afirma con la lista en directo de poe.ninja (`leaguesLive`): con la
 * lista de reserva (sin red) una liga que falta no significa que haya acabado.
 */

/** Valores que no son una liga: no hay nada que haya «terminado». */
const NOT_A_LEAGUE = new Set(["", "desconocida", "desconocido", "unknown"]);

export interface LeagueList {
  leagues: string[];
  leaguesLive?: boolean;
}

export function leagueHasEnded(league: string | null | undefined, meta: LeagueList | null | undefined): boolean {
  if (!meta || meta.leaguesLive !== true || meta.leagues.length === 0) return false;
  const name = (league ?? "").trim();
  if (NOT_A_LEAGUE.has(name.toLowerCase())) return false;
  return !meta.leagues.includes(name);
}

/** La liga con la que se piden precios: la guardada, o la primera en curso si aquella acabó. */
export function leagueForPrices(league: string, meta: LeagueList | null | undefined): string {
  return leagueHasEnded(league, meta) ? (meta?.leagues[0] ?? league) : league;
}
