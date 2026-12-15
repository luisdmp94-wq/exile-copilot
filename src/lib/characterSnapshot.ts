import {
  HealthResponseSchema,
  MetaResponseSchema,
  type HealthResponse,
  type MetaResponse,
} from "@shared/api.js";
import { CharacterProfileSchema, type CharacterProfile } from "@shared/domain.js";

export const CHARACTER_ID_STORAGE_KEY = "exile-copilot:characterId";
export const AUTO_RESTORE_SUPPRESSED_KEY = "exile-copilot:characterAutoRestoreSuppressed";
export const CHARACTER_SNAPSHOT_STORAGE_KEY = "exile-copilot:characterSnapshot";
export const META_SNAPSHOT_STORAGE_KEY = "exile-copilot:metaSnapshot";

export type SnapshotStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Lee la copia local del personaje guardado para pintarla en el primer
 * fotograma al recargar, sin enseñar el esqueleto «Restaurando…» ni «Añadir
 * personaje». Solo vale si coincide exactamente con el id activo recordado.
 */
export function hasRememberedCharacterInStorage(
  storage: Pick<Storage, "getItem"> | null | undefined,
): boolean {
  if (!storage) return false;
  try {
    return (
      (storage.getItem(CHARACTER_ID_STORAGE_KEY) ?? "") !== "" &&
      storage.getItem(AUTO_RESTORE_SUPPRESSED_KEY) === null
    );
  } catch {
    return false;
  }
}

export function readCharacterSnapshot(
  storage: Pick<Storage, "getItem"> | null | undefined,
): CharacterProfile | null {
  if (!storage || !hasRememberedCharacterInStorage(storage)) return null;
  try {
    const savedId = storage.getItem(CHARACTER_ID_STORAGE_KEY);
    if (!savedId) return null;
    const raw = storage.getItem(CHARACTER_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = CharacterProfileSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || parsed.data.id !== savedId) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

export function writeCharacterSnapshot(
  storage: Pick<Storage, "setItem"> | null | undefined,
  profile: CharacterProfile,
): void {
  if (!storage) return;
  try {
    storage.setItem(CHARACTER_SNAPSHOT_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Si el XML original de PoB2 llena la cuota local, guardamos la ficha sin
    // el XML pesado; la comprobación silenciosa con el servidor lo repone.
    if (!profile.pobImport?.xml) return;
    try {
      const compact: CharacterProfile = {
        ...profile,
        pobImport: { ...profile.pobImport, xml: undefined },
      };
      storage.setItem(CHARACTER_SNAPSHOT_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Sin espacio o modo privado estricto: la restauración por red sigue igual.
    }
  }
}

export function clearCharacterSnapshot(
  storage: Pick<Storage, "removeItem"> | null | undefined,
): void {
  if (!storage) return;
  try {
    storage.removeItem(CHARACTER_SNAPSHOT_STORAGE_KEY);
  } catch {
    // Nada que limpiar si el navegador bloquea el almacenamiento.
  }
}

export interface MetaSnapshot {
  health: HealthResponse;
  meta: MetaResponse;
}

/**
 * Copia de sesión de /api/health y /api/meta para que la versión de la cabecera
 * (PoE2 1.0) no desaparezca durante medio segundo en cada recarga.
 */
export function readMetaSnapshot(
  storage: Pick<Storage, "getItem"> | null | undefined,
): MetaSnapshot | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(META_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { health?: unknown; meta?: unknown } | null;
    if (!parsed || typeof parsed !== "object") return null;
    const health = HealthResponseSchema.safeParse(parsed.health);
    const meta = MetaResponseSchema.safeParse(parsed.meta);
    if (!health.success || !meta.success) return null;
    return { health: health.data, meta: meta.data };
  } catch {
    return null;
  }
}

export function writeMetaSnapshot(
  storage: Pick<Storage, "setItem"> | null | undefined,
  snapshot: MetaSnapshot,
): void {
  if (!storage) return;
  try {
    storage.setItem(META_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // En modo privado sin almacenamiento se consulta normalmente al servidor.
  }
}

export function clearMetaSnapshot(
  storage: Pick<Storage, "removeItem"> | null | undefined,
): void {
  if (!storage) return;
  try {
    storage.removeItem(META_SNAPSHOT_STORAGE_KEY);
  } catch {
    // Nada que limpiar si el navegador bloquea el almacenamiento.
  }
}
