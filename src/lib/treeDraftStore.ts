/**
 * Lo que el jugador va marcando en «Editar mi árbol» y aún no ha guardado.
 *
 * Vivía solo en la memoria de la página: cualquier recarga lo tiraba y volvía
 * el árbol guardado («se pone el antiguo»). Y la página se recarga sin que el
 * jugador lo pida: al publicarse una versión nueva (`reloadForNewVersion`) y
 * cuando el navegador descarga una pestaña que lleva rato en segundo plano,
 * que es justo lo que pasa mientras se juega.
 *
 * Se guarda en `sessionStorage`: dura lo que la pestaña, recargas incluidas, y
 * no aparece días después en otra. Va atado al árbol guardado del que partió
 * (`base`): si ese árbol cambia por otro lado, el borrador ya no vale.
 */
export type DraftAttribute = "str" | "dex" | "int";

export interface StoredTreeDraft {
  /** Los nodos guardados cuando se empezó a editar, tal cual y en su orden. */
  base: string[];
  keep: string[];
  origin: string;
  allocated: string[];
  choices: Record<string, DraftAttribute>;
}

/** Lo poco de `Storage` que hace falta (los tests pasan uno de mentira). */
export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const keyFor = (characterId: string) => `exile-copilot:arbol-borrador:${characterId}`;

function browserStorage(): DraftStorage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    // Navegación privada estricta o almacenamiento bloqueado: se edita como antes.
    return null;
  }
}

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === "string");

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((entry, index) => entry === b[index]);

export function writeTreeDraft(characterId: string, draft: StoredTreeDraft, storage: DraftStorage | null = browserStorage()): void {
  try {
    storage?.setItem(keyFor(characterId), JSON.stringify(draft));
  } catch {
    // Sin sitio o bloqueado: el borrador sigue en la página, como siempre.
  }
}

export function clearTreeDraft(characterId: string, storage: DraftStorage | null = browserStorage()): void {
  try {
    storage?.removeItem(keyFor(characterId));
  } catch {
    // Nada que limpiar.
  }
}

/**
 * El borrador de ese personaje, solo si partió del árbol que hay guardado
 * ahora. Uno que no se entiende o que es de otro árbol se borra.
 */
export function readTreeDraft(
  characterId: string,
  savedRefs: readonly string[],
  storage: DraftStorage | null = browserStorage(),
): StoredTreeDraft | null {
  if (!storage) return null;
  let raw: string | null;
  try {
    raw = storage.getItem(keyFor(characterId));
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredTreeDraft> | null;
    if (
      parsed &&
      isStringList(parsed.base) &&
      isStringList(parsed.keep) &&
      isStringList(parsed.allocated) &&
      typeof parsed.origin === "string" &&
      parsed.choices !== null &&
      typeof parsed.choices === "object" &&
      Object.values(parsed.choices).every((value) => value === "str" || value === "dex" || value === "int") &&
      sameList(parsed.base, savedRefs)
    ) {
      return { base: parsed.base, keep: parsed.keep, origin: parsed.origin, allocated: parsed.allocated, choices: parsed.choices };
    }
  } catch {
    // Texto roto: se tira abajo.
  }
  clearTreeDraft(characterId, storage);
  return null;
}
