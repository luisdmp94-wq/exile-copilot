import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import type { CharacterProfile } from "../../shared/domain.js";
import type { MentorAnswer } from "../../shared/mentorQuery.js";
import { createApiApp } from "../../server/app.js";
import { loadConfig, type ServerConfig } from "../../server/config.js";
import type { MentorDecisionSelector } from "../../server/mentor/mentorAi.js";

/**
 * El cupo gratis de la IA, cuidado desde la ruta del Mentor: tope de preguntas
 * con IA por persona y respuestas repetidas guardadas (`server/mentor/aiGate.ts`).
 */

const QUESTION = "Estoy muriendo: ¿qué tocarías sin romper mi build?";

function countingSelector() {
  const select = vi.fn<MentorDecisionSelector["select"]>(async (context) => ({
    kind: "choose_recommendation",
    recommendationId: context.candidates[0]!.id,
    missingFactId: null,
  }));
  const selector: MentorDecisionSelector = { name: "modelo-con-cupo", select };
  return { selector, select };
}

async function withServer<T>(
  selector: MentorDecisionSelector,
  config: Partial<ServerConfig>,
  run: (base: string) => Promise<T>,
): Promise<T> {
  const app = createApiApp({
    dbPath: ":memory:",
    config: { poeNinjaOffline: true, mentorAiProvider: "groq", ...config },
    mentorSelector: selector,
  });
  let server: Server | undefined;
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const port = (server!.address() as AddressInfo).port;
  try {
    return await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

async function ask(base: string, session: string, question = QUESTION): Promise<MentorAnswer> {
  const { profile } = (await (await fetch(`${base}/character/demo`)).json()) as { profile: CharacterProfile };
  const response = await fetch(`${base}/mentor/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-exile-copilot-test-session": session },
    body: JSON.stringify({
      question,
      profile,
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: profile.league,
      patch: profile.patch,
    }),
  });
  expect(response.status).toBe(200);
  return ((await response.json()) as { answer: MentorAnswer }).answer;
}

describe("POST /mentor/query — el cupo de la IA", () => {
  it("la configuración: en la web publicada hay tope y guardado; en local, no", () => {
    expect(loadConfig({ NODE_ENV: "production" })).toMatchObject({ mentorAiDailyPerVisitor: 10, mentorAiCacheHours: 24 });
    expect(loadConfig({})).toMatchObject({ mentorAiDailyPerVisitor: 0, mentorAiCacheHours: 0 });
    expect(loadConfig({ NODE_ENV: "production", MENTOR_AI_DAILY_PER_VISITOR: "0", MENTOR_AI_CACHE_HOURS: "0" })).toMatchObject({
      mentorAiDailyPerVisitor: 0,
      mentorAiCacheHours: 0,
    });
  });

  it("pasado el tope, a esa persona le contestan las reglas; a otra, la IA", async () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { selector, select } = countingSelector();
    try {
      await withServer(selector, { mentorAiDailyPerVisitor: 1, mentorAiCacheHours: 0 }, async (base) => {
        expect((await ask(base, "persona-ana")).responseMode).toBe("ai");

        const capped = await ask(base, "persona-ana");
        expect(capped.responseMode).toBe("rules");
        expect(capped.answer.length).toBeGreaterThan(0);
        expect(select).toHaveBeenCalledTimes(1);

        expect((await ask(base, "persona-beto")).responseMode).toBe("ai");
        expect(select).toHaveBeenCalledTimes(2);

        const eventLine = warning.mock.calls
          .map((call) => String(call[0]))
          .find((line) => line.includes("mentor_ai_daily_cap"));
        expect(eventLine).toBeDefined();
        expect(JSON.parse(eventLine!)).toMatchObject({ event: "mentor_ai_daily_cap", limit: 1 });
        // Ni la pregunta ni quién la hizo llegan al registro.
        expect(eventLine).not.toContain("muriendo");
        expect(eventLine).not.toContain("persona-ana");
      });
    } finally {
      warning.mockRestore();
    }
  });

  it("la misma pregunta con el mismo personaje solo llama una vez a la IA", async () => {
    const { selector, select } = countingSelector();
    await withServer(selector, { mentorAiDailyPerVisitor: 0, mentorAiCacheHours: 24 }, async (base) => {
      const first = await ask(base, "persona-ana");
      const second = await ask(base, "persona-beto");
      expect(first.responseMode).toBe("ai");
      expect(second.responseMode).toBe("ai");
      expect(second.answer).toBe(first.answer);
      expect(select).toHaveBeenCalledTimes(1);
    });
  });

  it("sin tope ni guardado (como en local), cada pregunta llama a la IA", async () => {
    const { selector, select } = countingSelector();
    await withServer(selector, {}, async (base) => {
      await ask(base, "persona-ana");
      await ask(base, "persona-ana");
      expect(select).toHaveBeenCalledTimes(2);
    });
  });
});
