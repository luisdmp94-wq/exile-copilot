import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { FULL_RELEASE_PAGE } from "../../server/mentor/officialSources.js";
import { ONE_ZERO_NOTES_TRANSLATED } from "../../server/mentor/oneZeroSummary.js";
import { ascendancyInSpanish } from "../../shared/classNames.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

const before = new Date("2026-12-08T12:00:00Z");
const after = new Date("2026-12-12T12:00:00Z");
const ask = (question: string, lang: "es" | "en" = "es", now = before, patch = "0.5.5") =>
  answerFirstDayQuestion(normalizeQuestion(question), { guides: null, profile: null, lang, patch, texts: null, now }) ?? "";

describe("«¿Qué trae la 1.0?»: el resumen", () => {
  it("lo esencial en cuatro líneas y lo demás plegado, con la fuente dentro", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué trae la 1.0?"));
    expect(main.split("\n")).toHaveLength(4);
    expect(main).toMatch(/^La 1\.0 sale el 11 de diciembre/);
    expect(main).toContain("Actos 5 y 6");
    expect(main).toContain("Sombra y Duelista");
    expect(main).toContain("«Conquerors of Wraeclast»");
    // Ni rótulo de IA ni fuente delante: van plegados.
    expect(main).not.toMatch(/IA|Fuente|poe2db/);
    expect(detail).toContain("Viales: hasta 6 huecos, antes 3.");
    expect(detail).toContain("Veneno: dura 4 segundos, antes 2.");
    expect(detail).toContain("devolución del árbol de pasivas");
    expect(detail).toContain("Seis mapas se pueden fallar");
    expect(detail).toContain("personajes del acceso anticipado se conservan");
    expect(detail).toContain("view-thread/4012710");
    expect(detail).toContain("poe2db.tw/us/Version_1.0.0");
    // 8-12-2026: contrastado con las notas oficiales del parche.
    expect(detail).toContain("con las notas oficiales de GGG (pathofexile2.com/community/post/683)");
  });

  it("empieza por lo que se pregunta: las clases, los actos o todo", () => {
    expect(ask("¿Qué clases nuevas trae la 1.0?")).toMatch(/^Dos clases nuevas: Sombra y Duelista/);
    expect(ask("¿Hay actos nuevos?")).toMatch(/^Actos 5 y 6/);
    expect(ask("¿Qué novedades hay?")).toMatch(/^La 1\.0 sale/);
    expect(ask("What does 1.0 bring?", "en")).toMatch(/^1\.0 comes out on December 11/);
    expect(ask("are there new classes in 1.0", "en")).toMatch(/^Two new classes: Shadow and Duelist/);
    expect(ask("What does 1.0 bring?", "en")).toContain("— More detail —");
  });

  it("antes del 11 «sale», después «salió»; con datos viejos lo dice", () => {
    expect(ask("¿Qué trae la 1.0?", "es", after)).toMatch(/^La 1\.0 salió el 11 de diciembre.*pasó a ser gratis/);
    expect(ask("¿Qué trae la 1.0?", "es", after)).toContain("aún son del parche 0.5.5");
    expect(ask("¿Qué trae la 1.0?", "es", after, "1.0.0")).not.toContain("aún son del parche");
  });

  it("«¿qué cambió en el último parche?» solo es la 1.0 cuando los datos son de la 1.0", () => {
    expect(ask("¿Qué cambió en el último parche?")).toMatch(/^Esto aún no lo sé/);
    expect(ask("¿Qué cambió en el último parche?")).toContain("Pregúntame «¿Qué trae la 1.0?».");
    expect(ask("¿Qué cambió en el último parche?", "es", after, "1.0.0")).toMatch(/^La 1\.0 salió/);
    // Con un parche posterior, lo que hay nuevo ya no es la 1.0.
    expect(ask("¿Hay clases nuevas?", "es", after, "1.1.0")).toMatch(/^Esto aún no lo sé/);
    expect(ask("¿Qué trajo la 1.0?", "es", after, "1.1.0")).toMatch(/^La 1\.0 salió/);
  });

  it("la liga se sigue contestando aparte", () => {
    expect(ask("¿Qué liga nueva trae la 1.0?")).toMatch(/^La liga nueva se llama/);
  });

  it("no dice nada que las notas no digan: cada dato está en una cita", () => {
    const quotes = Object.values(ONE_ZERO_NOTES_TRANSLATED.quotes).join(" ");
    for (const fact of [
      "Acts 5 and 6",
      "Oriath",
      "over 24 different areas",
      "18 new Unique Bosses",
      "the Knight and the Master-at-Arms",
      "the Assassin and the Infiltrator",
      "Sword Base Types",
      "Dagger Base Types",
      "Trap Base Types",
      "Interludes have been removed",
      "Charm Slots is now 6 was 3",
      "Poison now has a base duration of 4 seconds (previously 2)",
      "Jewels no longer grant chance to Poison",
      "can now be failed",
      "The Matriarch Halls",
      "access all characters created and items obtained during Early Access",
    ]) {
      expect(quotes, fact).toContain(fact);
    }
    expect(ONE_ZERO_NOTES_TRANSLATED.official).toBe(false);
    // Lo no oficial no se cuela en las fuentes oficiales.
    // Las ascendencias ya son oficiales: están en la página del lanzamiento de GGG, en inglés y en español.
    expect(readFileSync("server/mentor/officialSources.ts", "utf8")).not.toMatch(/Charm Slots|can now be failed/);
    expect(FULL_RELEASE_PAGE.ascendancies.duelist.map((one) => one.es)).toEqual(["Caballero", "Maestro de armas"]);
    expect(FULL_RELEASE_PAGE.ascendancies.shadow.map((one) => one.es)).toEqual(["Asesino", "Infiltrado"]);
    for (const one of [...FULL_RELEASE_PAGE.ascendancies.duelist, ...FULL_RELEASE_PAGE.ascendancies.shadow]) {
      expect(ascendancyInSpanish(one.en), one.en).toBe(one.es);
    }
  });
});
