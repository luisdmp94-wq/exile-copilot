import { describe, expect, it } from "vitest";
import {
  countsForAdvice,
  ItemSchema,
  tidyWeaponSets,
  withEquippedItemsOnly,
  withoutSecondWeaponSet,
  type Item,
} from "../../shared/domain.js";
import { contextFromProfile } from "../../shared/itemCompare.js";
import { buildEquipmentLayout, computeEquipmentDiagnostics } from "../../src/lib/equipment.js";

/**
 * El segundo juego de armas (aviso de un jugador, 29-11-2026): se guarda como
 * en el juego, pero los consejos miran el juego 1.
 */

function item(id: string, slot: Item["slot"], extra: Record<string, unknown> = {}): Item {
  return ItemSchema.parse({ id, name: id, baseType: "Base", slot, rarity: "rare", ...extra });
}

describe("qué cuenta para los consejos", () => {
  it("lo puesto en el juego 1 cuenta; el juego 2 y lo que solo miras, no", () => {
    expect(countsForAdvice(item("a", "weapon"))).toBe(true);
    expect(countsForAdvice(item("b", "helmet"))).toBe(true);
    expect(countsForAdvice(item("c", "weapon2"))).toBe(false);
    expect(countsForAdvice(item("d", "offhand2"))).toBe(false);
    expect(countsForAdvice(item("e", "weapon", { equipped: false }))).toBe(false);
  });

  it("withEquippedItemsOnly deja fuera el juego 2 y lo que solo miras", () => {
    const profile = {
      items: [item("maza", "weapon"), item("baston", "weapon2"), item("mirada", "helmet", { equipped: false })],
    };
    expect(withEquippedItemsOnly(profile).items.map((piece) => piece.id)).toEqual(["maza"]);
    // Sin nada que quitar devuelve el mismo objeto.
    const plain = { items: [item("maza", "weapon")] };
    expect(withEquippedItemsOnly(plain)).toBe(plain);
  });

  it("withoutSecondWeaponSet quita solo el juego 2", () => {
    const profile = {
      items: [item("maza", "weapon"), item("baston", "weapon2"), item("mirada", "helmet", { equipped: false })],
    };
    expect(withoutSecondWeaponSet(profile).items.map((piece) => piece.id)).toEqual(["maza", "mirada"]);
    const plain = { items: [item("maza", "weapon")] };
    expect(withoutSecondWeaponSet(plain)).toBe(plain);
  });

  it("las resistencias del arma del juego 2 no se suman al comparar una pieza", () => {
    const fire = (value: number) => ({
      modifiers: [{ id: `fuego-${value}`, text: `+${value}% to Fire Resistance`, kind: "explicit" as const }],
      rawText: `+${value}% to Fire Resistance`,
    });
    const base = [item("casco", "helmet", fire(10)), item("maza", "weapon", fire(5))];
    const withSecondSet = [...base, item("baston", "weapon2", fire(40))];
    // Sin resistencias apuntadas en la hoja: salen de sumar el equipo.
    const profile = (items: Item[]) => ({
      items,
      resistances: { fire: null, cold: null, lightning: null, chaos: null },
    });
    const plain = contextFromProfile(profile(base), "weapon");
    const withSet = contextFromProfile(profile(withSecondSet), "weapon");
    expect(plain.resistances?.fire).toBe(15);
    expect(withSet.resistances).toEqual(plain.resistances);
    // Y «la pieza que llevas en ese hueco» sigue siendo la del juego 1.
    expect(withSet.equipped?.id).toBe("maza");
    // Solo con el arma del juego 2 guardada, no hay nada puesto que sumar.
    expect(contextFromProfile(profile([item("baston", "weapon2", fire(40))]), "weapon")).toEqual({ equipped: null });
  });
});

describe("limpieza de las armas guardadas antes de existir el juego 2", () => {
  const maza = item("maza", "weapon", { name: "Doom Crusher", rawText: "Doom Crusher\nTemple Maul" });
  const baston = item("baston", "weapon", { name: "Storm Pole", rawText: "Storm Pole\nQuarterstaff" });

  it("no toca un personaje normal: devuelve la misma lista", () => {
    const items = [maza, item("casco", "helmet"), item("f1", "flask"), item("f2", "flask")];
    expect(tidyWeaponSets(items)).toBe(items);
    const withSets = [maza, { ...baston, slot: "weapon2" as const }];
    expect(tidyWeaponSets(withSets)).toBe(withSets);
  });

  it("la segunda arma escondida en el mismo hueco pasa al juego 2", () => {
    const result = tidyWeaponSets([maza, baston]);
    expect(result.map((piece) => [piece.id, piece.slot, piece.equipped !== false])).toEqual([
      ["maza", "weapon", true],
      ["baston", "weapon2", true],
    ]);
  });

  it("las copias repetidas de la misma arma se borran (el caso del aviso)", () => {
    const copy = { ...baston, id: "baston-copia" };
    const result = tidyWeaponSets([maza, baston, copy]);
    expect(result.map((piece) => [piece.id, piece.slot])).toEqual([
      ["maza", "weapon"],
      ["baston", "weapon2"],
    ]);
    // Tres copias de la misma: queda una sola, en su hueco.
    expect(tidyWeaponSets([baston, copy, { ...copy, id: "otra-copia" }]).map((piece) => piece.id)).toEqual(["baston"]);
  });

  it("si ya no cabe, la tercera arma se queda guardada sin poner", () => {
    const arco = item("arco", "weapon", { name: "Gale Bow" });
    const result = tidyWeaponSets([maza, baston, arco]);
    expect(result.map((piece) => [piece.id, piece.slot, piece.equipped !== false])).toEqual([
      ["maza", "weapon", true],
      ["baston", "weapon2", true],
      ["arco", "weapon", false],
    ]);
    // Con el juego 2 ya ocupado por otra pieza, tampoco la pisa.
    const taken = item("ocupa", "weapon2");
    expect(tidyWeaponSets([maza, baston, taken]).map((piece) => [piece.id, piece.slot, piece.equipped !== false])).toEqual([
      ["maza", "weapon", true],
      ["baston", "weapon", false],
      ["ocupa", "weapon2", true],
    ]);
  });

  it("lo mismo con la mano secundaria, y sin tocar frascos ni lo que solo miras", () => {
    const foco = item("foco", "offhand");
    const escudo = item("escudo", "offhand", { name: "Escudo" });
    const mirada = item("mirada", "weapon", { equipped: false });
    const result = tidyWeaponSets([maza, foco, escudo, mirada, item("f1", "flask"), item("f2", "flask")]);
    expect(result.map((piece) => [piece.id, piece.slot, piece.equipped !== false])).toEqual([
      ["maza", "weapon", true],
      ["foco", "offhand", true],
      ["escudo", "offhand2", true],
      ["mirada", "weapon", false],
      ["f1", "flask", true],
      ["f2", "flask", true],
    ]);
  });

  it("pasar dos veces da lo mismo", () => {
    const once = tidyWeaponSets([maza, baston, { ...baston, id: "copia" }]);
    expect(tidyWeaponSets(once)).toBe(once);
  });
});

describe("el juego de armas 2 en el muñeco", () => {
  it("tiene sus dos huecos y no cuenta como hueco vacío", () => {
    const layout = buildEquipmentLayout([item("maza", "weapon"), item("baston", "weapon2")]);
    expect(layout.secondSetCells.map((cell) => [cell.slot, cell.item?.id ?? null])).toEqual([
      ["weapon2", "baston"],
      ["offhand2", null],
    ]);
    // El arma del juego 2 no se cuela en «Otros».
    expect(layout.extraItems).toEqual([]);
    expect(layout.filledCount).toBe(2);
    const without = buildEquipmentLayout([item("maza", "weapon")]);
    expect(layout.emptyCount).toBe(without.emptyCount);
  });

  it("el resumen del equipo cuenta la pieza del juego 2 como pieza guardada", () => {
    const none = new Set<string>();
    const withSet = computeEquipmentDiagnostics(
      buildEquipmentLayout([item("maza", "weapon"), item("baston", "weapon2")]),
      none,
    );
    const without = computeEquipmentDiagnostics(buildEquipmentLayout([item("maza", "weapon")]), none);
    expect(withSet.emptySlots).toBe(without.emptySlots);
    expect(withSet.equipped).toBe(without.equipped + 1);
  });
});
