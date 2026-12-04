import { describe, expect, it } from "vitest";
import { WEB_CHARACTER_URL, pasteProblem, pasteProblemText } from "../../overlay/src/paste.js";
import { directToolFromSearch } from "../../src/guides/routes.js";
import { decodeOverlayLink, encodeOverlayLink } from "../../shared/overlayLink.js";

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
    expect(pasteProblemText("other")).toContain("no es tu personaje");
  });

  it("todos los avisos mandan al botón de la web", () => {
    for (const problem of ["empty", "other"] as const) {
      expect(pasteProblemText(problem)).toContain("«Copiar … para el overlay»");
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

  it("el botón «Abrir la web» lleva a un enlace que la web entiende", () => {
    const url = new URL(WEB_CHARACTER_URL);
    expect(url.origin).toBe("https://exilecopilot.com");
    expect(directToolFromSearch(url.search)).toBe("overlay-character");
  });
});
