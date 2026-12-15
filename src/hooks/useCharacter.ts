import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  PLACEHOLDER_CHARACTER_LEVEL,
  isEquippedItem,
  type CharacterProfile,
  type Item,
} from "@shared/domain.js";
import { assessCharacterReadiness } from "@shared/characterReadiness.js";
import {
  diagnoseCraftingItem,
  hasContradictoryAffixStructure,
} from "@shared/craftingDiagnosis.js";
import type { BuildTargetPlan } from "@shared/gggBuildPlanner.js";
import type { PlanResolution } from "@shared/passiveRegistry.js";
import { treeVersionAfterEdit } from "@shared/passiveTree.js";
import { findPobGem } from "@shared/pobBuild.js";
import type { SavedCharacterSummary } from "@shared/api.js";
import type { QuickCharacterInput } from "@/components/QuickCharacterDialog";
import { ApiRequestError, api, getErrorMessage } from "@/lib/api";
import { loadPobData } from "@/pob/pobData";
import {
  planImportedItemPlacement,
  replaceImportedItem,
  type SecondWeaponSetSlot,
} from "@/lib/importedItemPlacement";
import { isCraftingExampleProfile } from "@/lib/craftingSimulation";
import {
  AUTO_RESTORE_SUPPRESSED_KEY,
  CHARACTER_ID_STORAGE_KEY,
  clearCharacterSnapshot,
  readCharacterSnapshot,
  writeCharacterSnapshot,
} from "@/lib/characterSnapshot";
import { pageLang, texts } from "@/i18n/lang";
import { importWarningText } from "@shared/importWarningText.js";

/** Avisos del personaje. Se leen al momento, en el idioma que muestra la página. */
const TEXT = texts(
  {
    recovered: (name: string) => `Personaje recuperado: ${name}`,
    recoveredDetail: "El servidor conservaba tu personaje aunque faltara su referencia local.",
    listError: "No se pudieron cargar los personajes anteriores",
    demoLoaded: (name: string) => `Ejemplo cargado: ${name}`,
    demoError: "No se pudo cargar el ejemplo",
    saved: (name: string) => `Personaje guardado: ${name}`,
    saveError: "No se pudo guardar el personaje",
    noteError: "No se pudo apuntar en tu personaje",
    planImported: "Archivo de plan importado como build objetivo — no es tu personaje actual",
    readNotSaved: "Se leyó el personaje, pero no se pudo guardar",
    stillInImporter: " El contenido sigue en el importador para que puedas reintentarlo.",
    importedSaved: (name: string) => `Personaje importado y guardado: ${name}`,
    otherVersion: "Personaje guardado, pero pertenece a otra versión",
    plannerFile: "Ese archivo .build es un plan, no una captura completa",
    draftSaved: (count: number) => `Borrador guardado: faltan ${count} dato(s)`,
    keepWhatItHas: (pending: string) =>
      `Conservamos lo que sí contiene. Completa ${pending} antes de pedir recomendaciones.`,
    unreadable: "No se pudo interpretar el contenido del archivo",
    importError: "No se pudo importar la build",
    itemNotSaved: "Se leyó el objeto, pero no se pudo guardar",
    textInImporter: " El texto sigue en el importador para que puedas reintentarlo.",
    itemWarnings: (name: string) => `Objeto analizado con avisos: ${name}`,
    itemAddedSaved: (name: string) => `Objeto añadido y guardado: ${name}`,
    itemAdded: (name: string) => `Objeto añadido: ${name}`,
    itemLooking: (name: string) => `Pieza lista: ${name}. No la he puesto en tu equipo.`,
    itemError: "No se pudo analizar el objeto",
    replacedGone: "La pieza que querías sustituir ya no está en el personaje",
    replacedSaved: (name: string) => `Pieza sustituida y guardada: ${name}`,
    extraSaved: (name: string) => `Guardada sin ponértela: ${name}. No cuenta para los consejos.`,
    secondSetSaved: (name: string) => `Guardada en el juego de armas 2: ${name}`,
    setsSwapped: "Juegos de armas cambiados: los consejos miran ahora el otro.",
    pieceError: "No se pudo guardar la pieza; el importador sigue abierto",
    replaced: (name: string) => `Pieza sustituida: ${name}`,
    fixesSaved: "Correcciones guardadas",
    fixesError: "No se pudieron guardar las correcciones",
    originalGone: "El objeto original ya no está en el personaje",
    itemUpdated: (name: string) => `Objeto actualizado: ${name}`,
    itemRemoved: (name: string) => `Pieza quitada del equipo: ${name}`,
    updateError: "No se pudo actualizar el personaje; la sesión sigue abierta",
    setAside: "Personaje apartado. Puedes recuperarlo desde la bienvenida.",
    draftDiscarded: "Borrador descartado. Puedes empezar de nuevo.",
    restoreError: "No se pudo recuperar el personaje",
  },
  {
    recovered: (name: string) => `Character recovered: ${name}`,
    recoveredDetail: "The server still had your character even though this browser had lost track of it.",
    listError: "Couldn't load your previous characters",
    demoLoaded: (name: string) => `Example loaded: ${name}`,
    demoError: "Couldn't load the example",
    saved: (name: string) => `Character saved: ${name}`,
    saveError: "Couldn't save the character",
    noteError: "Couldn't write that on your character",
    planImported: "Plan file imported as your target build — it isn't your current character",
    readNotSaved: "The character was read, but couldn't be saved",
    stillInImporter: " The content is still in the importer so you can try again.",
    importedSaved: (name: string) => `Character imported and saved: ${name}`,
    otherVersion: "Character saved, but it belongs to another version",
    plannerFile: "That .build file is a plan, not a full snapshot",
    draftSaved: (count: number) => `Draft saved: ${count} ${count === 1 ? "detail" : "details"} missing`,
    keepWhatItHas: (pending: string) =>
      `We kept what it does contain. Fill in ${pending} before asking for recommendations.`,
    unreadable: "Couldn't read the file's content",
    importError: "Couldn't import the build",
    itemNotSaved: "The item was read, but couldn't be saved",
    textInImporter: " The text is still in the importer so you can try again.",
    itemWarnings: (name: string) => `Item read with warnings: ${name}`,
    itemAddedSaved: (name: string) => `Item added and saved: ${name}`,
    itemAdded: (name: string) => `Item added: ${name}`,
    itemLooking: (name: string) => `Item ready: ${name}. I haven't added it to your gear.`,
    itemError: "Couldn't read the item",
    replacedGone: "The item you wanted to replace is no longer on your character",
    replacedSaved: (name: string) => `Item replaced and saved: ${name}`,
    extraSaved: (name: string) => `Saved without equipping it: ${name}. It doesn't count towards the advice.`,
    secondSetSaved: (name: string) => `Saved as weapon set 2: ${name}`,
    setsSwapped: "Weapon sets swapped: the advice now looks at the other one.",
    pieceError: "Couldn't save the item; the importer is still open",
    replaced: (name: string) => `Item replaced: ${name}`,
    fixesSaved: "Fixes saved",
    fixesError: "Couldn't save the fixes",
    originalGone: "The original item is no longer on your character",
    itemUpdated: (name: string) => `Item updated: ${name}`,
    itemRemoved: (name: string) => `Item removed from your gear: ${name}`,
    updateError: "Couldn't update your character; the session is still open",
    setAside: "Character put aside. You can bring it back from the welcome screen.",
    draftDiscarded: "Draft discarded. You can start again.",
    restoreError: "Couldn't recover the character",
  },
);
const tx = () => TEXT[pageLang()];
/** Un aviso de importación, en el idioma que muestra la página. */
const shown = (warning: string | undefined) =>
  warning === undefined ? undefined : importWarningText(warning, pageLang());

export type CharacterOrigin = "empty" | "demo" | "imported" | "manual";
export type CharacterBusy = "demo" | "build" | "item" | "save" | "restore" | null;
export type CharacterImportOutcome =
  | "profile-ready"
  | "profile-incomplete"
  | "plan"
  | null;

export interface PendingItemImport {
  item: Item;
  candidates: Item[];
  /** Hueco libre del juego de armas 2 donde cabe; `null` si no se puede ofrecer. */
  secondSetSlot: SecondWeaponSetSlot | null;
  warnings: string[];
  /** El importador de Crafting se cierra al terminar: debe guardar en el mismo gesto. */
  persistImmediately: boolean;
}

interface ItemImportOptions {
  persistImmediately?: boolean;
  /**
   * `false` = el jugador solo la está mirando (la pega para analizarla): se
   * guarda para trabajar con ella, pero no ocupa un hueco de su equipo.
   */
  equipped?: boolean;
  /** El jugador pulsó un hueco del juego de armas 2: un arma va ahí sin preguntar. */
  preferSecondSet?: boolean;
}

/**
 * Qué hacer con una pieza cuyo hueco ya está ocupado: sustituir a otra,
 * mandarla al hueco libre del juego de armas 2 («second-set») o guardarla sin
 * ponérsela («extra»: ni ocupa hueco ni cuenta para los consejos).
 */
export type PendingItemDecision =
  | { mode: "replace"; targetItemId: string }
  | { mode: "second-set" }
  | { mode: "extra" };

const sameItemText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const STORAGE_KEY = CHARACTER_ID_STORAGE_KEY;

/** ¿Este navegador recuerda un personaje? Se sabe al instante, sin esperar al servidor. */
export function hasRememberedCharacter(): boolean {
  try {
    return (window.localStorage.getItem(STORAGE_KEY) ?? "") !== "";
  } catch {
    return false;
  }
}
const PREVIOUS_STORAGE_KEY = "exile-copilot:previousCharacter";
/** Al volver a la pestaña se relee el personaje, como mucho una vez cada tanto. */
const REFRESH_ON_RETURN_GAP_MS = 5_000;

interface PreviousCharacter {
  id: string;
  name: string;
}

function readPreviousCharacter(): PreviousCharacter | null {
  const raw = localStorage.getItem(PREVIOUS_STORAGE_KEY);
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    if (
      typeof value === "object" &&
      value !== null &&
      typeof (value as PreviousCharacter).id === "string" &&
      typeof (value as PreviousCharacter).name === "string"
    ) {
      return value as PreviousCharacter;
    }
  } catch {
    // Un valor local corrupto no puede impedir abrir la aplicación.
  }
  localStorage.removeItem(PREVIOUS_STORAGE_KEY);
  return null;
}

export interface CharacterState {
  profile: CharacterProfile | null;
  warnings: string[];
  origin: CharacterOrigin;
  busy: CharacterBusy;
  /** true mientras se intenta restaurar el personaje guardado tras recargar */
  restoring: boolean;
  /** Error recuperable al consultar un expediente que podría seguir guardado. */
  restorationError: string | null;
  /** true cuando hay correcciones locales sin guardar en el servidor */
  dirty: boolean;
  /** true solo después de que este perfil exista realmente en el servidor. */
  persisted: boolean;
  previousCharacter: PreviousCharacter | null;
  savedCharacters: SavedCharacterSummary[];
  savedCharactersTotal: number;
  loadingSavedCharacters: boolean;
  pendingItemImport: PendingItemImport | null;
  loadDemo: () => Promise<void>;
  startManual: (defaults: { league: string; patch: string }) => void;
  /** Alta corta: crea y guarda un personaje con lo mínimo. Devuelve null si falla. */
  createQuick: (
    input: QuickCharacterInput,
    defaults: { league: string; patch: string },
  ) => Promise<CharacterProfile | null>;
  /** Apunta en el personaje cargado que esa habilidad ya lleva esa asistencia, y guarda. */
  rememberSupport: (skillName: string, supportName: string) => Promise<boolean>;
  /**
   * Pone esas habilidades las primeras del personaje cargado (la primera es la
   * principal) y guarda. Las que ya tenía no se pierden: se quedan detrás.
   */
  putSkillsFirst: (names: string[]) => Promise<boolean>;
  /** Guarda el árbol marcado a mano (claves del árbol) y los atributos elegidos. */
  savePassives: (
    refs: string[],
    attributeChoices: Record<string, "str" | "dex" | "int">,
    treeVersion: string | null,
  ) => Promise<boolean>;
  /** Completa el personaje cargado con los datos del alta corta y lo guarda. */
  completeQuick: (input: QuickCharacterInput) => Promise<CharacterProfile | null>;
  importBuild: (
    content: string,
    patch: string,
    intent?: "character" | "target",
  ) => Promise<CharacterImportOutcome>;
  importItemText: (
    text: string,
    patch: string,
    options?: ItemImportOptions,
  ) => Promise<Item | null>;
  resolvePendingItemImport: (decision: PendingItemDecision) => Promise<Item | null>;
  cancelPendingItemImport: () => void;
  updateProfile: (patch: Partial<CharacterProfile>) => void;
  mutateProfile: (updater: (profile: CharacterProfile) => CharacterProfile) => void;
  /** Sustituye el snapshot de un objeto y persiste el expediente en una sola operación. */
  replaceItemAndSave: (originalItemId: string, resultItem: Item) => Promise<boolean>;
  /** Quita una pieza del equipo y lo deja guardado. */
  removeItemAndSave: (itemId: string) => Promise<boolean>;
  /** Cambia el juego de armas 1 por el 2 (como la tecla X del juego) y lo guarda. */
  swapWeaponSetsAndSave: () => Promise<boolean>;
  /** `quiet`: el guardado automático del editor, sin avisos (si falla, queda el botón). */
  saveCorrections: (options?: { quiet?: boolean }) => Promise<CharacterProfile | null>;
  /** Limpia el perfil actual y el id guardado en localStorage */
  reset: () => void;
  /** Recupera el último expediente apartado en este mismo navegador. */
  restorePrevious: () => Promise<boolean>;
  /** Abre uno de los expedientes que pertenecen a esta sesión anónima. */
  restoreCharacter: (characterId: string) => Promise<boolean>;
  /** Carga la siguiente página de resúmenes privados. */
  loadMoreSavedCharacters: () => Promise<void>;
  /** Reintenta la recuperación sin descartar ninguna referencia local. */
  retryRestore: () => void;
}

export interface UseCharacterOptions {
  /**
   * Se invoca únicamente cuando el usuario importó el `.build` desde la entrada
   * de objetivo. El alta de personaje recibe en cambio un perfil parcial.
   */
  onPlanImported?: (
    plan: BuildTargetPlan,
    warnings: string[],
    resolution: PlanResolution | null,
  ) => void;
}

function standaloneItemProfile(item: Item, patch: string): CharacterProfile {
  const now = new Date().toISOString();
  return {
    id: `standalone-item-${Date.now()}`,
    name: "Expediente provisional",
    characterClass: "Desconocida",
    ascendancy: null,
    ascendancyId: null,
    level: PLACEHOLDER_CHARACTER_LEVEL,
    levelSource: "placeholder",
    archetype: null,
    league: "Desconocida",
    patch,
    items: [item],
    skills: [],
    passives: { allocated: [] },
    attributes: { str: null, dex: null, int: null },
    resistances: { fire: null, cold: null, lightning: null, chaos: null },
    sources: [],
    importedAt: now,
  };
}

function normalizeStandaloneItemProfile(profile: CharacterProfile): CharacterProfile {
  if (profile.id.startsWith("standalone-item-") && profile.name === "Objeto suelto") {
    return { ...profile, name: "Expediente provisional" };
  }
  return profile;
}

/** Estado del perfil del personaje + acciones de importación, guardado y restauración. */
export function useCharacter(options?: UseCharacterOptions): CharacterState {
  const [initialCached] = useState<CharacterProfile | null>(() => {
    if (typeof window === "undefined") return null;
    const snap = readCharacterSnapshot(window.localStorage);
    return snap ? normalizeStandaloneItemProfile(snap) : null;
  });
  const [profile, setProfile] = useState<CharacterProfile | null>(initialCached);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [origin, setOrigin] = useState<CharacterOrigin>(() =>
    initialCached === null
      ? "empty"
      : isCraftingExampleProfile(initialCached)
        ? "demo"
        : "imported",
  );
  const [busy, setBusy] = useState<CharacterBusy>(null);
  // Si ya tenemos la copia local del personaje guardado, se pinta desde el
  // primer fotograma y el servidor se comprueba detrás en silencio, sin
  // desmontar la vista ni enseñar «Restaurando tu último personaje…».
  const [restoring, setRestoring] = useState(() => initialCached === null);
  const [restorationError, setRestorationError] = useState<string | null>(null);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [persisted, setPersisted] = useState(
    () => initialCached !== null || localStorage.getItem(STORAGE_KEY) !== null,
  );
  const [previousCharacter, setPreviousCharacter] = useState<PreviousCharacter | null>(
    readPreviousCharacter,
  );
  const [savedCharacters, setSavedCharacters] = useState<SavedCharacterSummary[]>([]);
  const [savedCharactersTotal, setSavedCharactersTotal] = useState(0);
  const [loadingSavedCharacters, setLoadingSavedCharacters] = useState(true);
  const [pendingItemImport, setPendingItemImport] = useState<PendingItemImport | null>(null);
  const legacyRepairAttempts = useRef(new Set<string>());

  // Restaura el último personaje guardado tras recargar la página. Si se perdió
  // solo el id de localStorage, la cookie anónima permite redescubrir el perfil
  // más reciente. «Empezar de nuevo» deja una marca local para que esa ayuda no
  // deshaga una decisión intencionada del jugador.
  // Idempotente bajo StrictMode (doble montaje): la limpieza cancela la primera
  // petición y la segunda completa el ciclo; nunca hay setState tras abortar.
  useEffect(() => {
    let cancelled = false;

    const applyProfile = (restoredProfile: CharacterProfile, discovered: boolean): void => {
      if (cancelled) return;
      // Si mientras llegaba la comprobación inicial el jugador ya empezó a
      // editar o cargó otro personaje en esta pestaña, prevalece lo suyo.
      const current = latest.current;
      if (
        restoreAttempt === 0 &&
        (current.dirty ||
          current.busy !== null ||
          (current.profile !== null && current.profile.id !== restoredProfile.id && !discovered))
      ) {
        return;
      }
      const restored = normalizeStandaloneItemProfile(restoredProfile);
      localStorage.setItem(STORAGE_KEY, restored.id);
      localStorage.removeItem(AUTO_RESTORE_SUPPRESSED_KEY);
      writeCharacterSnapshot(localStorage, restored);
      setProfile((prev) =>
        prev !== null && JSON.stringify(prev) === JSON.stringify(restored) ? prev : restored,
      );
      setOrigin(isCraftingExampleProfile(restored) ? "demo" : "imported");
      setDirty(false);
      setPersisted(true);
      if (discovered) {
        toast.success(tx().recovered(restored.name), {
          description: tx().recoveredDetail,
        });
      }
    };

    const restore = async (): Promise<void> => {
      const savedId = localStorage.getItem(STORAGE_KEY);
      let hadNotFound = false;
      if (savedId) {
        try {
          const res = await api.getCharacter(savedId);
          applyProfile(res.profile, false);
          return;
        } catch (err) {
          if (cancelled) return;
          if (!(err instanceof ApiRequestError) || err.status !== 404) {
            // Una caída temporal no prueba que el perfil haya desaparecido.
            // Conservamos el id para poder reintentarlo en la próxima carga.
            setRestorationError(
              `${getErrorMessage(err)} Tu referencia local se ha conservado para reintentarlo.`,
            );
            return;
          }
          hadNotFound = true;
          localStorage.removeItem(STORAGE_KEY);
          clearCharacterSnapshot(localStorage);
          setPersisted(false);
        }
      }

      if (localStorage.getItem(AUTO_RESTORE_SUPPRESSED_KEY) !== null) {
        if (hadNotFound && !cancelled) {
          setProfile(null);
          setOrigin("empty");
        }
        return;
      }

      try {
        const res = await api.recentCharacter();
        if (res.profile) {
          applyProfile(res.profile, true);
          return;
        }
      } catch {
        // Este navegador no tenía ningún personaje apuntado: un visitante
        // nuevo ve la portada normal, no un «no pudimos abrir tu expediente»
        // de algo que nunca tuvo. El aviso de conexión ya sale arriba.
      }
      if (hadNotFound && !cancelled) {
        setProfile(null);
        setOrigin("empty");
      }
    };

    void restore().finally(() => {
      if (!cancelled) setRestoring(false);
    });
    return () => {
      cancelled = true;
    };
  }, [restoreAttempt]);

  // El selector usa únicamente resúmenes paginados. Se carga aparte de la
  // restauración para que un fallo del índice no impida abrir el id conocido.
  useEffect(() => {
    let cancelled = false;
    void api
      .savedCharacters()
      .then((res) => {
        if (cancelled) return;
        setSavedCharacters(res.characters);
        setSavedCharactersTotal(res.total);
      })
      .catch(() => {
        // La restauración autoritativa conserva su propio error y reintento.
        // Un índice auxiliar caído no debe bloquear un expediente conocido.
      })
      .finally(() => {
        if (!cancelled) setLoadingSavedCharacters(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshSavedCharacters = useCallback(async (): Promise<void> => {
    setLoadingSavedCharacters(true);
    try {
      const res = await api.savedCharacters();
      setSavedCharacters(res.characters);
      setSavedCharactersTotal(res.total);
    } finally {
      setLoadingSavedCharacters(false);
    }
  }, []);

  const loadMoreSavedCharacters = useCallback(async (): Promise<void> => {
    if (loadingSavedCharacters || savedCharacters.length >= savedCharactersTotal) return;
    setLoadingSavedCharacters(true);
    try {
      const res = await api.savedCharacters(savedCharacters.length);
      setSavedCharacters((current) => {
        const known = new Set(current.map((entry) => entry.id));
        return [...current, ...res.characters.filter((entry) => !known.has(entry.id))];
      });
      setSavedCharactersTotal(res.total);
    } catch (err) {
      toast.error(tx().listError, {
        description: getErrorMessage(err),
      });
    } finally {
      setLoadingSavedCharacters(false);
    }
  }, [loadingSavedCharacters, savedCharacters.length, savedCharactersTotal]);

  // Al volver a esta pestaña se relee el personaje guardado. Cada guardado manda
  // el personaje entero: una pestaña que se quedó abierta con una copia vieja
  // (o el móvil) pisaba, al guardar cualquier cosa, lo hecho en otra más tarde;
  // así volvía, por ejemplo, el árbol de pasivas antiguo. Con cambios sin
  // guardar o una operación en marcha no se toca nada.
  const latest = useRef({ profile, persisted, dirty, busy });
  useEffect(() => {
    latest.current = { profile, persisted, dirty, busy };
  }, [profile, persisted, dirty, busy]);

  // Con cambios sin guardar, recargar o cerrar la pestaña pregunta antes
  // (2-12-2026: Luis pegó su código de PoB2, no pulsó «Guardar correcciones»,
  // dio a F5 y volvió el personaje viejo). El texto lo pone el navegador.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    let cancelled = false;
    let lastCheck = 0;
    const refresh = (): void => {
      if (document.visibilityState !== "visible") return;
      const asked = latest.current;
      if (!asked.profile || !asked.persisted || asked.dirty || asked.busy !== null) return;
      const now = Date.now();
      if (now - lastCheck < REFRESH_ON_RETURN_GAP_MS) return;
      lastCheck = now;
      const askedProfile = asked.profile;
      void api
        .getCharacter(askedProfile.id)
        .then((res) => {
          if (cancelled) return;
          const current = latest.current;
          // Si entretanto esta pestaña guardó, cambió de personaje o empezó a editar, manda ella.
          if (current.profile !== askedProfile || current.dirty || current.busy !== null) return;
          const fresh = normalizeStandaloneItemProfile(res.profile);
          writeCharacterSnapshot(localStorage, fresh);
          if (JSON.stringify(fresh) === JSON.stringify(askedProfile)) return;
          setProfile(fresh);
        })
        .catch(() => {
          // Sin conexión o borrado en otra parte: la pestaña sigue como estaba.
        });
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const retryRestore = useCallback(() => {
    setRestorationError(null);
    setRestoring(true);
    setRestoreAttempt((attempt) => attempt + 1);
  }, []);

  /**
   * HMR puede conservar en memoria un objeto interpretado por una versión
   * antigua aunque el servidor ya esté corregido. Reprocesamos solo snapshots
   * imposibles que aún conservan su tooltip; una copia parcial sigue bloqueada.
   */
  useEffect(() => {
    if (!profile) return;
    const candidate = profile.items.find(
      (item) => item.rawText?.trim() && hasContradictoryAffixStructure(item),
    );
    if (!candidate?.rawText) return;

    const attemptKey = `${candidate.id}:${candidate.rawText}`;
    if (legacyRepairAttempts.current.has(attemptKey)) return;
    legacyRepairAttempts.current.add(attemptKey);

    void api
      .importItemText({ text: candidate.rawText, patch: profile.patch })
      .then((result) => {
        if (
          hasContradictoryAffixStructure(result.item) ||
          diagnoseCraftingItem(result.item).state !== "complete"
        ) {
          return;
        }
        setProfile((current) => {
          if (!current) return current;
          const original = current.items.find((item) => item.id === candidate.id);
          if (!original || original.rawText !== candidate.rawText) return current;
          const repaired: Item = {
            ...result.item,
            id: original.id,
            slot: original.slot === "other" ? result.item.slot : original.slot,
            sources: original.sources.length > 0 ? original.sources : result.item.sources,
          };
          return {
            ...current,
            items: current.items.map((item) =>
              item.id === original.id ? repaired : item,
            ),
          };
        });
        setDirty(true);
      })
      .catch(() => {
        // La reparación es oportunista. La pantalla conserva el bloqueo seguro
        // y el flujo manual si el servidor no está disponible.
      });
  }, [profile]);

  // El id SOLO se guarda tras un POST /api/character exitoso (perfil
  // realmente persistido en el servidor). La demo sigue siendo un borrador;
  // el alta importada ejecuta ese POST como parte de la misma operación.
  const persistId = useCallback((id: string, snapshot?: CharacterProfile) => {
    localStorage.setItem(STORAGE_KEY, id);
    localStorage.removeItem(AUTO_RESTORE_SUPPRESSED_KEY);
    if (snapshot) writeCharacterSnapshot(localStorage, snapshot);
  }, []);

  useEffect(() => {
    if (!persisted || !profile || dirty) return;
    if (localStorage.getItem(STORAGE_KEY) !== profile.id) return;
    writeCharacterSnapshot(localStorage, profile);
  }, [persisted, profile, dirty]);

  /** Conserva el expediente sustituido solo después de guardar el nuevo. */
  const rememberCurrentCharacter = useCallback(() => {
    if (!profile || !persisted) return;
    const previous = { id: profile.id, name: profile.name };
    localStorage.setItem(PREVIOUS_STORAGE_KEY, JSON.stringify(previous));
    setPreviousCharacter(previous);
  }, [persisted, profile]);

  const loadDemo = useCallback(async () => {
    setBusy("demo");
    try {
      const res = await api.demoCharacter(pageLang());
      setProfile(res.profile);
      setWarnings([]);
      setOrigin("demo");
      // Está cargado en memoria, pero todavía no existe en SQLite. Debe poder
      // guardarse aunque el jugador no cambie ningún campo manualmente.
      setDirty(true);
      setPersisted(false);
      toast.success(tx().demoLoaded(res.profile.name));
    } catch (err) {
      toast.error(tx().demoError, { description: getErrorMessage(err) });
    } finally {
      setBusy(null);
    }
  }, []);

  const startManual = useCallback((defaults: { league: string; patch: string }) => {
    const now = new Date().toISOString();
    setProfile({
      id: `manual-${Date.now()}`,
      name: "Nuevo personaje",
      characterClass: "Desconocida",
      ascendancy: null,
      ascendancyId: null,
      // Mínimo técnico, NO un personaje de nivel 1: el jugador todavía no ha
      // declarado su nivel. La procedencia impide que Crafting lo compare.
      level: PLACEHOLDER_CHARACTER_LEVEL,
      levelSource: "placeholder",
      archetype: null,
      league: defaults.league || "Desconocida",
      patch: defaults.patch || "Desconocido",
      items: [],
      skills: [],
      passives: { allocated: [] },
      attributes: { str: null, dex: null, int: null },
      resistances: { fire: null, cold: null, lightning: null, chaos: null },
      sources: [],
      importedAt: now,
    });
    setWarnings([]);
    setOrigin("manual");
    setDirty(true);
    setPersisted(false);
  }, []);

  const createQuick = useCallback(
    async (input: QuickCharacterInput, defaults: { league: string; patch: string }) => {
      const stamp = Date.now();
      const draft: CharacterProfile = {
        id: `manual-${stamp}`,
        name: input.name,
        characterClass: input.characterClass,
        ascendancy: null,
        ascendancyId: null,
        // Sin nivel declarado se guarda el mínimo técnico, marcado como tal.
        level: input.level ?? PLACEHOLDER_CHARACTER_LEVEL,
        levelSource: input.level === null ? "placeholder" : "observed",
        archetype: input.archetype || null,
        league: defaults.league || "Desconocida",
        patch: defaults.patch || "Desconocido",
        items: [],
        skills: input.skills.map((name, index) => ({
          id: `skill-${stamp}-${index}`,
          label: "",
          mainSkill: name,
          mainSkillGemId: null,
          supports: [],
        })),
        passives: { allocated: [] },
        attributes: { str: null, dex: null, int: null },
        resistances: { fire: null, cold: null, lightning: null, chaos: null },
        sources: [],
        importedAt: new Date(stamp).toISOString(),
      };
      setBusy("save");
      try {
        const res = await api.saveCharacter(draft);
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setWarnings([]);
        setOrigin("manual");
        setDirty(false);
        setPersisted(true);
        void refreshSavedCharacters().catch(() => {
          // El guardado es autoritativo aunque el resumen no se refresque ahora.
        });
        toast.success(tx().saved(res.profile.name));
        return res.profile;
      } catch (err) {
        toast.error(tx().saveError, { description: getErrorMessage(err) });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [persistId, refreshSavedCharacters],
  );

  const completeQuick = useCallback(
    async (input: QuickCharacterInput) => {
      if (!profile) return null;
      const stamp = Date.now();
      const wanted = input.skills.map((name) => name.trim()).filter(Boolean);
      const key = (name: string) => name.trim().toLocaleLowerCase("es");
      // Las habilidades que ya estaban conservan sus asistencias; las que el
      // jugador quitó se van y las nuevas entran sin asistencias.
      const existing = new Map(profile.skills.map((setup) => [key(setup.mainSkill), setup]));
      const merged: CharacterProfile = {
        ...profile,
        name: input.name,
        characterClass: input.characterClass,
        level: input.level ?? profile.level,
        levelSource: input.level === null ? profile.levelSource : "observed",
        archetype: input.archetype || profile.archetype,
        skills: wanted.map(
          (name, index) =>
            existing.get(key(name)) ?? {
              id: `skill-${stamp}-${index}`,
              label: "",
              mainSkill: name,
              mainSkillGemId: null,
              supports: [],
            },
        ),
      };
      setBusy("save");
      try {
        const res = await api.saveCharacter(merged);
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setDirty(false);
        setPersisted(true);
        void refreshSavedCharacters().catch(() => {
          // El guardado es autoritativo aunque el resumen no se refresque ahora.
        });
        toast.success(tx().saved(res.profile.name));
        return res.profile;
      } catch (err) {
        toast.error(tx().saveError, { description: getErrorMessage(err) });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [profile, persistId, refreshSavedCharacters],
  );

  const rememberSupport = useCallback(
    async (skillName: string, supportName: string) => {
      if (!profile) return false;
      const key = (value: string) => value.trim().toLocaleLowerCase("es");
      const support = { name: supportName.trim(), gemId: null };
      const found = profile.skills.find((setup) => key(setup.mainSkill) === key(skillName));
      if (found?.supports.some((item) => key(item.name) === key(supportName))) return true;
      const skills = found
        ? profile.skills.map((setup) => (setup === found ? { ...setup, supports: [...setup.supports, support] } : setup))
        : [
            ...profile.skills,
            { id: `skill-${Date.now()}`, label: "", mainSkill: skillName.trim(), mainSkillGemId: null, supports: [support] },
          ];
      try {
        const res = await api.saveCharacter({ ...profile, skills });
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setDirty(false);
        setPersisted(true);
        return true;
      } catch (err) {
        toast.error(tx().noteError, { description: getErrorMessage(err) });
        return false;
      }
    },
    [profile, persistId],
  );

  const putSkillsFirst = useCallback(
    async (names: string[]) => {
      if (!profile) return false;
      const key = (value: string) =>
        value
          .normalize("NFD")
          .replace(/[̀-ͯ]/g, "")
          .toLocaleLowerCase("es")
          .trim();
      const pobData = await loadPobData().catch(() => null);
      const canonical = (value: string) => {
        if (pobData) {
          const found = findPobGem(pobData, value);
          if (found) return key(found.name);
        }
        return key(value);
      };
      const wanted = names
        .map((name) => name.trim())
        .filter((name, index, all) => name !== "" && all.findIndex((other) => canonical(other) === canonical(name)) === index);
      if (wanted.length === 0) return false;
      const stamp = Date.now();
      // Las que ya tenía (aunque vinieran en inglés de PoB2 y el jugador las elija en español) conservan sus asistencias.
      const chosen = wanted.map(
        (name, index) =>
          profile.skills.find((setup) => canonical(setup.mainSkill) === canonical(name)) ?? {
            id: `skill-${stamp}-${index}`,
            label: "",
            mainSkill: name,
            mainSkillGemId: null,
            supports: [],
          },
      );
      const rest = profile.skills.filter((setup) => !chosen.includes(setup));
      try {
        const res = await api.saveCharacter({ ...profile, skills: [...chosen, ...rest] });
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setDirty(false);
        setPersisted(true);
        return true;
      } catch (err) {
        toast.error(tx().noteError, { description: getErrorMessage(err) });
        return false;
      }
    },
    [profile, persistId],
  );

  const savePassives = useCallback(
    async (refs: string[], attributeChoices: Record<string, "str" | "dex" | "int">, treeVersion: string | null) => {
      if (!profile) return false;
      const next: CharacterProfile = {
        ...profile,
        // Marcado sobre el árbol de la web: el aviso «tu código es de otro árbol» ya no aplica.
        ...(profile.pobImport && treeVersion
          ? { pobImport: { ...profile.pobImport, passiveTreeVersion: treeVersionAfterEdit(treeVersion, profile.patch) } }
          : {}),
        passives: {
          allocated: refs.map((ref) => ({ ref, isOfficialId: false })),
          ...(Object.keys(attributeChoices).length > 0 ? { attributeChoices } : {}),
        },
      };
      try {
        const res = await api.saveCharacter(next);
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setDirty(false);
        setPersisted(true);
        return true;
      } catch (err) {
        toast.error(tx().noteError, { description: getErrorMessage(err) });
        return false;
      }
    },
    [profile, persistId],
  );

  const importBuild = useCallback(
    async (content: string, patch: string, intent: "character" | "target" = "target") => {
      setBusy("build");
      try {
        const res = await api.importBuild({ content, patch, intent });
        if (res.plan) {
          // Solo ocurre cuando la pantalla solicitó explícitamente un objetivo.
          options?.onPlanImported?.(res.plan, res.warnings, res.resolution ?? null);
          toast.warning(
            tx().planImported,
            { description: shown(res.warnings[0]) },
          );
          return "plan" as const;
        } else if (res.profile) {
          // El alta es una única operación para el jugador: si la lectura fue
          // válida, se persiste antes de cerrar el panel. Así un refresco no
          // convierte una importación aparentemente correcta en datos perdidos.
          let saved: CharacterProfile;
          try {
            const savedResponse = await api.saveCharacter(res.profile);
            saved = savedResponse.profile;
          } catch (saveError) {
            toast.error(tx().readNotSaved, {
              description: `${getErrorMessage(saveError)}${tx().stillInImporter}`,
            });
            return null;
          }

          rememberCurrentCharacter();
          setProfile(saved);
          setWarnings(res.warnings);
          setOrigin("imported");
          setDirty(false);
          setPersisted(true);
          persistId(saved.id, saved);
          void refreshSavedCharacters().catch(() => {
            // El perfil ya está guardado; el índice se reintentará al recargar.
          });

          const readiness = assessCharacterReadiness(saved);
          const versionMismatch = res.warnings.find((warning) =>
            warning.startsWith("Incompatibilidad de versión"),
          );
          if (readiness.ready) {
            toast.success(tx().importedSaved(saved.name));
            return "profile-ready" as const;
          } else {
            const pending = readiness.issues
              .map((issue) => (pageLang() === "en" ? issue.labelEn : issue.label).toLowerCase())
              .join(", ");
            const isBuildPlanner = res.detectedFormat === "ggg-build-planner-v1";
            toast.warning(
              versionMismatch
                ? tx().otherVersion
                : isBuildPlanner
                ? tx().plannerFile
                : tx().draftSaved(readiness.issues.length),
              {
                description: shown(versionMismatch) ?? (pending
                    ? tx().keepWhatItHas(pending)
                    : undefined),
              },
            );
            return "profile-incomplete" as const;
          }
        } else {
          setWarnings(res.warnings);
          toast.warning(tx().unreadable, {
            description: shown(res.warnings[0]),
          });
          return null;
        }
      } catch (err) {
        toast.error(tx().importError, {
          description: getErrorMessage(err),
        });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [options, persistId, refreshSavedCharacters, rememberCurrentCharacter],
  );

  const importItemText = useCallback(
    async (text: string, patch: string, importOptions?: ItemImportOptions) => {
      // El ejemplo es una simulación efímera, no el expediente del jugador.
      // Si desde esa demo pega una pieza propia, la evidencia real debe abrir
      // un expediente independiente: nunca buscamos colisiones contra el
      // equipo ficticio ni heredamos su build, plan o resistencias.
      const importingStandaloneItem =
        profile === null ||
        origin === "demo" ||
        (profile !== null && isCraftingExampleProfile(profile));
      setBusy("item");
      try {
        const res = await api.importItemText({ text, patch });
        const item: Item = res.item;
        if (profile && !importingStandaloneItem) {
          // Pegar una pieza para analizarla no es ponérsela. Si el jugador no
          // dijo que la lleva puesta, se guarda aparte: sin esto una bruja de
          // nivel 9 acababa «equipada» con la maza de nivel 54 que solo miraba
          // y los consejos salían falsos. Volver a pegar una pieza que YA
          // conocemos la actualiza donde estuviera (puesta o no).
          const known = profile.items.find(
            (candidate) =>
              sameItemText(candidate.name, item.name) &&
              sameItemText(candidate.baseType, item.baseType),
          );
          const looking =
            importOptions?.equipped === false && (known === undefined || !isEquippedItem(known));
          const placement = looking
            ? ({
                kind: "append",
                item: { ...item, equipped: false, ...(known ? { id: known.id } : {}) },
              } as const)
            : planImportedItemPlacement(profile.items, item, {
                preferSecondSet: importOptions?.preferSecondSet === true,
              });
          const addedToast = looking ? tx().itemLooking : null;
          if (placement.kind === "collision") {
            setPendingItemImport({
              item: placement.item,
              candidates: placement.candidates,
              secondSetSlot: placement.secondSetSlot,
              warnings: res.warnings,
              persistImmediately: importOptions?.persistImmediately === true,
            });
            // El diálogo ya pregunta qué hacer: un aviso más encima solo estorba.
            return null;
          }
          const nextProfile = {
            ...profile,
            items:
              looking && known
                ? profile.items.map((candidate) =>
                    candidate.id === known.id ? placement.item : candidate,
                  )
                : [...profile.items, placement.item],
          };
          if (persisted && importOptions?.persistImmediately === true) {
            let saved: CharacterProfile;
            try {
              const savedResponse = await api.saveCharacter(nextProfile);
              saved = savedResponse.profile;
            } catch (saveError) {
              toast.error(tx().itemNotSaved, {
                description: `${getErrorMessage(saveError)}${tx().textInImporter}`,
              });
              return null;
            }

            setProfile(saved);
            setWarnings(res.warnings);
            setDirty(false);
            setPersisted(true);
            persistId(saved.id, saved);
            void refreshSavedCharacters().catch(() => {
              // El expediente ya contiene la pieza; la lista es una vista auxiliar.
            });
            if (res.warnings.length > 0) {
              toast.warning(tx().itemWarnings(placement.item.name), {
                description: shown(res.warnings[0]),
              });
            } else {
              toast.success((addedToast ?? tx().itemAddedSaved)(placement.item.name));
            }
            return placement.item;
          }
          if (!persisted) {
            let saved: CharacterProfile;
            try {
              const savedResponse = await api.saveCharacter(nextProfile);
              saved = savedResponse.profile;
            } catch (saveError) {
              toast.error(tx().itemNotSaved, {
                description: `${getErrorMessage(saveError)}${tx().textInImporter}`,
              });
              return null;
            }

            rememberCurrentCharacter();
            setProfile(saved);
            setWarnings(res.warnings);
            setDirty(false);
            setPersisted(true);
            persistId(saved.id, saved);
            void refreshSavedCharacters().catch(() => {
              // El borrador con la pieza ya está guardado; la lista es auxiliar.
            });
            if (res.warnings.length > 0) {
              toast.warning(tx().itemWarnings(placement.item.name), {
                description: shown(res.warnings[0]),
              });
            } else {
              toast.success((addedToast ?? tx().itemAdded)(placement.item.name));
            }
            return placement.item;
          }

          setProfile(nextProfile);
          setWarnings(res.warnings);
          setDirty(true);
          if (res.warnings.length > 0) {
            toast.warning(tx().itemWarnings(placement.item.name), {
              description: shown(res.warnings[0]),
            });
          } else {
            toast.success((addedToast ?? tx().itemAdded)(placement.item.name));
          }
          return placement.item;
        }

        if (importingStandaloneItem) {
          const draft = standaloneItemProfile(item, patch);
          let saved: CharacterProfile;
          try {
            const savedResponse = await api.saveCharacter(draft);
            saved = savedResponse.profile;
          } catch (saveError) {
            toast.error(tx().itemNotSaved, {
              description: `${getErrorMessage(saveError)}${tx().textInImporter}`,
            });
            return null;
          }

          rememberCurrentCharacter();
          setProfile(saved);
          setOrigin("manual");
          setDirty(false);
          setPersisted(true);
          persistId(saved.id, saved);
          void refreshSavedCharacters().catch(() => {
            // El objeto ya está guardado; la lista es una vista auxiliar.
          });
        }
        setWarnings(res.warnings);
        if (!importingStandaloneItem) setDirty(true);
        if (res.warnings.length > 0) {
          toast.warning(tx().itemWarnings(item.name), {
            description: shown(res.warnings[0]),
          });
        } else {
          toast.success(tx().itemAdded(item.name));
        }
        return item;
      } catch (err) {
        toast.error(tx().itemError, {
          description: getErrorMessage(err),
        });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [origin, persistId, persisted, profile, refreshSavedCharacters, rememberCurrentCharacter],
  );

  const resolvePendingItemImport = useCallback(
    async (decision: PendingItemDecision) => {
      if (!pendingItemImport || !profile) return null;

      let acceptedItem: Item;
      let nextItems: Item[];
      if (decision.mode === "replace") {
        const result = replaceImportedItem(
          profile.items,
          pendingItemImport.item,
          decision.targetItemId,
        );
        if (!result) {
          toast.error(tx().replacedGone);
          setPendingItemImport(null);
          return null;
        }
        acceptedItem = result.replacement;
        nextItems = result.items;
      } else if (decision.mode === "second-set") {
        const slot = pendingItemImport.secondSetSlot;
        if (slot === null || profile.items.some((item) => isEquippedItem(item) && item.slot === slot)) {
          toast.error(tx().replacedGone);
          setPendingItemImport(null);
          return null;
        }
        acceptedItem = { ...pendingItemImport.item, slot };
        nextItems = [...profile.items, acceptedItem];
      } else {
        // «Conservar ambas» guardaba la pieza como otra puesta en el mismo
        // hueco: no se veía en el muñeco y, al quitar la visible, saltaba sola
        // a su sitio (aviso de un jugador, 29-11-2026). Ahora se guarda como
        // pieza que solo miras: ni ocupa hueco ni cuenta para los consejos.
        acceptedItem = { ...pendingItemImport.item, equipped: false };
        nextItems = [...profile.items, acceptedItem];
      }
      const doneToast =
        decision.mode === "replace"
          ? null
          : decision.mode === "second-set"
            ? tx().secondSetSaved(acceptedItem.name)
            : tx().extraSaved(acceptedItem.name);

      const nextProfile = { ...profile, items: nextItems };
      if (pendingItemImport.persistImmediately) {
        setBusy("save");
        try {
          const savedResponse = await api.saveCharacter(nextProfile);
          setProfile(savedResponse.profile);
          setWarnings(pendingItemImport.warnings);
          setDirty(false);
          setPersisted(true);
          persistId(savedResponse.profile.id, savedResponse.profile);
          setPendingItemImport(null);
          void refreshSavedCharacters().catch(() => {
            // La sustitución ya está guardada; la lista es una vista auxiliar.
          });
          toast.success(doneToast ?? tx().replacedSaved(acceptedItem.name));
          return acceptedItem;
        } catch (err) {
          toast.error(tx().pieceError, {
            description: getErrorMessage(err),
          });
          return null;
        } finally {
          setBusy(null);
        }
      }

      setProfile(nextProfile);
      setWarnings(pendingItemImport.warnings);
      setDirty(true);
      setPendingItemImport(null);
      toast.success(doneToast ?? tx().replaced(acceptedItem.name));
      return acceptedItem;
    },
    [pendingItemImport, persistId, profile, refreshSavedCharacters],
  );

  const cancelPendingItemImport = useCallback(() => {
    setPendingItemImport(null);
  }, []);

  const updateProfile = useCallback((patch: Partial<CharacterProfile>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
  }, []);

  const mutateProfile = useCallback(
    (updater: (profile: CharacterProfile) => CharacterProfile) => {
      setProfile((prev) => (prev ? updater(prev) : prev));
      setDirty(true);
    },
    [],
  );

  const removeItemAndSave = useCallback(
    async (itemId: string): Promise<boolean> => {
      if (!profile) return false;
      const removed = profile.items.find((item) => item.id === itemId);
      if (!removed) {
        toast.error(tx().originalGone);
        return false;
      }
      const nextProfile: CharacterProfile = {
        ...profile,
        items: profile.items.filter((item) => item.id !== itemId),
      };
      // Los avisos eran de la última pieza pegada: al quitar una ya no dicen
      // nada cierto del equipo que queda.
      setWarnings([]);
      // Un personaje que aún no está guardado (el ejemplo) solo cambia aquí.
      if (!persisted) {
        setProfile(nextProfile);
        setDirty(true);
        toast.success(tx().itemRemoved(removed.name));
        return true;
      }
      setBusy("save");
      try {
        const res = await api.saveCharacter(nextProfile);
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setDirty(false);
        setPersisted(true);
        void refreshSavedCharacters().catch(() => {
          // El expediente ya se actualizó; la lista es una vista auxiliar.
        });
        toast.success(tx().itemRemoved(removed.name));
        return true;
      } catch (err) {
        toast.error(tx().updateError, {
          description: getErrorMessage(err),
        });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [profile, persisted, persistId, refreshSavedCharacters],
  );

  const swapWeaponSetsAndSave = useCallback(async (): Promise<boolean> => {
    if (!profile) return false;
    const other: Partial<Record<Item["slot"], Item["slot"]>> = {
      weapon: "weapon2",
      offhand: "offhand2",
      weapon2: "weapon",
      offhand2: "offhand",
    };
    const nextProfile: CharacterProfile = {
      ...profile,
      items: profile.items.map((item) => {
        const slot = isEquippedItem(item) ? other[item.slot] : undefined;
        return slot ? { ...item, slot } : item;
      }),
    };
    setWarnings([]);
    if (!persisted) {
      setProfile(nextProfile);
      setDirty(true);
      toast.success(tx().setsSwapped);
      return true;
    }
    setBusy("save");
    try {
      const res = await api.saveCharacter(nextProfile);
      setProfile(res.profile);
      persistId(res.profile.id, res.profile);
      setDirty(false);
      setPersisted(true);
      toast.success(tx().setsSwapped);
      return true;
    } catch (err) {
      toast.error(tx().updateError, {
        description: getErrorMessage(err),
      });
      return false;
    } finally {
      setBusy(null);
    }
  }, [profile, persisted, persistId]);

  const saveCorrections = useCallback(async (options?: { quiet?: boolean }) => {
    if (!profile) return null;
    const quiet = options?.quiet === true;
    setBusy("save");
    try {
      const sent = profile;
      const res = await api.saveCharacter(sent);
      // Si mientras se guardaba el jugador siguió cambiando cosas, se queda lo
      // suyo y el siguiente guardado automático lo manda.
      if (quiet && latest.current.profile !== sent) {
        persistId(res.profile.id, res.profile);
        setPersisted(true);
        return res.profile;
      }
      setProfile(res.profile);
      persistId(res.profile.id, res.profile);
      setDirty(false);
      setPersisted(true);
      void refreshSavedCharacters().catch(() => {
        // El guardado es autoritativo aunque el resumen no se refresque ahora.
      });
      if (!quiet) toast.success(tx().fixesSaved);
      return res.profile;
    } catch (err) {
      if (!quiet) {
        toast.error(tx().fixesError, {
          description: getErrorMessage(err),
        });
      }
      return null;
    } finally {
      setBusy(null);
    }
  }, [profile, persistId, refreshSavedCharacters]);

  const replaceItemAndSave = useCallback(
    async (originalItemId: string, resultItem: Item): Promise<boolean> => {
      if (!profile) return false;
      const original = profile.items.find((item) => item.id === originalItemId);
      if (!original) {
        toast.error(tx().originalGone);
        return false;
      }
      const replacement: Item = {
        ...resultItem,
        // La identidad local y el hueco pertenecen al objeto seguido. El texto
        // importado trae un id aleatorio y la inferencia de slot puede ser
        // incompleta; ninguno debe romper el vínculo del expediente.
        id: original.id,
        slot: original.slot,
      };
      const nextProfile: CharacterProfile = {
        ...profile,
        items: profile.items.map((item) =>
          item.id === originalItemId ? replacement : item,
        ),
      };
      setBusy("save");
      try {
        const res = await api.saveCharacter(nextProfile);
        setProfile(res.profile);
        persistId(res.profile.id, res.profile);
        setWarnings([]);
        setDirty(false);
        setPersisted(true);
        void refreshSavedCharacters().catch(() => {
          // El expediente ya se actualizó; la lista es una vista auxiliar.
        });
        toast.success(tx().itemUpdated(replacement.name));
        return true;
      } catch (err) {
        toast.error(tx().updateError, {
          description: getErrorMessage(err),
        });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [profile, persistId, refreshSavedCharacters],
  );

  const reset = useCallback(() => {
    if (profile && persisted) {
      const previous = { id: profile.id, name: profile.name };
      localStorage.setItem(PREVIOUS_STORAGE_KEY, JSON.stringify(previous));
      setPreviousCharacter(previous);
    }
    localStorage.removeItem(STORAGE_KEY);
    clearCharacterSnapshot(localStorage);
    localStorage.setItem(AUTO_RESTORE_SUPPRESSED_KEY, "1");
    setPendingItemImport(null);
    setProfile(null);
    setWarnings([]);
    setOrigin("empty");
    setDirty(false);
    setPersisted(false);
    toast.info(
      profile && persisted
        ? tx().setAside
        : tx().draftDiscarded,
    );
  }, [persisted, profile]);

  const restoreCharacter = useCallback(async (characterId: string): Promise<boolean> => {
    setBusy("restore");
    try {
      const res = await api.getCharacter(characterId);
      setProfile(res.profile);
      setWarnings([]);
      setOrigin(isCraftingExampleProfile(res.profile) ? "demo" : "imported");
      setDirty(false);
      setPersisted(true);
      persistId(res.profile.id, res.profile);
      if (previousCharacter?.id === characterId) {
        localStorage.removeItem(PREVIOUS_STORAGE_KEY);
        setPreviousCharacter(null);
      }
      toast.success(tx().recovered(res.profile.name));
      return true;
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) {
        setSavedCharacters((current) =>
          current.filter((entry) => entry.id !== characterId),
        );
        setSavedCharactersTotal((total) => Math.max(0, total - 1));
        if (previousCharacter?.id === characterId) {
          localStorage.removeItem(PREVIOUS_STORAGE_KEY);
          setPreviousCharacter(null);
        }
      }
      toast.error(tx().restoreError, {
        description: getErrorMessage(err),
      });
      return false;
    } finally {
      setBusy(null);
    }
  }, [persistId, previousCharacter]);

  const restorePrevious = useCallback(async (): Promise<boolean> => {
    if (!previousCharacter) return false;
    return restoreCharacter(previousCharacter.id);
  }, [previousCharacter, restoreCharacter]);

  return {
    profile,
    warnings,
    origin,
    busy,
    restoring,
    restorationError,
    dirty,
    persisted,
    previousCharacter,
    savedCharacters,
    savedCharactersTotal,
    loadingSavedCharacters,
    pendingItemImport,
    loadDemo,
    startManual,
    createQuick,
    completeQuick,
    rememberSupport,
    putSkillsFirst,
    savePassives,
    importBuild,
    importItemText,
    resolvePendingItemImport,
    cancelPendingItemImport,
    updateProfile,
    mutateProfile,
    replaceItemAndSave,
    removeItemAndSave,
    swapWeaponSetsAndSave,
    saveCorrections,
    reset,
    restorePrevious,
    restoreCharacter,
    loadMoreSavedCharacters,
    retryRestore,
  };
}
