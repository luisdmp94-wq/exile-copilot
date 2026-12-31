import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { answerSupportCompareQuestion } from "../../server/mentor/gameQuestions.js";
import { answerWhyCombineQuestion } from "../../server/mentor/skillChoiceQuestions.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { RETIRED_SUPPORTS_1_0, RETIRED_SUPPORTS_SOURCE, isRetiredSupport, retiredSupportFate } from "../../shared/retiredSupports.js";
import { supportCandidates, type GemAttribute } from "../../shared/supportGemAdvice.js";

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const ALL: GemAttribute[] = ["Fue", "Des", "Int"];
/** Si al regenerar las gemas el juego ya no trae una, su prueba se salta: no hay nada que callar. */
const inData = (slug: string) => gems.data.supports.some((support) => support.slug === slug);

describe("asistencias que la 1.0 deja de dar", () => {
  it("reconoce el identificador de los datos y el nombre en inglés", () => {
    for (const name of ["Poison_I", "Poison II", "poison iii", "Bleed_IV", "Armour_Break_II", "Brutus_Brain", "Brutus' Brain", "Fire_Penetration_II", "Pin_III"]) {
      expect(isRetiredSupport(name), name).toBe(true);
    }
    // Las hermanas que siguen: «Pin I» pasa a llamarse «Pin», no se retira.
    for (const name of ["Pin_I", "Rapid_Attacks_II", "Bounty_I", "Persistent_Ground_II", "Chain_I", ""]) {
      expect(isRetiredSupport(name), name).toBe(false);
    }
    expect(retiredSupportFate("Armour_Break_I")).toBe("break-endurance");
    expect(retiredSupportFate("Volatility")).toBe("deleted");
    expect(retiredSupportFate("Cold_Penetration")).toBe("elemental-penetration");
    expect(retiredSupportFate("Poison_I")).toBeNull();
  });

  it("cada grupo lleva su frase de las notas oficiales de GGG", () => {
    for (const group of RETIRED_SUPPORTS_1_0) {
      expect(group.quote, group.names.join(", ")).toMatch(/no longer be obtained/i);
      // La frase nombra a la familia: no se cuela un nombre que las notas no digan.
      // Las notas oficiales escriben «Lighting Penetration», con errata: se copia tal cual.
      const quote = group.quote.replace(/^Lighting /, "Lightning ");
      expect(quote.startsWith(group.names[0]!.replace(/\s+I$/, "")), group.names[0]).toBe(true);
    }
    expect(RETIRED_SUPPORTS_SOURCE.official).toBe(true);
  });

  it("ninguna habilidad recibe como consejo una que ya no se consigue", () => {
    const offered = new Set<string>();
    for (const skill of gems.data.skills) {
      for (const { support } of supportCandidates(gems.data, { skill, maxGrade: 5, attributes: ALL })) offered.add(support.slug);
    }
    expect(offered.size).toBeGreaterThan(100);
    expect([...offered].filter(isRetiredSupport)).toEqual([]);
    // Mira las 500 habilidades: sola tarda 10-14 s, y con la batería entera en paralelo pasó de 30 (13-12-2026).
  }, 120_000);

  it.runIf(inData("Bleed_I"))("«¿me pongo Sangrado I?»: ya no se consigue, y nada de «pon la II»", () => {
    const answer = answerSupportCompareQuestion(gems, "me pongo sangrado I?", null, "es") ?? "";
    const { main, detail } = splitMentorAnswer(answer);
    expect(main.split("\n")).toHaveLength(3);
    expect(main).toMatch(/^Sangrado I, Sangrado II, Sangrado III y Sangrado IV ya no se consiguen desde la 1\.0\./);
    expect(main).toContain("las notas del parche no dicen nada");
    expect(main).toContain("¿qué asistencia le pongo a…?");
    expect(answer).not.toMatch(/pon Sangrado|pide una gema/);
    expect(main).not.toMatch(/IA|Fuente|poe2db/);
    expect(detail).toContain("pathofexile2.com/community/post/683");
    expect(detail).toContain("notas del parche 1.0.0 de Grinding Gear Games");
  });

  it.runIf(inData("Poison_II"))("lo mismo con Veneno, en español y en inglés", () => {
    expect(answerSupportCompareQuestion(gems, "que hace veneno II?", null, "es")).toMatch(/^Veneno I, Veneno II y Veneno III ya no se consiguen desde la 1\.0\./);
    expect(answerSupportCompareQuestion(gems, "should i use poison 2?", null, "en")).toMatch(
      /^Poison I, Poison II and Poison III can no longer be obtained since 1\.0\./,
    );
  });

  it.runIf(inData("Armour_Break_I"))("dice qué pasa con las que ya se tienen cuando las notas lo dicen", () => {
    expect(answerSupportCompareQuestion(gems, "me pongo rotura de armadura?", null, "es")).toContain("pasan a hacer lo mismo que «Break Endurance»");
  });

  it.runIf(inData("Rapid_Attacks_III"))("si solo se va una de la familia, se dice en su línea y no se recomienda", () => {
    const answer = answerSupportCompareQuestion(gems, "ataques rapidos 2 o 3?", null, "es") ?? "";
    expect(answer).toContain("Ataques rápidos III (ya no se consigue desde la 1.0)");
    expect(answer).toContain("Ataques rápidos II (pide una gema de asistencia sin tallar");
    expect(answer).not.toContain("pon Ataques rápidos III");
  });

  it.runIf(inData("Poison_I"))("«¿por qué combina Veneno con Flecha de gas?»: tampoco la defiende", () => {
    expect(answerWhyCombineQuestion(gems, "por que combina veneno con flecha de gas?", "es")).toMatch(/^Veneno I, Veneno II y Veneno III ya no se consiguen/);
  });
});
