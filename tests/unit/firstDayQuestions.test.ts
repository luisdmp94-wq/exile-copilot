import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { MentorAiError, type MentorDecisionSelector } from "../../server/mentor/mentorAi.js";
import type { MentorWriteDecision } from "../../server/mentor/mentorWriter.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import {
  answerFirstDayQuestion,
  answerRespecQuestion,
  isGoldQuestion,
  isTradeQuestion,
} from "../../server/mentor/firstDayQuestions.js";
import { loadGameTexts } from "../../server/mentor/gameTexts.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { visitorProfile } from "../../shared/visitorProfile.js";
import { PRIMER_DIA } from "../../scripts/primerDiaPreguntas.js";

/**
 * Las preguntas del primer día (plan de lanzamiento, paso 3). Cada respuesta
 * sale de textos del juego, de las guías de la web o del árbol oficial, y lo
 * que no se sabe se dice: «esto aún no lo sé», y a dónde ir.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const guides = loadGuideKnowledge();
const texts = loadGameTexts()!;
const config = { ...loadConfig({}), poeNinjaOffline: true };
const deps = {
  priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
  selector: null,
  gems,
  tree: { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale },
  guides,
};
const memory = RecommendationMemorySchema.parse({
  revision: "journal-memory-v1:0000000000000000",
  primaryEntry: null,
  recentCompleted: [],
});
const example = CharacterProfileSchema.parse(
  JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")),
);

const asVisitor = (question: string, lang: "es" | "en" = "es") =>
  answerMentorQuery(
    { question, profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true, lang },
    deps,
  );
const withExample = (question: string, lang: "es" | "en" = "es") =>
  answerMentorQuery(
    { question, profile: example, budget: null, goal: { kind: "balanced" }, league: example.league, patch: example.patch, memory, lang },
    deps,
  );

describe("los textos del juego que cita el Mentor", () => {
  it("el archivo trae las monedas básicas y las palabras clave, en los dos idiomas", () => {
    for (const slug of ["Regal_Orb", "Orb_of_Transmutation", "Orb_of_Augmentation", "Orb_of_Alchemy", "Exalted_Orb", "Chaos_Orb", "Gold"]) {
      expect(texts.currencies[slug]?.es.name, slug).toBeTruthy();
      expect(texts.currencies[slug]?.en.name, slug).toBeTruthy();
    }
    for (const id of ["Armour", "Evasion", "EnergyShield", "Resistances", "Flask", "Checkpoint", "ItemRarity", "Waystone", "AscendancyPoints"]) {
      expect(texts.keywords[id]?.es.text.length, id).toBeGreaterThan(20);
      expect(texts.keywords[id]?.en.text.length, id).toBeGreaterThan(20);
    }
  });

  it("el orbe exaltado dice lo mismo que la cita que ya usaba el Mentor", () => {
    expect(texts.currencies.Exalted_Orb!.es.effect).toBe("Mejora un objeto raro agregándole un nuevo modificador aleatorio");
  });
});

describe("las 30 preguntas del primer día", () => {
  it("son 30", () => {
    expect(PRIMER_DIA).toHaveLength(30);
  });

  it("como visitante, ninguna se queda en el «no lo sé» genérico ni en «necesito tu equipo»", async () => {
    for (const question of PRIMER_DIA) {
      const answer = await asVisitor(question);
      expect(answer.intent, question).toBe("conversation");
      expect(answer.answer, question).not.toContain("necesito tu equipo");
    }
  });

  it("con el personaje de ejemplo, ninguna se queda sin respuesta ni acaba en «revisar los huecos»", async () => {
    for (const question of PRIMER_DIA) {
      const answer = await withExample(question);
      expect(answer.intent, question).not.toBe("unsupported");
      expect(answer.answer, question).not.toContain("Revisar los huecos que no he visto");
    }
  });
});

describe("clase y arma: no elige por el jugador", () => {
  it("«¿Qué clase es mejor para empezar?» dice que no lo sabe y enseña las clases del árbol oficial", async () => {
    const answer = (await asVisitor("¿Qué clase es mejor para empezar?")).answer;
    expect(answer).toContain("Cuál es la mejor no lo sé con datos");
    expect(answer).toContain("• Guerrero: Titán, Adalid de guerra, Herrero de Kitava.");
    expect(answer).toContain("• Bruja: Infernalista");
    expect(answer).toContain("«¿Qué build me hago para empezar?»");
    expect((await asVisitor("Which class is best to start?", "en")).answer).toContain("• Warrior: Titan");
  });

  it("«¿Qué arma me conviene usar?» no dice cuál pega más", async () => {
    const visitor = (await asVisitor("¿Qué arma me conviene usar?")).answer;
    expect(visitor).toContain("Cuál es la mejor no lo sé con datos");
    expect(visitor).toMatch(/arco \(\d+\)/);
    const mine = (await withExample("¿Qué arma me conviene usar?")).answer;
    expect(mine).toContain("Llevas ballesta");
    expect(mine).toContain("«Compara una pieza»");
  });
});

describe("resistencias, defensas y frascos: con las palabras del juego", () => {
  it("«¿Cómo subo las resistencias?» cita el juego, las guías y las recompensas para siempre", async () => {
    const answer = (await asVisitor("¿Cómo subo las resistencias?")).answer;
    expect(answer).toContain("«Las resistencias se pueden mejorar con el equipamiento, las pasivas y los objetos de misión.»");
    expect(answer).toContain("Engarza runas de resistencia en tu equipo");
    expect(answer).toContain("acto 1, Sierraclara (+10 % resistencia al hielo)");
    // Desde el 1-12-2026 ninguna guía está en borrador: la respuesta ya no lo dice.
    expect(answer).not.toContain("guía en borrador");
    const mine = (await withExample("como subo las resis")).answer;
    expect(mine).toContain("La más baja es rayo");
  });

  it("cada frase de las guías que cita está en las guías", async () => {
    const answer = (await asVisitor("¿Cómo subo las resistencias?")).answer;
    const all = guides.es.flatMap((guide) => guide.blocks.flatMap((block) => block.lines)).join("\n");
    const quoted = answer.split("\n").filter((line) => line.startsWith("• (acto"));
    expect(quoted.length).toBeGreaterThan(1);
    for (const line of quoted) expect(all, line).toContain(line.replace(/^• \(acto \d(?:, guía en borrador)?\) /, ""));
  });

  it("armadura, evasión y escudo de energía: las tres definiciones y ningún veredicto", async () => {
    const answer = (await withExample("¿Qué es mejor, armadura, evasión o escudo de energía?")).answer;
    expect(answer).toContain("Cuál es mejor no lo decido");
    expect(answer).toContain(texts.keywords.Armour!.es.text.split(". ")[0]!);
    expect(answer).toContain("• Evasión: «");
    expect(answer).toContain("• Escudo de energía: «");
    expect(answer).toContain("Tu personaje tiene: armadura 300, evasión 2200.");
    // «Escudo de energía» ya no se confunde con llevar un escudo.
    expect(answer).not.toContain("arma a dos manos");
    expect((await asVisitor("what is energy shield?", "en")).answer).toContain("Energy shield: “");
  });

  it("los frascos: cómo se recargan y el punto de control antes del jefe", async () => {
    const answer = (await asVisitor("Me quedo sin frascos de vida en los jefes, ¿qué hago?")).answer;
    expect(answer).toContain("que se obtienen matando monstruos.»");
    expect(answer).toContain("puntos de control y los pozos");
    expect(answer).toContain("Tócalo antes de entrar");
    expect(answer).toContain("Cuánto cura cada frasco no lo tengo en mis datos");
  });

  it("«¿Por qué muero tanto?» sin personaje: lo que dice el juego y la oferta de enseñarlo", async () => {
    const answer = (await asVisitor("¿Por qué muero tanto?")).answer;
    expect(answer).toContain("Sin ver tu personaje no sé por qué mueres tú");
    expect(answer).toContain("«Enseñarle mi personaje»");
    // Con personaje sigue contestando el motor, con sus resistencias.
    expect((await withExample("¿Por qué muero tanto?")).intent).toBe("explain_priority");
  });
});

describe("pasivas, ascendencia y campaña", () => {
  it("cambiar las pasivas no acaba en «enséñame tu árbol»: dice lo que sabe y lo que no", async () => {
    for (const ask of [asVisitor, withExample]) {
      const answer = (await ask("Me he equivocado con las pasivas, ¿puedo cambiarlas?")).answer;
      expect(answer).toContain("devolver puntos de pasiva cuesta oro");
      expect(answer).toContain("esto aún no lo sé, y no me lo invento");
    }
    // «¿Dónde pongo los puntos?» sigue siendo del árbol.
    expect(answerRespecQuestion(normalizeQuestion("¿Dónde pongo los puntos de pasiva?"), { guides, profile: null, lang: "es", patch: "0.5.5" })).toBeNull();
    expect((await asVisitor("¿Dónde pongo los puntos de pasiva?")).answer).toContain("«Enseñarle mi personaje»");
  });

  it("al visitante no lo manda a «Editar personaje» para la ascendencia", async () => {
    const when = (await asVisitor("¿Cuándo elijo la ascendencia?")).answer;
    expect(when.startsWith("Se consigue en la Prueba de las sekhemas (acto 2)")).toBe(true);
    expect(when).not.toContain("Editar personaje");
    const best = (await asVisitor("¿Qué ascendencia es mejor?")).answer;
    expect(best.startsWith("Cuál es la mejor no lo decido yo")).toBe(true);
    const witch = (await asVisitor("¿Qué ascendencias tiene la bruja?")).answer;
    expect(witch).toContain("Bruja elige entre: Infernalista, Maga de sangre, Liche");
  });

  it("con el ejemplo, la ascendencia sale con los nombres en español", async () => {
    const answer = (await withExample("¿Qué ascendencia es mejor?")).answer;
    expect(answer).toContain("Ya llevas una: Legionario gemita.");
    expect(answer).toContain("Como Mercenario eliges entre");
    expect(answer).toContain("1 nodo habla de rayo");
  });

  it("tras la campaña: cita la guía del último acto y dice que de los mapas no tiene guía", async () => {
    const answer = (await asVisitor("¿Qué hago cuando acabe la campaña?")).answer;
    expect(answer).toContain("«Después del acto 4 vienen tres interludios antes de los mapas.");
    expect(answer).toContain("esto aún no lo sé");
    expect(answer).toContain("«Las piedras guía son objetos que se pueden usar para viajar a los mapas del Atlas.»");
  });
});

describe("monedas, oro y comercio", () => {
  it("«¿Para qué sirve un Orbe regio?» cita el juego y la guía", async () => {
    const answer = (await asVisitor("¿Para qué sirve un Orbe regio?")).answer;
    expect(answer).toContain(`«${texts.currencies.Regal_Orb!.es.effect}»`);
    expect(answer).toContain("«Guarda los orbes regios para tus mejores piezas.»");
    expect(answer).toContain("aquí no tengo precios");
    expect((await asVisitor("what does a regal orb do?", "en")).answer).toContain(`“${texts.currencies.Regal_Orb!.en.effect}”`);
  });

  it("«¿Para qué sirven los orbes?» enseña las primeras, y el exaltado conserva su regla", async () => {
    const all = (await asVisitor("¿Para qué sirven los orbes que me caen?")).answer;
    expect(all).toContain("• Orbe de transmutación: «");
    expect(all).toContain("• Orbe regio: «");
    const exalted = (await withExample("¿En qué gasto un Orbe exaltado?")).answer;
    expect(exalted).toContain("Piezas raras tuyas con sitio");
  });

  it("el oro: lo que dice el juego, y solo si se pregunta en qué gastarlo", async () => {
    const answer = (await asVisitor("¿En qué gasto el oro?")).answer;
    expect(answer).toContain("«Se puede gastar en los vendedores»");
    expect(answer).toContain("no se puede comerciar entre jugadores");
    expect(isGoldQuestion(" donde farmeo oro rapido ")).toBe(false);
    expect((await asVisitor("donde farmeo oro rapido")).intent).toBe("unsupported");
  });

  it("el comercio: «esto aún no lo sé», y a dónde ir", async () => {
    const answer = (await asVisitor("¿Cómo comercio con otros jugadores?")).answer;
    expect(answer.startsWith("Esto aún no lo sé")).toBe(true);
    expect(answer).toContain("pathofexile2.com");
    // Preguntar un precio no es preguntar cómo se comercia.
    expect(isTradeQuestion(" cuanto vale mi arma en el mercado ")).toBe(false);
  });

  it("lo que trae un parche: «esto aún no lo sé», con el parche de los datos", async () => {
    const answer = (await asVisitor("¿Qué clases nuevas trae la 1.0?")).answer;
    expect(answer.startsWith("Esto aún no lo sé")).toBe(true);
    expect(answer).toContain("parche 0.5.5");
    expect(answer).toContain("pathofexile2.com");
  });
});

describe("sin datos, calla", () => {
  it("si faltan los textos del juego, las reglas que los citan no contestan nada", () => {
    const ctx = { guides, profile: null, lang: "es" as const, patch: "0.5.5", texts: null };
    for (const question of ["que es la armadura", "para que sirve un orbe regio", "en que gasto el oro", "me quedo sin frascos que hago"]) {
      expect(answerFirstDayQuestion(question, ctx), question).toBeNull();
    }
  });

  it("si faltan las guías, no se inventa qué hay tras la campaña", () => {
    expect(answerFirstDayQuestion("que hago cuando acabe la campana", { guides: null, profile: null, lang: "es", patch: "0.5.5" })).toBeNull();
  });
});

describe("con la IA encendida", () => {
  it("las respuestas del primer día salen como las escriben las reglas: la IA no las redacta", async () => {
    // El 30-11-2026, redactando «¿Qué clase es mejor para empezar?», la IA quitó
    // el «no lo sé con datos» y escribió «algunas son más cómodas para principiantes».
    const write = vi.fn(async (): Promise<MentorWriteDecision> => ({
      intro: "Todas las clases son viables al inicio, pero algunas son más cómodas para principiantes.",
      fichas: ["f1"],
      cierre: "¿Con qué tipo de arma te gustaría jugar?",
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
    for (const question of [
      "¿Qué clase es mejor para empezar?",
      "¿Qué arma me conviene usar?",
      "¿Cómo subo las resistencias?",
      "Me he equivocado con las pasivas, ¿puedo cambiarlas?",
      "¿Cómo comercio con otros jugadores?",
      "¿Por qué muero tanto?",
    ]) {
      const withAi = await answerMentorQuery(
        { question, profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true, lang: "es" },
        { ...deps, selector },
      );
      expect(withAi.answer, question).toBe((await asVisitor(question)).answer);
      expect(withAi.responseMode, question).toBe("rules");
    }
    expect(write).not.toHaveBeenCalled();
  });
});
