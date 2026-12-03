import { describe, expect, it } from "vitest";
import { clearTreeDraft, readTreeDraft, writeTreeDraft, type DraftStorage, type StoredTreeDraft } from "../../src/lib/treeDraftStore";

/**
 * Lo que se va marcando en «Editar mi árbol» sobrevive a una recarga
 * (2-12-2026): Luis veía volver «el árbol antiguo» cuando la página se
 * recargaba sola mientras editaba.
 */
function fakeStorage(): DraftStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const saved = ["100", "200", "300"];
const draft: StoredTreeDraft = {
  base: saved,
  keep: ["asc-1"],
  origin: "100",
  allocated: ["100", "200", "300", "400"],
  choices: { "400": "int" },
};

describe("el borrador del árbol de pasivas", () => {
  it("se recupera tal cual tras una recarga, para el mismo personaje", () => {
    const storage = fakeStorage();
    writeTreeDraft("bruja", draft, storage);
    expect(readTreeDraft("bruja", saved, storage)).toEqual(draft);
    // Otro personaje no lo ve.
    expect(readTreeDraft("monje", saved, storage)).toBeNull();
  });

  it("si el árbol guardado ya es otro, el borrador no vale y se borra", () => {
    const storage = fakeStorage();
    writeTreeDraft("bruja", draft, storage);
    expect(readTreeDraft("bruja", ["100", "200"], storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it("al guardar o cancelar se borra", () => {
    const storage = fakeStorage();
    writeTreeDraft("bruja", draft, storage);
    clearTreeDraft("bruja", storage);
    expect(readTreeDraft("bruja", saved, storage)).toBeNull();
  });

  it("un texto roto o con otra forma se descarta sin romper nada", () => {
    const storage = fakeStorage();
    for (const broken of ["{", "null", "[]", JSON.stringify({ ...draft, allocated: [1, 2] }), JSON.stringify({ ...draft, choices: { "400": "luck" } })]) {
      storage.setItem("exile-copilot:arbol-borrador:bruja", broken);
      expect(readTreeDraft("bruja", saved, storage), broken).toBeNull();
      expect(storage.data.size, broken).toBe(0);
    }
  });

  it("sin almacenamiento, o si falla, se edita como antes", () => {
    expect(readTreeDraft("bruja", saved, null)).toBeNull();
    const failing: DraftStorage = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("lleno");
      },
      removeItem: () => {
        throw new Error("bloqueado");
      },
    };
    expect(() => writeTreeDraft("bruja", draft, failing)).not.toThrow();
    expect(() => clearTreeDraft("bruja", failing)).not.toThrow();
    expect(readTreeDraft("bruja", saved, failing)).toBeNull();
  });
});
