import { describe, expect, it } from "vitest";
import { aboutMentorAsk, answerAboutMentor } from "../../server/mentor/aboutMentor.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

/**
 * «¿Ese mensaje es automático?», «¿quién ha diseñado esta página?»: dos
 * visitantes lo preguntaron el 2-12-2026 y el Mentor dijo «esto aún no lo sé».
 */

const ask = (question: string) => aboutMentorAsk(normalizeQuestion(question));

describe("preguntas sobre el propio Mentor", () => {
  it("reconoce si pregunta por una máquina o por quién lo ha hecho", () => {
    for (const question of ["ese mensaje es automatico?", "eres una ia?", "eres un bot", "hablo con una persona real?", "are you a bot?", "is this AI?"]) {
      expect(ask(question), question).toBe("automatic");
    }
    for (const question of ["quien ha diseñado esta pagina?", "quien hizo esta web", "who made this site?", "who built you"]) {
      expect(ask(question), question).toBe("who");
    }
  });

  it("no se queda con preguntas del juego ni con las de siempre", () => {
    for (const question of [
      "¿quién hizo el juego?",
      "is there a bot for trading?",
      "¿Cómo mato al jefe del acto 1?",
      "¿Qué build me hago para empezar?",
      "quien eres",
      "hola",
      "Inventate algo anda",
      "mis esbirros se mueren enseguida, y no sé si es por la ia de los esbirros o por mi equipo",
    ]) {
      expect(ask(question), question).toBeNull();
    }
  });

  it("empieza por lo que se pregunta y dice de dónde salen los datos y qué hace la IA", () => {
    const automatic = answerAboutMentor(normalizeQuestion("ese mensaje es automatico?"), "es")!;
    expect(automatic.startsWith("Sí, es automático: soy un programa, no una persona.")).toBe(true);
    expect(automatic).toContain("poe2db, el foro oficial y las guías de esta web");
    expect(automatic).toContain("no puede añadir datos suyos");
    expect(automatic).toContain("No es de Grinding Gear Games.");
    const who = answerAboutMentor(normalizeQuestion("quien ha diseñado esta pagina?"), "es")!;
    expect(who.startsWith("Exile Copilot es una web gratuita hecha por un jugador.")).toBe(true);
    // Nadie ha preguntado si es automático: no se contesta «sí».
    expect(who).not.toContain("Sí,");
    expect(who).toContain("El Mentor es un programa, no una persona.");
    expect(answerAboutMentor(normalizeQuestion("who made this site?"), "en")!.startsWith("Exile Copilot is a free site made by a player.")).toBe(true);
    expect(answerAboutMentor(normalizeQuestion("are you a bot?"), "en")).toContain("I'm a program, not a person.");
    expect(answerAboutMentor(normalizeQuestion("¿Qué mejoro ahora?"), "es")).toBeNull();
  });
});
