import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import { isTooShortQuestion } from "../../server/mentor/conceptQuestions.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { unansweredReason } from "../../server/mentorUnanswered.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { visitorProfile } from "../../shared/visitorProfile.js";

/**
 * Preguntas reales que el Mentor no supo contestar el 13 y el 14-12-2026
 * (estadísticas, «Preguntas que el Mentor no supo contestar»). Se prueban tal
 * cual las escribió el jugador, desde la portada (sin personaje).
 */
const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const config = { ...loadConfig({}), poeNinjaOffline: true };
const deps = {
  priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
  selector: null,
  gems,
  tree: { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale },
  guides: loadGuideKnowledge(),
};
const memory = RecommendationMemorySchema.parse({ revision: "journal-memory-v1:0000000000000000", primaryEntry: null, recentCompleted: [] });

const ask = (question: string, lang: "es" | "en" = "es") =>
  answerMentorQuery(
    {
      question,
      profile: visitorProfile("1.0.0", ""),
      budget: null,
      goal: { kind: "balanced" },
      league: "",
      patch: "1.0.0",
      memory,
      lang,
      gameOnly: true,
    },
    deps as never,
  );

/** Contestada: no es «Esto aún no lo sé» y no se apunta como pregunta sin respuesta. */
async function answered(question: string, lang: "es" | "en" = "es") {
  const answer = await ask(question, lang);
  expect(answer.intent, question).not.toBe("unsupported");
  expect(unansweredReason(answer, question, false), question).toBeNull();
  return answer;
}

describe("¿cómo enseño el personaje? (14-12-2026)", () => {
  it("las dos frases del jugador: los tres caminos, con sus botones", async () => {
    for (const question of ["como enseño el personaje", "como lo enseño"]) {
      const answer = await answered(question);
      expect(answer.answer.startsWith("Tienes tres formas de enseñarme tu personaje:"), question).toBe(true);
      expect(answer.answer).toContain("A mano, en un minuto");
      expect(answer.answer).toContain("Con una captura");
      expect(answer.answer).toContain("Con tu código de Path of Building 2");
      expect(answer.actions).toEqual(["character-manual", "character-screenshot", "character-pob"]);
    }
  });

  it("otras formas de decirlo, también en inglés («how do i copy paste my lvl 70»)", async () => {
    for (const question of [
      "¿Dónde meto mi build?",
      "¿cómo te paso mi personaje?",
      "como cargo mi pj",
      "¿cómo copio y pego mi nivel 70?",
      "¿dónde pego mi código de PoB2?",
    ]) {
      expect((await answered(question)).actions, question).toHaveLength(3);
    }
    for (const question of [
      "How do I import my character?",
      "how do i copy paste my lvl 70",
      "where do i paste my pob2 code",
      "how can i import my witch",
    ]) {
      const english = await answered(question, "en");
      expect(english.answer.startsWith("Three ways to show me your character:"), question).toBe(true);
      expect(english.answer, question).toContain("Ctrl+Alt+C");
      expect(english.actions, question).toHaveLength(3);
    }
  });

  it("un código de PoB2 enviado como pregunta (cortado a 500 letras) no cuenta como fallo y abre el importador", async () => {
    const truncatedPob =
      "eNrtPV13m7i2z8e_gpW75r40TZGE-OhNz1nOV5OZpMmx06ZzXrpkEDYTDC7gJO6s-e93SwIMNtg4nXtW5tz2gWKx95a0v7ckyOE_nqah9sCTNIijd3voQN_TeOTGXhCN3-19vD17be_94--9wxuWTa79o3kQiif4772_HcofGktdHnnHIUvTD2zK3-1dsTTjicYyrZ9M0z3NnbCEudB0yR942J9n8VXsAZzPwpTD4yXmyZyHQZrtaaGAfLdnwVimLIiGsXvPs_dJPJ-927P3tIwlY559Ksasf0F72kPAHxXd28Hp6R6M72-HNyFb8GSYwVBSuLzb68M82ZifsClcAYeFc0BAuqMf2EjHJsGYGHtvNiIfzZM0W6Og2wcmdkzTMQhFbRSGM869JdKBQXXDtHWbIt1s7fYm4ae-z90seODHSZAdT1jkLrumByZtQ20EJwhtgj8K_HnisoynJY6-Cf5qHmbBLAx4UsLjNvjzteE47dx23Tmo";
    const enAnswer = await answered(truncatedPob, "en");
    expect(enAnswer.answer).toContain("Path of Building 2 character code");
    expect(enAnswer.actions).toEqual(["character-pob"]);
    const esAnswer = await answered(truncatedPob, "es");
    expect(esAnswer.answer).toContain("código de personaje de Path of Building 2");
    expect(esAnswer.actions).toEqual(["character-pob"]);
  });

  it("no se queda preguntas de otra cosa", async () => {
    for (const question of [
      "¿Cómo enseño a mis esbirros a atacar?",
      "¿Qué personaje me hago?",
      "¿Cómo subo de nivel rápido?",
      "¿Cómo subo mi personaje de nivel?",
      "¿Cómo subo a mi bruja de nivel?",
      "pego muy poco a los jefes",
    ]) {
      expect((await ask(question)).actions, question).toBeUndefined();
    }
  });
});

describe("item level y los grados de las gemas (14-12-2026)", () => {
  it("«item level» (web en inglés): qué es, con un ejemplo de la tabla del juego", async () => {
    const answer = await answered("item level", "en");
    const { main, detail } = splitMentorAnswer(answer.answer);
    expect(main.startsWith("Item level decides which modifiers can roll on an item")).toBe(true);
    expect(detail).toMatch(/on a helmet, maximum Life has \d+ tiers\. The best one, .+, needs item level \d+/);
  });

  it("en español, el término solo o preguntando qué es", async () => {
    for (const question of ["nivel de objeto", "¿Qué es el nivel de objeto?", "que significa ilvl"]) {
      expect((await answered(question)).answer.startsWith("El nivel de objeto decide qué modificadores pueden salir"), question).toBe(true);
    }
    // Lo de su pieza no es esto.
    expect((await ask("mi arma es de nivel de objeto 9, ¿la cambio?")).answer).not.toContain("El nivel de objeto decide");
  });

  it("«que significan los tiers de las gemas» (web en inglés): grados I–V y nivel de las gemas de habilidad", async () => {
    const answer = await answered("que significan los tiers de las gemas", "en");
    const { main, detail } = splitMentorAnswer(answer.answer);
    expect(main).toContain("Support gems: uncut ones go from level 1 to 5 (tiers I to V)");
    expect(main).toContain("Chain I needs tier I, Chain II tier II and Chain III tier V.");
    expect(main).toContain("Skill gems: level 1 to 20.");
    expect(detail).toContain("“Level X Uncut Gem required to Engrave”");
    const spanish = await answered("que significan los tiers de las gemas");
    expect(spanish.answer).toContain("Gemas de asistencia: las sin tallar van del nivel 1 al 5 (grados I a V)");
    expect(spanish.answer).toContain("Encadenamiento I pide grado I, Encadenamiento II grado II y Encadenamiento III grado V.");
    expect(spanish.answer).toContain("Gemas de habilidad: nivel 1 a 20.");
  });
});

describe("el modo que da más experiencia y una letra suelta (13-12-2026)", () => {
  it("«What game mode gives the fastest XP?»: lo que dice la ayuda del juego, sin inventar zonas", async () => {
    const answer = await answered("What game mode gives the fastest XP?", "en");
    expect(answer.answer.startsWith("No game mode gives more experience.")).toBe(true);
    expect(answer.answer).toContain("There is no tangible benefit to playing Hardcore or SSF -- only the prestige.");
    expect(answer.answer).toContain("I have no data on that and I won't make it up.");
    expect((await answered("¿qué modo da más experiencia?")).answer.startsWith("Ningún modo da más experiencia.")).toBe(true);
  });

  it("«E»: dice qué se puede preguntar y no cuenta como pregunta sin respuesta", async () => {
    for (const [question, lang] of [["E", "es"], ["E", "en"], ["?", "es"], ["e.", "es"]] as const) {
      const answer = await answered(question, lang);
      expect(answer.answer, question).toMatch(/^(?:Escríbeme tu duda|Write your question)/);
    }
    expect(isTooShortQuestion("ok")).toBe(false);
    expect(isTooShortQuestion("hola")).toBe(false);
    expect(isTooShortQuestion("a1")).toBe(false);
  });
});

describe("preguntas sin respuesta del 30 y 31-12-2026", () => {
  const example = CharacterProfileSchema.parse(
    JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")),
  );
  const askWithExample = (question: string, lang: "es" | "en" = "es") =>
    answerMentorQuery(
      {
        question,
        profile: example,
        budget: null,
        goal: { kind: "balanced" },
        league: example.league,
        patch: example.patch,
        memory,
        lang,
      },
      deps as never,
    );

  it("«can i import my charcater into this site?» (y erratas / variantes ES y EN): los tres botones", async () => {
    for (const [question, lang] of [
      ["can i import my charcater into this site?", "en"],
      ["can i load my build", "en"],
      ["¿puedo importar mi personaje aquí?", "es"],
    ] as const) {
      const answer = await answered(question, lang);
      expect(answer.actions, question).toEqual(["character-manual", "character-screenshot", "character-pob"]);
    }
  });

  it("«have you got my character settings?»: visitante ve los tres botones; con ejemplo ve su resumen", async () => {
    for (const [question, lang] of [
      ["have you got my character settings?", "en"],
      ["¿tienes mi personaje cargado?", "es"],
    ] as const) {
      const visitor = await answered(question, lang);
      expect(visitor.actions, question).toEqual(["character-manual", "character-screenshot", "character-pob"]);

      const loaded = await askWithExample(question, lang);
      expect(loaded.intent, question).not.toBe("unsupported");
      expect(loaded.actions, question).toBeUndefined();
      expect(loaded.answer, question).toContain(example.name);
      expect(loaded.answer, question).toMatch(lang === "en" ? /^Yes, I have your character loaded:/ : /^Sí, tengo tu personaje cargado:/);
    }
  });

  it("«bloodlust non esiste», «no encuentro bloodlust» y gemas retiradas de la 1.0", async () => {
    const enShot = await answered("bloodlust non esiste", "en");
    expect(enShot.answer).toContain("Bloodlust");
    expect(enShot.answer).toContain("Melee Attacks that Hit");
    expect(enShot.answer).toContain("Recommended");
    expect(enShot.answer).toContain("can't confirm from the files alone");

    const enAlt = await answered("bloodlust doesnt exist", "en");
    expect(enAlt.answer).toContain("Bloodlust");

    const esAlt = await answered("no encuentro bloodlust", "es");
    expect(esAlt.answer).toContain("Sed de sangre (Bloodlust)");
    expect(esAlt.answer).toContain("Recomendadas");

    const retired = await answered("cold penetration no existe", "es");
    expect(retired.answer).toContain("Cold Penetration");
    expect(retired.answer).toContain("1.0");
    expect(retired.answer).toContain("Elemental Penetration");

    const retiredEn = await answered("brutus brain doesnt exist", "en");
    expect(retiredEn.answer).toContain("Brutus' Brain");
    expect(retiredEn.answer).toContain("can no longer be obtained since update 1.0");

    // Frases que NO son de gemas no deben caer aquí.
    expect((await ask("no encuentro al jefe", "es")).answer).not.toContain("archivos de gemas");
    expect((await ask("where is act 2", "en")).answer).not.toContain("game's gem files");
  });
});
