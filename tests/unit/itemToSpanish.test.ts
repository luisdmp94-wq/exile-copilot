import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { importBuild } from "../../server/importers/buildImporter.js";
import {
  itemToEnglish,
  itemToSpanish,
  spanishModLine,
  spanishRareName,
  withSpanishRareNames,
  type ItemTranslations,
} from "../../shared/itemTranslation.js";

const translations = JSON.parse(readFileSync("server/data/pob/item-translations.json", "utf8")) as ItemTranslations;
const realCode = deflateSync(Buffer.from(readFileSync("server/fixtures/pob2/richCharacter.synthetic.xml", "utf8"), "utf8"))
  .toString("base64")
  .replace(/\+/g, "-")
  .replace(/\//g, "_")
  .replace(/=+$/, "");
const defaults = { league: "Standard", patch: "0.5.5" };

describe("los objetos de un código de PoB2 se enseñan en español", () => {
  it("un modificador en inglés sale en español, con sus números y con mayúscula", () => {
    expect(spanishModLine("+25% to Fire Resistance", translations)).toBe("+25% a la resistencia al fuego");
    expect(spanishModLine("+73 to maximum Life", translations)).toBe("+73 a la vida máxima");
    expect(spanishModLine("30% increased Movement Speed", translations)).toBe("Velocidad de movimiento aumentada un 30%");
    expect(spanishModLine("Adds 5 to 12 Fire Damage", translations)).toBe("Agrega de 5 a 12 de daño de fuego");
    expect(spanishModLine("esto no es un modificador", translations)).toBeNull();
  });

  it("el nombre de un objeto raro se monta con las dos palabras del juego", () => {
    // Las dos piezas reales pegadas del juego en español que hay en el corpus.
    expect(spanishRareName("Phoenix Core", translations)).toBe("Núcleo de fénix");
    expect(spanishRareName("Soul Branch", translations)).toBe("Rama de alma");
    // La primera palabra concuerda con la segunda.
    expect(spanishRareName("Chimeric Clasp", translations)).toBe("Broche quimérico");
    expect(spanishRareName("Hypnotic Choker", translations)).toBe("Gargantilla hipnótica");
    // «horrible» vale para los dos géneros: el juego solo da singular y plural.
    expect(spanishRareName("Dire Visage", translations)).toBe("Máscara horrible");
    // Lo que el juego no construye así se queda sin tocar.
    expect(spanishRareName("Cord of the Fallen", translations)).toBeNull();
    expect(spanishRareName("Wretch Shell", translations)).toBeNull();
    expect(spanishRareName("Núcleo de fénix", translations)).toBeNull();
  });

  it("un personaje guardado antes pone en español los raros que tienen la base en español", () => {
    const [spanishBase, englishBase] = Object.entries(translations.bases).find(([es, en]) => es !== en)!;
    const piece = (id: string, rarity: string, name: string, baseType: string) => ({ id, rarity, name, baseType, slot: "helmet", modifiers: [], sources: [] });
    const items = [
      piece("a", "rare", "Rune Volley", spanishBase),
      // Entera en inglés: es de quien usa la web en inglés.
      piece("b", "rare", "Rune Volley", englishBase),
      // Un único que se llamara así no se toca.
      piece("c", "unique", "Rune Volley", spanishBase),
      piece("d", "rare", "Salva de runa", spanishBase),
    ] as never;
    const next = withSpanishRareNames(items, translations);
    expect(next.map((item) => item.name)).toEqual(["Salva de runa", "Rune Volley", "Rune Volley", "Salva de runa"]);
    // Ya al día: devuelve la misma lista, y así no se vuelve a guardar el personaje.
    expect(withSpanishRareNames(next, translations)).toBe(next);
  });

  it("la base, el nombre del único y el del raro se ponen en español", () => {
    const [spanishBase, englishBase] = Object.entries(translations.bases).find(([es, en]) => es !== en)!;
    const [spanishUnique, englishUnique] = Object.entries(translations.uniques).find(([es, en]) => es !== en)!;
    const item = (rarity: "rare" | "unique" | "normal", name: string) => ({
      id: "x",
      name,
      baseType: englishBase,
      slot: "ring1" as const,
      rarity,
      modifiers: [{ text: "+25% to Fire Resistance", kind: "explicit" as const, values: [25] }],
      rawText: `Rarity: RARE\n${name}\n${englishBase}`,
      sources: [],
    });
    const rare = itemToSpanish(item("rare", "Horror Visage") as never, translations);
    expect(rare.name).toBe("Máscara de horror");
    // Un nombre que el juego no construye así se queda como venía.
    expect(itemToSpanish(item("rare", "Cord of the Fallen") as never, translations).name).toBe("Cord of the Fallen");
    expect(rare.baseType).toBe(spanishBase);
    expect(rare.modifiers[0]!.text).toBe("+25% a la resistencia al fuego");
    // PoB2 vuelve a leer el texto original: no se toca.
    expect(rare.rawText).toContain(englishBase);
    expect(itemToSpanish(item("unique", englishUnique) as never, translations).name).toBe(spanishUnique);
    expect(itemToSpanish(item("normal", englishBase) as never, translations).name).toBe(spanishBase);
  });

  it("con un personaje completo de PoB2, casi todo queda en español y vuelve al mismo inglés", () => {
    const profile = importBuild(realCode, defaults, "character").profile!;
    expect(profile.items.length).toBeGreaterThan(1);
    let lines = 0;
    let translated = 0;
    let bases = 0;
    for (const item of profile.items) {
      const spanish = itemToSpanish(item, translations);
      if (spanish.baseType !== item.baseType) bases++;
      item.modifiers.forEach((modifier, index) => {
        for (const [lineIndex, original] of modifier.text.split("\n").entries()) {
          lines++;
          const shown = spanish.modifiers[index]!.text.split("\n")[lineIndex]!;
          if (shown !== original) translated++;
        }
      });
      // De vuelta a PoB2 sin el texto original: la base es la misma.
      const back = itemToEnglish({ ...spanish, rawText: undefined }, translations).text;
      expect(back).toContain(item.baseType);
    }
    expect(bases / profile.items.length).toBeGreaterThan(0.8);
    expect(translated / lines).toBeGreaterThan(0.8);
  });
});
