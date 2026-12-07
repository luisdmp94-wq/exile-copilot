import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { classStartKey, loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { CLASS_NAMES } from "../../server/mentor/basicsQuestions.js";
import { answerPassiveTreeQuestion } from "../../server/mentor/treeQuestion.js";
import { classInSpanish } from "../../shared/classNames.js";
import { exportClassName } from "../../shared/passiveTree.js";
import { CLASS_ANNOUNCED_START, announcedStartFor } from "../../shared/skillChoice.js";
import { CLASS_STARTER_GROUP, SPELL_GROUPS, SPIRIT_GROUP, WEAPON_GROUPS, starterGroupFor } from "../../shared/skillChoice.js";
import { defaultAttribute } from "../../shared/passiveTreeEdit.js";
import { visitorProfile } from "../../shared/visitorProfile.js";

/**
 * Las dos clases de la 1.0 (11-12-2026): Duelista y Sombra. La web tiene siete
 * listas de clases escritas a mano; el plan del día del parche solo recordaba
 * tres. Aquí se vigila que las dos clases estén en todas. Sus ascendencias
 * llegan con el árbol del parche, y sus nombres en español, con los textos del
 * juego: de eso no se escribe nada a mano antes.
 */

const tree = loadPassiveTree();
const knowledge = { tree, gems: loadGemData(), locale: loadEnglishGemLocale() };
// Quien pregunta sin personaje: dice su clase y su habilidad en la misma frase.
const visitor = visitorProfile("1.0.0", "Standard");

describe("Duelista y Sombra, las clases de la 1.0", () => {
  it("se pueden elegir al dar de alta el personaje", () => {
    // El formulario es un componente: aquí se lee su lista tal como está escrita.
    const source = readFileSync(new URL("../../src/components/QuickCharacterDialog.tsx", import.meta.url), "utf8");
    const from = source.indexOf("export const CHARACTER_CLASSES = [");
    const list = source.slice(from, source.indexOf("] as const;", from));
    expect(from).toBeGreaterThan(-1);
    expect(list).toContain('"Duelista"');
    expect(list).toContain('"Sombra"');
    expect(source).toContain('Duelista: "Duelist"');
    expect(source).toContain('Sombra: "Shadow"');
  });

  it("el alta las presenta con lo que dice la web oficial, mientras no haya lista de habilidades", () => {
    expect(announcedStartFor("Duelista", "es")).toBe("espada");
    expect(announcedStartFor("Shadow", "es")).toBe("dagas y trampas");
    expect(announcedStartFor("Sombra", "en")).toBe("daggers and traps");
    // Las que ya tienen lista se presentan con sus habilidades, no con esto.
    expect(announcedStartFor("Guerrero", "es")).toBeNull();
    expect(announcedStartFor("", "es")).toBeNull();
    // El día que una clase tenga grupo de tallado, se borra de `CLASS_ANNOUNCED_START`.
    for (const name of Object.keys(CLASS_ANNOUNCED_START)) expect(CLASS_STARTER_GROUP[name], name).toBeUndefined();
  });

  it("un personaje importado en inglés se enseña con el nombre en español", () => {
    expect(classInSpanish("Duelist")).toBe("Duelista");
    expect(classInSpanish("shadow")).toBe("Sombra");
  });

  it("tienen su inicio en el árbol oficial, escritas en cualquiera de los dos idiomas", () => {
    expect(exportClassName("Duelista")).toBe("Duelist");
    expect(exportClassName("Sombra")).toBe("Shadow");
    for (const name of ["Duelist", "Duelista", "Shadow", "Sombra"]) expect(classStartKey(tree, name), name).not.toBeNull();
    // Salen del mismo sitio que el Mercenario y el Monje.
    expect(classStartKey(tree, "Duelista")).toBe(classStartKey(tree, "Mercenario"));
    expect(classStartKey(tree, "Sombra")).toBe(classStartKey(tree, "Monje"));
  });

  it("el nodo «+5 a cualquier atributo» les propone el suyo", () => {
    expect(defaultAttribute("Duelista")).toBe("str");
    expect(defaultAttribute("Duelist")).toBe("str");
    expect(defaultAttribute("Sombra")).toBe("dex");
    expect(defaultAttribute("Shadow")).toBe("dex");
  });

  it("el Mentor las conoce por su nombre en los dos idiomas", () => {
    expect(CLASS_NAMES.find((entry) => entry.exportName === "Duelist")).toEqual({ exportName: "Duelist", es: "Duelista", en: "Duelist" });
    expect(CLASS_NAMES.find((entry) => entry.exportName === "Shadow")).toEqual({ exportName: "Shadow", es: "Sombra", en: "Shadow" });
  });

  it("«soy duelista y uso…» pregunta por el árbol del Duelista", () => {
    const answer = answerPassiveTreeQuestion(knowledge, "Soy duelista y uso Bola de fuego, ¿dónde pongo los puntos de pasiva?", visitor, "es");
    expect(answer).toMatch(/^Desde la salida del Duelista, para Bola de fuego:/);
    const english = answerPassiveTreeQuestion(knowledge, "I'm a shadow using Fireball, where do I put my passive points?", visitor, "en");
    expect(english).toMatch(/^From the Shadow's start, for Fireball:/);
  });

  it("«sombra» como palabra corriente no es decir tu clase", () => {
    const answer = answerPassiveTreeQuestion(knowledge, "Uso Bola de fuego a la sombra de un árbol, ¿dónde pongo los puntos de pasiva?", visitor, "es");
    expect(answer ?? "").not.toMatch(/la Sombra|de la Sombra/);
    // Dicha como clase, sí.
    for (const said of ["Con la sombra uso Bola de fuego", "Mi sombra usa Bola de fuego", "Juego una sombra con Bola de fuego"]) {
      expect(answerPassiveTreeQuestion(knowledge, `${said}, ¿dónde pongo los puntos de pasiva?`, visitor, "es"), said).toMatch(/^Desde la salida de la Sombra/);
    }
  });
});

/**
 * Habilidades de inicio (botones al dar de alta y en el árbol). Salen de los
 * grupos de tallado de los archivos del juego. El 7-12-2026 (juego 0.5.5.10)
 * no hay grupo de espada ni de daga: Duelista y Sombra escriben su habilidad.
 * El día del parche `npm run data:gems` traerá los grupos nuevos y la primera
 * prueba de aquí fallará a propósito: es el aviso para darles sus botones.
 */
describe("habilidades de inicio de Duelista y Sombra", () => {
  const known = new Set<string>([...WEAPON_GROUPS, ...SPELL_GROUPS, SPIRIT_GROUP]);
  const inGame = [...new Set(knowledge.gems.skills.flatMap((skill) => skill.cutGroups ?? []))];
  const fresh = inGame.filter((group) => !known.has(group));

  it("los datos del juego no traen un grupo de tallado que la web no conozca", () => {
    expect(
      fresh,
      `Grupos de tallado nuevos: ${fresh.join(", ")}. En shared/skillChoice.ts: añádelos a WEAPON_GROUPS (o SPELL_GROUPS), ` +
        "GROUP_LABEL y WEAPON_WORDS, y da su grupo a Duelist y Shadow en CLASS_STARTER_GROUP. Después, la prueba de abajo.",
    ).toEqual([]);
  });

  it("mientras no haya grupo nuevo, no tienen lista inventada", () => {
    // Cuando lleguen los datos, cambiar esto por el grupo de cada una.
    if (fresh.length > 0) return;
    expect(starterGroupFor("Duelista")).toBeNull();
    expect(starterGroupFor("Sombra")).toBeNull();
    expect(Object.keys(CLASS_STARTER_GROUP)).not.toContain("Duelist");
    expect(Object.keys(CLASS_STARTER_GROUP)).not.toContain("Shadow");
  });
});
