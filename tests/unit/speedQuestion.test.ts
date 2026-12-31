import { describe, expect, it, vi } from "vitest";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { visitorProfile } from "../../shared/visitorProfile.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import type { MentorDecisionSelector } from "../../server/mentor/mentorAi.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { isSpeedQuestion } from "../../server/mentor/speedQuestion.js";

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const tree = { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale };
const memory = RecommendationMemorySchema.parse({
  revision: "journal-memory-v1:0000000000000000",
  primaryEntry: null,
  recentCompleted: [],
});

const luisRanger = CharacterProfileSchema.parse({
  id: "luis-ranger",
  name: "Arquera de veneno",
  characterClass: "Exploradora",
  level: 41,
  levelSource: "observed",
  league: "Conquerors of Wraeclast",
  patch: "1.0",
  importedAt: "2026-12-21T00:00:00.000Z",
  items: [
    { id: "w1", slot: "weapon", name: "Arco viejo", baseType: "Crude Bow", rarity: "rare", itemLevel: 10, lines: [] },
    { id: "o1", slot: "offhand", name: "Carcaj viejo", baseType: "Broadhead Quiver", rarity: "rare", itemLevel: 15, lines: [] },
  ],
  skills: [
    { id: "s0", label: "Flecha de gas", mainSkill: "Flecha de gas", level: 9, supports: [{ name: "Corrosión" }] },
    { id: "s1", label: "Flecha detonadora", mainSkill: "Flecha detonadora", level: 9, supports: [{ name: "Brutalidad I" }] },
    { id: "s2", label: "Flecha de estallido venenoso", mainSkill: "Flecha de estallido venenoso", level: 8, supports: [{ name: "Veneno I" }] },
    { id: "s3", label: "Contagio", mainSkill: "Contagio", level: 1, supports: [{ name: "Extensión" }] },
    { id: "s4", label: "Flecha de enredaderas", mainSkill: "Flecha de enredaderas", level: 7, supports: [{ name: "Lisiar" }] },
  ],
});

const spellOnly = CharacterProfileSchema.parse({
  id: "witch-only",
  name: "Bruja de caos",
  characterClass: "Bruja",
  level: 40,
  levelSource: "observed",
  league: "Conquerors of Wraeclast",
  patch: "1.0",
  importedAt: "2026-12-21T00:00:00.000Z",
  items: [],
  skills: [
    { id: "s0", label: "Drenar esencia", mainSkill: "Drenar esencia", level: 10, supports: [{ name: "Extensión" }] },
    { id: "s1", label: "Contagio", mainSkill: "Contagio", level: 10, supports: [] },
  ],
});

const attackOnly = CharacterProfileSchema.parse({
  id: "duelist-only",
  name: "Duelista",
  characterClass: "Duelista",
  level: 35,
  levelSource: "observed",
  league: "Conquerors of Wraeclast",
  patch: "1.0",
  importedAt: "2026-12-21T00:00:00.000Z",
  items: [],
  skills: [
    { id: "s0", label: "Ciclón", mainSkill: "Ciclón", level: 9, supports: [{ name: "Ataques rápidos I" }] },
  ],
});

async function ask(question: string, profile = luisRanger, lang: "es" | "en" = "es", withRouter = false) {
  const route = vi.fn<NonNullable<MentorDecisionSelector["route"]>>(async () => ({
    topic: "lacks_damage",
    skill: null,
    support: null,
    wish: null,
  }));
  const selector: MentorDecisionSelector | null = withRouter
    ? { name: "modelo-prueba", select: vi.fn<MentorDecisionSelector["select"]>(), route }
    : null;
  const result = await answerMentorQuery(
    { question, profile, budget: null, goal: { kind: "damage" }, league: "Conquerors of Wraeclast", patch: "1.0", memory, lang },
    { gems, tree, selector },
  );
  return { result, route };
}

describe("preguntas sobre velocidad de ataque, lanzamiento y habilidades", () => {
  it("contesta las dos preguntas reales de Luis separando sus 4 ataques de Contagio (ni sin IA ni con enrutador)", async () => {
    const questions = [
      "me falta velocidad de ataque",
      "las habilidades que tengo para lanzarlas mas rapido, necesito velocidad de ataque , no?",
    ];
    for (const question of questions) {
      for (const withRouter of [false, true]) {
        const { result, route } = await ask(question, luisRanger, "es", withRouter);
        expect(route, question).not.toHaveBeenCalled();
        expect(result.answer, question).not.toContain("Entiendo que te falta daño");
        expect(result.answer, question).not.toContain("va 31 niveles por detrás");
        expect(result.answer, question).toContain("Sí para tus ataques, pero no para tus hechizos.");
        expect(result.answer, question).toContain("Flecha de gas");
        expect(result.answer, question).toContain("Flecha detonadora");
        expect(result.answer, question).toContain("Flecha de estallido venenoso");
        expect(result.answer, question).toContain("Flecha de enredaderas");
        expect(result.answer, question).toContain("Contagio");
        expect(result.answer, question).toContain("velocidad de lanzamiento");
        expect(result.answer, question).toContain("arco, carcaj, guantes");
        expect(result.answer, question).toContain("Ataques rápidos");
      }
    }
  });

  it("si solo lleva hechizos y pregunta por velocidad de ataque, avisa de que necesita velocidad de lanzamiento", async () => {
    const { result } = await ask("me falta velocidad de ataque", spellOnly, "es");
    expect(result.answer).toContain("No necesitas velocidad de ataque");
    expect(result.answer).toContain("velocidad de lanzamiento");
    expect(result.answer).toContain("Lanzamiento rápido");
  });

  it("si solo lleva ataques y ya tiene Ataques rápidos, lo reconoce en español y en inglés", async () => {
    const es = (await ask("como ataco mas rapido", attackOnly, "es")).result.answer;
    expect(es).toContain("Ciclón");
    expect(es).toContain("Ya llevas engarzada Ataques rápidos");
    expect(es).toContain("ni los anillos ni el amuleto");

    const en = (await ask("I need more attack speed", attackOnly, "en")).result.answer;
    expect(en).toContain("Cyclone");
    expect(en).toContain("already have Rapid Attacks socketed");
    expect(en).toContain("Rings and amulets cannot roll Attack Speed");
  });

  it("como visitante explica ataques frente a hechizos en los dos idiomas", async () => {
    const visitor = visitorProfile("1.0", "Conquerors of Wraeclast");
    const es = (await ask("¿necesito velocidad de ataque o de lanzamiento?", visitor, "es")).result.answer;
    expect(es).toContain("velocidad de ataque");
    expect(es).toContain("velocidad de lanzamiento");
    expect(es).toContain("velocidad de habilidades");

    const en = (await ask("Do I need attack speed or cast speed?", visitor, "en")).result.answer;
    expect(en).toContain("Attack Speed");
    expect(en).toContain("Cast Speed");
    expect(en).toContain("Skill Speed");
  });

  it("si lleva pasivas asignadas en el árbol, propone notables cercanos de velocidad con su coste", async () => {
    const startKey = Object.entries(tree.tree.nodes).find(([, node]) => node.kind === "start" && /ranger/i.test(node.nameEn))?.[0];
    if (!startKey) return;
    const withTree = CharacterProfileSchema.parse({
      ...luisRanger,
      passives: { allocated: [{ ref: startKey, name: "Ranger" }] },
    });
    const es = (await ask("me falta velocidad de ataque", withTree, "es")).result.answer;
    expect(es).toContain("Sí para tus ataques, pero no para tus hechizos.");
    expect(es).toMatch(/punto/);
  });

  it("no se confunde con movimiento, recarga de escudo, regeneración de maná ni compras por hueco", () => {
    const negatives = [
      "me falta velocidad de movimiento",
      "how do I get movement speed",
      "quiero correr mas rapido",
      "necesito velocidad de recarga de escudo de energia",
      "regeneracion de mana",
      "que guantes busco",
      "cual es mejor este arco o el otro",
    ];
    for (const q of negatives) {
      expect(isSpeedQuestion(normalizeQuestion(q)), q).toBe(false);
    }
  });
});
