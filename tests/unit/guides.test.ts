import { describe, expect, it } from "vitest";
import { ACT_FOUR_GUIDE } from "../../src/guides/actFour.js";
import { ACT_FOUR_GUIDE_EN } from "../../src/guides/actFourEn.js";
import { GUIDES, GUIDES_EN, findGuide, guideSlugFromPath } from "../../src/guides/index.js";

describe("guías por acto", () => {
  it.each(GUIDES.map((guide) => [guide.slug, guide] as const))(
    "%s: cada consejo cita fuentes que existen en su lista",
    (_slug, guide) => {
      const known = new Set(guide.sources.map((source) => source.id));
      const tips = [
        ...guide.essentials,
        ...(guide.route ?? []),
        ...guide.blocks.flatMap((block) => [...block.tips, ...(block.more ?? [])]),
      ];
      for (const tip of tips) {
        expect(tip.sourceIds.length, tip.text).toBeGreaterThan(0);
        for (const id of tip.sourceIds) expect(known.has(id), `${id} en «${tip.text}»`).toBe(true);
      }
    },
  );

  it.each(GUIDES.map((guide) => [guide.slug, guide] as const))(
    "%s: «Lo esencial» se queda en cuatro líneas",
    (_slug, guide) => {
      expect(guide.essentials.length).toBeLessThanOrEqual(4);
    },
  );

  it.each(GUIDES.map((guide) => [guide.slug, guide] as const))(
    "%s: la ruta dice qué importa y qué se puede saltar",
    (_slug, guide) => {
      for (const step of guide.route ?? []) {
        expect(["clave", "recomendable", "historia"], step.zone).toContain(step.priority);
        // Lo clave nombra su recompensa permanente; lo demás no presume de una.
        expect(Boolean(step.reward), step.zone).toBe(step.priority === "clave");
      }
    },
  );

  // Luis, 24-10-2026: «demasiado texto... abruma mucho». La ruta del acto 4
  // llegó a tener pasos de 59 palabras; lo que no cabe va en `detail`, plegado.
  it.each([...GUIDES, ...GUIDES_EN].map((guide) => [`${guide.slug} (${guide.title})`, guide] as const))(
    "%s: cada paso de la ruta se lee de un vistazo",
    (_name, guide) => {
      for (const step of guide.route ?? []) {
        const words = step.text.split(/\s+/).filter(Boolean).length;
        expect(words, `${step.zone}: ${words} palabras a la vista`).toBeLessThanOrEqual(36);
      }
    },
  );

  it("lee la guía de la dirección y descarta las desconocidas", () => {
    expect(guideSlugFromPath("/guias/acto-2")).toBe("acto-2");
    expect(guideSlugFromPath("/guias/acto-2/")).toBe("acto-2");
    expect(guideSlugFromPath("/guias/acto-9")).toBeNull();
    expect(guideSlugFromPath("/")).toBeNull();
    expect(findGuide("acto-9").slug).toBe("acto-1");
  });
});

describe("enlaces directos a una herramienta", () => {
  it("?open=gems y ?open=compare, solos o con idioma y origen", async () => {
    const { directToolFromSearch } = await import("../../src/guides/routes.js");
    expect(directToolFromSearch("?open=gems")).toBe("gems");
    expect(directToolFromSearch("?lang=en&ref=reddit&open=gems")).toBe("gems");
    expect(directToolFromSearch("?open=compare")).toBe("compare");
    expect(directToolFromSearch("?abrir=gemas")).toBe("gems");
    expect(directToolFromSearch("?abrir=piezas")).toBe("compare");
    expect(directToolFromSearch("?open=GEMS ")).toBe("gems");
    expect(directToolFromSearch("?open=build")).toBe("build");
    expect(directToolFromSearch("?open=ventanita")).toBe("overlay");
    expect(directToolFromSearch("?open=personaje-overlay")).toBe("overlay-character");
    expect(directToolFromSearch("?abrir=monta")).toBe("build");
  });

  it("sin nada, o con algo que no existe, la web abre como siempre", async () => {
    const { directToolFromSearch } = await import("../../src/guides/routes.js");
    expect(directToolFromSearch("")).toBeNull();
    expect(directToolFromSearch("?lang=en&ref=reddit")).toBeNull();
    expect(directToolFromSearch("?open=estadisticas")).toBeNull();
    expect(directToolFromSearch("?open=<script>")).toBeNull();
  });
});

describe("guías: «opcional» es la zona entera, no su jefe", () => {
  // Zonas de paso obligatorias para la historia (poe2db y maxroll 0.5.5,
  // revisado el 23-11-2026). Lo opcional en ellas es el jefe o la misión.
  const ZONAS_DE_PASO: Record<number, string[]> = {
    1: ["Terrenos de caza", "Tierras de cultivo de Ogham"],
    2: ["Keth", "Valle de los titanes", "Deshar"],
    3: ["Ruinas de la jungla", "Taller de máquinas de Jiquani", "Aggorat (pasado)"],
  };

  it.each(Object.entries(ZONAS_DE_PASO))("acto %s: sus zonas de paso no se marcan opcionales", (act, zones) => {
    const guide = GUIDES.find((candidate) => candidate.act === Number(act))!;
    for (const zone of zones) {
      const step = guide.route?.find((candidate) => candidate.zone === zone);
      expect(step, zone).toBeDefined();
      expect(step!.optional, zone).toBeFalsy();
    }
  });
});

describe("guías: lo numerado va en el orden en que se encuentra", () => {
  it.each([
    ["acto-4 en español", ACT_FOUR_GUIDE, /\((\d) de 4\)/],
    ["acto-4 en inglés", ACT_FOUR_GUIDE_EN, /\((\d) of 4\)/],
  ] as const)("%s: los Trozos de mapa salen 1, 2, 3 y 4 siguiendo la ruta", (_name, guide, pattern) => {
    const numbers = (guide.route ?? []).flatMap((step) => {
      const match = pattern.exec(step.text);
      return match ? [Number(match[1])] : [];
    });
    expect(numbers).toEqual([1, 2, 3, 4]);
  });
});
