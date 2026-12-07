import { describe, expect, it } from "vitest";
import { answerUnknownBossQuestion } from "../../server/mentor/firstDayQuestions.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { unansweredReason } from "../../server/mentorUnanswered.js";
import type { MentorAnswer } from "../../shared/mentorQuery.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

const guides = loadGuideKnowledge();
const ask = (question: string, lang: "es" | "en" = "es") =>
  answerUnknownBossQuestion(normalizeQuestion(question), { guides, profile: null, lang, patch: "0.5.5" });

describe("«¿cómo mato a <un jefe que no está en las guías>?»", () => {
  it("dice que ese jefe no está, cuáles sí y lo que vale para cualquiera", () => {
    // Pregunta real sin respuesta (7-12-2026).
    const lines = ask("Como mato a inocencio")!.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe("No encuentro ningún jefe llamado «inocencio» en las guías de la web, y no me lo voy a inventar.");
    expect(lines[1]).toContain("los de los actos 1 a 4");
    expect(lines[1]).toContain("«¿Cómo mato al jefe del acto 1?»");
    expect(lines[2]).toMatch(/^Para cualquier jefe, toca antes el punto de control: «.*frascos.*»$/);
  });

  it("el nombre acaba donde empieza el sitio, y vale con varias palabras", () => {
    expect(ask("¿Cómo mato a Inocencio en el acto 5?")).toContain("«inocencio»");
    expect(ask("como derroto al arbitro de ceniza")).toContain("«arbitro de ceniza»");
    expect(ask("how do I kill Innocence?", "en")).toMatch(/^I can't find any boss called “innocence” in this site's guides/);
  });

  it("no se mete con los jefes que sí están ni con preguntas que no nombran a nadie", () => {
    for (const question of [
      "como mato a geonor",
      "como mato a rudja",
      "como mato al rey de las nieblas",
      "como mato al jefe",
      "como mato a los enemigos mas rapido",
      "como mato mas rapido",
      "me matan mucho",
      "que es el espiritu",
    ]) {
      expect(ask(question), question).toBeNull();
    }
    expect(ask("how do I kill the Executioner", "en")).toBeNull();
  });

  it("sigue contando como pregunta sin datos: así se sabe qué jefe falta", () => {
    for (const lang of ["es", "en"] as const) {
      const answer = {
        answer: ask(lang === "en" ? "how do I beat Innocence" : "como mato a inocencio", lang)!,
        intent: "conversation",
        responseMode: "rules",
        nextAction: null,
        unverified: [],
      } as unknown as MentorAnswer;
      expect(unansweredReason(answer, "como mato a inocencio", false), lang).toBe("sin-datos");
    }
  });
});
