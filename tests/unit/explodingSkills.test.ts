import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { answerExplodingSkillsQuestion, isExplodingSkillsQuestion } from "../../server/mentor/explodingSkills.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const ask = (question: string, lang: "es" | "en" = "es") => answerExplodingSkillsQuestion(gems, question, null, lang);

describe("«¿cómo hago daño explosivo con caos?»: las habilidades que explotan", () => {
  it("reconoce la pregunta: un tipo de daño y explotar o detonar", () => {
    for (const question of [
      "como hago daño explosivo con caos?",
      "¿Hay alguna habilidad de fuego que explote?",
      "que habilidades de hielo detonan",
      "which chaos skills explode?",
      "any lightning skill that detonates",
    ]) {
      expect(isExplodingSkillsQuestion(gems, normalizeQuestion(question)), question).toBe(true);
    }
  });

  it("no se queda con lo que nombra una habilidad «explosiva» ni con las asistencias", () => {
    for (const question of [
      "como mejoro transmutacion explosiva de caos",
      "que asistencia le pongo a explosion malefica",
      "me falta daño de caos",
      "que habilidades de caos hay",
      "como hago que exploten los cadaveres",
    ]) {
      expect(isExplodingSkillsQuestion(gems, normalizeQuestion(question)), question).toBe(false);
      expect(ask(question), question).toBeNull();
    }
  });

  it("lo esencial en cuatro líneas, por cómo se consiguen, y la frase del juego plegada", () => {
    const { main, detail } = splitMentorAnswer(ask("como hago daño explosivo con caos?") ?? "");
    const lines = main.split("\n");
    expect(lines.length).toBeLessThanOrEqual(4);
    expect(lines[0]).toMatch(/^Con caos explotan o detonan \d+ habilidades\. Cómo se consiguen:$/);
    expect(main).toMatch(/• Con arco: .*Flecha de gas/);
    expect(main).toMatch(/• Sin arma concreta \(ocultismo\): .*Explosión maléfica/);
    expect(main).not.toMatch(/IA|Sale de/);
    expect(detail).toContain("Lo que dice el juego de cada una:");
    expect(detail).toMatch(/• Crecimiento tóxico: «[^»]*detonan[^»]*»/);
    expect(detail).toContain("Cuál pega más no lo calculo.");
    expect(detail).toContain("sin IA");
  });

  it("con fuego salen muchas: la frase es la que habla de explotar y el detalle no es un muro", () => {
    const fire = ask("hay alguna habilidad de fuego que explote?") ?? "";
    expect(fire).toMatch(/• Bola de fuego: «[^»]*explota[^»]*»/);
    // «Granada de gas» nombra a las «habilidades detonadoras», pero la frase que se enseña es la suya.
    expect(fire).toMatch(/• Granada de gas: «[^»]*estallar la nube en una explosión[^»]*»/);
    // Diez frases y el resto contado.
    const evidence = (splitMentorAnswer(fire).detail ?? "").split("\n").filter((line) => line.includes("«") && line.endsWith(".»"));
    expect(evidence.length).toBeLessThanOrEqual(10);
    expect(fire).toMatch(/…y \d+ más\. Todas, con su texto: en Actos, «Monta tu build»\./);
  });

  it("en inglés, con los nombres del juego", () => {
    const answer = ask("which chaos skills explode?", "en") ?? "";
    expect(answer).toMatch(/^With chaos, \d+ skills explode or detonate\. How you get them:/);
    expect(answer).toContain("With a bow:");
    expect(answer).toContain("Gas Arrow");
    expect(answer).toContain("— More detail —");
  });
});
