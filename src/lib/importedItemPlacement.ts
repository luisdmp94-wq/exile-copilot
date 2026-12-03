import { isEquippedItem, type Item } from "@shared/domain.js";

/**
 * Decisión previa a incorporar un tooltip al expediente.
 *
 * Un objeto pegado recibe siempre un id nuevo, por lo que comparar ids no
 * detecta que ya existe una pieza equipada en el mismo hueco. Esta capa usa
 * el hueco real y obliga a resolver las colisiones de forma explícita.
 */
export type SecondWeaponSetSlot = "weapon2" | "offhand2";

export type ImportedItemPlacement =
  | { kind: "append"; item: Item }
  | {
      kind: "collision";
      item: Item;
      candidates: Item[];
      /**
       * Hueco libre del juego de armas 2 donde cabe la pieza (un arma o algo de
       * la mano secundaria). `null`: no es de las manos, o el juego 2 está lleno.
       */
      secondSetSlot: SecondWeaponSetSlot | null;
    };

export interface ImportedItemPlacementOptions {
  /** El jugador pulsó un hueco del juego de armas 2: la pieza va ahí directamente. */
  preferSecondSet?: boolean;
}

const RING_SLOTS = ["ring1", "ring2"] as const;
const HAND_SLOTS = ["weapon", "offhand"] as const;
const ALL_HAND_SLOTS: readonly string[] = ["weapon", "offhand", "weapon2", "offhand2"];

/**
 * Armas de una mano: caben en la mano secundaria (varita + cetro, dos dagas…).
 * El parser las manda todas a «weapon»; sin esto, pegar la segunda chocaba con
 * la primera aunque la mano secundaria estuviera libre. Manda la clase del
 * objeto («Cetros», «Varitas», «Mazas de una mano»); la base solo si no hay clase.
 */
const ONE_HANDED_RE =
  /wand|varita|sceptre|cetro|dagger|daga|claw|garra|spear|lanza|flail|mangual|one hand|una mano/i;

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function isOneHandedWeapon(item: Item): boolean {
  return (
    (item.slot === "weapon" || item.slot === "weapon2") &&
    ONE_HANDED_RE.test(item.itemClass?.trim() || item.baseType)
  );
}

/**
 * Dónde cabe una pieza de las manos en el juego de armas 2, con las mismas
 * reglas que en el 1: el arma va a la principal y una segunda arma de una mano
 * va a la secundaria solo si la principal también es de una mano.
 */
function freeSecondSetSlot(currentItems: readonly Item[], importedItem: Item): SecondWeaponSetSlot | null {
  const at = (slot: SecondWeaponSetSlot) => currentItems.find((candidate) => candidate.slot === slot);
  if (importedItem.slot === "offhand") return at("offhand2") ? null : "offhand2";
  if (importedItem.slot !== "weapon") return null;
  const main = at("weapon2");
  if (!main) return "weapon2";
  if (isOneHandedWeapon(importedItem) && isOneHandedWeapon(main) && !at("offhand2")) return "offhand2";
  return null;
}

export function planImportedItemPlacement(
  allItems: readonly Item[],
  importedItem: Item,
  options?: ImportedItemPlacementOptions,
): ImportedItemPlacement {
  // Una pieza que el jugador solo está mirando no ocupa hueco: no choca.
  const currentItems = allItems.filter(isEquippedItem);
  if (importedItem.slot === "flask" || importedItem.slot === "charm" || importedItem.slot === "other") {
    return { kind: "append", item: importedItem };
  }

  if (importedItem.slot === "ring1" || importedItem.slot === "ring2") {
    const occupiedRings = RING_SLOTS.flatMap((slot) => {
      const item = currentItems.find((candidate) => candidate.slot === slot);
      return item ? [item] : [];
    });
    const emptySlot = RING_SLOTS.find(
      (slot) => !currentItems.some((candidate) => candidate.slot === slot),
    );

    if (emptySlot) {
      return { kind: "append", item: { ...importedItem, slot: emptySlot } };
    }
    return { kind: "collision", item: importedItem, candidates: occupiedRings, secondSetSlot: null };
  }

  // Volver a pegar la misma arma (para corregir su texto desde Crafting, o
  // porque le has puesto un modificador) es actualizarla, no llevar otra: se
  // pregunta por ella. Sin esto se quedaba la vieja en la mano principal y la
  // nueva aparecía duplicada en la secundaria.
  const samePiece = currentItems.filter(
    (candidate) =>
      ALL_HAND_SLOTS.includes(candidate.slot) &&
      importedItem.slot === "weapon" &&
      sameText(candidate.name, importedItem.name) &&
      sameText(candidate.baseType, importedItem.baseType),
  );
  if (samePiece.length > 0) {
    return { kind: "collision", item: importedItem, candidates: samePiece, secondSetSlot: null };
  }

  const handPiece = importedItem.slot === "weapon" || importedItem.slot === "offhand";
  const secondSetSlot = handPiece ? freeSecondSetSlot(currentItems, importedItem) : null;
  const secondSetItems = currentItems.filter(
    (candidate) => candidate.slot === "weapon2" || candidate.slot === "offhand2",
  );
  // Si el juego 2 está lleno, también se puede sustituir lo que hay en él.
  const withFullSecondSet = (candidates: Item[]): Item[] =>
    handPiece && secondSetSlot === null ? [...candidates, ...secondSetItems] : candidates;

  if (options?.preferSecondSet === true && handPiece) {
    if (secondSetSlot) return { kind: "append", item: { ...importedItem, slot: secondSetSlot } };
    return { kind: "collision", item: importedItem, candidates: secondSetItems, secondSetSlot: null };
  }

  // Con un arma a dos manos (o que no sabemos si es de una) en la principal, la
  // secundaria no está libre de verdad: se pregunta como siempre.
  const mainHand = currentItems.find((candidate) => candidate.slot === "weapon");
  if (isOneHandedWeapon(importedItem) && (!mainHand || isOneHandedWeapon(mainHand))) {
    const emptyHand = HAND_SLOTS.find(
      (slot) => !currentItems.some((candidate) => candidate.slot === slot),
    );
    if (emptyHand) return { kind: "append", item: { ...importedItem, slot: emptyHand } };
    const occupiedHands = HAND_SLOTS.flatMap((slot) => {
      const item = currentItems.find((candidate) => candidate.slot === slot);
      return item ? [item] : [];
    });
    return {
      kind: "collision",
      item: importedItem,
      candidates: withFullSecondSet(occupiedHands),
      secondSetSlot,
    };
  }

  const occupied = currentItems.find((candidate) => candidate.slot === importedItem.slot);
  if (!occupied) return { kind: "append", item: importedItem };
  return {
    kind: "collision",
    item: importedItem,
    candidates: withFullSecondSet([occupied]),
    secondSetSlot,
  };
}

/** Conserva la identidad y el hueco del objeto que el jugador eligió sustituir. */
export function replaceImportedItem(
  currentItems: readonly Item[],
  importedItem: Item,
  targetItemId: string,
): { items: Item[]; replacement: Item } | null {
  const target = currentItems.find((item) => item.id === targetItemId);
  if (!target) return null;

  const replacement: Item = {
    ...importedItem,
    id: target.id,
    slot: target.slot,
  };
  return {
    items: currentItems.map((item) => (item.id === targetItemId ? replacement : item)),
    replacement,
  };
}
