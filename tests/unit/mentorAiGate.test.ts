import { describe, expect, it, vi } from "vitest";
import { createMentorAiGate, MentorAiGate } from "../../server/mentor/aiGate.js";
import { MentorAiError, type MentorAiContext, type MentorDecisionSelector } from "../../server/mentor/mentorAi.js";
import type { MentorWriteDecision, MentorWriteInput } from "../../server/mentor/mentorWriter.js";
import type { MentorRouteInput } from "../../server/mentor/questionRouter.js";

/**
 * La puerta delante de la IA del Mentor: el cupo gratis es de todos, así que
 * cada persona tiene un tope al día y lo que la IA ya contestó no se vuelve a
 * pedir. Pasado el tope no hay error: contestan las reglas.
 */

const HOUR = 60 * 60 * 1000;

const writeInput = (pregunta: string, charla: MentorWriteInput["charla"] = []): MentorWriteInput => ({
  pregunta,
  charla,
  personaje: {},
  fichas: [{ id: "f1", tema: "Espíritu", texto: "El espíritu se reserva." }],
});

const routeInput = (question: string): MentorRouteInput => ({
  question,
  lang: "es",
  characterClass: "Desconocida",
  level: null,
  skills: [],
  conversation: [],
});

function fakeAi() {
  const write = vi.fn(
    async (input: MentorWriteInput): Promise<MentorWriteDecision> => ({
      intro: `Sobre «${input.pregunta}»`,
      fichas: ["f1"],
      cierre: null,
      enough: true,
    }),
  );
  const route = vi.fn(async () => ({ topic: "none" as const, skill: null, support: null, wish: null }));
  const select = vi.fn(async () => ({ kind: "no_safe_action" as const, recommendationId: null, missingFactId: null }));
  const selector: MentorDecisionSelector = { name: "ia-de-prueba", select, route, write };
  return { selector, write, route, select };
}

const ana = { session: "sesion-ana", ip: "10.0.0.1" };
const beto = { session: "sesion-beto", ip: "10.0.0.2" };

describe("el tope de preguntas con IA por persona", () => {
  it("pasado el tope no hay selector: contestan las reglas, y a los demás no les afecta", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 2, cacheTtlMs: 0 });

    for (const question of ["una", "dos"]) {
      const ticket = gate.forRequest(ana);
      expect(ticket.capped).toBe(false);
      await ticket.selector!.write!(writeInput(question), "id");
    }
    expect(gate.forRequest(ana)).toEqual({ selector: null, capped: true });
    expect(gate.forRequest(beto).capped).toBe(false);
    expect(ai.write).toHaveBeenCalledTimes(2);
  });

  it("una pregunta que llama dos veces a la IA (entender y redactar) cuenta una", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 1, cacheTtlMs: 0 });

    const ticket = gate.forRequest(ana);
    await ticket.selector!.route!(routeInput("¿y esto?"), "id");
    await ticket.selector!.write!(writeInput("¿y esto?"), "id");
    expect(ai.route).toHaveBeenCalledTimes(1);
    expect(ai.write).toHaveBeenCalledTimes(1);
    expect(gate.forRequest(ana).capped).toBe(true);
  });

  it("una pregunta que las reglas contestan solas no gasta nada", () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 1, cacheTtlMs: 0 });
    for (let index = 0; index < 5; index += 1) expect(gate.forRequest(ana).capped).toBe(false);
  });

  it("quien cambia de sesión en cada petición choca con el tope de su IP, que es más ancho", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 1, cacheTtlMs: 0 });

    for (let index = 0; index < 3; index += 1) {
      const ticket = gate.forRequest({ session: `sesion-nueva-${index}`, ip: "10.0.0.9" });
      expect(ticket.capped).toBe(false);
      await ticket.selector!.write!(writeInput(`pregunta ${index}`), "id");
    }
    expect(gate.forRequest({ session: "sesion-nueva-3", ip: "10.0.0.9" }).capped).toBe(true);
    expect(gate.forRequest({ session: "sesion-de-otra-casa", ip: "10.0.0.10" }).capped).toBe(false);
  });

  it("a las 24 horas de la primera pregunta vuelve a tener IA", async () => {
    let now = 1_000_000;
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 1, cacheTtlMs: 0, now: () => now });

    await gate.forRequest(ana).selector!.write!(writeInput("hoy"), "id");
    now += 23 * HOUR;
    expect(gate.forRequest(ana).capped).toBe(true);
    now += HOUR;
    expect(gate.forRequest(ana).capped).toBe(false);
  });

  it("si la IA falla, el fallo llega tal cual a quien llama (y contestan las reglas)", async () => {
    const selector: MentorDecisionSelector = {
      name: "ia-caida",
      select: async () => {
        throw new MentorAiError("El servicio de IA respondió con estado 429; se usaron las reglas.");
      },
    };
    const gate = new MentorAiGate(selector, { dailyPerVisitor: 5, cacheTtlMs: HOUR });
    await expect(gate.forRequest(ana).selector!.select({} as MentorAiContext, "id")).rejects.toBeInstanceOf(MentorAiError);
  });
});

describe("las respuestas repetidas", () => {
  it("la misma pregunta con los mismos datos no vuelve a llamar a la IA, la haga quien la haga", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 0, cacheTtlMs: 24 * HOUR });

    const first = await gate.forRequest(ana).selector!.write!(writeInput("¿Qué es el espíritu?"), "id-ana");
    const second = await gate.forRequest(beto).selector!.write!(writeInput("¿Qué es el espíritu?"), "id-beto");
    expect(second).toEqual(first);
    expect(ai.write).toHaveBeenCalledTimes(1);
    expect(gate.cachedAnswers).toBe(1);
  });

  it("mayúsculas, tildes y signos no cuentan: es la misma pregunta", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 0, cacheTtlMs: 24 * HOUR });

    await gate.forRequest(ana).selector!.write!(writeInput("¿Qué es el espíritu?"), "id");
    await gate.forRequest(ana).selector!.write!(writeInput("que es el espiritu"), "id");
    expect(ai.write).toHaveBeenCalledTimes(1);
  });

  it("otra pregunta, otros datos u otra charla sí llaman a la IA", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 0, cacheTtlMs: 24 * HOUR });
    const selector = gate.forRequest(ana).selector!;

    await selector.write!(writeInput("¿Qué es el espíritu?"), "id");
    await selector.write!(writeInput("¿Qué es la guardia?"), "id");
    await selector.write!({ ...writeInput("¿Qué es el espíritu?"), personaje: { clase: "Monje" } }, "id");
    await selector.write!(writeInput("¿Qué es el espíritu?", [{ quien: "jugador", texto: "hola" }]), "id");
    // El mismo texto en inglés usa otras instrucciones: no vale la respuesta en español.
    await selector.write!(writeInput("¿Qué es el espíritu?"), "id", "en");
    expect(ai.write).toHaveBeenCalledTimes(5);
  });

  it("lo guardado no cuenta para el tope: no ha gastado cupo", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 1, cacheTtlMs: 24 * HOUR });

    await gate.forRequest(ana).selector!.write!(writeInput("¿Qué es el espíritu?"), "id");
    for (let index = 0; index < 4; index += 1) {
      const ticket = gate.forRequest(beto);
      expect(ticket.capped).toBe(false);
      await ticket.selector!.write!(writeInput("¿Qué es el espíritu?"), "id");
    }
    expect(ai.write).toHaveBeenCalledTimes(1);
  });

  it("un fallo de la IA no se guarda: la siguiente vez se vuelve a intentar", async () => {
    let fail = true;
    const write = vi.fn(async (): Promise<MentorWriteDecision> => {
      if (fail) throw new MentorAiError("La IA tardó demasiado; se usaron las reglas.");
      return { intro: "Ahora sí", fichas: [], cierre: null, enough: true };
    });
    const selector: MentorDecisionSelector = { name: "ia-inestable", select: vi.fn(), write };
    const gate = new MentorAiGate(selector, { dailyPerVisitor: 0, cacheTtlMs: 24 * HOUR });

    await expect(gate.forRequest(ana).selector!.write!(writeInput("hola"), "id")).rejects.toBeInstanceOf(MentorAiError);
    fail = false;
    expect((await gate.forRequest(ana).selector!.write!(writeInput("hola"), "id")).intro).toBe("Ahora sí");
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("lo guardado caduca, y quien lo recibe no puede estropear la copia", async () => {
    let now = 5_000_000;
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 0, cacheTtlMs: HOUR, now: () => now });

    const first = await gate.forRequest(ana).selector!.write!(writeInput("hola"), "id");
    first.fichas.push("estropeada");
    const second = await gate.forRequest(ana).selector!.write!(writeInput("hola"), "id");
    expect(second.fichas).toEqual(["f1"]);
    expect(ai.write).toHaveBeenCalledTimes(1);

    now += HOUR;
    await gate.forRequest(ana).selector!.write!(writeInput("hola"), "id");
    expect(ai.write).toHaveBeenCalledTimes(2);
  });

  it("no guarda más de lo que cabe: sale la más antigua", async () => {
    const ai = fakeAi();
    const gate = new MentorAiGate(ai.selector, { dailyPerVisitor: 0, cacheTtlMs: 24 * HOUR, cacheCapacity: 2 });
    const selector = gate.forRequest(ana).selector!;

    for (const question of ["uno", "dos", "tres"]) await selector.write!(writeInput(question), "id");
    expect(gate.cachedAnswers).toBe(2);
    await selector.write!(writeInput("uno"), "id");
    expect(ai.write).toHaveBeenCalledTimes(4);
  });
});

describe("cuándo hay puerta", () => {
  it("sin IA no hay nada que cuidar", () => {
    expect(createMentorAiGate(null, { mentorAiDailyPerVisitor: 10, mentorAiCacheHours: 24 })).toBeNull();
  });

  it("con los dos a cero (local y pruebas) devuelve el selector tal cual", () => {
    const ai = fakeAi();
    const gate = createMentorAiGate(ai.selector, { mentorAiDailyPerVisitor: 0, mentorAiCacheHours: 0 })!;
    expect(gate.forRequest(ana).selector).toBe(ai.selector);
  });

  it("no inventa `route` ni `write` si el selector de dentro no los tiene", () => {
    const selector: MentorDecisionSelector = { name: "solo-elige", select: vi.fn() };
    const gate = new MentorAiGate(selector, { dailyPerVisitor: 3, cacheTtlMs: HOUR });
    const wrapped = gate.forRequest(ana).selector!;
    expect(wrapped.route).toBeUndefined();
    expect(wrapped.write).toBeUndefined();
    expect(wrapped.name).toBe("solo-elige");
  });
});
