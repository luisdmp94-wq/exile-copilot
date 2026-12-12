import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parsePreview } from "../../scripts/refresh-gem-preview.poe2db.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { PREVIEW_NOTE, beforeOneZero, loadGemPreview, missingPreviewGems, withGemPreview } from "../../server/advice/gemPreview.js";
import { classStarterGems } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { namesPreviewGem, previewGemNames, withPreviewNotice } from "../../server/mentor/previewNotice.js";
import { skillChoices } from "../../server/mentor/skillChoiceQuestions.js";
import { starterSkills } from "../../shared/skillChoice.js";
import { GemDataSchema, supportCandidates, type GemData } from "../../shared/supportGemAdvice.js";

/**
 * Avance de las gemas de la 1.0 (8-12-2026). Hasta que los archivos del juego
 * traigan el parche, las gemas del Duelista y de la Sombra salen de la página
 * de avance de poe2db (`npm run data:gems:avance`) y se añaden a las del juego.
 */
const game = GemDataSchema.parse(
  JSON.parse(readFileSync(fileURLToPath(new URL("../../server/data/gems.es.json", import.meta.url)), "utf8")),
);
const preview = loadGemPreview();
const data = loadGemData();
const locale = loadEnglishGemLocale();
const gems = { data, locale };
const names = (list: ReadonlyArray<{ name: string }>) => list.map((entry) => entry.name).sort();

describe("avance de las gemas de la 1.0", () => {
  it("el día que el juego traiga la 1.0, el avance sobra: borrar server/data/gemsPreview.json", () => {
    // Con los datos del juego en 1.x ya no se usa. Esta prueba salta para que el archivo no se quede.
    if (!beforeOneZero(game.patch)) expect(preview, "npm run data:gems ya leyó la 1.0: borra server/data/gemsPreview.json").toBeNull();
  });

  it("el Duelista empieza con las cuatro primeras de espada y la Sombra con las tres de daga", () => {
    if (!preview || !beforeOneZero(game.patch)) return;
    expect(names(classStarterGems(data, "Duelista"))).toEqual(["Bloodied Blade", "Charged Slash", "Engage", "Sand Scour"]);
    expect(names(classStarterGems(data, "Shadow"))).toEqual(["Ethereal Knives", "Shroud", "Viper Strike"]);
    // Los botones del alta salen de la misma lista y llevan la marca de avance.
    const buttons = starterSkills(skillChoices(data, locale, "es"), "Sombra");
    expect(names(buttons)).toEqual(["Ethereal Knives", "Shroud", "Viper Strike"]);
    expect(buttons.every((skill) => skill.preview === true && skill.summary.length > 20)).toBe(true);
    // Las de siempre no la llevan.
    expect(starterSkills(skillChoices(data, locale, "es"), "Guerrero").some((skill) => skill.preview)).toBe(false);
  });

  it("solo entra en un grupo de tallado la gema de la que se sabe a qué nivel se talla", () => {
    if (!preview) return;
    for (const gem of preview.skills) if (gem.cutGroups.length > 0) expect(gem.grade, gem.name).not.toBeNull();
    // Las trampas son de la Sombra, en su propio grupo.
    expect(preview.skills.filter((gem) => gem.cutGroups.includes("Trampa")).length).toBeGreaterThanOrEqual(6);
    for (const gem of [...preview.skills, ...preview.supports]) expect(gem.description.length, gem.name).toBeGreaterThan(10);
  });

  it("una gema que el juego ya trae no se toca, y con el juego en 1.x no se añade nada", () => {
    if (!preview) return;
    const withOne: GemData = {
      ...game,
      skills: [...game.skills, { ...game.skills[0], slug: "Viper_Strike", name: "Golpe de víbora" }],
    };
    const merged = withGemPreview(withOne, preview);
    expect(merged.skills.filter((skill) => skill.slug === "Viper_Strike").map((skill) => skill.name)).toEqual(["Golpe de víbora"]);
    expect(missingPreviewGems(preview, { ...game, patch: "1.0.0.3" })).toEqual({ skills: [], supports: [] });
    expect(withGemPreview({ ...game, patch: "1.0.0.3" }, preview).skills).toHaveLength(game.skills.length);
    // Explosive Grenade ya estaba en la 0.5.5: sigue con su nombre en español.
    expect(data.skills.filter((skill) => skill.slug === "Explosive_Grenade")).toHaveLength(1);
    expect(data.skills.find((skill) => skill.slug === "Explosive_Grenade")?.preview).toBeUndefined();
  });

  it("el inglés y el español añaden las mismas", () => {
    for (const gem of [...data.skills, ...data.supports].filter((entry) => entry.preview)) {
      expect(locale.entries.get(gem.slug)?.name, gem.slug).toBe(gem.name);
    }
  });

  it("las asistencias del avance se conocen, pero las reglas no las aconsejan", () => {
    if (!preview || !beforeOneZero(game.patch)) return;
    expect(data.supports.find((support) => support.slug === "Elemental_Penetration")?.preview).toBe(true);
    for (const skill of data.skills.filter((entry) => !entry.preview).slice(0, 60)) {
      const picked = supportCandidates(data, { skill, attributes: ["Fue", "Des", "Int"], maxGrade: 5 });
      expect(picked.filter((candidate) => candidate.support.preview).map((candidate) => candidate.support.name), skill.name).toEqual([]);
    }
  });
});

describe("el Mentor dice que es un avance", () => {
  const previewNames = previewGemNames(gems);

  it("si la respuesta nombra una gema del avance, lo dice al final, junto a «de dónde sale»", () => {
    if (previewNames.length === 0) return;
    const rules = "Sale de los datos del juego y de reglas fijas, sin IA.";
    const answer = `Tu clase empieza con espada:\n• Engage (nivel de gema 1): Stab forward.\n\n${rules}`;
    const marked = withPreviewNotice(answer, gems, "es");
    expect(marked.startsWith("Tu clase empieza con espada")).toBe(true);
    expect(marked.endsWith(`${rules} ${PREVIEW_NOTE.es}`)).toBe(true);
    // No lo dice dos veces, y sin esa línea lo deja en un párrafo aparte.
    expect(withPreviewNotice(marked, gems, "es")).toBe(marked);
    expect(withPreviewNotice("Cyclone gira y pega alrededor.", gems, "es")).toBe(`Cyclone gira y pega alrededor.\n\n${PREVIEW_NOTE.es}`);
    expect(withPreviewNotice("With a sword:\n• Cyclone (gem level 7): Channel to spin rapidly.", gems, "en")).toContain(PREVIEW_NOTE.en);
    expect(withPreviewNotice("Blade Vortex pulls blades into orbit.", gems, "en")).toContain(PREVIEW_NOTE.en);
  });

  it("una respuesta sin gemas del avance se queda igual", () => {
    const answer = "Con maza: Destrozahuesos, Embate rodante y Terremoto. El detonador se usa al final.";
    expect(withPreviewNotice(answer, gems, "es")).toBe(answer);
    expect(withPreviewNotice(answer, null, "es")).toBe(answer);
  });

  it("ningún texto de las gemas del juego se confunde con una gema del avance", () => {
    // Nombres como «Detonate» o «Gouge» son también palabras del inglés («Detonate Dead»): se comprueba con
    // todos los textos de la 0.5.5, cada idioma con los suyos y dichos como los dice el Mentor en una lista.
    const clashes: string[] = [];
    for (const gem of [...game.skills, ...game.supports]) {
      const english = locale.entries.get(gem.slug);
      const spanish = `• ${gem.name} (nivel de gema 1): ${gem.description}\n${gem.effects.join("\n")}`;
      const inEnglish = english ? `• ${english.name} (gem level 1): ${english.description}\n${english.effects.join("\n")}` : "";
      for (const name of previewNames) {
        if (namesPreviewGem(spanish, [name], "es")) clashes.push(`${name} en ${gem.slug} (es)`);
        if (namesPreviewGem(inEnglish, [name], "en")) clashes.push(`${name} en ${gem.slug} (en)`);
      }
    }
    expect(clashes).toEqual([]);
  });
});

describe("lector de la página de avance de poe2db", () => {
  const card = (inner: string) => `<div class="col"><div class="d-flex"><div class="flex-grow-1 ms-2">${inner}</div></div></div>`;
  const html = `<h5>Conquerors of Wraeclast Gem /3 </h5>${card(
    '<div><a class="gemitem" href="/us/Shroud">Shroud</a></div><div class="default">Spell</div>Texto de la 0.5.5.',
  )}${card(
    '<div><a class="GemItem" href="Viper_Strike">Viper Strike</a></div><div>Attack</div><div><div class="property">AoE, Melee, Strike, [Fragment]</div>' +
      "<div class=\"property\">Tier: <span class='colourDefault'>1</span></div><div class=\"property\">Level: <span class='colourDefault'>13</span></div>" +
      '<div class="requirements">Requires:  <span class="colourDefault">Level 52</span>, <span class="colourDefault">51 Dex</span>, <span class="colourDefault">51 Int</span></div>' +
      '<div class="requirements">Requires:  <span class="colourDefault"> Dagger</span></div><div class="separator"></div>' +
      '<div class="secDescrText">Perform a noxious stab after a shofr delay. Inflicts [SpectralImpale|Spectral Impales].</div>' +
      '<div class="explicitMod">Hits inflict Poison</div>Additional Effects From Quality:<div class="explicitMod">(0-20)% more</div></div>',
  )}${card(
    '<div><a class="GemItem" href="Conceal">Conceal</a></div><div><span class="KeywordPopups">Support</span></div><div><div class="property"></div>' +
      "<div class=\"property\">Category: <span class='colourDefault'>Conceal</span></div><div class=\"property\">Cost Multiplier: <span class='colourDefault'>110%</span></div>" +
      '<div class="requirements">Support Requirements: <span class="colourDefault">+5 Dex (5)</span></div>' +
      '<div class="secDescrText">Supports Skills which can put you into Stealth.</div></div>',
  )}`;

  it("lee nombre, etiquetas en español, nivel de tallado, arma y texto; salta las fichas de la 0.5.5", () => {
    const { gems: read, skipped, unknownTags } = parsePreview(html);
    expect(skipped).toEqual(["Shroud"]);
    expect(unknownTags).toEqual(["Fragment"]);
    expect(read).toHaveLength(2);
    expect(read[0]).toMatchObject({
      slug: "Viper_Strike",
      kind: "skill",
      attribute: null,
      grade: 1,
      tags: ["Ataque", "AdE", "Cuerpo a cuerpo", "Golpe"],
      cutGroups: ["Daga"],
      weapon: "Dagger",
      shownLevel: "13",
      description: "Perform a noxious stab after a short delay. Inflicts Spectral Impales.",
      effects: ["Hits inflict Poison"],
    });
    expect(read[1]).toMatchObject({ slug: "Conceal", kind: "support", attribute: "Des", grade: null, category: "Conceal", costMultiplier: "110%" });
  });
});
