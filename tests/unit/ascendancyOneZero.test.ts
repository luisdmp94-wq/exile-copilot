import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { ASCENDANCY_CHANGES_1_0, answerAscendancyChanges, loadAscendancyNotes } from "../../server/mentor/ascendancyOneZero.js";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { FULL_RELEASE_TEXTS } from "../../server/mentor/officialOneZero.js";
import { CharacterProfileSchema, type CharacterProfile } from "../../shared/domain.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

/**
 * «¿Qué cambia en mi clase con la 1.0?» (8-12-2026): el apartado «Ascendancy
 * Changes» de las notas oficiales, nodo a nodo, con el personaje del jugador.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const demoRaw = JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")) as { profile?: unknown };
const demo = CharacterProfileSchema.parse(demoRaw.profile ?? demoRaw);
const playing = (characterClass: string, ascendancy: string | null, skills: CharacterProfile["skills"] = demo.skills): CharacterProfile => ({
  ...demo,
  characterClass,
  ascendancy,
  skills,
});
const direct = (question: string, profile: CharacterProfile | null = null, lang: "es" | "en" = "es") =>
  answerAscendancyChanges(` ${normalizeQuestion(question)} `, { lang, profile, gems });
const parts = (question: string, profile: CharacterProfile | null = null, lang: "es" | "en" = "es") =>
  splitMentorAnswer(direct(question, profile, lang) ?? "");
const notes = loadAscendancyNotes();

describe("los datos: las notas, tal cual, y el resumen en español", () => {
  it("19 ascendencias con cambios y 4 que las notas no nombran", () => {
    const changed = ASCENDANCY_CHANGES_1_0.filter((entry) => (notes.sections[entry.name] ?? []).length > 0);
    expect(changed).toHaveLength(19);
    expect(Object.keys(notes.sections).sort()).toEqual(changed.map((entry) => entry.name).sort());
    for (const entry of ASCENDANCY_CHANGES_1_0) {
      const has = (notes.sections[entry.name] ?? []).length > 0;
      expect(entry.es.length > 0, entry.name).toBe(has);
      expect(entry.short !== "", entry.name).toBe(has);
    }
  });

  it("cada cifra del resumen en español está en las frases de las notas", () => {
    for (const entry of ASCENDANCY_CHANGES_1_0) {
      const literal = (notes.sections[entry.name] ?? []).join(" ").replace(/(\d),(\d{3})/g, "$1$2");
      for (const line of entry.es) {
        const numbers = (line.replace(/(\d)\.(\d{3})/g, "$1$2").match(/\d+/g) ?? []).filter((number) => number !== "0");
        for (const number of numbers) expect(literal, `${entry.name}: «${number}» en «${line}»`).toMatch(new RegExp(`(?<!\\d)${number}(?!\\d)`));
      }
    }
  });
});

describe("«¿qué cambia en…?»: una ascendencia con nombre", () => {
  it("la Rastreadora: sus nodos en español, las cifras y la cita en el detalle", () => {
    const { main, detail } = parts("¿Qué le cambian a la rastreadora en la 1.0?");
    expect(main.split("\n")[0]).toBe("Lo que cambia en la ascendencia Rastreadora con la 1.0:");
    expect(main).toContain("«Asalto a la carrera»: 40 % menos");
    expect(main).toContain("«Prácticas sostenibles»: el 60 %");
    expect(detail).toContain(`«${notes.sections.Pathfinder![0]}»`);
    expect(detail).toContain("pathofexile2.com/community/post/683");
    expect(detail).toContain("Sin IA");
  });

  it("antes era «no lo sé»: el liche, el titán, el cazador de brujas", () => {
    expect(parts("¿Qué cambia en el liche?").main).toContain("«El precio del poder»: solo se aclara el texto");
    expect(parts("¿Qué cambia en el liche abisal?").main).toContain("«Pozo de la umbra»");
    expect(parts("¿Han nerfeado al titán?").main).toContain("«Rompesuelos»: 35 %");
    expect(parts("¿Qué cambia en el cazador de brujas?").main).toContain("5.000 (antes 32.000)");
    expect(parts("what changed for the witch hunter?", null, "en").main).toContain("What changes in the Witch Hunter ascendancy with 1.0:");
  });

  it("«¿qué mejoras ha recibido la Cazadora para la 1.0?» son sus cambios; «mejoras» sin la 1.0, no (9-12-2026)", () => {
    expect(parts("que mejoras ha recibido la cazadora para la 1.0?").main.split("\n")[0]).toBe(
      "Lo que cambia en las ascendencias de Cazadora con la 1.0:",
    );
    expect(parts("what improvements did the huntress get in 1.0?", null, "en").main.split("\n")[0]).toBe(
      "What changes in the Huntress ascendancies with 1.0:",
    );
    expect(direct("¿qué mejoras le hago a la cazadora?")).toBeNull();
  });

  it("muchos cambios: los cuatro primeros delante y el resto, plegado", () => {
    const { main, detail } = parts("¿Qué cambia en mi clase?", playing("Witch", "Infernalist"));
    expect(main.split("\n")).toHaveLength(6);
    expect(main).toContain("• Y 2 cambios más, abajo.");
    expect(detail).toContain("Desaparecen «Portadora de la llama», «Inmolación sonriente» y «Cuerpo hirviente».");
  });

  it("una que las notas no nombran: se dice, y lo que cambia para todos", () => {
    const { main } = parts("¿Qué cambia en la tejetormentas con el parche?");
    expect(main).toContain("no traen cambios en la ascendencia Tejetormentas");
    expect(main).toContain("les devuelven los puntos gratis");
  });
});

describe("«¿qué cambia en mi clase?»: con el personaje", () => {
  it("con ascendencia: la suya, en inglés o en español", () => {
    expect(parts("¿Qué cambia para mi clase en la 1.0?", playing("Ranger", "Pathfinder")).main.split("\n")[0]).toBe(
      "Llevas Rastreadora. Con la 1.0 cambia esto en tu ascendencia:",
    );
    expect(parts("¿Me afecta el parche?", playing("Monk", "Invocador")).main).toContain("«Soy la ventisca...» y «Soy el trueno...»");
    expect(parts("what changes for my character in 1.0?", playing("Warrior", "Titan"), "en").main).toContain("You play Titan.");
  });

  it("sin ascendencia: las de su clase, una línea cada una", () => {
    const { main } = parts("¿Qué cambia en mi personaje con la 1.0?", playing("Witch", null));
    expect(main.split("\n")[0]).toContain("Llevas Bruja, aún sin ascendencia");
    for (const name of ["Maga de sangre", "Infernalista", "Liche abisal", "Liche"]) expect(main).toContain(`• ${name}:`);
  });

  it("sin personaje: pide la clase", () => {
    expect(parts("¿Qué cambia para mi clase en la 1.0?").main).toContain("No sé qué clase llevas");
  });

  it("el Legionario gemita ve cuáles de SUS habilidades cambian", () => {
    const skills = [{ ...demo.skills[0]!, mainSkill: "Arctic Armour", label: "Arctic Armour" }];
    const { detail } = parts("¿Qué cambia en mi ascendencia?", playing("Mercenary", "Gemling Legionnaire", skills));
    expect(detail).toContain("De las habilidades que llevas");
    expect(detail).toContain("Arctic Armour: Now has 5% increased Armour per Stage (previously 20%).");
  });
});

describe("una clase entera", () => {
  it("la bruja: sus cuatro ascendencias", () => {
    const { main, detail } = parts("¿Qué le cambian a la bruja en la 1.0?");
    expect(main.split("\n")).toHaveLength(5);
    expect(main).toContain("• Liche: nada que se note");
    expect(detail).toContain("«¿Qué cambia en la ascendencia Maga de sangre?»");
  });

  it("la hechicera: dos sin cambios", () => {
    const { main } = parts("¿Qué cambia en la hechicera?");
    expect(main).toContain("• Tejetormentas: sin cambios en las notas.");
    expect(main).toContain("• Discípula de Varashta:");
  });
});

describe("no se queda con preguntas ajenas", () => {
  it("elegir, comparar o cambiar de ascendencia no es un cambio del parche", () => {
    for (const question of [
      "¿Qué ascendencia elijo para mi guerrero en la 1.0?",
      "¿Cómo cambio de ascendencia?",
      "¿Qué cambia entre tiradora y rastreadora?",
      "¿Cuál es mejor, titán o adalid de guerra?",
      "¿Cambia mucho el daño si me hago titán?",
      "¿Cuándo cambio de frasco?",
      "¿Qué arma le pongo a mi monje?",
      "¿Qué clases cambian?",
      "¿Qué trae la 1.0?",
    ]) {
      expect(direct(question, playing("Ranger", "Pathfinder")), question).toBeNull();
    }
  });

  it("Infernalista, Maga de sangre y Acólito con nombre: sigue la descripción de GGG, con el nodo a nodo plegado", () => {
    expect(direct("¿Qué cambia en la Infernalista?")).toBeNull();
    const ctx = { guides: null, profile: null, lang: "es" as const, patch: "0.5.5", texts: null };
    const { main, detail } = splitMentorAnswer(answerFirstDayQuestion(normalizeQuestion("¿Qué cambia en la Infernalista?"), ctx) ?? "");
    expect(main).toContain(FULL_RELEASE_TEXTS.reworks.Infernalist.es);
    expect(main).toContain("• Nodo a nodo, abajo");
    expect(detail).toContain("«Pacto piromántico» se rehace");
    expect((detail ?? "").trim().split("\n").at(-1)).toContain("«Ascendancy Changes»");
  });

  it("por el camino de siempre: «mi clase» ya no recibe el resumen entero", () => {
    const ctx = { guides: null, profile: playing("Ranger", "Pathfinder"), lang: "es" as const, patch: "0.5.5", texts: null };
    expect(answerFirstDayQuestion(normalizeQuestion("¿Qué cambia para mi clase en la 1.0?"), ctx)).toContain("Llevas Rastreadora.");
    expect(answerFirstDayQuestion(normalizeQuestion("¿Qué trae la 1.0?"), ctx)).toContain("«¿Qué cambia en mi clase?»");
  });
});
