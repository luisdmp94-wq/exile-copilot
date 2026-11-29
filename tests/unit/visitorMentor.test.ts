import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { assessMentorReadiness } from "../../shared/characterReadiness.js";
import { RecommendationMemorySchema } from "../../shared/domain.js";
import { MentorQueryRequestSchema } from "../../shared/mentorQuery.js";
import { VISITOR_PROFILE_ID, isVisitorProfile, visitorProfile } from "../../shared/visitorProfile.js";

/**
 * La portada del Mentor (plan de lanzamiento, paso 1): quien no tiene
 * personaje también pregunta. El servidor recibe un «visitante» que no afirma
 * nada y contesta solo lo que es del juego.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const config = { ...loadConfig({}), poeNinjaOffline: true };
const deps = {
  priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
  selector: null,
  gems,
  guides: loadGuideKnowledge(),
};
const memory = RecommendationMemorySchema.parse({
  revision: "journal-memory-v1:0000000000000000",
  primaryEntry: null,
  recentCompleted: [],
});

const ask = (question: string, lang: "es" | "en" = "es") =>
  answerMentorQuery(
    {
      question,
      profile: visitorProfile("0.5.5", ""),
      budget: null,
      goal: { kind: "balanced" },
      league: "",
      patch: "0.5.5",
      memory,
      gameOnly: true,
      lang,
    },
    deps,
  );

describe("el visitante sin personaje", () => {
  it("no afirma nada del personaje: clase desconocida, sin equipo ni habilidades", () => {
    const visitor = visitorProfile("0.5.5", "Runes of Aldur");
    expect(visitor.id).toBe(VISITOR_PROFILE_ID);
    expect(visitor.characterClass).toBe("Desconocida");
    expect(visitor.items).toEqual([]);
    expect(visitor.skills).toEqual([]);
    expect(isVisitorProfile(visitor)).toBe(true);
    expect(isVisitorProfile(null)).toBe(false);
    expect(assessMentorReadiness(visitor).ready).toBe(false);
  });

  it("cabe en una pregunta al Mentor tal como la valida el servidor", () => {
    const request = MentorQueryRequestSchema.safeParse({
      question: "¿Qué es el espíritu?",
      profile: visitorProfile("0.5.5", ""),
      budget: null,
      goal: { kind: "balanced" },
      league: "",
      patch: "0.5.5",
      gameOnly: true,
    });
    expect(request.success).toBe(true);
  });
});

describe("el Mentor contesta al visitante las dudas del juego", () => {
  // Las tres preguntas de ejemplo de la portada, en los dos idiomas.
  it.each([
    ["¿Qué build me hago para empezar?", "es", "Paso 1, el arma manda"],
    ["¿Cómo mato al jefe del acto 1?", "es", "Fase 1"],
    ["¿En qué gasto un Orbe exaltado?", "es", "Mejora un objeto raro"],
    ["What build should I make to start?", "en", "Step 1, the weapon decides"],
    ["How do I beat the act 1 boss?", "en", "Phase 1"],
    ["What do I spend an Exalted Orb on?", "en", "Augments a Rare item"],
  ] as const)("«%s»", async (question, lang, expected) => {
    const answer = await ask(question, lang);
    expect(answer.intent).not.toBe("unsupported");
    expect(answer.answer).toContain(expected);
  });

  it("lo que pide un personaje no se contesta en general: dice que le falta", async () => {
    const answer = await ask("¿Qué mejoro ahora?");
    expect(answer.intent).toBe("next_improvement");
    expect(answer.answer).toContain("necesito tu equipo");
    expect(answer.nextAction ?? null).toBeNull();
  });

  it("lo que no sabe, lo dice sin inventar", async () => {
    const answer = await ask("¿Qué clase es mejor para empezar?");
    expect(answer.intent).toBe("unsupported");
    expect(answer.answer).toContain("no me lo voy a inventar");
  });
});
