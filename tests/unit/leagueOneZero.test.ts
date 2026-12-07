import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { LEAGUE_NOTES_TRANSLATED, answerLeagueOneZero, isLeagueOneZeroQuestion } from "../../server/mentor/leagueOneZero.js";
import { ANNOUNCED_1_0 } from "../../server/mentor/officialSources.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

const before = new Date("2026-12-08T12:00:00Z");
const after = new Date("2026-12-12T12:00:00Z");
const ask = (question: string, lang: "es" | "en" = "es", now = before) =>
  answerFirstDayQuestion(normalizeQuestion(question), { guides: null, profile: null, lang, patch: "0.5.5", texts: null, now });

describe("la liga de la 1.0: Warrick y los suministros", () => {
  it("reconoce la pregunta, con sus formas", () => {
    for (const question of [
      "¿Qué es la liga nueva?",
      "¿De qué va la nueva temporada?",
      "¿Quién es Warrick?",
      "¿Qué son los suministros?",
      "¿Qué hago con los suministros?",
      "¿Qué liga nueva trae la 1.0?",
      "conquerors of wraeclast",
      "what is the new league about",
      "who is warrick",
      "what do i do with supplies",
    ]) {
      expect(isLeagueOneZeroQuestion(` ${normalizeQuestion(question)} `), question).toBe(true);
    }
  });

  it("no se queda con lo que no es de la liga", () => {
    for (const question of ["¿Qué trae la 1.0?", "¿Qué clases nuevas hay?", "¿Qué es una liga?", "¿Cuánto cuesta esto en esta liga?", "soy nuevo"]) {
      expect(isLeagueOneZeroQuestion(` ${normalizeQuestion(question)} `), question).toBe(false);
    }
    expect(ask("¿Qué trae la 1.0?")).toContain("Sombra y Duelista");
  });

  it("lo esencial en cuatro líneas y lo demás plegado, con la fuente dentro", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué es la liga nueva?") ?? "");
    expect(main.split("\n")).toHaveLength(4);
    expect(main).toContain(`«${ANNOUNCED_1_0.league}»`);
    expect(main).toContain("Warrick");
    expect(main).toContain("llévaselos a Warrick");
    expect(main).toContain("aún no lo sé");
    // Ni rótulo de IA ni fuente delante: van plegados.
    expect(main).not.toMatch(/IA|Fuente|poe2db/);
    expect(detail).toContain("view-thread/4012710");
    expect(detail).toContain("6-11-2026");
    expect(detail).toContain("poe2db.tw/us/Version_1.0.0");
    expect(detail).toContain("no son las notas de GGG");
  });

  it("empieza por lo que se pregunta", () => {
    expect(ask("¿Quién es Warrick?")).toMatch(/^Warrick manda/);
    expect(ask("¿Qué hago con los suministros?")).toMatch(/^Los suministros/);
    expect(ask("who is warrick", "en")).toMatch(/^Warrick leads/);
    expect(ask("what do i do with supplies", "en")).toMatch(/^Supplies are small caches/);
    expect(ask("what is the new league", "en")).toContain("— More detail —");
  });

  it("antes del 11 «sale», después «salió»", () => {
    expect(ask("¿Qué es la liga nueva?", "es", before)).toContain("sale con la 1.0");
    expect(ask("¿Qué es la liga nueva?", "es", after)).toContain("salió con la 1.0");
    // Con los datos ya en 1.x sigue contestando: no depende del parche de la web.
    expect(answerLeagueOneZero(" quien es warrick ", { lang: "es", now: after })).toContain("Warrick");
  });

  it("no dice nada que las notas no digan: cada dato está en una cita", () => {
    const quotes = Object.values(LEAGUE_NOTES_TRANSLATED.quotes).join(" ");
    for (const fact of ["Warrick", "mercenary army", "supplies", "over 70", "three factions", "over 100 castles", "Waystones", "Solo Self-Found"]) {
      expect(quotes, fact).toContain(fact);
    }
    expect(LEAGUE_NOTES_TRANSLATED.official).toBe(false);
    // Lo no oficial no se cuela en las fuentes oficiales.
    expect(readFileSync("server/mentor/officialSources.ts", "utf8")).not.toMatch(/Warrick|poe2db\.tw\/us\/Version/);
  });
});
