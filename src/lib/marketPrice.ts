/**
 * Un precio que se entienda (8-12-2026: el Mercado enseñaba «0,001 Divino»).
 *
 * poe.ninja da todos los precios en la moneda principal de la liga (hoy, el
 * Orbe divino). Lo barato queda en milésimas, que nadie paga ni sabe leer.
 * Aquí lo que vale menos de 1 se pasa a la moneda pequeña con el cambio que
 * ya viene con los precios, y lo que ni así llega a 1 se dice «menos de 1».
 * No se inventa nada: es el mismo precio, dicho en otra moneda.
 */
import type { CurrencyKind } from "@shared/domain.js";

export interface ReadablePrice {
  /** La cifra que se enseña. Con `under`, el tope: «menos de `amount`». */
  amount: number;
  currency: CurrencyKind;
  /** Vale menos que `amount`: no se enseña una cifra más fina. */
  under: boolean;
  /** Se ha pasado a otra moneda con el cambio de la liga. */
  converted: boolean;
}

/** Monedas pequeñas, por orden de preferencia: en PoE2 lo barato se paga en exaltados. */
const SMALL: readonly CurrencyKind[] = ["exalted", "chaos"];

const round = (value: number): number => {
  if (value >= 100) return Math.round(value);
  if (value >= 10) return Math.round(value * 10) / 10;
  return Math.round(value * 100) / 100;
};

/**
 * `rates`: unidades de cada moneda por 1 de la principal (`rates.values` de
 * `/api/market/prices`), o null si no hay cambio. El precio viene siempre en
 * la moneda principal, así que el cambio se le aplica tal cual.
 */
export function readablePrice(value: number, currency: CurrencyKind, rates: Readonly<Record<string, number>> | null): ReadablePrice {
  if (value >= 1 || value <= 0) return { amount: round(value), currency, under: false, converted: false };
  const small = SMALL.find((kind) => kind !== currency && typeof rates?.[kind] === "number" && rates[kind]! > 1);
  if (small === undefined) {
    // Sin moneda más pequeña a la que pasarlo: dos decimales, y por debajo de eso se dice.
    return value < 0.01 ? { amount: 0.01, currency, under: true, converted: false } : { amount: round(value), currency, under: false, converted: false };
  }
  const changed = value * rates![small]!;
  // 0,95 y no 1: un exaltado sale de la cuenta como 0,9999… y es 1, no «menos de 1».
  if (changed < 0.95) return { amount: 1, currency: small, under: true, converted: true };
  // En la moneda pequeña los decimales sobran a partir de 10.
  return { amount: changed >= 10 ? Math.round(changed) : Math.round(changed * 10) / 10, currency: small, under: false, converted: true };
}
