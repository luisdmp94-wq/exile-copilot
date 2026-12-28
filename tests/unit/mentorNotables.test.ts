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
    // En el árbol oficial 1.0.1 GGG cambió «15% de probabilidad de perforar a un enemigo» por «+15% de probabilidad sobrepasante de perforar a un objetivo».
    expect(detail).toContain("Disparo limpio: +15% de probabilidad sobrepasante de perforar a un objetivo; Daño de proyectiles aumentado un 15%.");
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
    // Oficial 1.0.1: «+15% Surpassing chance to Pierce a target».
    expect(answer).toContain("+15% Surpassing chance to Pierce a target");
  });

  it("sin personaje: pide la habilidad y dice lo que da cada uno", async () => {
    const answer = (await ask("¿disparo limpio o heridas viles?", visitorProfile("1.0.0", ""))).answer;
    expect(answer.startsWith("Dime con qué habilidad pegas")).toBe(true);
    expect(answer).toContain("• Disparo limpio: +15% de probabilidad sobrepasante de perforar a un objetivo");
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

/**
 * Tres respuestas que vio Luis jugando con su exploradora de veneno (13-12-2026):
 *  1. «¿Qué me puedes decir sobre las trampas de metralla?» → «Esto aún no lo
 *     sé». (14-12-2026: el juego sí tiene «Trampa de metralla», pero no se
 *     talla y la web no la ofrecía. Se cuenta con su texto del juego, se dice
 *     que no se sabe de dónde sale y se propone Trampa de racimo, que «empala
 *     con metralla».)
 *  2. «¿De las nuevas pasivas de la 1.0 qué estaría interesante probar con
 *     veneno?» → «Si mueres mucho: Velocidad de huida…». Los nuevos de veneno
 *     piden veneno necrótico o empalamiento; a su flecha le sirven las toxinas.
 *  3. La comparación de dos notables (arriba) sigue bien.
 */
describe("qué es una gema, y si no existe la más parecida (13-12-2026)", () => {
  it("«trampas de metralla»: la del juego que no se talla, con su texto, y la parecida que sí", async () => {
    for (const question of [
      "que me puedes decir sobre las trampas de metralla?",
      "¿Qué me puedes decir sobre las trampas de metralla?",
      "¿Qué es la Trampa de Metralla?",
      "trampas de metralla",
    ]) {
      const answer = (await ask(question)).answer;
      expect(answer, question).not.toContain("aún no lo sé");
      expect(answer.startsWith("Trampa de metralla es una habilidad que está en los archivos del juego: «Lanza una trampa que dispara esquirlas de metal"), question).toBe(true);
      expect(answer, question).toContain("No se talla con una gema sin tallar");
      expect(answer, question).toContain("Una parecida que sí se talla: Trampa de racimo.");
    }
    expect((await ask("tell me about shrapnel traps", archer, "en")).answer.startsWith("Shrapnel Trap is a skill in the game files")).toBe(true);
  });

  it("cualquier gema en plural, con artículo y sin tildes", async () => {
    expect((await ask("que hacen las trampas heladas")).answer.startsWith("Trampa helada es una gema de habilidad.")).toBe(true);
    expect((await ask("háblame de las trampas de dardos")).answer.startsWith("Trampa de dardos es una gema de habilidad.")).toBe(true);
    expect((await ask("que hacen las explosiones fundidas")).answer.startsWith("Explosión fundida es una gema de habilidad.")).toBe(true);
    expect((await ask("what do lightning arrows do", archer, "en")).answer.startsWith("Lightning Arrow is a skill gem.")).toBe(true);
    // «¿Qué son las trampas?» sigue siendo la segunda arma del Sombra.
    expect((await ask("¿Qué son las trampas?")).answer.startsWith("Las trampas son la segunda arma del Sombra.")).toBe(true);
  });

  it("una gema que existe se describe con su texto del juego", async () => {
    const answer = (await ask("¿Qué hace la trampa de racimo?")).answer;
    expect(answer.startsWith("Trampa de racimo es una gema de habilidad. Lanza una trampa")).toBe(true);
    expect(answer).toContain("Sin IA.");
    // Como la dicen los jugadores: «marca del francotirador» es Señal del tirador.
    expect((await ask("¿Qué me puedes decir de la marca del francotirador?")).answer.startsWith("Señal del tirador es una gema de habilidad.")).toBe(true);
    expect((await ask("What does Cluster Trap do?", archer, "en")).answer.startsWith("Cluster Trap is a skill gem.")).toBe(true);
  });

  it("sin nada parecido en la descripción, lista las de nombre parecido", async () => {
    const answer = (await ask("¿Qué es la flecha de plasma?")).answer;
    expect(answer.startsWith("No hay ninguna gema que se llame «Flecha de plasma». Con un nombre parecido: Flecha de rayo")).toBe(true);
  });

  it("no se queda preguntas que no son de gemas", async () => {
    for (const question of ["¿Qué es el espíritu?", "¿Qué es la ascendencia?", "¿Para qué sirve el oro?", "¿Cómo funciona el veneno?"]) {
      expect((await ask(question)).answer, question).not.toMatch(/es una gema de|No hay ninguna gema/);
    }
  });
});

describe("notables de una mecánica, nuevos en la 1.0 y si le llegan (13-12-2026)", () => {
  const LUIS_NEW = "¿De las nuevas pasivas de la 1.0 qué estaría interesante probar con veneno?";

  it("la pregunta de Luis: los cuatro nuevos, y las toxinas que le sirven a su flecha", async () => {
    const answer = (await ask(LUIS_NEW)).answer;
    expect(answer).not.toContain("Velocidad de huida");
    expect(answer).not.toContain("Si mueres mucho");
    const { main, detail } = splitMentorAnswer(answer);
    expect(main.startsWith("Notables nuevos de veneno en la 1.0 (4): Filo infundido, Heridas infectadas, Necrosectomía y Veneno instilado.")).toBe(true);
    const arrow = main.split("\n").find((line) => line.startsWith("Para Flecha de estallido venenoso sirven enteros:"))!;
    for (const name of ["Toxinas acumulativas (+1 veneno a la vez)", "Toxinas generadoras (+1 veneno a la vez)", "Toxinas drenadoras", "Toxinas crecientes"]) {
      expect(arrow).toContain(name);
    }
    expect(arrow).toContain("Los nuevos, solo en parte o nada: no aplica veneno necrótico, no empala y no impacta.");
    // Los nuevos no se le cuentan como enteros a ninguna de sus dos habilidades.
    expect(main).not.toMatch(/sirven enteros:[^\n]*(?:Filo infundido|Heridas infectadas|Necrosectomía|Veneno instilado)/);
    // Toxinas incapacitantes: la magnitud le llega, lisiar al impactar no (la flecha no impacta).
    expect(detail).toContain("Toxinas incapacitantes: 25% de probabilidad de que los ataques lisien al impactar a los enemigos envenenados; Magnitud del veneno que aplicas aumentada un 25%.");
    expect(detail).toMatch(/Toxinas incapacitantes:[^\n]*Flecha de estallido venenoso: solo en parte, no impacta\./);
    expect(detail).toMatch(/Necrosectomía \(nuevo en la 1\.0\):[^\n]*Flecha de estallido venenoso: no le llega, no aplica veneno necrótico\./);
    // Lo que es sobre ti (inmune al veneno) no se lista para pegar con veneno.
    expect(detail).not.toContain("Tolerancia tóxica");
    expect(detail).toContain("Sin IA.");
  });

  it("si nombra la habilidad, solo esa; en inglés también", async () => {
    const answer = (await ask("¿Qué notables de veneno le van a mi flecha de estallido venenoso?")).answer;
    expect(answer).toContain("Para Flecha de estallido venenoso sirven enteros:");
    expect(splitMentorAnswer(answer).main).not.toContain("Crecimiento tóxico");
    const english = (await ask("Which new 1.0 poison passives should I try?", archer, "en")).answer;
    expect(english.startsWith("New poison notables in 1.0 (4): Festering Wounds, Infused Edge, Instilled Venom and Necrosectomy.")).toBe(true);
    expect(english).toContain("The new ones, only in part or not at all: it doesn't impale, doesn't apply necrotic poison and doesn't hit.");
  });

  it("los compañeros envenenan con su impacto: a una habilidad que no es de esbirros no le llega por eso", async () => {
    const { detail } = splitMentorAnswer((await ask(LUIS_NEW)).answer);
    expect(detail).toMatch(/Vínculo de la víbora:[^\n]*Flecha de estallido venenoso: solo en parte, no es de esbirros\./);
  });

  it("la comparación de dos notables sigue igual", async () => {
    const answer = (await ask("¿Disparo limpio o Heridas viles para mi flecha de estallido venenoso?")).answer;
    expect(answer.startsWith("Para Flecha de estallido venenoso, mejor Disparo limpio. Heridas viles no le llega")).toBe(true);
  });
});
