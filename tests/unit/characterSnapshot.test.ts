import { describe, expect, it } from "vitest";
import { CharacterProfileSchema, type CharacterProfile } from "../../shared/domain.js";
import { guideSlugFromPath } from "../../src/guides/routes.js";
import {
  AUTO_RESTORE_SUPPRESSED_KEY,
  CHARACTER_ID_STORAGE_KEY,
  CHARACTER_SNAPSHOT_STORAGE_KEY,
  META_SNAPSHOT_STORAGE_KEY,
  clearCharacterSnapshot,
  clearMetaSnapshot,
  hasRememberedCharacterInStorage,
  readCharacterSnapshot,
  readMetaSnapshot,
  writeCharacterSnapshot,
  writeMetaSnapshot,
} from "../../src/lib/characterSnapshot.js";
import { clearExileCopilotLocalData } from "../../src/lib/privacy.js";

function createFakeStorage(
  initial: Record<string, string> = {},
  options?: { failAboveBytes?: number },
): Storage & { dump: () => Record<string, string> } {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.failAboveBytes !== undefined && value.length > options.failAboveBytes) {
        throw new Error("QuotaExceededError");
      }
      map.set(key, value);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function sampleProfile(id = "pob-exploradora-41", xml?: string): CharacterProfile {
  return CharacterProfileSchema.parse({
    id,
    name: "Personaje importado desde PoB",
    characterClass: "Ranger",
    ascendancy: "Pathfinder",
    ascendancyId: null,
    level: 41,
    levelSource: "observed",
    league: "Conquerors of Wraeclast",
    patch: "1.0",
    items: [],
    skills: [],
    passives: { allocated: [] },
    attributes: { str: 30, dex: 112, int: 42 },
    resistances: { fire: -18, cold: 13, lightning: 9, chaos: 6 },
    sources: [],
    importedAt: "2026-12-15T11:20:00.000Z",
    ...(xml ? { pobImport: { passiveTreeVersion: "0_5", xml } } : {}),
  });
}

describe("instantánea local del personaje y de la versión para evitar parpadeos", () => {
  it("devuelve el personaje al instante cuando coincide con el identificador activo", () => {
    const profile = sampleProfile("char-41");
    const storage = createFakeStorage({
      [CHARACTER_ID_STORAGE_KEY]: "char-41",
    });
    writeCharacterSnapshot(storage, profile);

    const restored = readCharacterSnapshot(storage);
    expect(restored).not.toBeNull();
    expect(restored?.id).toBe("char-41");
    expect(restored?.name).toBe("Personaje importado desde PoB");
    expect(restored?.resistances.fire).toBe(-18);
  });

  it("descarta la copia si falta characterId, si cambió de personaje o si el jugador pidió empezar de nuevo", () => {
    const profile = sampleProfile("char-41");
    const storage = createFakeStorage({
      [CHARACTER_ID_STORAGE_KEY]: "char-41",
    });
    writeCharacterSnapshot(storage, profile);

    storage.setItem(CHARACTER_ID_STORAGE_KEY, "char-otro");
    expect(readCharacterSnapshot(storage)).toBeNull();

    storage.setItem(CHARACTER_ID_STORAGE_KEY, "char-41");
    storage.setItem(AUTO_RESTORE_SUPPRESSED_KEY, "1");
    expect(readCharacterSnapshot(storage)).toBeNull();

    storage.removeItem(AUTO_RESTORE_SUPPRESSED_KEY);
    storage.removeItem(CHARACTER_ID_STORAGE_KEY);
    expect(readCharacterSnapshot(storage)).toBeNull();

    storage.setItem(CHARACTER_ID_STORAGE_KEY, "char-41");
    clearCharacterSnapshot(storage);
    expect(readCharacterSnapshot(storage)).toBeNull();
  });

  it("recorta el XML pesado de PoB2 si el almacenamiento local va justo de espacio", () => {
    const hugeXml = "<PathOfBuilding>".repeat(400);
    const profile = sampleProfile("char-grande", hugeXml);
    const storage = createFakeStorage(
      { [CHARACTER_ID_STORAGE_KEY]: "char-grande" },
      { failAboveBytes: 2_000 },
    );

    writeCharacterSnapshot(storage, profile);
    const restored = readCharacterSnapshot(storage);
    expect(restored).not.toBeNull();
    expect(restored?.id).toBe("char-grande");
    expect(restored?.pobImport?.passiveTreeVersion).toBe("0_5");
    expect(restored?.pobImport?.xml).toBeUndefined();
  });

  it("tolera JSON corrupto y se borra al limpiar los datos locales de privacidad", () => {
    const storage = createFakeStorage({
      [CHARACTER_ID_STORAGE_KEY]: "char-41",
      [CHARACTER_SNAPSHOT_STORAGE_KEY]: "{corrupto",
      [META_SNAPSHOT_STORAGE_KEY]: "{corrupto",
      other_app_key: "conservar",
    });

    expect(readCharacterSnapshot(storage)).toBeNull();
    expect(readMetaSnapshot(storage)).toBeNull();

    clearExileCopilotLocalData(storage);
    expect(storage.getItem(CHARACTER_SNAPSHOT_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(META_SNAPSHOT_STORAGE_KEY)).toBeNull();
    expect(storage.getItem("other_app_key")).toBe("conservar");
  });

  it("conserva y valida la copia de sesión de /api/health y /api/meta", async () => {
    const { readFileSync } = await import("node:fs");
    const compatibility = JSON.parse(
      readFileSync(new URL("../../server/data/patchCompatibility.json", import.meta.url), "utf8"),
    ) as { patches: Array<{ patchId: string }>; [key: string]: unknown };
    const patches = JSON.parse(
      readFileSync(new URL("../../server/data/patches.json", import.meta.url), "utf8"),
    ) as Array<{ id: string; content: string; hotfix: string | null; source: string; asOf: string }>;
    const patch10 = patches.find((entry) => entry.id === "1.0") ?? patches[0]!;
    const compat10 = compatibility.patches.find((entry) => entry.patchId === "1.0") ?? compatibility.patches[0]!;

    const storage = createFakeStorage();
    writeMetaSnapshot(storage, {
      health: {
        ok: true,
        patch: {
          id: patch10.id,
          content: patch10.content,
          hotfix: patch10.hotfix,
          source: patch10.source,
          asOf: patch10.asOf,
        },
        services: {
          mentor: { mode: "rules-only", provider: null },
        },
        compatibility: compat10 as never,
        dataUpdatedAt: "2026-12-12T00:00:00.000Z",
        livePatch: null,
      },
      meta: {
        leagues: ["Conquerors of Wraeclast", "Standard"],
        patches: patches as never,
        compatibility: compatibility as never,
        goals: ["balanced", "damage", "survival"],
        currencies: ["exalted", "chaos", "divine", "gold"],
        archetypes: [],
      },
    });

    const restored = readMetaSnapshot(storage);
    expect(restored?.health.patch.content).toBe("1.0");
    expect(restored?.meta.leagues[0]).toBe("Conquerors of Wraeclast");

    clearMetaSnapshot(storage);
    expect(readMetaSnapshot(storage)).toBeNull();
  });

  it("solo reconoce personaje recordado cuando hay id activo y no está suprimido", () => {
    const storage = createFakeStorage();
    expect(hasRememberedCharacterInStorage(storage)).toBe(false);

    storage.setItem(CHARACTER_ID_STORAGE_KEY, "char-41");
    expect(hasRememberedCharacterInStorage(storage)).toBe(true);

    storage.setItem(AUTO_RESTORE_SUPPRESSED_KEY, "1");
    expect(hasRememberedCharacterInStorage(storage)).toBe(false);

    clearExileCopilotLocalData(storage);
    expect(hasRememberedCharacterInStorage(storage)).toBe(false);
    expect(Object.keys(storage.dump())).toEqual([]);
  });

  it("reconoce tanto /guias/acto-1 como /guias?acto=1", () => {
    expect(guideSlugFromPath("/guias/acto-1")).toBe("acto-1");
    expect(guideSlugFromPath("/guias", "?acto=1")).toBe("acto-1");
    expect(guideSlugFromPath("/guias/", "?acto=4")).toBe("acto-4");
    expect(guideSlugFromPath("/guias", "?acto=acto-6")).toBe("acto-6");
    expect(guideSlugFromPath("/guias", "?acto=99")).toBeNull();
  });
});
