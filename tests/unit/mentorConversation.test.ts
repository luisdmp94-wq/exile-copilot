import { describe, expect, it, vi } from "vitest";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import { MentorAiError, type MentorDecisionSelector } from "../../server/mentor/mentorAi.js";
import { classifyMentorQuestion } from "../../shared/mentorIntent.js";
import { answerBasicsQuestion } from "../../server/mentor/basicsQuestions.js";
import { answerFinalBossQuestion, answerGuideQuestion, guideInQuestion, loadGuideKnowledge, stepsNamedIn } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import {
  alreadySaid,
  answerLinesMarked,
  asksForAnother,
  asksForMore,
  asksAboutGroupPlay,
  asksIfAlreadyDone,
  asksWhatIsKnown,
  buildFichas,
  capitalizeClosing,
  checkWrittenMessage,
  composeWrittenAnswer,
  isOffer,
  repeatsClosing,
  strayClosing,
  UnverifiedWriting,
  writerVocabulary,
  type MentorWriteDecision,
  type MentorWriteInput,
} from "../../server/mentor/mentorWriter.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { buildGuideKnowledge } from "../../scripts/lib/guideKnowledge.js";

/**
 * Tarea 13 del plan (25-11-2026): el Mentor conversa. Las reglas ponen los
 * datos, la IA elige cuáles enseñar y escribe la entrada, y nada que no esté
 * en los datos llega al jugador.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const guides = loadGuideKnowledge();
const vocabulary = writerVocabulary(gems, guides);

const skill = (id: string, mainSkill: string, supports: string[] = []) => ({
  id,
  label: "",
  mainSkill,
  mainSkillGemId: null,
  supports: supports.map((name) => ({ name, gemId: null })),
});

const witch = CharacterProfileSchema.parse({
  id: "prueba-bruja",
  name: "Mi bruja",
  characterClass: "Bruja",
  ascendancy: "Liche",
  ascendancyId: null,
  level: 49,
  levelSource: "observed",
  archetype: "Bruja de caos con esbirros",
  league: "Runes of Aldur",
  patch: "0.5.5",
  items: [
    { id: "b-arma", name: "Varita de hueso", baseType: "Varita de hueso", slot: "weapon", rarity: "magic", itemLevel: 44, modifiers: [], sources: [] },
    { id: "b-pecho", name: "Túnica de seda", baseType: "Túnica de seda", slot: "body", rarity: "magic", itemLevel: 45, modifiers: [], sources: [] },
  ],
  skills: [
    skill("s1", "Descarga de caos", ["Lanzamiento rápido I"]),
    skill("s2", "Guerrero esqueleto", ["Último aliento"]),
  ],
  passives: { allocated: [] },
  attributes: { str: 7, dex: 25, int: 131 },
  resistances: { fire: 17, cold: -42, lightning: 9, chaos: 9 },
  life: 833,
  energyShield: 318,
  sources: [],
  importedAt: "2026-11-25T19:00:00.000Z",
});

const BASE = {
  profile: witch,
  budget: null,
  goal: { kind: "balanced" as const },
  league: "Runes of Aldur",
  patch: "0.5.5",
  memory: RecommendationMemorySchema.parse({
    revision: "journal-memory-v1:0000000000000000",
    primaryEntry: null,
    recentCompleted: [],
  }),
};

function deps(selector: MentorDecisionSelector) {
  const config = { ...loadConfig({}), poeNinjaOffline: true };
  return {
    priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
    selector,
    gems,
    guides,
  };
}

/** Una IA de mentira que redacta lo que le diga la prueba, viendo lo que recibe. */
function writer(decide: (input: MentorWriteInput) => MentorWriteDecision | Promise<MentorWriteDecision>) {
  const write = vi.fn(async (input: MentorWriteInput) => decide(input));
  const selector: MentorDecisionSelector = {
    name: "ia-de-prueba",
    select: vi.fn(async () => {
      throw new MentorAiError("no debería elegir; se usaron las reglas.");
    }),
    route: vi.fn(async () => ({ topic: "none" as const, skill: null, support: null, wish: null })),
    write,
  };
  return { selector, write };
}

const GEM_QUESTION = "que gema de asistencia le pongo a descarga de caos?";

describe("las guías por acto como datos del Mentor", () => {
  it("el archivo de datos está al día con las guías de la web", () => {
    // Si falla: `npm run data:guides` después de tocar una guía.
    expect(loadGuideKnowledge()).toEqual(buildGuideKnowledge());
  });

  it("contesta por el jefe final de un acto con las frases de su guía", () => {
    const answer = answerGuideQuestion(guides, "como mato al jefe del acto 3?", "es");
    const act = guides.es.find((guide) => guide.act === 3)!;
    const bosses = act.blocks.find((block) => block.id === "jefes")!;
    expect(answer).toContain(bosses.intro);
    for (const card of bosses.cards) expect(answer).toContain(card);
    expect(answer).toContain("Actos → acto 3");
  });

  it("reconoce el acto por el nombre de un jefe y no por palabras corrientes", () => {
    expect(guideInQuestion(guides, "como mato a doryani", "es")?.guide.act).toBe(3);
    expect(guideInQuestion(guides, "el conde geonor me mata", "es")?.guide.act).toBe(1);
    expect(guideInQuestion(guides, "soy bruja y me matan mucho", "es")).toBeNull();
    expect(guideInQuestion(guides, "que hago en el campamento", "es")).toBeNull();
    expect(answerGuideQuestion(guides, "mis esbirros se mueren enseguida", "es")).toBeNull();
  });

  // 3-12-2026, aviso de una jugadora: la respuesta contaba las fases y no cómo prepararse.
  it("al jefe final: primero cómo prepararse, después la pelea", () => {
    for (const lang of ["es", "en"] as const) {
      const act = guides[lang].find((guide) => guide.act === 1)!;
      const bosses = act.blocks.find((block) => block.id === "jefes")!;
      const answer = answerGuideQuestion(guides, lang === "en" ? "How do I beat the act 1 boss?" : "¿Cómo mato al jefe del acto 1?", lang)!;
      // La resistencia y de dónde sale: la cifra, Beira, el vial gratis y, si aún falta, el anillo.
      expect(bosses.finalPrep).toHaveLength(4);
      for (const line of bosses.finalPrep) expect(answer).toContain(`• ${line}`);
      expect(answer).toMatch(lang === "en" ? /30–40% cold resistance[^]*Beira[^]*Sapphire Charm[^]*If your cold resistance is only[^]*Sapphire Ring/ : /30–40 % de resistencia al hielo[^]*Beira[^]*vial de zafiro[^]*Si tu hielo se queda[^]*anillo de zafiro/);
      for (const card of bosses.finalCards) expect(answer).toContain(`• ${card}`);
      expect(answer.indexOf(bosses.finalPrep[0]!)).toBeLessThan(answer.indexOf(bosses.finalCards[0]!));
      expect(answer).toContain(lang === "en" ? "Before you go in:\n• " : "Antes de entrar:\n• ");
      expect(answer).toContain(lang === "en" ? "The fight:\n• " : "La pelea:\n• ");
      // La nota del acto diría lo mismo que el «entra con un 30–40 %»: no se repite.
      expect(answer).not.toContain(act.focusNote!);
    }
  });

  it("la preparación de cada acto sale de su guía; sin cifra propia, la abre la nota del acto", () => {
    for (const act of [2, 3, 4]) {
      const guide = guides.es.find((entry) => entry.act === act)!;
      const bosses = guide.blocks.find((block) => block.id === "jefes")!;
      const answer = answerGuideQuestion(guides, `como mato al jefe del acto ${act}?`, "es")!;
      expect(bosses.finalPrep.length, `acto ${act}`).toBeGreaterThan(0);
      const prep = [...(guide.focusNote ? [guide.focusNote] : []), ...bosses.finalPrep];
      expect(answer).toContain(`Antes de entrar:\n${prep.map((line) => `• ${line}`).join("\n")}\n\nLa pelea:`);
    }
  });

  it("por su nombre también es el jefe final; otro jefe sigue con lo que hay de él", () => {
    const byAct = answerGuideQuestion(guides, "como mato al jefe del acto 1?", "es");
    expect(answerGuideQuestion(guides, "como mato a geonor", "es")).toBe(byAct);
    expect(answerGuideQuestion(guides, "el conde geonor me mata", "es")).toBe(byAct);
    expect(answerFinalBossQuestion(guides, "how do I kill doryani", "en")).toContain("The fight:");
    // Rudja es del acto 2 pero no es su jefe final: sin «La pelea» de Jamanra.
    expect(answerFinalBossQuestion(guides, "como mato a rudja", "es")).toBeNull();
    const rudja = answerGuideQuestion(guides, "como mato a rudja", "es")!;
    expect(rudja).toContain("Rudja");
    expect(rudja).not.toContain("Jamanra ·");
    // Una pregunta por las recompensas del acto no es por el jefe.
    expect(answerFinalBossQuestion(guides, "que recompensas hay en el acto 1", "es")).toBeNull();
  });

  // Repaso del 3-12-2026: «el verdugo», «Yama» o «Torvian» no se reconocían.
  it("cada jefe que lista una guía sale en ella y lleva a su acto", () => {
    for (const lang of ["es", "en"] as const) {
      for (const guide of guides[lang]) {
        expect(guide.bossNames.length, `${lang} acto ${guide.act}`).toBeGreaterThan(0);
        const text = JSON.stringify({ ...guide, bossNames: [] }).toLowerCase();
        for (const name of guide.bossNames) {
          expect(text, `${lang} acto ${guide.act}: ${name}`).toContain(name.toLowerCase());
          const question = lang === "en" ? `how do I kill ${name}?` : `¿cómo mato a ${name}?`;
          expect(guideInQuestion(guides, question, lang)?.guide.act, question).toBe(guide.act);
          const answer = answerGuideQuestion(guides, question, lang);
          expect(answer, question).toContain(name.split(" ").at(-1)!);
          // Ninguno es el jefe final, salvo los que comparten nombre con otro acto (12-12-2026:
          // Doryani y Tavakai también salen en el acto 6, y «Bestia» en el 5): esos llevan a su pelea.
          const shared = ["Doryani", "Tavakai", "Bestia", "Beast"].includes(name);
          if (shared) expect(answerFinalBossQuestion(guides, question, lang), question).not.toBeNull();
          else expect(answerFinalBossQuestion(guides, question, lang), question).toBeNull();
        }
      }
    }
  });

  it("de otro jefe, primero lo que la guía dice de su pelea; si no dice nada, se avisa", () => {
    const silverfist = answerGuideQuestion(guides, "¿cómo mato a Puñoplateado?", "es")!;
    expect(silverfist.startsWith("• Puñoplateado poderoso (Ruinas de la jungla): rueda hacia ti")).toBe(true);
    expect(silverfist).not.toContain("no trae consejos");
    const devourer = answerGuideQuestion(guides, "¿cómo mato al devorador?", "es")!;
    expect(devourer.startsWith("La guía no trae consejos para esa pelea. Lo que sí dice:\n\n• Lodazal: El devorador")).toBe(true);
    expect(answerGuideQuestion(guides, "how do I kill The Rust King?", "en")).toContain("The guide has no tips for that fight. What it does say:");
    // La tarjeta de otro bloque lleva su título: suelta no se entendía.
    expect(answerGuideQuestion(guides, "como mato a tor gul", "es")).toContain("• Resistencias · Fuego: Rudja, Azarian, Balbala y Tor Gul.");
    // Sin preguntar por la pelea, no se avisa de nada.
    expect(answerGuideQuestion(guides, "que da el devorador", "es")).not.toContain("no trae consejos");
  });

  it("sin IA, el Mentor ya no dice «no lo sé» al jefe del acto 3", async () => {
    const answer = await answerMentorQuery({ ...BASE, question: "como mato al jefe del acto 3?" }, { gems, guides });
    expect(answer.intent).toBe("conversation");
    expect(answer.responseMode).toBe("rules");
    expect(answer.answer).toContain("Doryani");
  });
});

describe("el filtro de lo que escribe la IA", () => {
  const allowed = "Impulso (grado II, destreza): inflige un 40% más de daño. Doryani, Taumaturgo real, pega con rayo.";

  it("deja pasar lo que está en los datos", () => {
    expect(checkWrittenMessage("Prueba con Impulso: da un 40% más de daño. Cuidado con Doryani.", allowed, vocabulary)).toContain("Impulso");
  });

  it("tira una cifra, un grado, una gema o un nombre que no estén en los datos", () => {
    expect(() => checkWrittenMessage("Da un 55% más de daño.", allowed, vocabulary)).toThrow(UnverifiedWriting);
    expect(() => checkWrittenMessage("Mejor la de grado IV.", allowed, vocabulary)).toThrow(UnverifiedWriting);
    expect(() => checkWrittenMessage("Mejor ponle Rebote.", allowed, vocabulary)).toThrow(UnverifiedWriting);
    expect(() => checkWrittenMessage("Eso es como pelear contra Kitava.", allowed, vocabulary)).toThrow(UnverifiedWriting);
    // Al empezar la frase también, si es un nombre de las guías.
    expect(() => checkWrittenMessage("Jamanra pega con rayo.", allowed, vocabulary)).toThrow(UnverifiedWriting);
  });

  it("no confunde una palabra corriente con una gema, ni el inicio de una frase con un nombre", () => {
    expect(checkWrittenMessage("Primero mira esto. Coge impulso y sigue.", allowed, vocabulary)).toContain("impulso");
  });

  it("no deja salir enlaces ni nombres internos", () => {
    expect(() => checkWrittenMessage("Mira https://ejemplo.test", allowed, vocabulary)).toThrow(UnverifiedWriting);
    expect(() => checkWrittenMessage("Según la ficha f3, sí.", allowed, vocabulary)).toThrow(UnverifiedWriting);
  });
});

describe("la respuesta se monta con las fichas copiadas tal cual", () => {
  const fichas = buildFichas(
    [
      { origen: "tema", lines: [{ tema: "asistencias", texto: "Impulso (grado II, destreza): inflige un 40% más de daño." }] },
      {
        origen: "guia",
        lines: [
          { tema: "la pelea contra el jefe final, fase a fase (guía de la web del acto 3)", texto: "Descarga estática: ponte dentro del círculo y no te hace daño." },
        ],
      },
    ],
    6000,
  );

  it("enseña la ficha entera, no lo que la IA diga de ella", () => {
    const written = composeWrittenAnswer(
      { intro: "Para ese ataque, haz esto.", fichas: ["f2"], cierre: "¿Te vale?", enough: true },
      fichas,
      "",
      vocabulary,
    );
    // La entrada de la IA («Para ese ataque, haz esto.») no se enseña.
    // Una sola frase va sin viñeta.
    expect(written.message).toBe("Descarga estática: ponte dentro del círculo y no te hace daño.\n\n¿Te vale?");
    // La entrada fija que pone el servidor, sí.
    expect(
      composeWrittenAnswer({ intro: "Otra cosa.", fichas: ["f2"], cierre: null, enough: true }, fichas, "", vocabulary, [], "Estas no te las había dicho:").message,
    ).toBe("Estas no te las había dicho:\n\nDescarga estática: ponte dentro del círculo y no te hace daño.");
    // Dos frases, dos párrafos; tres o más, lista con viñetas.
    const more = buildFichas([{ origen: "guia", lines: ["Uno: a.", "Dos: b.", "Tres: c."].map((texto) => ({ tema: "guía", texto, grupo: "pelea-final:1" })) }], 6000);
    const pick = (ids: string[]) => composeWrittenAnswer({ intro: "", fichas: ids, cierre: null, enough: true }, more, "", vocabulary).message;
    expect(pick(["f1", "f2"])).toBe("Uno: a.\n\nDos: b.");
    expect(pick(["f1", "f2", "f3"])).toBe("• Uno: a.\n• Dos: b.\n• Tres: c.");
    // Tres párrafos de la revisión del personaje no son una lista: sin viñetas. Si las reglas los
    // escribían con «•», sí.
    const bulleted = buildFichas([{ origen: "reglas", lines: ["Uno: a.", "Dos: b.", "Tres: c."].map((texto) => ({ tema: "reglas", texto, lista: true })) }], 6000);
    expect(composeWrittenAnswer({ intro: "", fichas: ["f1", "f2", "f3"], cierre: null, enough: true }, bulleted, "", vocabulary).message).toBe(
      "• Uno: a.\n• Dos: b.\n• Tres: c.",
    );
    expect(answerLinesMarked("Lo esencial:\n• Uno.\n2. Dos.\nTres, sin marca.")).toEqual([
      { texto: "Uno.", lista: true },
      { texto: "2. Dos.", lista: true },
      { texto: "Tres, sin marca.", lista: false },
    ]);
    const long =
      "He revisado tu arma, cuántas asistencias lleva Descarga de caos, tus atributos y el nivel de su gema (16, lo que te deja tu nivel): ahí no veo nada que arreglar, y por dónde seguir te lo digo debajo.";
    const prose = buildFichas([{ origen: "reglas", lines: [long, "Dos: b.", "Tres: c."].map((texto) => ({ tema: "revisión", texto })) }], 6000);
    expect(composeWrittenAnswer({ intro: "", fichas: ["f1", "f2", "f3"], cierre: null, enough: true }, prose, "", vocabulary).message).toBe(
      `${long}\n\nDos: b.\n\nTres: c.`,
    );
    // Sin ninguna ficha no hay respuesta, diga lo que diga la entrada.
    expect(() => composeWrittenAnswer({ intro: "Todas las clases son viables.", fichas: [], cierre: null, enough: true }, fichas, "", vocabulary)).toThrow(
      UnverifiedWriting,
    );
    expect([...written.origins]).toEqual(["guia"]);
  });

  it("acepta la frase en vez del id solo si es una ficha, y tira un id que no existe", () => {
    const byText = composeWrittenAnswer(
      { intro: "Esta.", fichas: ["Impulso (grado II, destreza): inflige un 40% más de daño."], cierre: null, enough: true },
      fichas,
      "",
      vocabulary,
    );
    expect(byText.message).toBe("Impulso (grado II, destreza): inflige un 40% más de daño.");
    expect(() =>
      composeWrittenAnswer({ intro: "Esta.", fichas: ["Evita los círculos de descarga estática."], cierre: null, enough: true }, fichas, "", vocabulary),
    ).toThrow(UnverifiedWriting);
    expect(() => composeWrittenAnswer({ intro: "Esta.", fichas: ["f9"], cierre: null, enough: true }, fichas, "", vocabulary)).toThrow(UnverifiedWriting);
  });

  it("un cierre que no es una pregunta no se enseña: un consejo ahí no se puede comprobar", () => {
    const written = composeWrittenAnswer(
      { intro: "Esta.", fichas: ["f1"], cierre: "Usa tus esbirros para distraerlo.", enough: true },
      fichas,
      "",
      vocabulary,
    );
    expect(written.message).not.toContain("distraerlo");
  });

  it("un cierre que ofrece no se enseña: nadie ha comprobado que el Mentor sepa cumplirlo", () => {
    const withClosing = (cierre: string) =>
      composeWrittenAnswer({ intro: "Esta.", fichas: ["f2"], cierre, enough: true }, fichas, "", vocabulary).message;
    expect(withClosing("¿Quieres que te explique cómo enlazarlas?")).not.toContain("enlazarlas");
    expect(withClosing("¿Te interesan también los pasivos que ya tienes?")).not.toContain("pasivos");
    expect(withClosing("¿Te explico cómo llegar?")).not.toContain("llegar");
    expect(isOffer("Do you want tips for the first phase?")).toBe(true);
    // Preguntar por su partida sí vale.
    expect(withClosing("¿Qué fase te cuesta más?")).toContain("¿Qué fase te cuesta más?");
    expect(isOffer("¿Cuál de esas tienes ya?")).toBe(false);
  });
});

describe("lo flojo de la charla (tarea 14)", () => {
  /** Pregunta con la charla anterior y devuelve las fichas que vio la IA. */
  async function offeredFor(question: string, conversation: Array<{ role: "player" | "mentor"; text: string }>) {
    let offered: MentorWriteInput["fichas"] = [];
    const { selector } = writer((input) => {
      offered = input.fichas;
      return { intro: "Mira esto.", fichas: [input.fichas[0]!.id], cierre: null, enough: true };
    });
    const answer = await answerMentorQuery({ ...BASE, question, conversation }, deps(selector));
    return { offered, answer };
  }

  it("con un jefe en la charla, «¿y qué hago en la pelea?» ve primero la pelea y el equipo al final", async () => {
    const { offered } = await offeredFor("vale, y que hago en la pelea?", [
      { role: "player", text: "como mato al jefe del acto 3?" },
      { role: "mentor", text: "Doryani, Taumaturgo real, al final, en Las cámaras negras." },
    ]);
    expect(offered[0]!.tema).toContain("la pelea contra el jefe final");
    expect(offered[0]!.texto).toContain("Doryani");
    const loose = offered.findIndex((ficha) => ficha.tema.startsWith("frase suelta"));
    const lastFight = offered.map((ficha) => ficha.tema.includes("la pelea contra el jefe final")).lastIndexOf(true);
    expect(loose).toBeGreaterThan(lastFight);
  });

  it("«¿y eso dónde está?» trae primero una zona por cada cosa que se acaba de nombrar", async () => {
    const { offered } = await offeredFor("y eso donde esta?", [
      { role: "player", text: "que cosas para siempre me llevo del acto 3?" },
      {
        role: "mentor",
        text:
          "• No te saltes a Quijada negra (+10 % de fuego para siempre) ni a Ignagduk (+30 de espíritu para siempre).\n" +
          "• Hay 4 puntos de pasiva de set de arma: Puñoplateado poderoso y el Corazón sacrificial de Aggorat.",
      },
    ]);
    const named = offered.filter((ficha) => ficha.tema.includes("acaba de nombrar"));
    expect(named.map((ficha) => ficha.texto.split(":")[0])).toEqual([
      "Taller de máquinas de Jiquani",
      "El pantano de los azak (opcional)",
      "Ruinas de la jungla",
      "Aggorat (pasado)",
    ]);
    expect(offered.slice(0, 4)).toEqual(named);
  });

  it("las zonas se buscan por nombres que solo salen en una: un texto sin nombres no sitúa nada", () => {
    const act3 = guides.es.find((guide) => guide.act === 3)!;
    expect(stepsNamedIn(guides, act3, "es", "Busca bien y coge todo lo que puedas del acto.")).toEqual([]);
    expect(stepsNamedIn(guides, act3, "es", "ignagduk da espíritu").map((step) => step.zone)).toEqual(["El pantano de los azak"]);
  });

  it("«hace poco daño»: lo que le falla a su arma llega a la IA y no sale dos veces", async () => {
    let offered: MentorWriteInput["fichas"] = [];
    const { selector } = writer((input) => {
      offered = input.fichas;
      const step = input.fichas.find((ficha) => ficha.texto.startsWith("Siguiente paso:"));
      return { intro: "Antes que las gemas, mira esto.", fichas: [step?.id ?? input.fichas[0]!.id], cierre: null, enough: true };
    });
    const answer = await answerMentorQuery({ ...BASE, question: "descarga de caos hace poco daño" }, deps(selector));
    const step = offered.find((ficha) => ficha.texto.startsWith("Siguiente paso:"));
    expect(step).toBeDefined();
    expect(step!.tema).toContain("revisión de este personaje");
    expect(answer.answer).toContain(step!.texto);
    // Ya va escrito en la respuesta: la tarjeta de «tu próxima acción» lo repetiría.
    expect(answer.nextAction).toBeNull();
  });

  it("«¿cuál pongo primero?» tiene una ficha que nombra una sola gema: la primera de la lista", async () => {
    const { offered } = await offeredFor("cual pongo primero?", [
      { role: "player", text: GEM_QUESTION },
      { role: "mentor", text: "Para Descarga de caos, estas." },
    ]);
    const first = offered.find((ficha) => ficha.tema.includes("cuál poner primero en Descarga de caos"))!;
    const list = offered.filter((ficha) => ficha.tema.includes("asistencias que le van a Descarga de caos"));
    expect(first.texto).toContain(`la primera de la lista es ${list[0]!.texto.split(" (")[0]}:`);
    // Si no lo pregunta, esa ficha no está: «¿qué le pongo?» recibía una sola gema.
    const plain = await offeredFor(GEM_QUESTION, []);
    expect(plain.offered.some((ficha) => ficha.tema.includes("cuál poner primero"))).toBe(false);
  });

  it("un encabezado de las reglas («…son:») no es una ficha", async () => {
    const { offered } = await offeredFor(GEM_QUESTION, []);
    expect(offered.length).toBeGreaterThan(3);
    expect(offered.some((ficha) => ficha.texto.endsWith(":"))).toBe(false);
  });

  it("en mitad de una charla, «eso no lo tengo» con lo más cercano vale más que repetir la lista", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    const { selector } = writer((input) => {
      const others = input.fichas.filter(
        (ficha) => ficha.tema.includes("asistencias que le van a Descarga de caos") && !rulesAnswer.answer.includes(ficha.texto.split(" (")[0]!),
      );
      return { intro: "Dónde sale no lo sé, pero esta otra también encaja.", fichas: [others[0]!.id], cierre: null, enough: false };
    });
    const answer = await answerMentorQuery(
      {
        ...BASE,
        question: "y si esa no me ha salido?",
        conversation: [
          { role: "player", text: GEM_QUESTION },
          { role: "mentor", text: rulesAnswer.answer.slice(0, 800) },
        ],
      },
      deps(selector),
    );
    // La lista lleva su título (de qué habilidad son y que van por encaje) y luego las gemas.
    expect(answer.answer.startsWith("Asistencias que le van a Descarga de caos, de más a menos encaje:\n\n• ")).toBe(true);
    expect(answer.answer).not.toContain("Dónde sale no lo sé");
    expect(answer.answer).not.toContain("Entiendo que preguntas");
    // Sin charla detrás, el «no lo sé» de siempre.
    const alone = writer(() => ({ intro: "Eso no lo tengo.", fichas: [], cierre: null, enough: false }));
    const lost = await answerMentorQuery({ ...BASE, question: "y si esa no me ha salido?" }, deps(alone.selector));
    expect(lost.intent).toBe("unsupported");
  });

  it("«vale, ¿y de gemas qué le pongo?» es una pregunta, no un saludo", () => {
    expect(classifyMentorQuestion("vale, y de gemas que le pongo?").intent).not.toBe("conversation");
    expect(classifyMentorQuestion("ok y cual pongo").intent).not.toBe("conversation");
    expect(classifyMentorQuestion("vale, muchas gracias").intent).toBe("conversation");
    expect(classifyMentorQuestion("hola, ¿qué tal?").intent).toBe("conversation");
  });

  it("la charla de cortesía no nombra gemas ni cifras que no estén en el contexto", async () => {
    const select = vi.fn(async () => ({
      kind: "conversation" as const,
      recommendationId: null,
      missingFactId: null,
      message: "¡Claro! Lo típico es usar Rayo de Relámpago y alguna de apoyo como Hipnosis.",
      followUpQuestion: null,
    }));
    const selector: MentorDecisionSelector = { name: "ia-de-prueba", select };
    const answer = await answerMentorQuery({ ...BASE, question: "hola" }, deps(selector));
    expect(select).toHaveBeenCalledTimes(1);
    expect(answer.responseMode).toBe("rules_fallback");
    expect(answer.answer).not.toContain("Hipnosis");
  });

  it("«¿y de resistencias voy bien?» contesta con las suyas", () => {
    const answer = answerBasicsQuestion(gems, "y de resistencias voy bien?", witch, "es");
    expect(answer).toContain("Tu personaje tiene: fuego 17 %, hielo -42 %, rayo 9 %.");
  });
});

describe("el Mentor conversa", () => {
  it("una repregunta recibe las asistencias del tema anterior, más de las tres de la regla", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    let offered: MentorWriteInput["fichas"] = [];
    const { selector, write } = writer((input) => {
      offered = input.fichas;
      const fresh = input.fichas.filter(
        (ficha) => ficha.tema.includes("asistencias que le van a Descarga de caos") && !rulesAnswer.answer.includes(ficha.texto.split(" (")[0]!),
      );
      return { intro: "Si esa no la tienes, mira esta otra.", fichas: [fresh[0]!.id], cierre: null, enough: true };
    });
    const answer = await answerMentorQuery(
      {
        ...BASE,
        question: "esa no la tengo, que otra me vale?",
        conversation: [
          { role: "player", text: GEM_QUESTION },
          { role: "mentor", text: rulesAnswer.answer.slice(0, 800) },
        ],
      },
      deps(selector),
    );
    expect(write).toHaveBeenCalledTimes(1);
    const supports = offered.filter((ficha) => ficha.tema.includes("asistencias que le van a Descarga de caos"));
    expect(supports.length).toBeGreaterThan(3);
    expect(answer.responseMode).toBe("ai");
    expect(answer.model).toBe("ia-de-prueba");
    expect(answer.answer.startsWith("Asistencias que le van a Descarga de caos, de más a menos encaje:\n\n• ")).toBe(true);
    expect(answer.answer).not.toContain("Si esa no la tienes");
    // La asistencia que ya lleva no se le propone.
    expect(supports.some((ficha) => ficha.texto.startsWith("Lanzamiento rápido I"))).toBe(false);
  });

  it("si la IA falla, tarda o no hay cupo, sale el texto de las reglas", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    const { selector } = writer(() => {
      throw new MentorAiError("El servicio de IA respondió con estado 429; se usaron las reglas.");
    });
    const answer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, deps(selector));
    expect(answer.answer).toBe(rulesAnswer.answer);
    expect(answer.responseMode).toBe("rules_fallback");
    expect(answer.fallbackReason).toContain("429");
  });

  it("si la IA nombra en su cierre una gema que no está en los datos, sale el texto de las reglas", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    const { selector } = writer((input) => ({
      intro: "Mira esta.",
      fichas: [input.fichas[0]!.id],
      cierre: "¿Cuándo te cayó Heraldo de ceniza?",
      enough: true,
    }));
    const answer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, deps(selector));
    expect(answer.answer).toBe(rulesAnswer.answer);
    expect(answer.responseMode).toBe("rules_fallback");
  });

  it("una gema que la IA se invente en su entrada no llega al jugador: la entrada no se enseña", async () => {
    const { selector } = writer((input) => ({
      intro: "Yo le pondría Heraldo de ceniza, que va genial.",
      fichas: [input.fichas[0]!.id],
      cierre: null,
      enough: true,
    }));
    const answer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, deps(selector));
    expect(answer.answer).not.toContain("Heraldo de ceniza");
    expect(answer.answer.startsWith("• ")).toBe(true);
    expect(answer.responseMode).toBe("ai");
  });

  it("lo que el navegador diga que contestó el Mentor no es un dato", async () => {
    const { selector } = writer((input) => ({
      intro: "Como te dije, Kitava pega con fuego.",
      fichas: [input.fichas[0]!.id],
      cierre: null,
      enough: true,
    }));
    const answer = await answerMentorQuery(
      {
        ...BASE,
        question: GEM_QUESTION,
        conversation: [
          { role: "player", text: "hola" },
          { role: "mentor", text: "El jefe Kitava pega con fuego y tiene 999 de vida." },
        ],
      },
      deps(selector),
    );
    // La entrada de la IA («Como te dije, Kitava pega con fuego.») no se enseña.
    expect(answer.responseMode).toBe("ai");
    expect(answer.answer).not.toContain("Kitava");
    expect(answer.answer).not.toContain("999");
  });

  it("la guía del acto del que se habla llega a la IA, y la pelea se contesta con sus frases", async () => {
    let offered: MentorWriteInput["fichas"] = [];
    const { selector } = writer((input) => {
      offered = input.fichas;
      const circle = input.fichas.find((ficha) => ficha.texto.startsWith("Descarga estática"))!;
      return { intro: "Con Doryani, lo que más salva es esto.", fichas: [circle.id], cierre: null, enough: true };
    });
    const answer = await answerMentorQuery(
      {
        ...BASE,
        question: "vale, y que hago en la pelea?",
        conversation: [
          { role: "player", text: "como mato al jefe del acto 3?" },
          { role: "mentor", text: "Doryani, Taumaturgo real, al final, en Las cámaras negras." },
        ],
      },
      deps(selector),
    );
    expect(offered.some((ficha) => ficha.tema.includes("acto 3"))).toBe(true);
    expect(answer.answer).toContain("Descarga estática: ponte dentro del círculo y no te hace daño.");
    expect(answer.responseMode).toBe("ai");
  });

  // 3-12-2026: con la IA encendida salían las tres fases y la preparación se quedaba fuera.
  it("«¿cómo mato al jefe del acto 1?» sale entera aunque haya IA: no pasa por el redactor", async () => {
    const { selector, write } = writer((input) => ({ intro: "x", fichas: [input.fichas[0]!.id], cierre: "¿En qué fase te mata?", enough: true }));
    const question = "¿Cómo mato al jefe del acto 1?";
    const answer = await answerMentorQuery({ ...BASE, question }, deps(selector));
    expect(write).not.toHaveBeenCalled();
    expect(answer.responseMode).toBe("rules");
    expect(answer.answer).toBe(answerFinalBossQuestion(guides, question, "es"));
    expect(answer.answer).toContain("Beira");
    expect(answer.answer).toContain("Fase 1");
  });

  it("los saludos y los botones de la web siguen como estaban: no pasan por el redactor", async () => {
    const { selector, write } = writer(() => ({ intro: "x", fichas: [], cierre: null, enough: true }));
    await answerMentorQuery({ ...BASE, question: "hola" }, deps(selector));
    await answerMentorQuery({ ...BASE, question: "¿Qué mejoro ahora?", intentHint: "next_improvement" }, deps(selector));
    expect(write).not.toHaveBeenCalled();
  });
});

/**
 * Tarea 15 (27-11-2026): los cierres preguntaban lo que el Mentor ya sabe,
 * «¿y qué hago en la pelea?» repetía el primer turno y «dame otra» daba una sola.
 */
describe("los cierres y las repreguntas (tarea 15)", () => {
  type Turn = { role: "player" | "mentor"; text: string };

  /** Pregunta con la charla anterior; la IA de mentira elige con `pick` entre lo que ve. */
  async function ask(question: string, conversation: Turn[], pick: (fichas: MentorWriteInput["fichas"]) => string[] = (fichas) => [fichas[0]!.id]) {
    let offered: MentorWriteInput["fichas"] = [];
    let personaje: MentorWriteInput["personaje"] = {};
    const { selector } = writer((input) => {
      offered = input.fichas;
      personaje = input.personaje;
      return { intro: "Mira esto.", fichas: pick(input.fichas), cierre: null, enough: true };
    });
    const answer = await answerMentorQuery({ ...BASE, question, conversation }, deps(selector));
    return { offered, answer, personaje };
  }
  const bullets = (answer: string) => answer.split("\n").filter((line) => line.startsWith("• "));
  const supportsFor = (fichas: MentorWriteInput["fichas"]) =>
    fichas.filter((ficha) => ficha.tema.includes("asistencias que le van a Descarga de caos") && !ficha.tema.startsWith("YA DICHO"));

  const GEONOR_PHASES =
    "El conde Geonor pega con hielo.\n\n" +
    "• Fase 1: No te quedes a su espalda. Sal rodando de los muros de hielo.\n" +
    "• Desde el 75 %: Se vuelve lobo. No pises el círculo de runas: congela.\n" +
    "• Desde el 50 %: Se cura entero. Muévete sin parar y, en la niebla, solo esquiva.";

  it("un cierre que pregunta por la hoja del personaje se borra; lo que la hoja no dice, no", () => {
    for (const closing of [
      "¿qué arco estás usando ahora?",
      "¿Qué arco tienes equipado ahora?",
      "¿Qué resistencia al hielo llevas ahora?",
      "¿Qué armas y gemas llevas en tu arco de rayo?",
      "¿Qué huecos tienes vacíos en cinturón, amuleto o anillos?",
      "¿Qué piezas tienes vacías actualmente?",
      "¿Ya usas alguna asistencia en esa habilidad?",
      "¿Qué otras habilidades de fuego sueles usar?",
      "¿Ya la has equipado y probado en combate?",
      "Which bow are you using right now?",
    ]) {
      expect(asksWhatIsKnown(closing), closing).toBe(true);
    }
    for (const closing of [
      "¿En qué fase te mata?",
      "¿Qué es lo que más te cuesta de la pelea?",
      "¿Qué otras gemas de asistencia tienes libres?",
      "¿Tienes alguna gema de asistencia sin tallar guardada?",
      "¿Ya completaste alguna de esas misiones?",
    ]) {
      expect(asksWhatIsKnown(closing), closing).toBe(false);
    }
  });

  it("el cierre no sale si pregunta lo sabido ni si repite el del turno anterior", () => {
    const fichas = buildFichas(
      [{ origen: "guia", lines: [{ tema: "la pelea contra el jefe final, fase a fase (guía de la web del acto 3)", texto: "Descarga estática: ponte dentro del círculo." }] }],
      6000,
    );
    const withClosing = (cierre: string, mentorTurns: string[] = []) =>
      composeWrittenAnswer({ intro: "Esto.", fichas: ["f1"], cierre, enough: true }, fichas, "", vocabulary, mentorTurns).message;
    expect(withClosing("¿Qué arco llevas ahora?")).toBe("Descarga estática: ponte dentro del círculo.");
    // El nivel de una gema está en la hoja; y si no, la respuesta ya dice qué hacer.
    expect(withClosing("¿qué nivel tiene tu gema principal ahora?")).toBe("Descarga estática: ponte dentro del círculo.");
    expect(asksWhatIsKnown("¿A qué nivel llevas la habilidad?")).toBe(true);
    expect(asksWhatIsKnown("¿Qué atributo o nivel te indica que falta?")).toBe(false);
    expect(withClosing("¿En qué fase te mata?")).toContain("¿En qué fase te mata?");
    const before = ["Sal del círculo.\n\n• Una frase.\n\n¿En qué fase te mata más?"];
    expect(withClosing("¿En qué fase te mata?", before)).not.toContain("¿En qué fase");
    expect(repeatsClosing("¿Cuánto oro puedes gastar?", before)).toBe(false);
  });

  it("un cierre que se va a otro tema no sale; el que sigue con lo que se enseña, sí (1-12-2026)", () => {
    const fichas = buildFichas(
      [
        {
          origen: "guia",
          lines: [
            { tema: "la pelea contra el jefe final, fase a fase (guía de la web del acto 1)", texto: "Desde el 75 %: Se vuelve lobo. No pises el círculo de runas: congela." },
            { tema: "lo esencial del acto (guía de la web del acto 2)", texto: "No te saltes las Hermanas de Garukhan (+10 % de rayo para siempre)." },
          ],
        },
        {
          origen: "tema",
          lines: [
            { tema: "cuál poner primero en Flecha de rayo", texto: "Para Flecha de rayo, la primera de la lista es Voltio: es la que mejor encaja por etiquetas." },
            { tema: "asistencias que le van a Bola de fuego, de más a menos encaje", texto: "Llama eterna I (grado I, fuerza): la quemadura dura más." },
          ],
        },
      ],
      6000,
    );
    const closingOf = (ficha: string, cierre: string, question: string) =>
      composeWrittenAnswer({ intro: "Esto.", fichas: [ficha], cierre, enough: true }, fichas, question, vocabulary, [], "", question).message.split("\n\n")[1] ?? "";
    // Los tres del control K del 30-11 y los dos de las 30 preguntas del primer día.
    expect(closingOf("f1", "¿qué asistencia quisieras añadir a tus habilidades?", "vale, y que hago en la pelea?")).toBe("");
    expect(closingOf("f2", "¿qué parte del jefe te resulta más difícil?", "que no me puedo saltar en el acto 2?")).toBe("");
    expect(closingOf("f3", "¿tienes suficiente oro para cambiar el arco ahora?", "y cual de esas pongo primero?")).toBe("");
    expect(closingOf("f4", "¿qué tipo de arma planeas usar con Bola de fuego?", "¿Qué gema de asistencia le pongo a Bola de fuego?")).toBe("");
    // «¿Qué te está matando?» tras una lista de gemas (charla de Luis, 30-11): fuera. Tras una pelea, sí.
    expect(closingOf("f4", "¿Qué enemigos te están matando con más frecuencia?", "siento que ya no le pego lo mismo a los bichos")).toBe("");
    expect(closingOf("f1", "¿Qué es lo que te mata más veces?", "vale, y que hago en la pelea?")).toBe("¿Qué es lo que te mata más veces?");
    // Siguen con lo que se enseña: salen. El tema de la ficha cuenta («la pelea contra el jefe final»).
    expect(closingOf("f1", "¿En qué fase te mata?", "vale, y que hago en la pelea?")).toBe("¿En qué fase te mata?");
    expect(closingOf("f1", "¿qué parte del combate te está costando más?", "el conde me revienta")).toContain("combate");
    expect(closingOf("f4", "¿Cuál de esas asistencias te llama más la atención?", "¿Qué gema de asistencia le pongo a Bola de fuego?")).toContain("asistencias");
    expect(closingOf("f2", "¿qué parte del acto 2 te está costando más?", "que no me puedo saltar en el acto 2?")).toContain("acto 2");
    // Lo que nombra la pregunta del jugador también es del turno.
    expect(strayClosing("¿Qué te gustaría comprar primero?", "¿En qué gasto el oro?")).toBe(false);
    expect(strayClosing("¿Qué te gustaría comprar primero?", "¿Dónde pongo los puntos de pasiva?")).toBe(true);
    expect(strayClosing("Which phase kills you?", "Geonor · phase 1: roll out of the ice walls.")).toBe(false);
    expect(strayClosing("Do you have enough gold for a new bow?", "For Lightning Arrow, the first on the list is Volt.")).toBe(true);
  });

  it("«¿has probado…?» y «¿ya completaste…?» no salen: preguntan por lo que se le acaba de decir", () => {
    for (const closing of [
      "¿has probado a esquivar el gancho y moverte sin parar?",
      "¿Has probado ya mejorar la calidad o añadir mods a la lanza?",
      "¿Ya completaste alguna de esas misiones?",
      "¿Ya has llegado a esas zonas?",
      "¿Ya probaste alguna de esas asistencias?",
      "Have you tried rolling through the boss?",
    ]) {
      expect(asksIfAlreadyDone(closing), closing).toBe(true);
    }
    for (const closing of ["¿En qué fase te mata?", "¿Qué otras gemas de asistencia tienes libres?", "¿Qué es lo que más te cuesta de la pelea?"]) {
      expect(asksIfAlreadyDone(closing), closing).toBe(false);
    }
  });

  it("un cierre que pregunta por jugar en grupo no sale: de eso no hay datos (4-12-2026)", () => {
    for (const closing of [
      "¿Qué estilo de juego prefieres en co‑op?",
      "¿Qué estilo de juego prefieres en co-op?",
      "¿Juegas con amigos o en solitario?",
      "¿Qué rol te gustaría desempeñar en el grupo?",
      "What role do you want in a party?",
      "Which class does your friend play?",
    ]) {
      expect(asksAboutGroupPlay(closing), closing).toBe(true);
    }
    for (const closing of ["¿En qué fase te mata?", "¿Qué equipo tienes guardado sin usar?", "¿Qué es lo que más te cuesta de la pelea?"]) {
      expect(asksAboutGroupPlay(closing), closing).toBe(false);
    }
  });

  it("un cierre en minúscula sale con mayúscula (2-12-2026)", () => {
    expect(capitalizeClosing("¿qué gema de habilidad quieres reforzar?")).toBe("¿Qué gema de habilidad quieres reforzar?");
    expect(capitalizeClosing("¿ésa te vale?")).toBe("¿Ésa te vale?");
    expect(capitalizeClosing("which phase kills you?")).toBe("Which phase kills you?");
    expect(capitalizeClosing("¿En qué fase te mata?")).toBe("¿En qué fase te mata?");
    expect(capitalizeClosing("¿Descarga de caos o Bola de fuego?")).toBe("¿Descarga de caos o Bola de fuego?");
  });

  it("la IA ve el arma del personaje: no tiene que preguntarla", async () => {
    const { personaje } = await ask(GEM_QUESTION, []);
    expect(personaje.arma).toBe("Varita de hueso");
  });

  it("«¿y qué hago en la pelea?»: las fases ya dichas no se ofrecen y va delante el detalle de esa pelea", async () => {
    const { offered } = await ask("vale, y que hago en la pelea?", [
      { role: "player", text: "el conde geonor me revienta" },
      { role: "mentor", text: GEONOR_PHASES },
    ]);
    expect(offered.some((ficha) => ficha.texto.startsWith("Fase 1: No te quedes"))).toBe(false);
    expect(offered.some((ficha) => ficha.texto.startsWith("Desde el 75 %"))).toBe(false);
    const more = offered.filter((ficha) => ficha.tema.startsWith("más de la pelea contra el jefe final"));
    expect(more.map((ficha) => ficha.texto.split(":")[0])).toEqual(
      expect.arrayContaining(["Fase 1, golpe a golpe", "Fase de lobo"]),
    );
    // Y van antes que los otros jefes y que el equipo.
    const firstOther = offered.findIndex((ficha) => ficha.tema.startsWith("otros jefes"));
    const lastMore = offered.map((ficha) => ficha.tema.startsWith("más de la pelea")).lastIndexOf(true);
    expect(lastMore).toBeLessThan(firstOther);
  });

  it("si de esa pelea ya está todo dicho, se queda, marcado «YA DICHO»", async () => {
    const act4 = guides.es.find((guide) => guide.act === 4)!;
    const bosses = act4.blocks.find((block) => block.id === "jefes")!;
    const { offered } = await ask("y en la pelea que hago?", [
      { role: "player", text: "tavakai me mata una y otra vez" },
      { role: "mentor", text: [bosses.intro, ...bosses.cards].map((line) => `• ${line}`).join("\n") },
    ]);
    const fight = offered.filter((ficha) => ficha.tema.includes("la pelea contra el jefe final"));
    expect(fight.length).toBeGreaterThanOrEqual(4);
    expect(fight.every((ficha) => ficha.tema.startsWith("YA DICHO en la charla · "))).toBe(true);
  });

  it("la pelea del jefe final no mezcla a otro jefe: Rudja no es Jamanra", async () => {
    const { offered } = await ask("no puedo con jamanra, me mata siempre", []);
    const rudja = offered.find((ficha) => ficha.texto.startsWith("Rudja: Lanza alquitrán"))!;
    expect(rudja.tema).toContain("otros jefes duros por el camino");
    const fight = offered.filter((ficha) => ficha.tema.includes("pelea contra el jefe final"));
    expect(fight.some((ficha) => ficha.texto.startsWith("Salir de la zona segura"))).toBe(true);
    expect(fight.some((ficha) => /alquitr/.test(ficha.texto))).toBe(false);
    // Las dos lenguas llevan las mismas marcas.
    for (const act of [1, 2, 3, 4]) {
      const final = (lang: "es" | "en") => {
        const block = guides[lang].find((guide) => guide.act === act)!.blocks.find((entry) => entry.id === "jefes")!;
        return [block.finalCards.length, block.finalLines.length];
      };
      expect(final("en")).toEqual(final("es"));
    }
  });

  it("«dame otra»: lo ya dicho no se ofrece y una sola gema se completa hasta tres nuevas", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    const { offered, answer } = await ask(
      "no tengo ninguna de esas, dame otra",
      [
        { role: "player", text: GEM_QUESTION },
        { role: "mentor", text: rulesAnswer.answer },
      ],
      (fichas) => [supportsFor(fichas)[0]!.id],
    );
    const fresh = supportsFor(offered);
    expect(fresh.length).toBeGreaterThanOrEqual(3);
    const name = (texto: string) => texto.split(" (")[0]!;
    for (const ficha of fresh) expect(rulesAnswer.answer, ficha.texto).not.toContain(`${name(ficha.texto)} (`);
    expect(bullets(answer.answer).map((line) => name(line.slice(2)))).toEqual(fresh.slice(0, 3).map((ficha) => name(ficha.texto)));
  });

  it("«dame otra» y la IA no elige ninguna asistencia nueva: salen las tres siguientes, sin su entrada", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    const chat: Turn[] = [
      { role: "player", text: GEM_QUESTION },
      { role: "mentor", text: rulesAnswer.answer },
    ];
    const notSupport = (fichas: MentorWriteInput["fichas"]) => [fichas.find((ficha) => !ficha.tema.includes("asistencias que le van"))!.id];
    const { offered, answer } = await ask("no tengo ninguna de esas, dame otra", chat, notSupport);
    const fresh = supportsFor(offered);
    expect(fresh.length).toBeGreaterThanOrEqual(3);
    expect(answer.answer.startsWith("Estas no te las había dicho:")).toBe(true);
    expect(answer.answer).not.toContain("Mira esto.");
    expect(bullets(answer.answer)).toEqual(fresh.slice(0, 3).map((ficha) => `• ${ficha.texto}`));
    // «¿Y ahora qué más hago?» pide el paso siguiente, no otra gema: ahí manda la IA.
    const next = await ask("vale, ya le he puesto dos de esas. y ahora que mas hago?", chat, notSupport);
    expect(next.answer.answer).not.toContain("Estas no te las había dicho:");
    expect(next.answer.answer).not.toContain("Mira esto.");
    // Una sola frase: sin viñeta.
    expect(bullets(next.answer.answer)).toHaveLength(0);
    expect(next.answer.answer.split("\n\n")).toHaveLength(1);
  });

  it("«otra» pide otra de lo mismo; «¿qué más hago?» y «¿qué otro jefe hay?», no", () => {
    for (const question of ["no tengo ninguna de esas, dame otra", "y otra mas?", "quemadura ya la llevo puesta, otra cosa?", "que otra le pongo?", "any other gems?", "anything else?"]) {
      expect(asksForAnother(question), question).toBe(true);
    }
    for (const question of ["y ahora que mas hago?", "que otro jefe hay en este acto?", "algo mas que deba saber de esa pelea?", "y por que esa?"]) {
      expect(asksForAnother(question), question).toBe(false);
    }
  });

  it("«¿qué le pongo?»: si la IA elige una sola asistencia, salen tres", async () => {
    const { offered, answer } = await ask(GEM_QUESTION, [], (fichas) => [supportsFor(fichas)[0]!.id]);
    expect(bullets(answer.answer)).toHaveLength(3);
    // La misma gema no sale dos veces (la frase de las reglas y la de la lista).
    const names = bullets(answer.answer).map((line) => line.slice(2).split(" (")[0]);
    expect(new Set(names).size).toBe(3);
    expect(offered.length).toBeGreaterThan(3);
  });

  it("«¿cuál pongo primero?» y «¿por qué esa?» siguen dando una: ahí no se completa", async () => {
    const rulesAnswer = await answerMentorQuery({ ...BASE, question: GEM_QUESTION }, { gems, guides });
    const chat: Turn[] = [
      { role: "player", text: GEM_QUESTION },
      { role: "mentor", text: rulesAnswer.answer },
    ];
    const first = await ask("cual pongo primero?", chat, (fichas) => [
      fichas.find((ficha) => ficha.tema.includes("asistencias que le van a Descarga de caos"))!.id,
    ]);
    // Una sola, y por eso sin viñeta.
    expect(bullets(first.answer.answer)).toHaveLength(0);
    expect(first.answer.answer.split("\n\n")).toHaveLength(1);
    // Habla de una que ya se dijo: se pregunta por esa, no por más.
    const why = await ask("y por que esa?", chat, (fichas) => [
      fichas.find((ficha) => ficha.tema.startsWith("YA DICHO") && ficha.tema.includes("asistencias que le van"))!.id,
    ]);
    expect(bullets(why.answer.answer)).toHaveLength(0);
    expect(why.answer.answer.split("\n\n")).toHaveLength(1);
  });

  it("solo es «dame otra» si pide más: «para que haga más daño» no lo es", () => {
    for (const question of ["dame otra", "otra cosa?", "y otra mas?", "que mas hay?", "algo mas que deba saber de esa pelea?", "anything else?"]) {
      expect(asksForMore(question), question).toBe(true);
    }
    for (const question of ["que le meto para que haga mas daño?", "con que gema aguantan mas?", "y por que esa?"]) {
      expect(asksForMore(question), question).toBe(false);
    }
    expect(alreadySaid("Fase 1: No te quedes a su espalda. Sal rodando de los muros de hielo.", [GEONOR_PHASES])).toBe(true);
    expect(alreadySaid("Fase 1, golpe a golpe: su estocada helada (destello rojo) congela mucho.", [GEONOR_PHASES])).toBe(false);
  });
});
