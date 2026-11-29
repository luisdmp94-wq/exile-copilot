import { CharacterProfileSchema, type CharacterProfile } from "./domain.js";

/**
 * Quien pregunta al Mentor sin tener personaje (la portada, plan de
 * lanzamiento del 29-11-2026). El servidor pide un personaje en cada
 * pregunta; este no afirma nada: clase desconocida, sin equipo ni
 * habilidades. Va siempre con `gameOnly`, así que solo se contestan dudas del
 * juego y nunca se elige una mejora para un personaje que no existe.
 *
 * No se guarda: ni en la base de datos ni en el hilo del Mentor.
 */
export const VISITOR_PROFILE_ID = "visitante-sin-personaje";

export function visitorProfile(patch: string, league: string): CharacterProfile {
  return CharacterProfileSchema.parse({
    id: VISITOR_PROFILE_ID,
    name: "",
    characterClass: "Desconocida",
    league,
    patch,
    importedAt: new Date(0).toISOString(),
  });
}

export const isVisitorProfile = (profile: CharacterProfile | null): boolean => profile?.id === VISITOR_PROFILE_ID;
