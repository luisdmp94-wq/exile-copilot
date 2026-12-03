import { describe, expect, it } from "vitest";
import { converter, parseStatDescriptionFile, StatDescriptionLibrary, type StatValue } from "../../scripts/lib/statDescriptions";

// Archivos de frases de juguete, con la forma de los `.csd` del juego.
const TAB = "\t";
const lines = (...rows: string[]) => rows.join("\n");

const GENERAL = lines(
  "description",
  `${TAB}1 base_skill_effect_duration`,
  `${TAB}1`,
  `${TAB}${TAB}# "Duration is {0} seconds" milliseconds_to_seconds_2dp_if_required 1`,
  `${TAB}lang "Spanish"`,
  `${TAB}1`,
  `${TAB}${TAB}# "La duración es de {0} segundos" milliseconds_to_seconds_2dp_if_required 1`,
  `${TAB}lang "French"`,
  `${TAB}1`,
  `${TAB}${TAB}# "La durée est de {0} secondes" milliseconds_to_seconds_2dp_if_required 1`,
  "description",
  `${TAB}1 number_of_chains`,
  `${TAB}3`,
  `${TAB}${TAB}# table_only "Chains@{0}"`,
  `${TAB}${TAB}1 "Chains {0} time"`,
  `${TAB}${TAB}2|# "Chains {0} times"`,
  `${TAB}lang "Spanish"`,
  `${TAB}3`,
  `${TAB}${TAB}# table_only "Encadenamientos@{0}"`,
  `${TAB}${TAB}1 "Se encadena {0} vez"`,
  `${TAB}${TAB}2|# "Se encadena {0} veces"`,
  "description",
  `${TAB}1 damage_+%_final`,
  `${TAB}2`,
  `${TAB}${TAB}1|# "{0}% more Damage"`,
  `${TAB}${TAB}#|-1 "{0}% less Damage" negate 1`,
  `${TAB}lang "Spanish"`,
  `${TAB}2`,
  `${TAB}${TAB}1|# "{0}% más de daño"`,
  `${TAB}${TAB}#|-1 "{0}% menos de daño" negate 1`,
  "description",
  `${TAB}2 minimum_fire_damage maximum_fire_damage`,
  `${TAB}1`,
  `${TAB}${TAB}# # "Deals {0} to {1} [Fire] Damage"`,
  `${TAB}lang "Spanish"`,
  `${TAB}1`,
  `${TAB}${TAB}# # "Inflige de {0} a {1} de daño de [Fire|fuego]"`,
  "description",
  `${TAB}1 only_english_stat`,
  `${TAB}1`,
  `${TAB}${TAB}# "Only in English {0}"`,
  "no_description hidden_everywhere",
);

const OWN = lines(
  'include "general.csd"',
  "no_description number_of_chains",
  "description",
  `${TAB}1 active_skill_base_area_of_effect_radius`,
  `${TAB}1`,
  `${TAB}${TAB}# "Explosion radius is {0} metres" divide_by_ten_1dp_if_required 1`,
  `${TAB}lang "Spanish"`,
  `${TAB}1`,
  `${TAB}${TAB}# "El radio de la explosión es de {0} metros" divide_by_ten_1dp_if_required 1`,
);

const library = () => new StatDescriptionLibrary((path) => (path === "general.csd" ? GENERAL : OWN));
const values = (entries: Record<string, StatValue>) => new Map(Object.entries(entries));
const texts = (root: string, entries: Record<string, StatValue>, lang: "Spanish" | "English" = "Spanish") =>
  library()
    .translator(root)
    .translate(values(entries), lang)
    .lines.map((line) => line.text);

describe("traductor de efectos de gemas (frases .csd del juego)", () => {
  it("lee descripciones, idiomas e include, y solo guarda inglés y español", () => {
    const file = parseStatDescriptionFile(OWN);
    expect(file.includes).toEqual(["general.csd"]);
    expect(file.hidden.has("number_of_chains")).toBe(true);
    expect(StatDescriptionLibrary.includesOf(OWN)).toEqual(["general.csd"]);
    expect(JSON.stringify([...parseStatDescriptionFile(GENERAL).byStat.values()])).not.toContain("secondes");
  });

  it("convierte milisegundos y décimas, y quita los ceros que sobran", () => {
    expect(texts("general.csd", { base_skill_effect_duration: 8000 })).toEqual(["La duración es de 8 segundos"]);
    expect(texts("general.csd", { base_skill_effect_duration: 200 })).toEqual(["La duración es de 0.2 segundos"]);
    expect(texts("own.csd", { active_skill_base_area_of_effect_radius: 22 })).toEqual(["El radio de la explosión es de 2.2 metros"]);
  });

  it("elige la variante por el valor: singular, plural y «menos» con el signo cambiado", () => {
    expect(texts("general.csd", { number_of_chains: 1 })).toEqual(["Se encadena 1 vez"]);
    expect(texts("general.csd", { number_of_chains: 3 })).toEqual(["Se encadena 3 veces"]);
    expect(texts("general.csd", { "damage_+%_final": -25 })).toEqual(["25% menos de daño"]);
    expect(texts("general.csd", { "damage_+%_final": 40 })).toEqual(["40% más de daño"]);
  });

  it("no usa las variantes de la tabla de detalles (table_only)", () => {
    expect(texts("general.csd", { number_of_chains: 2 }).join(" ")).not.toContain("@");
  });

  it("escribe los rangos del nivel 1 al 20 entre paréntesis, de menor a mayor", () => {
    expect(texts("general.csd", { minimum_fire_damage: [4, 121], maximum_fire_damage: [6, 181] })).toEqual([
      "Inflige de (4—121) a (6—181) de daño de [Fire|fuego]",
    ]);
    expect(texts("general.csd", { "damage_+%_final": [-49, -35] })).toEqual(["(35—49)% menos de daño"]);
  });

  it("lo que dice un archivo manda sobre lo que hereda: puede esconder una frase", () => {
    expect(texts("own.csd", { number_of_chains: 2, base_skill_effect_duration: 4000 })).toEqual(["La duración es de 4 segundos"]);
  });

  it("las frases heredadas van antes que las propias, cada una en el orden de su archivo", () => {
    expect(texts("own.csd", { active_skill_base_area_of_effect_radius: 20, "damage_+%_final": 10, base_skill_effect_duration: 1000 })).toEqual([
      "La duración es de 1 segundos",
      "10% más de daño",
      "El radio de la explosión es de 2 metros",
    ]);
  });

  it("sin traducción al español enseña el inglés, como el juego; lo oculto y lo desconocido no salen", () => {
    const result = library()
      .translator("general.csd")
      .translate(values({ only_english_stat: 5, hidden_everywhere: 1, unknown_stat: 1, zero_stat: 0 }), "Spanish");
    expect(result.lines.map((line) => line.text)).toEqual(["Only in English 5"]);
    expect(result.untranslated).toEqual(["unknown_stat"]);
  });

  it("conoce los conversores del juego y dice cuáles no", () => {
    expect(converter("negate")!(-5)).toBe(5);
    expect(converter("per_minute_to_per_second")!(120)).toBe(2);
    expect(converter("divide_by_one_hundred")!(250)).toBe(2.5);
    expect(converter("milliseconds_to_seconds_2dp_if_required")!(750)).toBe(0.75);
    expect(converter("conversor_inventado")).toBeNull();
  });
});
