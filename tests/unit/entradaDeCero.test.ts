/**
 * Entrar de cero (7-12-2026): quien llega con un guerrero de nivel 3 tiene que
 * poder decir con qué pega tocando un botón, y el árbol tiene que guiarle sin
 * haber marcado antes ninguna pasiva.
 */
import { describe, expect, it } from "vitest";
import { CharacterProfileSchema } from "../../shared/domain.js";
import { buildTreeGraph, classStartFor } from "../../shared/passiveTree.js";
import { treeRequestFromProfile } from "../../shared/passiveTreeRequest.js";
import { CLASS_STARTER_GROUP, classStyle, starterGroupFor, starterSkills } from "../../shared/skillChoice.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { advisePassiveTree, loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { skillChoices } from "../../server/mentor/skillChoiceQuestions.js";
import { contextualMentorCue } from "../../src/lib/contextualMentor.js";
import { englishMentorCue } from "../../src/lib/contextualMentorEn.js";

const tree = loadPassiveTree();
const gems = loadGemData();
const locale = loadEnglishGemLocale();
const knowledge = { tree, gems, locale };

function newcomer(characterClass: string, skills: string[], passives: string[] = []) {
  return CharacterProfileSchema.parse({
    id: "nuevo",
    name: "Nuevo",
    characterClass,
    ascendancy: null,
    ascendancyId: null,
    level: 3,
    levelSource: "observed",
    archetype: null,
    league: "Desconocida",
    patch: "0.5.5",
    items: [],
    skills: skills.map((name, index) => ({ id: `s${index}`, label: "", mainSkill: name, mainSkillGemId: null, supports: [] })),
    passives: { allocated: passives.map((ref) => ({ ref, isOfficialId: false })) },
    attributes: { str: null, dex: null, int: null },
    resistances: { fire: null, cold: null, lightning: null, chaos: null },
    sources: [],
    importedAt: "2026-12-07T00:00:00.000Z",
  });
}

describe("habilidades de inicio de cada clase", () => {
  const es = skillChoices(gems, locale, "es");
  const en = skillChoices(gems, locale, "en");

  it("el guerrero empieza con maza, se llame en español o en inglés", () => {
    expect(starterGroupFor("Guerrero")).toBe("Maza");
    expect(starterGroupFor("Warrior")).toBe("Maza");
    expect(starterGroupFor("Desconocida")).toBeNull();
    expect(starterGroupFor(null)).toBeNull();
  });

  it("al guerrero le salen sus tres primeras de maza, con su frase", () => {
    const names = starterSkills(es, "Guerrero").map((skill) => skill.name);
    expect(names).toEqual(expect.arrayContaining(["Destrozahuesos", "Embate rodante", "Terremoto"]));
    expect(names.length).toBeLessThanOrEqual(4);
    expect(starterSkills(es, "Guerrero").every((skill) => skill.summary.length > 10)).toBe(true);
    expect(starterSkills(en, "Warrior").map((skill) => skill.name)).toContain("Rolling Slam");
  });

  it("todas las clases con lista tienen entre dos y cinco habilidades de inicio", () => {
    for (const className of Object.keys(CLASS_STARTER_GROUP)) {
      const count = starterSkills(es, className).length;
      expect(count, className).toBeGreaterThanOrEqual(2);
      expect(count, className).toBeLessThanOrEqual(5);
    }
  });

  it("presenta cada clase con lo que más llevan las habilidades de su arma", () => {
    expect(classStyle(es, "Guerrero", "es")).toEqual({ group: "Maza", count: 23, traits: ["ataques", "cuerpo a cuerpo", "embates"] });
    expect(classStyle(es, "Hechicera", "es")?.traits).toEqual(expect.arrayContaining(["hechizos", "fuego", "hielo", "rayo"]));
    expect(classStyle(en, "Warrior", "en")?.traits).toEqual(["attacks", "melee", "slams"]);
    for (const className of Object.keys(CLASS_STARTER_GROUP)) {
      const style = classStyle(es, className, "es");
      expect(style?.traits.length, className).toBeGreaterThanOrEqual(3);
      expect(style?.traits.length, className).toBeLessThanOrEqual(4);
    }
    expect(classStyle(es, "Desconocida", "es")).toBeNull();
  });

  it("una clase que la web no conoce no tiene lista: se escribe la habilidad", () => {
    expect(starterSkills(es, "Desconocida")).toEqual([]);
    expect(starterSkills(es, "")).toEqual([]);
  });
});

describe("el árbol aconseja con cero puntos", () => {
  const start = classStartFor(buildTreeGraph(tree), "Guerrero")!;

  it("a un guerrero sin pasivas le da el camino desde su salida", () => {
    const advice = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", ["Embate rodante"]), "es"));
    expect(advice.start).toBe(start);
    expect(advice.allocated).toEqual([start]);
    expect(advice.skills).toEqual(["Embate rodante"]);
    expect(advice.offence.length).toBeGreaterThan(0);
    expect(advice.offence[0].points).toBeGreaterThan(0);
    expect(advice.offence[0].reasons.join(" ")).toMatch(/Embate rodante/);
  });

  it("es el mismo consejo que con la salida de la clase apuntada a mano", () => {
    const fromZero = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", ["Embate rodante"]), "es"));
    const withStart = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", ["Embate rodante"], [start]), "es"));
    expect(fromZero.offence.map((step) => step.key)).toEqual(withStart.offence.map((step) => step.key));
  });

  it("sin habilidad, el Mentor y el overlay no inventan nada: se pregunta", () => {
    const advice = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", []), "es"));
    expect(advice.skills).toEqual([]);
    expect(advice.assumedSkills).toEqual([]);
    expect(advice.offence).toEqual([]);
    expect(advice.defence).toBeNull();
  });

  it("la tarjeta del árbol sí guía sin habilidad: con las primeras de su clase, y lo dice", () => {
    const request = treeRequestFromProfile(newcomer("Guerrero", []), "es");
    const advice = advisePassiveTree(knowledge, request, { classStarters: true });
    // Las mismas que salen como botones al dar de alta.
    expect(advice.assumedSkills).toEqual(starterSkills(skillChoices(gems, locale, "es"), "Guerrero").map((skill) => skill.name));
    expect(advice.skills).toEqual([]);
    expect(advice.offence.length).toBeGreaterThan(0);
    expect(advice.offence[0].reasons.join(" ")).toMatch(/tus primeras habilidades/);
    const english = advisePassiveTree(knowledge, { ...request, lang: "en" }, { classStarters: true });
    expect(english.assumedSkills).toContain("Rolling Slam");
  });

  it("todas las clases con lista reciben camino sin decir habilidad", () => {
    for (const className of Object.keys(CLASS_STARTER_GROUP)) {
      const advice = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer(className, []), "es"), { classStarters: true });
      expect(advice.assumedSkills.length, className).toBeGreaterThanOrEqual(2);
      expect(advice.offence.length, className).toBeGreaterThan(0);
    }
  });

  it("en cuanto dice la suya, o si ya tiene pasivas, no se supone nada", () => {
    const said = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", ["Embate rodante"]), "es"), { classStarters: true });
    expect(said.assumedSkills).toEqual([]);
    expect(said.skills).toEqual(["Embate rodante"]);
    const unknown = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", ["Golpe inventado"]), "es"), { classStarters: true });
    expect(unknown.assumedSkills).toEqual([]);
    expect(unknown.offence).toEqual([]);
    const withTree = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", [], [start]), "es"), { classStarters: true });
    expect(withTree.assumedSkills).toEqual([]);
    expect(withTree.offence).toEqual([]);
  });

  it("sin clase reconocida no hay salida ni consejo", () => {
    const advice = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Desconocida", ["Embate rodante"]), "es"));
    expect(advice.start).toBeNull();
    expect(advice.allocated).toEqual([]);
    expect(advice.offence).toEqual([]);
  });

  it("con pasivas apuntadas que no se han sabido leer, no cuenta desde cero", () => {
    const advice = advisePassiveTree(knowledge, treeRequestFromProfile(newcomer("Guerrero", ["Embate rodante"], ["vida +10"]), "es"));
    expect(advice.unknownCount).toBe(1);
    expect(advice.allocated).toEqual([]);
    expect(advice.offence).toEqual([]);
  });
});

describe("el aviso de la mascota a quien empieza de cero", () => {
  it("no le riñe por el equipo: le señala el árbol", () => {
    const cue = contextualMentorCue({ type: "profileIncomplete", profileName: "Mi guerrero", missing: ["equipo"], newcomer: true });
    expect(cue.source).toBe("guide");
    expect(cue.title).toBe("Ya tengo a Mi guerrero");
    expect(cue.message).toMatch(/árbol de pasivas/);
    expect(englishMentorCue({ type: "profileIncomplete", profileName: "Mi guerrero", missing: ["gear"], newcomer: true }).message).toMatch(
      /passive tree/,
    );
  });

  it("si falta algo más que el equipo, o no empieza de cero, avisa como siempre", () => {
    expect(contextualMentorCue({ type: "profileIncomplete", profileName: "X", missing: ["nivel", "equipo"], newcomer: true }).source).toBe(
      "warning",
    );
    expect(contextualMentorCue({ type: "profileIncomplete", profileName: "X", missing: ["equipo"] }).title).toBe("Me faltan datos de X");
  });
});
