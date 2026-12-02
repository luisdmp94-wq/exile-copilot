import { describe, expect, it } from "vitest";
import { ItemSchema, type Item } from "../../shared/domain.js";
import {
  planImportedItemPlacement,
  replaceImportedItem,
} from "../../src/lib/importedItemPlacement.js";

function item(id: string, slot: Item["slot"], name = id): Item {
  return ItemSchema.parse({
    id,
    name,
    baseType: "Base",
    slot,
    rarity: "rare",
  });
}

describe("colocación segura de objetos importados", () => {
  it("añade una pieza cuando su hueco está vacío", () => {
    const result = planImportedItemPlacement([], item("nuevo", "helmet"));
    expect(result).toEqual(expect.objectContaining({ kind: "append" }));
  });

  it("no sustituye ni oculta una pieza cuando el hueco ya está ocupado", () => {
    const equipado = item("actual", "helmet", "Casco actual");
    const result = planImportedItemPlacement(
      [equipado],
      item("nuevo", "helmet", "Casco nuevo"),
    );
    expect(result).toEqual({
      kind: "collision",
      item: expect.objectContaining({ id: "nuevo" }),
      candidates: [equipado],
      secondSetSlot: null,
    });
  });

  it("coloca dos anillos en huecos distintos y pide decidir al llegar un tercero", () => {
    const primero = item("r1", "ring1", "Anillo uno");
    const segundo = item("r2", "ring1", "Anillo dos");
    const colocado = planImportedItemPlacement([primero], segundo);
    expect(colocado).toEqual({
      kind: "append",
      item: expect.objectContaining({ id: "r2", slot: "ring2" }),
    });

    const tercero = item("r3", "ring1", "Anillo tres");
    const collision = planImportedItemPlacement(
      [primero, { ...segundo, slot: "ring2" }],
      tercero,
    );
    expect(collision.kind).toBe("collision");
    if (collision.kind === "collision") {
      expect(collision.candidates.map((candidate) => candidate.id)).toEqual(["r1", "r2"]);
    }
  });

  it("un arma de una mano va a la mano secundaria si la principal está ocupada", () => {
    const varita = { ...item("varita", "weapon", "La pluma cruel"), itemClass: "Varitas" };
    const cetro = { ...item("cetro", "weapon", "Clamor del vórtice"), itemClass: "Cetros" };
    expect(planImportedItemPlacement([varita], cetro)).toEqual({
      kind: "append",
      item: expect.objectContaining({ id: "cetro", slot: "offhand" }),
    });
    // Sin arma, la primera va a la mano principal.
    expect(planImportedItemPlacement([], cetro)).toEqual({
      kind: "append",
      item: expect.objectContaining({ id: "cetro", slot: "weapon" }),
    });
    // También en inglés y por la base si falta la clase.
    const daga = item("daga", "weapon", "Daga");
    const dagger = { ...daga, baseType: "Glass Shank", itemClass: "Daggers" };
    expect(planImportedItemPlacement([varita], dagger).kind).toBe("append");
    const sinClase = { ...item("w2", "weapon"), baseType: "Withered Wand" };
    expect(planImportedItemPlacement([varita], sinClase)).toEqual({
      kind: "append",
      item: expect.objectContaining({ slot: "offhand" }),
    });
  });

  it("volver a pegar la misma arma de una mano la actualiza: no la duplica en la otra mano", () => {
    // La maza que ya llevas, pegada otra vez para corregirla desde Crafting.
    const mace = { ...item("maza", "weapon", "Maza de procesión de victoria"), baseType: "Maza de procesión", itemClass: "Mazas de una mano" };
    const again = { ...mace, id: "maza-pegada-otra-vez" };
    expect(planImportedItemPlacement([mace], again)).toEqual({ kind: "collision", item: again, candidates: [mace], secondSetSlot: null });
    // Aunque cambien mayúsculas o espacios al copiar.
    expect(planImportedItemPlacement([mace], { ...again, name: "  maza de procesión de Victoria " }).kind).toBe("collision");
    // Otra maza distinta sí puede ir a la mano libre.
    const other = { ...mace, id: "otra", name: "Maza de guerra del oso" };
    expect(planImportedItemPlacement([mace], other)).toEqual({ kind: "append", item: expect.objectContaining({ id: "otra", slot: "offhand" }) });
    // Si la misma pieza estaba en la secundaria, se pregunta por esa.
    const inOffhand = { ...mace, slot: "offhand" as const };
    const wand = { ...item("varita", "weapon", "Varita"), itemClass: "Varitas" };
    expect(planImportedItemPlacement([wand, inOffhand], again)).toEqual({ kind: "collision", item: again, candidates: [inOffhand], secondSetSlot: null });
  });

  it("con las dos manos ocupadas pregunta cuál sustituir", () => {
    const varita = { ...item("varita", "weapon"), itemClass: "Varitas" };
    const foco = { ...item("foco", "offhand"), itemClass: "Focos" };
    const cetro = { ...item("cetro", "weapon"), itemClass: "Cetros" };
    const result = planImportedItemPlacement([varita, foco], cetro);
    expect(result.kind).toBe("collision");
    if (result.kind === "collision") {
      expect(result.candidates.map((candidate) => candidate.id)).toEqual(["varita", "foco"]);
    }
  });

  it("las armas a dos manos no van a la mano secundaria", () => {
    const bastonActual = { ...item("b1", "weapon"), itemClass: "Bastones" };
    const varita = { ...item("varita", "weapon"), itemClass: "Varitas" };
    const ballesta = { ...item("ballesta", "weapon"), itemClass: "Ballestas" };
    // Una ballesta nueva choca con el arma, no se cuela en la secundaria.
    expect(planImportedItemPlacement([varita], ballesta)).toEqual({
      kind: "collision",
      item: expect.objectContaining({ id: "ballesta" }),
      candidates: [varita],
      secondSetSlot: "weapon2",
    });
    // Con un bastón en la mano, una varita tampoco va a la secundaria.
    expect(planImportedItemPlacement([bastonActual], varita).kind).toBe("collision");
  });

  describe("juego de armas 2", () => {
    const maza = { ...item("maza", "weapon", "Doom Crusher"), itemClass: "Two Hand Maces" };
    const baston = { ...item("baston", "weapon", "Storm Pole"), itemClass: "Quarterstaves" };
    const arco = { ...item("arco", "weapon", "Gale Bow"), itemClass: "Bows" };

    it("la segunda arma a dos manos choca, pero cabe en el juego 2", () => {
      const result = planImportedItemPlacement([maza], baston);
      expect(result).toEqual({ kind: "collision", item: baston, candidates: [maza], secondSetSlot: "weapon2" });
    });

    it("pegada desde un hueco del juego 2, va ahí sin preguntar", () => {
      expect(planImportedItemPlacement([maza], baston, { preferSecondSet: true })).toEqual({
        kind: "append",
        item: { ...baston, slot: "weapon2" },
      });
      // También con el juego 1 vacío: el jugador eligió el hueco.
      expect(planImportedItemPlacement([], baston, { preferSecondSet: true })).toEqual({
        kind: "append",
        item: { ...baston, slot: "weapon2" },
      });
      // Lo que no es de las manos no cambia de sitio.
      expect(planImportedItemPlacement([], item("casco", "helmet"), { preferSecondSet: true })).toEqual({
        kind: "append",
        item: expect.objectContaining({ slot: "helmet" }),
      });
    });

    it("con el juego 2 lleno, deja sustituir cualquiera de las dos armas", () => {
      const enJuego2 = { ...baston, slot: "weapon2" as const };
      const result = planImportedItemPlacement([maza, enJuego2], arco);
      expect(result).toEqual({ kind: "collision", item: arco, candidates: [maza, enJuego2], secondSetSlot: null });
      // Desde un hueco del juego 2 solo se pregunta por lo que hay en él.
      expect(planImportedItemPlacement([maza, enJuego2], arco, { preferSecondSet: true })).toEqual({
        kind: "collision",
        item: arco,
        candidates: [enJuego2],
        secondSetSlot: null,
      });
    });

    it("en el juego 2 valen las mismas manos: dos armas de una mano, o arma y escudo", () => {
      const varita = { ...item("varita", "weapon"), itemClass: "Wands" };
      const cetro = { ...item("cetro", "weapon"), itemClass: "Sceptres" };
      const daga = { ...item("daga", "weapon"), itemClass: "Daggers" };
      const foco = { ...item("foco", "offhand"), itemClass: "Foci" };
      const varita2 = { ...item("varita2", "weapon2"), itemClass: "Wands" };
      const lleno = [varita, cetro, varita2].map((piece, index) =>
        index === 1 ? { ...piece, slot: "offhand" as const } : piece,
      );
      // Tercera arma de una mano: las dos manos del juego 1 están cogidas.
      const tercera = planImportedItemPlacement(lleno, daga);
      expect(tercera.kind).toBe("collision");
      if (tercera.kind === "collision") expect(tercera.secondSetSlot).toBe("offhand2");
      // Un foco con la secundaria del juego 1 ocupada va a la del juego 2.
      const otroFoco = planImportedItemPlacement(lleno, foco);
      expect(otroFoco.kind).toBe("collision");
      if (otroFoco.kind === "collision") expect(otroFoco.secondSetSlot).toBe("offhand2");
      // Con un arma a dos manos en el juego 2 no cabe una segunda arma.
      const conMaza = planImportedItemPlacement([varita, { ...cetro, slot: "offhand" }, { ...maza, slot: "weapon2" }], daga);
      expect(conMaza.kind).toBe("collision");
      if (conMaza.kind === "collision") expect(conMaza.secondSetSlot).toBeNull();
    });

    it("volver a pegar el arma del juego 2 pregunta por ella, no la duplica", () => {
      const enJuego2 = { ...baston, slot: "weapon2" as const };
      const again = { ...baston, id: "baston-otra-vez" };
      expect(planImportedItemPlacement([maza, enJuego2], again)).toEqual({
        kind: "collision",
        item: again,
        candidates: [enJuego2],
        secondSetSlot: null,
      });
    });

    it("una pieza guardada sin poner no ocupa ningún hueco", () => {
      const guardada = { ...baston, equipped: false };
      expect(planImportedItemPlacement([guardada], maza)).toEqual({ kind: "append", item: maza });
    });
  });

  it("agrupa frascos y conserva objetos sin hueco sin pedir una sustitución falsa", () => {
    expect(
      planImportedItemPlacement([item("f1", "flask")], item("f2", "flask")).kind,
    ).toBe("append");
    expect(
      planImportedItemPlacement([item("o1", "other")], item("o2", "other")).kind,
    ).toBe("append");
  });

  it("al sustituir conserva el id y el hueco del objeto elegido", () => {
    const result = replaceImportedItem(
      [item("actual", "ring2", "Anillo actual")],
      item("nuevo", "ring1", "Anillo nuevo"),
      "actual",
    );
    expect(result?.replacement).toEqual(
      expect.objectContaining({ id: "actual", slot: "ring2", name: "Anillo nuevo" }),
    );
    expect(result?.items).toEqual([result?.replacement]);
  });
});
