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
  isCraftBasicsQuestion,
  isGoldQuestion,
  isGroupPlayQuestion,
  isMaxLevelQuestion,
  isMoreVsIncreasedQuestion,
  isPatchNewsQuestion,
  isRespecQuestion,
  isRuneQuestion,
  isTradeQuestion,
} from "../../server/mentor/firstDayQuestions.js";
import { goldRespecAt, loadGameTexts } from "../../server/mentor/gameTexts.js";
import {
  ANNOUNCED_1_0,
  DUELIST_PRESS,
  GROUP_PLAY,
  HOODED_ONE_QUEST,
  MORE_VS_INCREASED,
  RESPEC_PATCH_NOTES,
  TRADE_FAQ,
  TRADE_PATCH_NOTES,
} from "../../server/mentor/officialSources.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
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

  it("trae la tabla de cuánto oro cuesta devolver una pasiva, nivel a nivel y siempre a más", () => {
    const table = texts.goldRespec!;
    expect(table.byLevel.length).toBeGreaterThanOrEqual(100);
    expect(table.ascendancyTimes).toBeGreaterThan(1);
    table.byLevel.forEach((gold, index) => {
      if (index > 0) expect(gold, `nivel ${index + 1}`).toBeGreaterThan(table.byLevel[index - 1]!);
    });
    expect(goldRespecAt(texts, 1)).toBe(table.byLevel[0]);
    expect(goldRespecAt(texts, 0)).toBeNull();
    expect(goldRespecAt(texts, 500)).toBeNull();
    expect(goldRespecAt(null, 10)).toBeNull();
  });
});

describe("lo que se cita del foro oficial", () => {
  // Las respuestas resumen estas frases en español: si una frase cambia, hay que releer la respuesta.
  it("cada dato de las respuestas está en la frase de GGG que se guarda", () => {
    expect(ANNOUNCED_1_0.quote).toContain("master two new classes, Shadow and Duelist");
    expect(ANNOUNCED_1_0.quote).toContain("the new Acts 5 and 6");
    expect(ANNOUNCED_1_0.quote).toContain("goes free-to-play on December 11 (PST)");
    expect(ANNOUNCED_1_0.quote).toContain(ANNOUNCED_1_0.league);
    expect(DUELIST_PRESS.quotes.join(" ")).toMatch(/sword-focused melee class.*first sword-wielding class.*sword and shield/);
    expect(TRADE_FAQ.quotes.goldCost).toContain("The buyer pays a Gold cost");
    expect(TRADE_FAQ.quotes.goldCost).toContain("no Gold cost for the seller");
    expect(TRADE_FAQ.quotes.earnings).toMatch(/Ange in your hideout.*Manage Shop.*Earnings Tab/);
    expect(TRADE_FAQ.quotes.price).toContain("40 points");
    expect(TRADE_FAQ.quotes.freeTab).toContain("No.");
    expect(TRADE_FAQ.quotes.currency).toContain("Currency Exchange");
    expect(TRADE_FAQ.quotes.ssf).toContain("SSF");
    expect(TRADE_PATCH_NOTES.search.quote).toContain("Shift-Alt Clicking on an item");
    expect(TRADE_PATCH_NOTES.both.quotes.join(" ")).toMatch(/Trade website.*in-game trade market/);
    expect(RESPEC_PATCH_NOTES.who.quote).toContain("The Hooded One");
    expect(RESPEC_PATCH_NOTES.who.quote).toContain("Identify Items and Refund Passive options");
    expect(RESPEC_PATCH_NOTES.cost.quote).toContain("more expensive with character level");
    expect(HOODED_ONE_QUEST.es.done).toContain("revivir al Encapuchado");
  });

  it("todas las fuentes son del foro oficial o de poe2db", () => {
    const sources = [
      ANNOUNCED_1_0.source,
      DUELIST_PRESS.source,
      TRADE_FAQ.source,
      TRADE_PATCH_NOTES.search.source,
      TRADE_PATCH_NOTES.both.source,
      RESPEC_PATCH_NOTES.who.source,
      RESPEC_PATCH_NOTES.cost.source,
    ];
    for (const source of sources) expect(source).toMatch(/^https:\/\/www\.pathofexile\.com\/forum\/view-thread\/\d+$/);
    expect(HOODED_ONE_QUEST.source).toMatch(/^https:\/\/poe2db\.tw\//);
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

  it("«¿Qué clase me recomiendas para la 1.0?» ayuda a elegir y avisa de las clases nuevas, no cuenta las novedades (9-12-2026)", async () => {
    const answer = (await asVisitor("Que clase me recomiendas para la 1.0?")).answer;
    expect(answer).toContain("Cuál es la mejor no lo sé con datos");
    // Desde el 12-12-2026 el registro de pasivas ya las trae: salen en la lista, con sus ascendencias en español.
    expect(answer).toContain("• Duelista: Maestro de armas, Caballero.");
    expect(answer).toContain("• Sombra: Asesino, Infiltrado.");
    expect(answer).not.toContain("Actos 5 y 6");
    const en = (await asVisitor("Which class do you recommend for 1.0?", "en")).answer;
    expect(en).toContain("• Duelist: Master at Arms, Knight.");
    // Sin nombrar la 1.0, igual que antes; y «¿qué clases nuevas trae la 1.0?» sigue siendo el resumen.
    expect((await asVisitor("¿Qué clase es mejor para empezar?")).answer).not.toContain("clases nuevas");
    expect((await asVisitor("¿Qué clases nuevas trae la 1.0?")).answer).toContain("Dos clases nuevas: Sombra y Duelista");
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

describe("preguntas de jugador nuevo que se entendían mal (9-12-2026)", () => {
  it("«orbe de regalía» es el Orbe regio", async () => {
    expect((await asVisitor("para que sirve un orbe de regalia")).answer).toMatch(/^Orbe regio, con las palabras del juego/);
  });

  it("«¿qué filtro de botín uso?» es el filtro del suelo, no la asistencia «Botín»", async () => {
    expect((await asVisitor("que filtro de botin uso")).answer).toMatch(/^Un filtro de botín esconde/);
    expect((await asVisitor("que asistencia botin pongo, la 1 o la 2")).answer).toMatch(/^Botín, por grados/);
  });

  it("«¿cuántos huecos de asistencia puedo tener?» son los orbes de joyero", async () => {
    expect((await asVisitor("cuantos huecos de asistencia puedo tener")).answer).toMatch(/^Los huecos \(engarces\) de asistencia/);
  });

  it("«¿qué es el maná y por qué se me acaba?» es quedarse sin maná", async () => {
    expect((await asVisitor("que es el maná y por que se me acaba")).answer).toMatch(/^Te quedas sin maná/);
  });

  it("«¿qué hago primero cuando entro al juego?» son los primeros pasos, no «necesito tu equipo»", async () => {
    expect((await asVisitor("que hago primero cuando entro al juego")).answer).toMatch(/^Bienvenido\. Para empezar/);
  });

  it("«el jefe del acto 1 me mata siempre» cuenta cómo pelea ese jefe", async () => {
    const boss = (await asVisitor("como mato al jefe del acto 1")).answer;
    expect((await asVisitor("el jefe del acto 1 me mata siempre")).answer).toBe(boss);
    // Sin jefe, lo de siempre.
    expect((await asVisitor("me matan mucho en el acto 2 que hago")).answer).toMatch(/^Sin ver tu personaje no sé por qué mueres/);
  });

  it("sin personaje, las maldiciones no dicen «no veo ninguna en tu personaje»", async () => {
    const answer = (await asVisitor("que son las maldiciones")).answer;
    expect(answer).toMatch(/^Las maldiciones que hay en el juego:/);
    expect(answer).not.toContain("tu personaje");
  });
});

describe("resistencias, defensas y frascos: con las palabras del juego", () => {
  it("«¿Qué hago con las runas?» dice dónde van y cuál tapa cada resistencia, sin pedir el equipo (8-12-2026)", async () => {
    const visitor = (await asVisitor("que hago con las runas")).answer;
    expect(visitor).not.toContain("necesito tu equipo");
    expect(visitor).toContain("Las runas se engarzan en los huecos de tu equipo");
    expect(visitor).toContain("• Rayo: runa de tormenta («Storm Rune»).");
    expect(visitor).toContain(`«${texts.currencies.Artificers_Orb!.es.effect}»`);
    // La cifra es la de la guía del acto 2: si la guía cambia, la respuesta deja de darla.
    expect(guides.es.flatMap((guide) => guide.blocks.flatMap((block) => block.lines)).some((line) => line.includes("+10 %, +14 % o +18 %"))).toBe(true);
    expect(visitor).toContain("+10 %, +14 % o +18 %");
    // Con personaje, por cuál empezar: al ejemplo le falta sobre todo rayo.
    expect((await withExample("¿Para qué sirven las runas?")).answer).toContain("la que más le falta es rayo: empieza por la runa de tormenta");
    expect((await asVisitor("What do I do with runes?", "en")).answer).toContain("• Lightning: Storm Rune.");
    // El precio y la liga «Runas de Aldur» son otras preguntas.
    expect(isRuneQuestion(normalizeQuestion("¿Cuánto vale una runa desértica?"))).toBe(false);
    expect(isRuneQuestion(normalizeQuestion("¿Qué pasa con la liga Runas de Aldur?"))).toBe(false);
  });

  it("«¿Cómo subo las resistencias?» cita el juego, las guías y las recompensas para siempre", async () => {
    const answer = (await asVisitor("¿Cómo subo las resistencias?")).answer;
    expect(answer).toContain("«Las resistencias se pueden mejorar con el equipamiento, las pasivas y los objetos de misión.»");
    expect(answer).toContain("Engarza runas de resistencia en tu equipo");
    expect(answer).toContain("acto 1, Sierraclara (+10 % resistencia al hielo)");
    // Desde el 1-12-2026 ninguna guía está en borrador: la respuesta ya no lo dice.
    expect(answer).not.toContain("guía en borrador");
    const mine = (await withExample("como subo las resis")).answer;
    // El ejemplo ya está en mapas (nivel 70): desde el 2-12-2026 recibe sus números, no los consejos de los actos.
    expect(mine).toContain("Te faltan 14 de hielo y 35 de rayo: 49 puntos en total.");
    expect(mine).not.toContain("hacia el nivel 15");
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

  it("«¿Por qué muero tanto?» con un personaje recién creado: contesta, no le pide resistencias", async () => {
    // 7-12-2026: un guerrero de nivel 3 sin equipo recibía «dime tus resistencias, el acto y el nivel de tu gema».
    const fresh = (level: number, items: unknown[] = []) =>
      CharacterProfileSchema.parse({
        id: "novato",
        name: "Mi guerrero",
        characterClass: "Guerrero",
        level,
        levelSource: "observed",
        league: "Standard",
        patch: "0.5.5",
        importedAt: "2026-12-07T00:00:00.000Z",
        items,
        skills: [],
      });
    const ask = (profile: ReturnType<typeof fresh>, lang: "es" | "en" = "es") =>
      answerMentorQuery(
        { question: lang === "en" ? "Why do I keep dying?" : "¿Por qué muero tanto?", profile, budget: null, goal: { kind: "balanced" }, league: "Standard", patch: "0.5.5", memory, gameOnly: true, lang },
        deps,
      );
    const answer = await ask(fresh(3));
    // «conversation»: la web la enseña como respuesta y no pone en su sitio la revisión rápida.
    expect(answer.intent).toBe("conversation");
    expect(answer.answer.startsWith("Con nivel 3 estás en el acto 1, y ahí el juego aún no te ha quitado resistencias")).toBe(true);
    expect(answer.answer).toContain("el primer recorte llega al entrar en el acto 2 (−10 %)");
    expect(answer.answer).toContain("«Si llegas a un punto de control, se rellenarán tu vida, tu maná, tus frascos y tus viales.»");
    expect(answer.answer).toContain("«¿Cómo mato al jefe del acto 1?»");
    expect(answer.answer).toContain("«Si mueres mucho»");
    // Lo esencial son cuatro líneas; lo demás va plegado.
    const { main, detail } = splitMentorAnswer(answer.answer);
    expect(main.split("\n")).toHaveLength(4);
    expect(detail).toContain("conde Geonor");
    expect(detail).toContain("revisión rápida");
    // La pregunta que propone tiene respuesta.
    expect((await asVisitor("¿Cómo mato al jefe del acto 1?")).answer).toContain("La pelea:");
    expect((await ask(fresh(3), "en")).answer.startsWith("At level 3 you're in act 1")).toBe(true);
    // Pasado el acto 1, o con una pieza puesta, sigue la revisión rápida.
    expect((await ask(fresh(30))).intent).toBe("explain_priority");
    const worn = [{ id: "i0", name: "Cota de malla", baseType: "Cota de malla", slot: "body", rarity: "magic", itemLevel: 3, modifiers: [], sources: [] }];
    expect((await ask(fresh(3, worn))).answer).not.toContain("Con nivel 3 estás en el acto 1");
  });
});

describe("pasivas, ascendencia y campaña", () => {
  it("cambiar las pasivas: con quién, desde cuándo y cuánto, cada cosa con su fuente", async () => {
    for (const ask of [asVisitor, withExample]) {
      const answer = (await ask("Me he equivocado con las pasivas, ¿puedo cambiarlas?")).answer;
      expect(answer.startsWith("Sí, se pueden cambiar: devolver un punto de pasiva cuesta oro.")).toBe(true);
      expect(answer).toContain("• Con quién: con el Encapuchado");
      expect(answer).toContain("«Refund Passive»");
      expect(answer).toContain(`• Desde cuándo: lo tienes en los pueblos desde que lo revives, en el acto 1. Es la misión «${HOODED_ONE_QUEST.es.quest}»`);
      expect(answer).toContain(`«${HOODED_ONE_QUEST.es.step}»`);
      expect(answer).toContain(`${goldRespecAt(texts, 10)} de oro a nivel 10`);
      expect(answer).toContain(`${goldRespecAt(texts, 90)} a nivel 90`);
      expect(answer).toContain(`Los puntos de ascendencia, ${texts.goldRespec!.ascendancyTimes} veces más.`);
      // La tabla no dice «por punto»: se dice que es una lectura.
      expect(answer).toContain("yo la leo así, y no lo puedo comprobar");
      expect(answer).toContain("notas oficiales de los parches 0.3.0 y 0.1.0e");
      expect(answer).not.toContain("esto aún no lo sé");
    }
    // «¿Dónde pongo los puntos?» sigue siendo del árbol.
    expect(answerRespecQuestion(normalizeQuestion("¿Dónde pongo los puntos de pasiva?"), { guides, profile: null, lang: "es", patch: "0.5.5" })).toBeNull();
    expect((await asVisitor("¿Dónde pongo los puntos de pasiva?")).answer).toContain("«Enseñarle mi personaje»");
  });

  it("cambiar las pasivas: con personaje dice lo que cuesta a su nivel; sin él, no", async () => {
    const mine = (await withExample("Me he equivocado con las pasivas, ¿puedo cambiarlas?")).answer;
    expect(mine).toContain(`A tu nivel (${example.level}): ${goldRespecAt(texts, example.level)}.`);
    expect((await asVisitor("¿cómo reseteo las pasivas?")).answer).not.toContain("A tu nivel");
    // Un personaje recién creado lleva el nivel 1 de relleno: no se le da por bueno.
    const blank = CharacterProfileSchema.parse({ ...example, level: 1, levelSource: "placeholder" });
    const unknown = answerRespecQuestion(normalizeQuestion("¿puedo cambiar las pasivas?"), { guides, profile: blank, lang: "es", patch: "0.5.5" })!;
    expect(unknown).not.toContain("A tu nivel");
  });

  it("cambiar las pasivas: sin la tabla no da cifras, y en inglés sale con las palabras del juego en inglés", () => {
    const { goldRespec: _table, ...withoutTable } = texts;
    const noTable = answerRespecQuestion(normalizeQuestion("¿puedo cambiar las pasivas?"), { guides, profile: null, lang: "es", patch: "0.5.5", texts: withoutTable })!;
    expect(noTable).toContain("• Con quién: con el Encapuchado");
    expect(noTable).toContain("La cifra, esto aún no lo sé, y no me lo invento.");
    expect(noTable).not.toMatch(/\d+ de oro a nivel/);
    expect(noTable).not.toContain("yo la leo así");
    const english = answerRespecQuestion(normalizeQuestion("I messed up my passives, can I change them?"), { guides, profile: null, lang: "en", patch: "0.5.5" })!;
    expect(english).toContain("• Who: the Hooded One.");
    expect(english).toContain(`“${HOODED_ONE_QUEST.en.step}”`);
    expect(english).toContain(`${goldRespecAt(texts, 10)} gold at level 10`);
    expect(isRespecQuestion(normalizeQuestion("where do I put my passive points?"))).toBe(false);
  });

  it("¿dónde pongo los puntos? sin personaje: pide clase y habilidad, y con las dos contesta los primeros notables", async () => {
    const bare = (await asVisitor("¿Dónde pongo los puntos de pasiva?")).answer;
    expect(bare.startsWith("Depende de dos cosas: tu clase")).toBe(true);
    expect(bare).toContain("«Soy bruja y uso Bola de fuego, ¿dónde pongo los puntos de pasiva?»");
    expect(bare).not.toContain("Tu árbol de pasivas");

    // La frase de ejemplo que se le propone tiene que funcionar.
    const both = (await asVisitor("Soy bruja y uso Bola de fuego, ¿dónde pongo los puntos de pasiva?")).answer;
    expect(both.startsWith("Desde la salida de la Bruja, para Bola de fuego:\n1. ")).toBe(true);
    expect(both).toMatch(/\n1\. .+ \(\d+ puntos?\): .+/);
    expect(both).toContain("Los puntos se cuentan desde cero");
    expect(both).toContain("Sale del árbol oficial de pasivas");
    // «Esquirlas galvánicas» se llama «Esquirlas de estallido eléctrico» desde la 1.0.
    const merc = (await asVisitor("juego con un mercenario y esquirlas de estallido eléctrico, ¿qué notables cojo primero?")).answer;
    expect(merc.startsWith("Desde la salida del Mercenario, para Esquirlas de estallido eléctrico:")).toBe(true);

    const onlyClass = (await asVisitor("soy monje, ¿qué pasivas cojo?")).answer;
    expect(onlyClass).toContain("Para el Monje me falta la habilidad con la que haces daño.");
    const onlySkill = (await asVisitor("uso chispa, ¿dónde pongo los puntos del árbol?")).answer;
    expect(onlySkill).toContain("Para Chispa me falta tu clase.");

    const english = (await asVisitor("I'm a witch and I use Fireball, where do I put my passive points?", "en")).answer;
    expect(english.startsWith("From the Witch's start, for Fireball:\n1. ")).toBe(true);
  });

  it("con personaje, la pregunta del árbol sigue contestando desde su árbol", async () => {
    const answer = (await withExample("¿Dónde pongo los puntos de pasiva?")).answer;
    expect(answer.startsWith("Por dónde seguir en tu árbol (para ")).toBe(true);
    expect(answer).toContain("«Tu árbol de pasivas»");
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
    expect(answer).toContain("«Después del acto 6 vienen los mapas:");
    expect(answer).not.toContain("interludio");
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

  it("el comercio: comprar, vender y monedas según el foro oficial, y lo que sigue sin saber", async () => {
    for (const ask of [asVisitor, withExample]) {
      const answer = (await ask("¿Cómo comercio con otros jugadores?")).answer;
      expect(answer.startsWith("Hay dos sitios, según el foro oficial del juego")).toBe(true);
      expect(answer).toContain("• Comprar una pieza:");
      expect(answer).toContain("las monedas (orbes) por el «Currency Exchange»");
      expect(answer).toContain("Pagas además un coste en oro.");
      expect(answer).toContain("• Vender una pieza: hace falta una pestaña de mercader («Merchant's Tab»)");
      expect(answer).toContain("(40 puntos; gratis no dan ninguna)");
      expect(answer).toContain("cobras hablando con Ange en tu guarida («Manage Shop»)");
      expect(answer).toContain("Mayús + Alt + clic");
      // Lo que no se ha podido comprobar se dice, y no hay precios.
      expect(answer).toContain("Lo que aún no sé: desde dónde se abre el mercado dentro del juego");
      expect(answer).toContain("Aquí no tengo precios.");
      expect(answer).toContain("(25-8-2025)");
      // Corta: el visitante la lee en una caja de chat pequeña.
      expect(answer.length).toBeLessThan(1000);
    }
    expect((await asVisitor("How do I trade with other players?", "en")).answer).toContain("• Selling an item: you need a Merchant's Tab, bought in the game's shop");
    // Preguntar un precio no es preguntar cómo se comercia.
    expect(isTradeQuestion(" cuanto vale mi arma en el mercado ")).toBe(false);
  });

  it("la 1.0: el resumen, empezando por las clases si se pregunta por ellas", async () => {
    for (const ask of [asVisitor, withExample]) {
      const answer = (await ask("¿Qué clases nuevas trae la 1.0?")).answer;
      expect(answer.startsWith("Dos clases nuevas: Sombra y Duelista («Shadow» y «Duelist»)")).toBe(true);
      expect(answer).toContain("Actos 5 y 6");
      expect(answer).toContain("view-thread/4012710");
      // Las ascendencias, con el nombre en español que les da GGG en su web.
      expect(answer).toContain("Caballero y Maestro de armas");
      expect(answer).toContain("Asesino e Infiltrado");
      expect(answer).toContain("notas oficiales de GGG");
    }
    expect((await asVisitor("¿hay clases nuevas?")).answer).toContain("Sombra y Duelista");
    expect((await asVisitor("What new classes does 1.0 bring?", "en")).answer.startsWith("Two new classes: Shadow and Duelist")).toBe(true);
  });

  it("la 1.0: «sale» hasta el día que sale, «salió» después, y sigue contestando con los datos ya en la 1.0", () => {
    const ask = (patch: string, day: string, hour = "12") =>
      answerFirstDayQuestion(normalizeQuestion("¿Qué trae la 1.0?"), { guides, profile: null, lang: "es", patch, now: new Date(`${day}T${hour}:00:00Z`) })!;
    expect(ask("0.5.5", "2026-12-10").startsWith("La 1.0 sale el 11 de diciembre")).toBe(true);
    // El día 11 sale a las 19:00 UTC (preguntas frecuentes de GGG, 7-12-2026): a mediodía aún no ha salido.
    expect(ask("0.5.5", "2026-12-11").startsWith("La 1.0 sale el 11 de diciembre")).toBe(true);
    const launchDay = ask("0.5.5", "2026-12-11", "19");
    expect(launchDay.startsWith("La 1.0 salió el 11 de diciembre")).toBe(true);
    expect(launchDay).toContain("aún son del parche 0.5.5");
    // Con los datos de la web ya en la 1.0, el resumen sigue; sobra el aviso de los datos viejos.
    const after = ask("1.0.0", "2026-12-12");
    expect(after.startsWith("La 1.0 salió el 11 de diciembre")).toBe(true);
    expect(after).not.toContain("aún son del parche");
  });

  it("un parche que ya salió no es la 1.0: «esto aún no lo sé», con el parche de los datos y lo próximo", async () => {
    const answer = (await asVisitor("¿Qué cambió en el último parche?")).answer;
    expect(answer.startsWith("Esto aún no lo sé")).toBe(true);
    expect(answer).toContain("parche 0.5.5");
    expect(answer).toContain("Pregúntame «¿Qué trae la 1.0?».");
    expect(answer).toContain("pathofexile2.com");
    expect((await asVisitor("¿Qué trae la 1.0?")).answer).toContain("Sombra y Duelista");
    // «Nueva» de «nuevo para mí» no es una novedad del parche.
    expect(isPatchNewsQuestion(normalizeQuestion("¿hay alguna clase buena para nuevos?"))).toBe(false);
    expect(isPatchNewsQuestion(normalizeQuestion("¿qué clase nueva me recomiendas para empezar?"))).toBe(false);
  });
});

// 4-12-2026: «how do resistances work», «what are charms», «how do waystones work» y
// «what is a unique item» se quedaban sin contestar con la definición del juego ya en casa.
describe("«¿qué es…?» con una palabra del juego", () => {
  const ctx = (lang: "es" | "en") => ({ guides, profile: null, lang, patch: "0.5.5" });
  const ask = (question: string, lang: "es" | "en" = "es") => answerFirstDayQuestion(normalizeQuestion(question), ctx(lang));

  it("las resistencias: qué hacen, el tope del 75 % y que bajan al avanzar, con las frases del juego", () => {
    for (const question of ["¿Qué son las resistencias?", "¿Cómo funcionan las resistencias?"]) {
      const answer = ask(question)!;
      expect(answer, question).toContain("Con las palabras del juego:");
      expect(answer).toContain(texts.keywords.Resistances!.es.text.split(". ")[0]!);
      expect(answer).toContain("por defecto, del 75%");
      expect(answer).toContain("van disminuyendo");
      expect(answer).toContain("«¿Cuánta resistencia necesito?»");
      expect(answer).toContain("sin IA");
    }
    const english = ask("how do resistances work", "en")!;
    expect(english).toContain("In the game's own words:");
    expect(english).toContain("The default maximum for Elemental or Chaos resistances is 75%.");
  });

  it("viales, piedras guía, rareza, bloqueo, veneno y puntos de control", () => {
    expect(ask("que son los viales")).toContain("limitada a 3");
    expect(ask("what are charms", "en")).toContain("capped at 3");
    expect(ask("how do waystones work", "en")).toContain("travel to Maps on the Atlas");
    expect(ask("que es una piedra de camino")).toContain("mapas del Atlas");
    expect(ask("que es un objeto unico")).toContain("únicos (marrones)");
    expect(ask("what is a unique item", "en")).toContain("Rare items can have up to 6 Modifiers");
    expect(ask("como funciona el bloqueo")).toContain("no se pueden bloquear");
    expect(ask("que es el veneno")).toContain("atraviesa el escudo de energía");
    expect(ask("que son los puntos de control")).toContain("revivir en el pueblo");
  });

  it("la calidad: la frase de lo que nombra, y sin nombrar nada, armas y armaduras", () => {
    const gem = ask("para que sirve la calidad de una gema")!;
    expect(gem).toContain("Las gemas de habilidad");
    expect(gem).not.toContain("armas marciales");
    const plain = ask("que es la calidad")!;
    expect(plain).toContain("armas marciales");
    expect(plain).toContain("Las armaduras ganan");
    expect(plain).not.toContain("Las gemas de habilidad");
  });

  it("no se mete donde no es una definición", () => {
    for (const question of [
      "cual es mi resistencia al fuego",
      "what is my fire resistance",
      "what are the best unique items",
      "what is resistance penetration",
      "how do I get charms",
      "tengo un objeto unico que hago",
    ]) {
      expect(ask(question), question).toBeNull();
    }
  });

  it("«respec» a secas es cambiar las pasivas; con «ascendancy» no", () => {
    expect(isRespecQuestion("can i respec")).toBe(true);
    expect(isRespecQuestion("respec")).toBe(true);
    expect(isRespecQuestion("how do i respec my ascendancy")).toBe(false);
  });

  it("al visitante le sale tal cual, sin pasar por la IA", async () => {
    const answer = await asVisitor("¿Qué son los viales?");
    expect(answer.responseMode).toBe("rules");
    expect(answer.answer).toContain("Con las palabras del juego:");
    expect(answer.answer).toContain("limitada a 3");
  });
});

// 5-12-2026: lo que quedaba sin respuesta de la batería de novato, con el foro oficial y los datos de casa.
describe("jugar con amigos o solo, nivel máximo y crafteo", () => {
  const ctx = (lang: "es" | "en") => ({ guides, profile: null, lang, patch: "0.5.5" });
  const ask = (question: string, lang: "es" | "en" = "es") => answerFirstDayQuestion(normalizeQuestion(question), ctx(lang));

  it("«¿cómo juego con amigos?»: lo que GGG ha escrito, y lo que no se sabe dicho claro", () => {
    for (const question of ["¿Cómo juego con amigos?", "¿Se puede jugar en cooperativo?", "¿Puedo jugar con mi novia en la misma pantalla?", "¿Hay juego cruzado entre PC y PS5?"]) {
      const answer = ask(question)!;
      expect(answer, question).toContain("Sí, se puede jugar con más gente");
      expect(answer).toContain("una sola cuenta");
      expect(answer).toContain("juego cruzado y progreso cruzado");
      expect(answer).toContain("Lo que aún no sé: cómo se invita a un amigo");
      expect(answer).toContain("pathofexile.com/forum");
    }
    const english = ask("how do I play with friends", "en")!;
    expect(english).toContain(GROUP_PLAY.couch.quote);
    expect(english).toContain(GROUP_PLAY.crossPlay.quote);
    expect(english).toContain(GROUP_PLAY.parties.revive.quote);
    expect(english).toContain("how many fit in a party");
  });

  it("«¿puedo jugar solo?»: las guías no piden grupo (y es verdad), y la liga Solo Self-Found", () => {
    const answer = ask("¿Puedo jugar solo?")!;
    expect(answer).toContain("Sí, se puede jugar solo: las guías de esta web (actos 1 a 6) no piden grupo en ningún paso.");
    expect(answer).toContain("«Solo Self-Found»");
    expect(ask("can I play solo", "en")).toContain(GROUP_PLAY.solo.quote);
    // Lo que la respuesta afirma de las guías: ninguna línea pide ir en grupo.
    // El bloque «Misiones de Varric» copia nombres del juego («Compañeros desertores», «Amigos de Kaimana»):
    // son encuentros, no piden grupo. Su intro sí se mira.
    const everyLine = [...guides!.es, ...guides!.en].flatMap((guide) => [
      ...guide.blocks.flatMap((block) => (block.id === "varric" ? [block.intro] : block.lines)),
      ...guide.route.map((step) => step.text),
    ]);
    expect(everyLine.length).toBeGreaterThan(50);
    for (const line of everyLine) expect(line, line).not.toMatch(/\b(?:grupo|party|co-?op|cooperativo|amigos?|friends?|compañeros?|teammates?)\b/i);
  });

  it("no confunde «solo» con «solamente», ni se queda la build ni el «morimos»", () => {
    for (const question of ["puedo jugar solo con arco", "cual es la mejor build para jugar en cooperativo", "juego con un amigo y morimos mucho", "solo quiero saber que habilidad usar"]) {
      expect(isGroupPlayQuestion(` ${question} `), question).toBe(false);
    }
  });

  it("el nivel máximo: no hay frase oficial; se dice lo que trae la tabla del juego", () => {
    const answer = ask("¿Cuál es el nivel máximo?")!;
    expect(answer).toContain("No tengo una frase de Grinding Gear Games que diga el nivel máximo");
    expect(answer).toContain(`precio para ${texts.goldRespec!.byLevel.length} niveles, del 1 al ${texts.goldRespec!.byLevel.length}`);
    expect(ask("what is the max level", "en")).toContain(`from 1 to ${texts.goldRespec!.byLevel.length}`);
    expect(isMaxLevelQuestion(" cual es el nivel maximo de una gema ")).toBe(false);
    expect(isMaxLevelQuestion(" hasta que nivel se puede subir ")).toBe(true);
  });

  it("«¿cómo se craftea?»: las cinco monedas básicas con el texto del juego y la pestaña de la web", () => {
    const answer = ask("¿Cómo se craftea?")!;
    for (const slug of ["Orb_of_Transmutation", "Orb_of_Augmentation", "Regal_Orb", "Exalted_Orb", "Orb_of_Alchemy"]) {
      expect(answer, slug).toContain(`${texts.currencies[slug]!.es.name}: «${texts.currencies[slug]!.es.effect}»`);
    }
    expect(answer).toContain("hasta 6 modificadores");
    expect(answer).toContain("pestaña «Crafting»");
    expect(ask("how do I craft", "en")).toContain("Regal Orb: “Upgrades a Magic item to a Rare item, adding 1 modifier”");
    // Una moneda con nombre sigue teniendo su regla.
    expect(ask("para que sirve un orbe regio")).toContain("Orbe regio, con las palabras del juego");
    expect(isCraftBasicsQuestion(" me gusta el crafting ")).toBe(false);
  });

  it("«¿hay alguna guía de crafteo?»: primero el sí y dónde está, después las monedas", () => {
    // Pregunta real sin respuesta (6-12): «is there a crafting guide like a workflow map».
    const english = ask("is there a crafting guide like a workflow map", "en")!;
    expect(english.split("\n")[0]).toMatch(/^Yes: the “Crafting” tab of this site\. “Learn crafting”.*“Live help”/);
    expect(english).toContain("Regal Orb: “Upgrades a Magic item to a Rare item, adding 1 modifier”");
    const spanish = ask("¿Hay alguna guía de crafteo?")!;
    expect(spanish.split("\n")[0]).toMatch(/^Sí: la pestaña «Crafting» de la web\. «Aprender crafting».*«Ayuda en vivo»/);
    // La pestaña ya va delante: no se repite al final.
    expect(spanish.match(/pestaña «Crafting»/g)).toHaveLength(1);
    // Quien pregunta cómo se hace no recibe un «Sí».
    expect(ask("¿Cómo se craftea?")!.startsWith("Sí")).toBe(false);
    expect(isCraftBasicsQuestion(normalizeQuestion("¿hay que craftear el arma?"))).toBe(false);
  });

  it("«¿me enseñas a hacer crafting avanzado?» es pedir la guía, no un «no lo sé» (9-12-2026)", () => {
    for (const question of ["me enseñas a hacer crafting avanzado?", "Enséñame a craftear"]) {
      expect(ask(question)!.split("\n")[0], question).toMatch(/^Sí: la pestaña «Crafting» de la web\./);
    }
    expect(ask("can you teach me crafting?", "en")!.split("\n")[0]).toMatch(/^Yes: the “Crafting” tab/);
  });

  it("«¿cómo desbloqueo el atlas?» es lo que hay tras la campaña", () => {
    for (const question of ["¿Cómo desbloqueo el atlas?", "¿Cómo llego a los mapas?", "¿Cuándo empiezan los mapas?"]) {
      expect(ask(question), question).toBe(ask("¿Qué hago cuando acabe la campaña?"));
    }
    expect(ask("how do I unlock the atlas", "en")).toBe(ask("what do I do after the campaign", "en"));
  });

  it("con personaje: mejor equipo, «¿está bien mi build?» y cambiar de ascendencia", async () => {
    const gear = await withExample("¿Cómo consigo mejor equipo?");
    expect(gear.answer).toBe((await withExample("¿Qué cambio de mi equipo?")).answer);
    expect((await withExample("¿Está bien mi build?")).intent).toBe("next_improvement");
    expect((await withExample("is my build good", "en")).intent).toBe("next_improvement");
    const change = await withExample("¿Cómo cambio de ascendencia?");
    expect(change.answer.startsWith("Para cambiarla, con las palabras del juego:")).toBe(true);
    expect((await withExample("how do I respec my ascendancy", "en")).answer.startsWith("To change it, in the game's own words:")).toBe(true);
  });
});

describe("sin datos, calla", () => {
  it("si faltan los textos del juego, las reglas que los citan no contestan nada", () => {
    const ctx = { guides, profile: null, lang: "es" as const, patch: "0.5.5", texts: null };
    for (const question of ["que es la armadura", "que son las resistencias", "para que sirve un orbe regio", "en que gasto el oro", "me quedo sin frascos que hago", "como se craftea", "cual es el nivel maximo"]) {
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
      "¿Qué clases nuevas trae la 1.0?",
      "¿Dónde pongo los puntos de pasiva?",
      "Soy bruja y uso Bola de fuego, ¿dónde pongo los puntos de pasiva?",
      // 2-12-2026: con la IA, de la bienvenida quedaba una línea y de la ascendencia, una frase.
      "acabo de instalar el juego y no sé ni qué hacer",
      "Soy nuevo, ¿por dónde empiezo?",
      "¿Cuándo consigo la ascendencia?",
      "¿Qué ascendencia me cojo?",
      // «¿Para qué sirve la Barya de Rangeen?» salió el 12-12-2026: la 1.0 quitó los interludios.
      // 4-12-2026: de los pasos de «monta tu build» la IA quitaba el 4 y el aviso, y a veces todos.
      "what is best co-op build",
      "¿Cuál es la mejor build?",
      "¿Qué build me recomiendas?",
      "¿Qué son las resistencias?",
      // 5-12-2026
      "¿Cómo juego con amigos?",
      "¿Puedo jugar solo?",
      "¿Cuál es el nivel máximo?",
      "¿Cómo se craftea?",
      "¿Cómo desbloqueo el atlas?",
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

  it("con personaje, «¿cómo cambio de ascendencia?» también sale tal cual", async () => {
    // El 5-12-2026, en producción, la IA dejó la cita y quitó cuál llevas y a quién preguntar cuál coger.
    const write = vi.fn(async (): Promise<MentorWriteDecision> => ({
      intro: "Para cambiarla hay que repetir una prueba.",
      fichas: ["f1"],
      cierre: "¿Qué ascendencia te gustaría tomar?",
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
    for (const [question, lang] of [["¿Cómo cambio de ascendencia?", "es"], ["how do I respec my ascendancy", "en"]] as const) {
      const withAi = await answerMentorQuery(
        { question, profile: example, budget: null, goal: { kind: "balanced" }, league: example.league, patch: example.patch, memory, lang },
        { ...deps, selector },
      );
      expect(withAi.answer, question).toBe((await withExample(question, lang)).answer);
      expect(withAi.responseMode, question).toBe("rules");
    }
    expect(write).not.toHaveBeenCalled();
  });

  it("dichas con otras palabras: la IA dice el tema y la respuesta sale igual, sin redactar", async () => {
    // Frases que ninguna regla reconoce. La IA (de mentira) solo dice de qué tema son.
    const cases = [
      ["como le paso cosas a un colega", "trade", "¿Cómo comercio con otros jugadores?"],
      ["han anadido algo al juego hace poco", "patch_news", "que trae de nuevo el ultimo parche"],
      ["cuando vea los creditos que queda por hacer", "after_campaign", "¿Qué hago cuando acabe la campaña?"],
      ["la he liado repartiendo, se puede deshacer", "respec", "Me he equivocado con las pasivas, ¿puedo cambiarlas?"],
      ["a que nivel me dan la subclase", "ascendancy", "que ascendencia me cojo"],
    ] as const;
    for (const [question, topic, canonical] of cases) {
      const write = vi.fn(async (): Promise<MentorWriteDecision> => ({ intro: "Mira.", fichas: ["f1"], cierre: "¿Y tú qué opinas?", enough: true }));
      const route = vi.fn(async () => ({ topic, skill: null, support: null, wish: null }));
      const selector: MentorDecisionSelector = {
        name: "ia-de-prueba",
        select: vi.fn(async () => {
          throw new MentorAiError("no debería elegir; se usaron las reglas.");
        }),
        route,
        write,
      };
      expect((await asVisitor(question)).intent, question).toBe("unsupported");
      const withAi = await answerMentorQuery(
        { question, profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true, lang: "es" },
        { ...deps, selector },
      );
      expect(route, question).toHaveBeenCalledTimes(1);
      // «Entiendo que preguntas…» y, debajo, la respuesta de las reglas letra a letra.
      const [understood, ...rest] = withAi.answer.split("\n\n");
      expect(understood, question).toMatch(/^Entiendo que /);
      // El pie «Sin IA.» chocaba con la etiqueta «IA fundamentada» (2-12-2026): dice qué hizo la IA.
      const aiFooter = "La IA solo ha entendido la pregunta: esta respuesta no la ha escrito ella.";
      expect(withAi.answer, question).not.toMatch(/Sin IA/);
      expect(rest.join("\n\n"), question).toBe((await asVisitor(canonical)).answer.replace(/Sin IA\.$/, aiFooter));
      expect(write, question).not.toHaveBeenCalled();
    }
  });

  it("en inglés, el pie dice lo mismo", async () => {
    const selector: MentorDecisionSelector = {
      name: "ia-de-prueba",
      select: vi.fn(async () => {
        throw new MentorAiError("no debería elegir; se usaron las reglas.");
      }),
      route: vi.fn(async () => ({ topic: "trade" as const, skill: null, support: null, wish: null })),
      write: vi.fn(async (): Promise<MentorWriteDecision> => ({ intro: "Look.", fichas: ["f1"], cierre: null, enough: true })),
    };
    const withAi = await answerMentorQuery(
      { question: "how do i give stuff to a mate", profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true, lang: "en" },
      { ...deps, selector },
    );
    expect(withAi.answer).toMatch(/^I take it /);
    expect(withAi.answer).not.toMatch(/No AI\./);
    expect(withAi.answer).toMatch(/The AI only worked out the question: it didn't write this answer\.$/);
  });
});

/** Lo preguntó un visitante el 2-12-2026 y el Mentor no supo. */
describe("«¿qué diferencia hay entre more e increased?»", () => {
  const answer = (question: string, lang: "es" | "en" = "es") =>
    answerFirstDayQuestion(normalizeQuestion(question), { guides, profile: null, lang, patch: "0.5.5" });

  it("lo reconoce con las dos palabras, con «aditivo» o con un «¿qué es increased?» a secas", () => {
    for (const question of [
      "¿Que diferencia hay entre more e increased?",
      "more vs increased",
      "que es increased?",
      "que significa more",
      "diferencia entre aumentado y más",
      "es aditivo o multiplicativo?",
      "what's the difference between more and increased?",
      "what does increased mean?",
    ]) {
      expect(isMoreVsIncreasedQuestion(` ${normalizeQuestion(question)} `), question).toBe(true);
    }
    for (const question of [
      "¿qué es increased item rarity?",
      "quiero más daño",
      "what gives more damage, bow or crossbow?",
      "how do I get increased movement speed?",
      "¿En qué gasto un Orbe exaltado?",
    ]) {
      expect(isMoreVsIncreasedQuestion(` ${normalizeQuestion(question)} `), question).toBe(false);
    }
  });

  it("dice cuál suma y cuál multiplica, con la frase de GGG y las del juego en español", () => {
    const es = answer("¿Que diferencia hay entre more e increased?")!;
    expect(es.startsWith("«Increased» suma. «More» multiplica.")).toBe(true);
    expect(es).toContain(`«${MORE_VS_INCREASED.quotes.terms}»`);
    expect(es).toContain("notas del parche 0.3.0 (21-8-2025, en inglés)");
    // Cómo se lee cada uno en el juego en español: frases de la definición de «calidad».
    const quality = texts.keywords.Quality!.es.text;
    for (const sentence of ["Los viales ganan duración aumentada un 1% por cada punto de calidad", "Los frascos ganan un 1% más de recuperación de vida y maná por cada punto de calidad"]) {
      expect(quality).toContain(sentence);
      expect(es).toContain(`«${sentence}»`);
    }
    // La cuenta es del Mentor y lo dice: 1,3 × 1,3 = 1,69.
    expect(es).toContain("la cuenta es mía");
    expect(es).toContain("+69 %");
    expect(1.3 * 1.3).toBeCloseTo(1.69, 10);
    expect(es).toContain("Sin IA.");
  });

  it("en inglés, lo mismo sin las frases en español; sin textos del juego, sigue contestando", () => {
    const en = answer("what's the difference between more and increased?", "en")!;
    expect(en.startsWith("“Increased” adds up. “More” multiplies.")).toBe(true);
    expect(en).toContain(`“${MORE_VS_INCREASED.quotes.terms}”`);
    expect(en).not.toContain("aumentad");
    const bare = answerFirstDayQuestion(normalizeQuestion("more vs increased"), { guides, profile: null, lang: "es", patch: "0.5.5", texts: null })!;
    expect(bare).toContain("«Increased» suma");
    expect(bare).not.toContain("texto del juego");
  });

  it("al visitante y con personaje sale tal cual, aunque haya IA", async () => {
    const write = vi.fn();
    const selector = { name: "ia-de-prueba", select: vi.fn(), route: vi.fn(), write } as unknown as MentorDecisionSelector;
    for (const profile of [visitorProfile("0.5.5", ""), example]) {
      const mentor = await answerMentorQuery(
        { question: "¿Que diferencia hay entre more e increased?", profile, budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, lang: "es" },
        { ...deps, selector },
      );
      expect(mentor.answer).toBe(answer("¿Que diferencia hay entre more e increased?"));
      expect(mentor.responseMode).toBe("rules");
    }
    expect(write).not.toHaveBeenCalled();
  });
});
