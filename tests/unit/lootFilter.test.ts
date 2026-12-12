import { describe, expect, it } from "vitest";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { GAME_FILTER_TEXTS, LOOT_FILTER_SOURCES, answerLootFilter, isLootFilterQuestion } from "../../server/mentor/lootFilter.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

/**
 * «¿Qué es un filtro de botín?» (8-12-2026): el Mentor contestaba «no lo sé».
 * Ahora dice qué es, dónde se elige y dónde se consigue, con su fuente.
 */

const asks = (question: string) => isLootFilterQuestion(` ${normalizeQuestion(question)} `);
const parts = (question: string, lang: "es" | "en" = "es") => splitMentorAnswer(answerLootFilter(` ${normalizeQuestion(question)} `, { lang }) ?? "");

describe("el filtro de botín", () => {
  it("reconoce cómo lo pregunta un jugador", () => {
    for (const question of [
      "¿Qué es un filtro de botín?",
      "¿Cómo pongo un filtro de objetos?",
      "¿Qué loot filter me recomiendas?",
      "¿Cómo instalo un filtro?",
      "¿Dónde descargo el filtro de NeverSink?",
      "No veo lo que cae, hay demasiadas cosas en el suelo",
      "Se me llena la pantalla de objetos",
      "how do I install a loot filter?",
      "too many items on the ground",
    ]) {
      expect(asks(question), question).toBe(true);
    }
  });

  it("no se queda con los filtros del Mercado ni con otras quejas", () => {
    for (const question of [
      "¿Cómo uso los filtros del mercado?",
      "¿Qué filtro pongo en la búsqueda de trade?",
      "Me matan mucho, hay muchas cosas en pantalla y no veo nada",
      "¿Qué objetos me compro?",
      "No veo mi vida en la pantalla",
      "¿Qué es el filtro de texturas?",
    ]) {
      expect(asks(question), question).toBe(false);
    }
  });

  it("lo esencial en cuatro líneas, con las palabras del juego", () => {
    const { main, detail } = parts("¿Qué es un filtro de botín?");
    expect(main.split("\n")).toHaveLength(4);
    expect(main).toContain(`«${GAME_FILTER_TEXTS.what.es}»`);
    expect(main).toContain("Opciones → Juego → «Filtro de objetos»");
    expect(main).toContain("Al empezar no hace falta");
    expect(detail).toContain("«Mostrar carpeta»");
    expect(detail).toContain("En consola es la única manera");
    expect(detail).toContain("Yo no hago filtros");
    expect(detail).toContain(`«${LOOT_FILTER_SOURCES.neversink.menu}»`);
    expect(detail).toContain("github.com/NeverSinkDev/NeverSink-PoE2litefilter");
    expect(detail).toContain("Sin IA");
  });

  it("en inglés", () => {
    const { main } = parts("what is a loot filter?", "en");
    expect(main).toContain(`“${GAME_FILTER_TEXTS.what.en}”`);
    expect(main).toContain("Options → Game → “Item Filter”");
  });

  it("por el camino de siempre", () => {
    const ctx = { guides: null, profile: null, lang: "es" as const, patch: "0.5.5", texts: null };
    expect(answerFirstDayQuestion(normalizeQuestion("¿Cómo pongo un filtro de botín?"), ctx)).toContain("Un filtro de botín esconde");
  });
});
