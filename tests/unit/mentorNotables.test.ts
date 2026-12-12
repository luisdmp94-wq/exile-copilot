import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { answerNotableComparison } from "../../server/mentor/notableQuestion.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { visitorProfile } from "../../shared/visitorProfile.js";

/**
 * Dos fallos que vio Luis jugando con la web publicada (12-12-2026):
 *  1. «¿Disparo limpio es mejor que heridas viles para mi exploradora de
 *     venenos en la 1.0?» contestaba el resumen de la 1.0: la palabra «1.0» se
 *     comía la pregunta.
 *  2. Sin la «1.0», «Esto aún no lo sé»: el Mentor no comparaba notables. Con
 *     Flecha de estallido venenoso, que «No impacta, pero envenena», Heridas
 *     viles (daño con impactos) no le llega; perforar, sí, y cada perforación
 *     suelta otro estallido (Luis lo comprobó jugando).
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const tree = loadPassiveTree();
const guides = loadGuideKnowledge();
const config = { ...loadConfig({}), poeNinjaOffline: true };
const deps = {
  priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
  selector: null,
  gems,
  tree: { tree, gems: gems.data, locale: gems.locale },
  guides,
};
const memory = RecommendationMemorySchema.parse({ revision: "journal-memory-v1:0000000000000000", primaryEntry: null, recentCompleted: [] });

/** La arquera de veneno de Luis: sus dos habilidades de daño, con asistencias. */
const archer = CharacterProfileSchema.parse({
  id: "arquera",
  name: "Arquera de prueba",
  characterClass: "Ranger",
  ascendancy: "Pathfinder",
  level: 75,
  levelSource: "observed",
  league: "Standard",
  patch: "1.0.0",
  importedAt: "2026-12-12T00:00:00.000Z",
  items: [],
  skills: [
    { name: "Poisonburst Arrow", supports: ["Escalating Poison", "Deadly Poison II", "Rapid Attacks II"] },
    { name: "Toxic Growth", supports: ["Escalating Poison", "Concentrated Area", "Deadly Poison II"] },
  ].map((setup, index) => ({
    id: `s${index}`,
    label: setup.name,
    mainSkill: setup.name,
    supports: setup.supports.map((name) => ({ name, gemId: null })),
    level: 15,
  })),
});

const LUIS = "¿disparo limpio es mejor que heridas viles para mi exploradora de venenos en la 1.0";

const ask = (question: string, profile = archer, lang: "es" | "en" = "es") =>
  answerMentorQuery(
    {
      question,
      profile,
      budget: null,
      goal: { kind: "balanced" },
      league: "Standard",
      patch: "1.0.0",
      memory,
      lang,
      ...(profile === archer ? {} : { gameOnly: true }),
    },
    deps as never,
  );
const compare = (question: string, profile: Parameters<typeof answerNotableComparison>[3] = archer, lang: "es" | "en" = "es") =>
  answerNotableComparison(gems, tree, question, profile, lang);

describe("comparar dos notables (12-12-2026)", () => {
  it("la pregunta de Luis, con «1.0»: compara los notables, no cuenta la 1.0", async () => {
    const answer = await ask(LUIS);
    expect(answer.answer).not.toContain("La 1.0 salió");
    const { main, detail } = splitMentorAnswer(answer.answer);
    expect(main.startsWith("Para Flecha de estallido venenoso, mejor Disparo limpio.")).toBe(true);
    expect(main).toContain("Heridas viles no le llega: Flecha de estallido venenoso no impacta");
    expect(main).toContain("«No impacta, pero envenena a los objetivos como si los impactara»");
    expect(main).toContain("cada vez que perfora sigue y suelta otro en el siguiente enemigo");
    // La otra habilidad sí impacta: a esa le llegan los dos, y no se inventa cuál da más.
    expect(main).toContain("Para Crecimiento tóxico, los dos le llegan. Cuál da más depende de tus números");
    expect(detail).toContain("Disparo limpio: 15% de probabilidad de perforar a un enemigo; Daño de proyectiles aumentado un 15%.");
    expect(detail).toContain("Heridas viles: Daño con impactos aumentado un 33% contra los enemigos afectados por estados alterados.");
    expect(detail).toContain("Sin IA.");
  });

  it("sin la «1.0», lo mismo (antes: «Esto aún no lo sé»)", async () => {
    const answer = (await ask(LUIS.replace(" en la 1.0", "?"))).answer;
    expect(answer).not.toContain("aún no lo sé");
    expect(answer.startsWith("Para Flecha de estallido venenoso, mejor Disparo limpio.")).toBe(true);
  });

  it("si nombra la habilidad, solo esa", () => {
    const answer = compare("¿qué es mejor para flecha de estallido venenoso, disparo limpio o heridas viles?")!;
    expect(answer.startsWith("Para Flecha de estallido venenoso, mejor Disparo limpio.")).toBe(true);
    expect(answer).not.toContain("Crecimiento tóxico");
    expect(compare("¿heridas viles o disparo limpio para crecimiento tóxico?")!.startsWith("Para Crecimiento tóxico, los dos le llegan.")).toBe(true);
  });

  it("en inglés", () => {
    const answer = compare("Clean Shot or Vile Wounds for Poisonburst Arrow?", archer, "en")!;
    expect(answer.startsWith("For Poisonburst Arrow, Clean Shot is better.")).toBe(true);
    expect(answer).toContain("Vile Wounds doesn't reach it: Poisonburst Arrow doesn't hit");
    expect(answer).toContain("15% chance to Pierce an Enemy");
  });

  it("sin personaje: pide la habilidad y dice lo que da cada uno", async () => {
    const answer = (await ask("¿disparo limpio o heridas viles?", visitorProfile("1.0.0", ""))).answer;
    expect(answer.startsWith("Dime con qué habilidad pegas")).toBe(true);
    expect(answer).toContain("• Disparo limpio: 15% de probabilidad de perforar a un enemigo");
  });

  it("no se queda preguntas que no comparan notables", () => {
    // Un notable solo, o dos nombres de una palabra sin decir que son del árbol.
    expect(compare("¿disparo limpio es bueno?")).toBeNull();
    expect(compare("¿venganza o aguante?")).toBeNull();
    expect(compare("¿qué notable cojo, venganza o aguante?")).not.toBeNull();
    // Sin comparar: «disparo limpio y heridas viles están cerca».
    expect(compare("disparo limpio y heridas viles estan cerca")).toBeNull();
  });
});

describe("la «1.0» de paso no se come la pregunta (12-12-2026)", () => {
  const firstDay = (question: string) =>
    answerFirstDayQuestion(normalizeQuestion(question), { guides, profile: null, lang: "es", patch: "1.0.0", now: new Date("2026-12-12T12:00:00Z") });
  const SUMMARY = "La 1.0 salió el 11 de diciembre";

  it("preguntar por la 1.0 en sí sigue dando el resumen", () => {
    for (const question of ["¿Qué trae la 1.0?", "novedades de la 1.0", "¿Qué es la 1.0?", "¿Qué tal la 1.0?", "cuéntame qué trae la 1.0", "¿Qué trajo la 1.0?", "1.0", "¿Qué cambia en la 1.0?"]) {
      expect(firstDay(question)?.startsWith(SUMMARY), question).toBe(true);
    }
    expect(firstDay("¿Hay clases nuevas en la 1.0?")?.startsWith("Dos clases nuevas")).toBe(true);
    expect(
      answerFirstDayQuestion(normalizeQuestion("What does 1.0 bring?"), { guides, profile: null, lang: "en", patch: "1.0.0", now: new Date("2026-12-12T12:00:00Z") })?.startsWith("1.0 came out"),
    ).toBe(true);
  });

  it("si trata de otra cosa, no", () => {
    for (const question of [LUIS, "¿Qué mejoro primero en la 1.0?", "¿Cómo mato a la reina de la inmundicia en la 1.0?", "¿Qué asistencia le pongo a flecha de gas en la 1.0?"]) {
      expect(firstDay(question) ?? "", question).not.toContain(SUMMARY);
    }
  });
});
