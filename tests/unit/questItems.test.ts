import { describe, expect, it } from "vitest";
import { answerQuestItemQuestion } from "../../server/mentor/questItems.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

const ask = (question: string, lang: "es" | "en" = "es", patch = "0.5.5") => answerQuestItemQuestion(normalizeQuestion(question), lang, patch);

describe("objetos de misión del interludio 2 (2-12-2026)", () => {
  it("la Barya de Rangeen: opcional, dónde y qué da", () => {
    const answer = ask("¿Para qué sirve la Barya de Rangeen? No la puedo destruir")!;
    expect(answer).toMatch(/^Son premios opcionales del interludio 2/);
    expect(answer).toContain("Santuario de Sel Khari");
    expect(answer).toContain("2 de estos 3 premios: anillo raro, amuleto raro o joya rara");
    expect(answer).not.toContain("Pozos sagrados");
    expect(answer).toMatch(/Sin IA\.$/);
  });

  it("el vial de agua sagrada: el pozo del Reservorio de Qimah", () => {
    const answer = ask("tengo un vial de agua sagrada y no lo puedo tirar")!;
    expect(answer).toContain("Reservorio de Qimah");
    expect(answer).toContain("orbe exaltado y un orbe de alquimia");
    expect(answer).not.toContain("Sel Khari");
  });

  it("los dos a la vez, y en inglés", () => {
    const both = ask("la barya de yoon y el vial de agua sagrada, ¿es obligatoria la misión?")!;
    expect(both).toContain("Sel Khari");
    expect(both).toContain("Qimah");
    expect(ask("what do I do with Rangeen's Barya?", "en")).toMatch(/^They're optional rewards from Interlude 2/);
  });

  it("otras baryas y otras preguntas no son esto", () => {
    expect(ask("¿qué hago con la barya de balbala?")).toBeNull();
    expect(ask("¿para qué sirve un orbe exaltado?")).toBeNull();
  });

  it("caduca con la 1.0: sin interludios, no contesta", () => {
    expect(ask("¿para qué sirve la barya de rangeen?", "es", "1.0.0")).toBeNull();
  });
});
