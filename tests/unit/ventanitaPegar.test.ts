import { describe, expect, it } from "vitest";
import { adoptUnnamed } from "../../overlay/src/endgame.js";
import { PAIR_WAIT_MS, freshCopy, pasteProblem, pasteProblemText, webPairUrl } from "../../overlay/src/paste.js";
import { PAIRING_TTL_MS } from "../../server/overlay/pairing.js";
import { directToolFromSearch } from "../../src/guides/routes.js";
import { decodeOverlayLink, encodeOverlayLink, overlayPairKey, type OverlayLink } from "../../shared/overlayLink.js";

/**
 * Luis, 4-12-2026: pulsó «Pegar mi personaje» sin haber copiado antes el código
 * en la web. El aviso tiene que decir el paso que falta.
 */
describe("overlay: pegar sin el código copiado", () => {
  it("nada copiado", () => {
    expect(pasteProblem("")).toBe("empty");
    expect(pasteProblem("  \r\n ")).toBe("empty");
    expect(pasteProblemText("empty")).toContain("No tienes nada copiado");
  });

  it("un código de Path of Building se reconoce: el overlay lo manda a leer a la web", () => {
    const pob = `eNrtPdly2zi2${"Ab3_-".repeat(400)}`;
    expect(decodeOverlayLink(pob)).toBeNull();
    expect(pasteProblem(pob)).toBe("pob");
    expect(pasteProblem(`  ${pob}\n`)).toBe("pob");
    expect(pasteProblemText("pob")).toContain("Path of Building");
  });

  it("cualquier otra cosa", () => {
    expect(pasteProblem("hola, qué tal")).toBe("other");
    expect(pasteProblem("eNorme problema")).toBe("other");
    expect(pasteProblemText("other")).toContain("no es un código de Path of Building");
  });

  it("todos los avisos dicen dónde se copia y dan el camino de la web", () => {
    for (const problem of ["empty", "other"] as const) {
      expect(pasteProblemText(problem)).toContain("Tráelo de la web");
      expect(pasteProblemText(problem)).toContain("Path of Building 2");
    }
  });

  it("el código de verdad no es un problema: se lee", () => {
    const code = encodeOverlayLink({
      v: 1,
      name: "Warincoming",
      level: 75,
      day: "2026-12-04",
      res: { fire: 75, cold: 75, lightning: 60, chaos: 10 },
      life: 1800,
      lifeTarget: 1700,
      todo: [],
      passives: [],
    });
    expect(decodeOverlayLink(code)?.name).toBe("Warincoming");
  });

  it("«Traer mi personaje» abre la web con su clave, y la web la entiende", () => {
    const key = "0123456789abcdef".repeat(2);
    const url = new URL(webPairUrl(key));
    expect(url.origin).toBe("https://exilecopilot.com");
    expect(overlayPairKey(url.hash)).toBe(key);
    // La clave no viaja al servidor con la dirección.
    expect(url.search).not.toContain(key);
    expect(directToolFromSearch(url.search)).toBe("overlay-character");
    // El overlay no deja de esperar antes de que la web olvide la clave.
    expect(PAIR_WAIT_MS).toBe(PAIRING_TTL_MS);
  });

  it("lo copiado en la web solo cuenta si trae algo nuevo", () => {
    const mine: OverlayLink = {
      v: 1,
      name: "Arquera",
      level: 80,
      day: "2027-01-02",
      res: { fire: 75, cold: 75, lightning: 60, chaos: 10 },
      life: 1800,
      lifeTarget: 1700,
      todo: [],
      passives: [],
      sync: "a".repeat(32),
    };
    expect(freshCopy(null, null)).toBe(false);
    expect(freshCopy(mine, null)).toBe(true);
    // El que ya se trajo sigue en el portapapeles: al pulsar «Cambiar» hay que ir a la web.
    expect(freshCopy(mine, mine)).toBe(false);
    expect(freshCopy({ ...mine, life: 1900 }, mine)).toBe(true);
    expect(freshCopy({ ...mine, life: 1500, day: "2027-01-01" }, mine)).toBe(false);
    expect(freshCopy({ ...mine, name: "Duelista", sync: "b".repeat(32) }, mine)).toBe(true);
  });

  it("lo traído sin saber el nombre pasa al primer personaje que se nombra, y a ninguno más", () => {
    expect(adoptUnnamed({ "": 1 }, "Gritona")).toEqual({ Gritona: 1 });
    expect(adoptUnnamed({ "": 1, Gritona: 2 }, "Gritona")).toEqual({ Gritona: 2 });
    expect(adoptUnnamed({ Gritona: 2 }, "Otra")).toEqual({ Gritona: 2 });
    expect(adoptUnnamed({ "": 1 }, null)).toEqual({ "": 1 });
  });
});
