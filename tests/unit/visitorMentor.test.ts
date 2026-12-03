import { describe, expect, it, vi } from "vitest";
import { MentorAiError, type MentorDecisionSelector } from "../../server/mentor/mentorAi.js";
import type { MentorWriteDecision } from "../../server/mentor/mentorWriter.js";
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

  // 3-12-2026, aviso de una jugadora: del jefe solo salían las fases, no cómo prepararse.
  it("el jefe del acto 1, desde la portada: qué resistencia llevar y de dónde sale, antes que las fases", async () => {
    const es = (await ask("¿Cómo mato al jefe del acto 1?")).answer;
    expect(es).toMatch(/Antes de entrar:[^]*30–40 % de resistencia al hielo[^]*Beira[^]*anillo de zafiro[^]*La pelea:[^]*Fase 1/);
    const en = (await ask("How do I beat the act 1 boss?", "en")).answer;
    expect(en).toMatch(/Before you go in:[^]*30–40% cold resistance[^]*Beira[^]*Sapphire Ring[^]*The fight:[^]*Phase 1/);
  });

  // Repaso del 3-12-2026: «X me mata» daba «sin ver tu personaje no sé por qué mueres».
  it("«el verdugo me mata» nombra a un jefe: contesta su guía, no el aviso general de morir", async () => {
    for (const question of ["el verdugo me mata", "¿cómo mato al verdugo?", "no puedo con el verdugo"]) {
      const answer = (await ask(question)).answer;
      expect(answer, question).toContain("guillotina");
      expect(answer, question).not.toContain("Sin ver tu personaje");
    }
    expect((await ask("The Executioner keeps killing me", "en")).answer).toContain("guillotine");
    expect((await ask("Yama kills me", "en")).answer).toContain("pillars");
    // El jefe final por su nombre: la respuesta entera, con la preparación.
    expect((await ask("Geonor me mata")).answer).toMatch(/Antes de entrar:[^]*Beira[^]*La pelea:[^]*Fase 1/);
    // Sin nombrar a nadie, sigue el aviso de siempre.
    expect((await ask("me matan mucho en el acto 2")).answer).toContain("Sin ver tu personaje");
  });

  // Preguntas de visitantes del 2-12-2026 que acabaron en «esto aún no lo sé».
  it("«¿ese mensaje es automático?» y «¿quién ha diseñado esta página?» tienen respuesta", async () => {
    const automatic = await ask("ese mensaje es automatico?");
    expect(automatic.intent).toBe("conversation");
    expect(automatic.answer).toContain("soy un programa, no una persona");
    expect((await ask("quien ha diseñado esta pagina?")).answer).toContain("hecha por un jugador");
    expect((await ask("who made this site?", "en")).answer).toContain("made by a player");
    // «¿Quién eres?» sigue con su presentación de siempre.
    expect((await ask("quien eres")).answer).toContain("Soy el Mentor de Exile Copilot");
  });

  it("lo que pide un personaje no se contesta en general: dice que le falta", async () => {
    const answer = await ask("¿Qué mejoro ahora?");
    expect(answer.intent).toBe("next_improvement");
    expect(answer.answer).toContain("necesito tu equipo");
    expect(answer.nextAction ?? null).toBeNull();
  });

  it("lo que no sabe, lo dice sin inventar y sugiere preguntas que un visitante sí puede hacer", async () => {
    const answer = await ask("¿Dónde se farmea más rápido?");
    expect(answer.intent).toBe("unsupported");
    expect(answer.answer).toContain("Esto aún no lo sé, y no me lo voy a inventar");
    expect(answer.answer).toContain("«Guía de tu acto»");
    expect(answer.unsupported?.examples).toEqual([
      "¿Qué build me hago para empezar?",
      "¿Cómo mato al jefe del acto 1?",
      "¿En qué gasto un Orbe exaltado?",
    ]);
    expect((await ask("Where do I farm fastest?", "en")).unsupported?.examples[0]).toBe("What build should I make to start?");
  });
});

describe("cuando la IA redacta", () => {
  it("si no enseña ningún dato y las reglas tenían respuesta, sale la de las reglas", async () => {
    const write = vi.fn(async (): Promise<MentorWriteDecision> => ({
      intro: "Elige una de esas gemas y luego buscamos asistencias.",
      fichas: [],
      cierre: null,
      enough: true,
    }));
    const selector: MentorDecisionSelector = {
      name: "ia-de-prueba",
      select: vi.fn(async () => {
        throw new MentorAiError("no debería elegir; se usaron las reglas.");
      }),
      route: vi.fn(async () => ({ topic: "none" as const, skill: null, support: null, wish: null })),
      write,
    };
    // Antes era «soy nuevo, ¿por dónde empiezo?», que desde el 2-12-2026 sale tal cual, sin IA.
    const question = "¿qué es el espíritu y para qué sirve?";
    const answer = await answerMentorQuery(
      { question, profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true },
      { ...deps, selector },
    );
    expect(write).toHaveBeenCalledTimes(1);
    expect(answer.answer).toBe((await ask(question)).answer);
    expect(answer.responseMode).toBe("rules_fallback");
  });
});

describe("la conversación de quien empieza", () => {
  it("«un arco», la respuesta a «¿qué arma llevas?», lista las habilidades de arco", async () => {
    const answer = await ask("un arco");
    expect(answer.intent).not.toBe("unsupported");
    expect(answer.answer).toContain("habilidades de arco");
    // Sin ninguna habilidad todavía, primero las que antes se pueden tallar.
    expect(answer.answer).toContain("Las que antes puedes tallar:");
    const levels = [...answer.answer.matchAll(/nivel de gema (\d+)/g)].map((match) => Number(match[1]));
    expect(levels.length).toBe(5);
    expect(levels[0]).toBe(1);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
  });

  it.each(["arco", "con ballesta", "llevo una maza", "hechizos", "a bow"])("«%s» también cuenta como arma", async (reply) => {
    expect((await ask(reply)).intent).not.toBe("unsupported");
  });

  it("una frase larga que nombra un arma no se toma por esa respuesta", async () => {
    expect((await ask("el otro día vi a uno con un arco muy raro en la ciudad")).answer).not.toContain("habilidades de arco");
  });

  it("«soy nuevo, ¿por dónde empiezo?» da los tres primeros pasos, sin decir qué clase es mejor", async () => {
    const answer = await ask("soy nuevo, ¿por dónde empiezo?");
    expect(answer.intent).toBe("conversation");
    expect(answer.answer).toContain("Elige arma y habilidad principal");
    expect(answer.answer).toContain("guía del acto 1");
    expect(answer.answer).toContain("Qué clase es mejor no lo sé con datos");
    expect((await ask("I'm new, where do I start?", "en")).answer).toContain("Pick a weapon and a main skill");
  });

  // Antes caía en «¿qué mejoro?» por el «qué hacer» y pedía «tu equipo» a
  // quien aún no tiene ni personaje (control de paráfrasis del 30-11, P2).
  it.each([
    "acabo de instalar el juego y no sé ni qué hacer",
    "me acabo de bajar el juego, ¿qué hago?",
    "acabo de comprarme el poe2 y estoy perdido",
    "es la primera vez que juego, ayúdame",
    "nunca he jugado a esto, ¿qué hago primero?",
    "recién instalado, ¿qué debo hacer?",
  ])("«%s» recibe los tres primeros pasos, no «necesito tu equipo»", async (question) => {
    const answer = await ask(question);
    expect(answer.intent).toBe("conversation");
    expect(answer.answer).toContain("Elige arma y habilidad principal");
    expect(answer.answer).not.toContain("necesito tu equipo");
  });

  it("lo mismo en inglés: «just installed the game», «first time playing»", async () => {
    expect((await ask("just installed the game and I have no idea what to do", "en")).answer).toContain("Pick a weapon and a main skill");
    expect((await ask("first time playing, what should I do?", "en")).answer).toContain("Pick a weapon and a main skill");
  });

  it("comprar o no haber jugado con una cosa no es ser nuevo", async () => {
    expect((await ask("acabo de comprar un arco, ¿qué hago con él?")).answer).not.toContain("Bienvenido");
    expect((await ask("nunca he jugado con ballesta, ¿qué habilidades hay?")).answer).not.toContain("Bienvenido");
  });
});
