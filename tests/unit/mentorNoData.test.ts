import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { MentorAiError, type MentorDecisionSelector } from "../../server/mentor/mentorAi.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import type { MentorWriteDecision } from "../../server/mentor/mentorWriter.js";
import { noDataTopicsIn, startsWithNoDataNotice } from "../../server/mentor/noDataTopics.js";
import { unansweredReason } from "../../server/mentorUnanswered.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { ASCENDANCY_SPANISH } from "../../shared/classNames.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { visitorProfile } from "../../shared/visitorProfile.js";

/**
 * El Mentor dice cuándo no tiene datos (1-12-2026). Caso real del 30-11:
 * «estoy muriendo contra los bosses en los rituales…» recibía «sube las
 * resistencias» como si la hubiera entendido. Ahora lo dice primero y después
 * da el consejo de siempre, sin inventar nada.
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
const ejemplo = CharacterProfileSchema.parse(
  JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")),
);

const REAL = "estoy muriendo contra los bosses en los rituales, sale más de un boss y me es complicado sobrevivir en espacios pequeños";

const askVisitor = (question: string, lang: "es" | "en" = "es") =>
  answerMentorQuery(
    { question, profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true, lang },
    deps,
  );
const askExample = (question: string, extra: Partial<Parameters<typeof answerMentorQuery>[0]> = {}, selector: MentorDecisionSelector | null = null) =>
  answerMentorQuery(
    { question, profile: ejemplo, budget: null, goal: { kind: "balanced" }, league: "", patch: ejemplo.patch, memory, ...extra },
    { ...deps, selector },
  );

describe("la pregunta nombra algo de lo que no hay datos", () => {
  it("la pregunta real de los rituales: primero lo dice y después da el consejo del personaje", async () => {
    const answer = await askExample(REAL);
    const sinRituales = await askExample(REAL.replace("en los rituales", "en una zona"));
    expect(answer.intent).not.toBe("unsupported");
    expect(answer.answer.startsWith("De los rituales no tengo datos todavía. Te contesto con lo que sí sé.\n\n")).toBe(true);
    // El consejo es el mismo que sin nombrarlos: no se inventa nada de rituales.
    expect(answer.answer.split("\n\n").slice(1).join("\n\n")).toBe(sinRituales.answer);
    expect(answer.nextAction?.text).toBe(sinRituales.nextAction?.text);
    expect(sinRituales.answer).not.toContain("no tengo datos");
  });

  it("sin personaje también, y en inglés", async () => {
    expect((await askVisitor(REAL)).answer.startsWith("De los rituales no tengo datos todavía.")).toBe(true);
    expect((await askVisitor("I keep dying to the ritual bosses", "en")).answer.startsWith("I have no data on rituals yet. Here is what I do know.")).toBe(true);
  });

  it("dos temas van en la misma frase", async () => {
    expect((await askVisitor("me matan en las brechas y en el delirio")).answer.startsWith("De las brechas y del delirio no tengo datos todavía.")).toBe(true);
  });

  it("un «no lo sé» no se repite: nombra el tema en su primera frase", async () => {
    const answer = await askVisitor("¿qué son los rituales?");
    expect(answer.intent).toBe("unsupported");
    expect(answer.answer.startsWith("De los rituales no tengo datos todavía, y no me lo voy a inventar. Lo que sí sé decirte:")).toBe(true);
    expect(answer.answer).not.toContain("Esto aún no lo sé");
    expect((await askVisitor("what is the abyss?", "en")).answer.startsWith("I have no data on the abyss yet, and I won't make it up.")).toBe(true);
  });

  it("con la IA redactando, el aviso va delante igual", async () => {
    const write = vi.fn(async (): Promise<MentorWriteDecision> => {
      throw new MentorAiError("sin cupo; se usaron las reglas.");
    });
    const selector: MentorDecisionSelector = {
      name: "ia-de-prueba",
      select: vi.fn(async () => {
        throw new MentorAiError("no debería elegir; se usaron las reglas.");
      }),
      route: vi.fn(async () => ({ topic: "none" as const, skill: null, support: null, wish: null })),
      write,
    };
    const answer = await askExample(REAL, {}, selector);
    expect(write).toHaveBeenCalledTimes(1);
    expect(answer.answer.startsWith("De los rituales no tengo datos todavía.")).toBe(true);
    expect(answer.answer.match(/no tengo datos todavía/g)).toHaveLength(1);
  });

  it("la joya de Luis (2-12-2026): la IA no la manda a otra regla", async () => {
    // En la web publicada la IA la tomó por una gema y contestó de asistencias.
    const route = vi.fn(async () => ({ topic: "support_gems" as const, skill: null, support: null, wish: null }));
    const selector: MentorDecisionSelector = {
      name: "ia-de-prueba",
      select: vi.fn(async () => {
        throw new MentorAiError("no debería elegir; se usaron las reglas.");
      }),
      route,
      write: vi.fn(async (): Promise<MentorWriteDecision> => ({ intro: "Mira.", fichas: ["f1"], cierre: null, enough: true })),
    };
    const question = "Tengo un hueco de joya para mi liche que busco en ella?";
    for (const ask of [askExample(question, {}, selector), askExample(question, { profile: visitorProfile("0.5.5", ""), gameOnly: true }, selector)]) {
      const answer = await ask;
      expect(answer.answer).toMatch(/^De las joyas no tengo datos todavía, y no me lo voy a inventar\./);
      expect(answer.answer).not.toMatch(/asistencia pongo|grado/);
    }
    expect(route).not.toHaveBeenCalled();
    // «Orbe de joyero» no es una joya.
    expect(noDataTopicsIn("para que sirve el orbe de joyero", gems)).toEqual([]);
    expect(noDataTopicsIn("what does a jeweller's orb do", gems)).toEqual([]);
  });

  it("un botón de la web no es una pregunta escrita", async () => {
    const answer = await askExample("¿Qué mejoro ahora en los rituales?", { intentHint: "next_improvement" });
    expect(answer.answer).not.toContain("no tengo datos");
  });

  it("se apunta como «sin datos» para saber qué ficha falta", async () => {
    expect(unansweredReason(await askExample(REAL), REAL, false)).toBe("sin-datos");
    expect(unansweredReason(await askVisitor("¿qué son los rituales?"), "¿qué son los rituales?", false)).toBe("sin-datos");
    expect(startsWithNoDataNotice("Sube las resistencias: de fuego no tengo datos todavía.")).toBe(false);
  });
});

describe("lo que sí tiene datos no lleva el aviso", () => {
  it.each([
    "¿qué asistencia le pongo a Sacrificio ritual?",
    "¿cómo mato a Cirio, el Ritual viviente?",
    "¿hago el ritual opcional del pantano en el acto 3?",
    "soy ritualista, ¿qué habilidad me cojo?",
    "¿Por qué muero tanto?",
    "¿qué hay en el endgame, cómo funcionan los mapas?",
    "what support gem for Into the Breach?",
  ])("«%s»", async (question) => {
    expect(noDataTopicsIn(question, gems)).toEqual([]);
    expect((await askVisitor(question)).answer).not.toContain("no tengo datos todavía");
  });

  it("ninguna gema ni ninguna clase se toma por un tema sin datos", () => {
    const names = [
      ...gems.data.skills.map((skill) => skill.name),
      ...gems.data.supports.map((support) => support.name),
      ...[...gems.locale.entries.values()].map((entry) => entry.name),
      ...Object.keys(ASCENDANCY_SPANISH),
      ...Object.values(ASCENDANCY_SPANISH),
    ];
    expect(names.length).toBeGreaterThan(500);
    const taken = names.filter((name) => noDataTopicsIn(`¿qué le pongo a ${name}?`, gems).length > 0);
    expect(taken).toEqual([]);
  });

  it("una gema con la palabra y, además, el tema: el tema sí cuenta", () => {
    expect(noDataTopicsIn("¿me vale Sacrificio ritual para los rituales?", gems).map((topic) => topic.id)).toEqual(["ritual"]);
  });
});
