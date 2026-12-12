import { isEquippedItem, readCharacterLevel, type CharacterProfile } from "./domain.js";

/** Hasta este nivel el personaje es «de cero»: recién creado, cae en su árbol. Es más o menos el acto 1. */
export const NEWCOMER_MAX_LEVEL = 12;

/**
 * Recién creado: sin equipo puesto y de nivel bajo. La web le enseña su guía
 * arriba y no le pide resistencias; el Mentor le contesta como a quien empieza.
 */
export function isNewcomerProfile(profile: Pick<CharacterProfile, "items" | "level" | "levelSource"> | null): boolean {
  if (profile === null) return false;
  if (profile.items.some(isEquippedItem)) return false;
  const level = readCharacterLevel(profile);
  return level.known && level.level <= NEWCOMER_MAX_LEVEL;
}
