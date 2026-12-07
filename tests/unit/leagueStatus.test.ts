import { describe, expect, it } from "vitest";
import { leagueForPrices, leagueHasEnded } from "../../shared/leagueStatus.js";

// El 8-12-2026 poe.ninja dejó de listar «Runes of Aldur»: solo Standard y Hardcore.
const live = { leagues: ["Standard", "Hardcore"], leaguesLive: true };

describe("liga guardada que ya terminó", () => {
  it("lo dice cuando la lista en directo ya no la trae", () => {
    expect(leagueHasEnded("Runes of Aldur", live)).toBe(true);
    expect(leagueForPrices("Runes of Aldur", live)).toBe("Standard");
  });

  it("deja en paz una liga en curso", () => {
    expect(leagueHasEnded("Hardcore", live)).toBe(false);
    expect(leagueForPrices("Hardcore", live)).toBe("Hardcore");
  });

  it("no afirma nada con la lista de reserva (sin red) ni sin lista", () => {
    expect(leagueHasEnded("Conquerors of Wraeclast", { leagues: ["Standard"], leaguesLive: false })).toBe(false);
    expect(leagueHasEnded("Conquerors of Wraeclast", { leagues: ["Standard"] })).toBe(false);
    expect(leagueHasEnded("Runes of Aldur", null)).toBe(false);
    expect(leagueHasEnded("Runes of Aldur", { leagues: [], leaguesLive: true })).toBe(false);
  });

  it("«Desconocida» o vacío no es una liga que haya terminado", () => {
    for (const league of ["", "  ", "Desconocida", "Unknown", null, undefined]) {
      expect(leagueHasEnded(league, live), String(league)).toBe(false);
    }
  });
});
