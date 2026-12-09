import { describe, expect, it } from "vitest";
import { readablePrice } from "../../src/lib/marketPrice.js";

/** 1 divino = 105 exaltados = 35,44 caos (el cambio del ejemplo sin red). */
const RATES = { exalted: 105, chaos: 35.44 };

describe("precios del Mercado que se entienden (8-12-2026: «0,001 Divino»)", () => {
  it("lo que vale 1 o más se queda en su moneda", () => {
    expect(readablePrice(1, "divine", RATES)).toEqual({ amount: 1, currency: "divine", under: false, converted: false });
    expect(readablePrice(2.3456, "divine", RATES)).toMatchObject({ amount: 2.35, currency: "divine" });
    expect(readablePrice(12.345, "divine", RATES)).toMatchObject({ amount: 12.3, currency: "divine" });
    expect(readablePrice(1234.5, "divine", RATES)).toMatchObject({ amount: 1235, currency: "divine" });
  });

  it("lo que vale menos de 1 divino se dice en exaltados", () => {
    // Medio divino son 52 exaltados y pico.
    expect(readablePrice(0.5, "divine", RATES)).toEqual({ amount: 53, currency: "exalted", under: false, converted: true });
    // Un Orbe de caos: 0,0282 divinos = casi 3 exaltados.
    expect(readablePrice(0.0282, "divine", RATES)).toEqual({ amount: 3, currency: "exalted", under: false, converted: true });
    // Un Orbe exaltado vale 1 exaltado, no «0,0095 Divino».
    expect(readablePrice(1 / 105, "divine", RATES)).toEqual({ amount: 1, currency: "exalted", under: false, converted: true });
  });

  it("lo que ni en exaltados llega a 1 se dice «menos de 1», sin milésimas", () => {
    expect(readablePrice(0.001, "divine", RATES)).toEqual({ amount: 1, currency: "exalted", under: true, converted: true });
    expect(readablePrice(0.0047, "divine", RATES)).toEqual({ amount: 1, currency: "exalted", under: true, converted: true });
  });

  it("sin exaltados en el cambio, usa el caos", () => {
    expect(readablePrice(0.5, "divine", { chaos: 35.44 })).toEqual({ amount: 18, currency: "chaos", under: false, converted: true });
  });

  it("sin cambio no inventa otra moneda: dos decimales, y por debajo lo dice", () => {
    expect(readablePrice(0.256, "divine", null)).toEqual({ amount: 0.26, currency: "divine", under: false, converted: false });
    expect(readablePrice(0.001, "divine", null)).toEqual({ amount: 0.01, currency: "divine", under: true, converted: false });
    // Si la moneda principal ya es la pequeña, no hay a cuál pasarlo.
    expect(readablePrice(0.3, "exalted", { exalted: 1 })).toEqual({ amount: 0.3, currency: "exalted", under: false, converted: false });
    // Un cambio roto (0 o menos de 1) no se usa.
    expect(readablePrice(0.3, "divine", { exalted: 0 })).toMatchObject({ currency: "divine", converted: false });
  });
});
