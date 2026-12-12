import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GggBuildPlannerV1Schema } from "../../shared/gggBuildPlanner.js";
import {
  CharacterJournalSchema,
  CharacterProfileSchema,
  PLACEHOLDER_CHARACTER_LEVEL,
  readCharacterLevel,
} from "../../shared/domain.js";
import { buildRecommendationMemory } from "../../shared/journalMemory.js";
import { CraftingKnowledgeResponseSchema } from "../../shared/api.js";
import { closeApiApp, createApiApp } from "../../server/app.js";

let server: Server;
let base: string;

beforeAll(async () => {
  const app = createApiApp({
    dbPath: ":memory:",
    config: { poeNinjaOffline: true },
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const { port } = server.address() as AddressInfo;
  base = `http://127.0.0.1:${port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
});

async function postJson(path: string, body: unknown) {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function patchJson(path: string, body: unknown) {
  return fetch(`${base}${path}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Los types de Node 24 tipan res.json() como unknown: casteamos en tests. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function jsonOf(res: globalThis.Response): Promise<any> {
  return res.json();
}

const titanBuildContent = readFileSync(
  fileURLToPath(new URL("../../server/fixtures/ggg/titanWarrior.build.json", import.meta.url)),
  "utf8",
);
const demoItemText = readFileSync(
  fileURLToPath(new URL("../../server/fixtures/demoItemText.txt", import.meta.url)),
  "utf8",
);
const richPobXml = readFileSync(
  fileURLToPath(new URL("../../server/fixtures/pob2/richCharacter.synthetic.xml", import.meta.url)),
  "utf8",
);
const richPobCode = deflateSync(Buffer.from(richPobXml, "utf8"))
  .toString("base64")
  .replace(/\+/g, "-")
  .replace(/\//g, "_")
  .replace(/=+$/, "");
const distortedAmuletText = readFileSync(
  fileURLToPath(
    new URL("../../server/fixtures/distortedAmuletAdvanced.es.txt", import.meta.url),
  ),
  "utf8",
);
const englishFracturedAmuletText = readFileSync(
  fileURLToPath(
    new URL(
      "../../server/fixtures/itemText/observedFocusedAmuletAdvanced.en.txt",
      import.meta.url,
    ),
  ),
  "utf8",
);

describe("api (integración, app Express con db :memory:)", () => {
  it("sirve solo la selección editorial de la liga y parche solicitados", async () => {
    const missing = await fetch(`${base}/featured-builds`);
    expect(missing.status).toBe(400);

    const response = await fetch(
      `${base}/featured-builds?league=${encodeURIComponent("Runes of Aldur")}&patch=0.5.4f`,
    );
    expect(response.status).toBe(200);
    const payload = await jsonOf(response);
    expect(payload).toMatchObject({
      league: "Runes of Aldur",
      patch: "0.5.4f",
      slots: 10,
      builds: [],
      pendingReview: 0,
    });
    expect(payload.methodology.length).toBeGreaterThan(0);

    // La temporada en curso sí tiene sus diez builds.
    const season = await fetch(
      `${base}/featured-builds?league=${encodeURIComponent("Conquerors of Wraeclast")}&patch=1.0`,
    );
    expect(season.status).toBe(200);
    const seasonPayload = await jsonOf(season);
    expect(seasonPayload.builds).toHaveLength(10);
    expect(seasonPayload.pendingReview).toBe(0);
  });

  it("cierra SQLite una sola vez aunque el lifecycle se invoque repetidamente", () => {
    const managed = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true },
    });
    expect(closeApiApp(managed)).toBe(true);
    expect(closeApiApp(managed)).toBe(false);
  });

  it("conserva la procedencia del nivel al guardar y restaurar un perfil mínimo", async () => {
    const minimal = CharacterProfileSchema.parse({
      id: "nivel-placeholder-api",
      name: "Nuevo personaje",
      characterClass: "Desconocida",
      level: PLACEHOLDER_CHARACTER_LEVEL,
      levelSource: "placeholder",
      league: "Liga",
      patch: "0.5.4f",
      importedAt: "2026-08-23T00:00:00.000Z",
    });
    expect((await postJson("/character", { profile: minimal })).status).toBe(200);

    const restored = CharacterProfileSchema.parse(
      (await jsonOf(await fetch(`${base}/character/${minimal.id}`))).profile,
    );
    expect(restored.levelSource).toBe("placeholder");
    expect(readCharacterLevel(restored).known).toBe(false);

    // Un perfil legacy guardado sin `levelSource` sigue cargando y no asciende
    // su mínimo técnico a nivel observado.
    const legacy = {
      ...JSON.parse(JSON.stringify(minimal)),
      id: "nivel-legacy-api",
    } as Record<string, unknown>;
    delete legacy.levelSource;
    expect((await postJson("/character", { profile: legacy })).status).toBe(200);

    const legacyRestored = CharacterProfileSchema.parse(
      (await jsonOf(await fetch(`${base}/character/nivel-legacy-api`))).profile,
    );
    expect(legacyRestored.levelSource).toBeUndefined();
    expect(readCharacterLevel(legacyRestored)).toEqual({
      known: false,
      level: null,
      provenance: "legacy-placeholder",
    });
  });

  it("redescubre el último expediente solo dentro de la misma sesión anónima", async () => {
    const sessionA = "recovery-session-a";
    const sessionB = "recovery-session-b";
    const makeProfile = (id: string, name: string) =>
      CharacterProfileSchema.parse({
        id,
        name,
        characterClass: "Ranger",
        level: 90,
        levelSource: "observed",
        league: "Runes of Aldur",
        patch: "0.5.4f",
        importedAt: "2026-08-31T00:00:00.000Z",
      });
    const saveFor = (session: string, profile: unknown) =>
      fetch(`${base}/character`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-exile-copilot-test-session": session,
        },
        body: JSON.stringify({ profile }),
      });

    expect((await saveFor(sessionA, makeProfile("recent-a-1", "Primero"))).status).toBe(200);
    expect((await saveFor(sessionA, makeProfile("recent-a-2", "Último"))).status).toBe(200);
    expect((await saveFor(sessionB, makeProfile("recent-b-1", "Ajeno"))).status).toBe(200);

    const recentA = await fetch(`${base}/visitor/character/recent`, {
      headers: { "x-exile-copilot-test-session": sessionA },
    });
    expect(recentA.status).toBe(200);
    expect(recentA.headers.get("cache-control")).toContain("no-store");
    expect((await jsonOf(recentA)).profile).toMatchObject({
      id: "recent-a-2",
      name: "Último",
    });

    const firstPage = await fetch(`${base}/visitor/characters?offset=0&limit=1`, {
      headers: { "x-exile-copilot-test-session": sessionA },
    });
    expect(firstPage.status).toBe(200);
    const firstPageBody = await jsonOf(firstPage);
    expect(firstPageBody).toMatchObject({ offset: 0, limit: 1, total: 2 });
    expect(firstPageBody.characters).toEqual([
      expect.objectContaining({ id: "recent-a-2", name: "Último", level: 90 }),
    ]);
    expect(firstPageBody.characters[0]).not.toHaveProperty("items");
    expect(firstPageBody.characters[0]).not.toHaveProperty("notes");

    const secondPage = await fetch(`${base}/visitor/characters?offset=1&limit=1`, {
      headers: { "x-exile-copilot-test-session": sessionA },
    });
    expect((await jsonOf(secondPage)).characters).toEqual([
      expect.objectContaining({ id: "recent-a-1", name: "Primero" }),
    ]);

    const foreignPage = await fetch(`${base}/visitor/characters`, {
      headers: { "x-exile-copilot-test-session": sessionB },
    });
    const foreignBody = await jsonOf(foreignPage);
    expect(foreignBody.total).toBe(1);
    expect(foreignBody.characters.map((entry: { id: string }) => entry.id)).toEqual([
      "recent-b-1",
    ]);

    const oversizedPage = await fetch(`${base}/visitor/characters?limit=100`, {
      headers: { "x-exile-copilot-test-session": sessionA },
    });
    expect(oversizedPage.status).toBe(400);

    const recentUnknown = await fetch(`${base}/visitor/character/recent`, {
      headers: { "x-exile-copilot-test-session": "recovery-session-empty" },
    });
    expect(recentUnknown.status).toBe(200);
    expect(await jsonOf(recentUnknown)).toEqual({ profile: null });

    const deleted = await fetch(`${base}/visitor/data`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "x-exile-copilot-test-session": sessionA,
      },
      body: JSON.stringify({ confirmation: "BORRAR MIS DATOS" }),
    });
    expect(deleted.status).toBe(200);
    const afterDelete = await fetch(`${base}/visitor/character/recent`, {
      headers: { "x-exile-copilot-test-session": sessionA },
    });
    expect(await jsonOf(afterDelete)).toEqual({ profile: null });
  });

  it("persiste la identidad de build y la incluye en la revisión del mentor", async () => {
    const profile = CharacterProfileSchema.parse({
      ...JSON.parse(
        readFileSync(
          fileURLToPath(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url)),
          "utf8",
        ),
      ),
      id: "build-memory-api",
    });
    await postJson("/character", { profile });
    const empty = CharacterJournalSchema.parse(
      await jsonOf(await fetch(`${base}/journal/${profile.id}`)),
    );
    const initialRevision = buildRecommendationMemory(empty).revision;
    const weapon = profile.items.find((item) => item.slot === "weapon")!;

    const createdResponse = await postJson(`/journal/${profile.id}/build-memory`, {
      kind: "core",
      label: "Mi arma actual",
      reason: "Sostiene la identidad de esta variante.",
      relatedItemIds: [weapon.id],
      reconsiderWhen: null,
      journalRevision: initialRevision,
    });
    expect(createdResponse.status).toBe(201);
    const created = await jsonOf(createdResponse);
    expect(created.journal.buildMemory).toHaveLength(1);
    expect(created.entry.kind).toBe("core");
    const nextRevision = buildRecommendationMemory(created.journal).revision;
    expect(nextRevision).not.toBe(initialRevision);

    const archivedResponse = await patchJson(
      `/journal/${profile.id}/build-memory/${created.entry.id}`,
      { active: false, journalRevision: nextRevision },
    );
    expect(archivedResponse.status).toBe(200);
    const archived = await jsonOf(archivedResponse);
    expect(archived.entry.active).toBe(false);
    expect(archived.journal.buildMemory).toEqual([]);
  });

  it("rechaza carreras entre pestañas y evita duplicar una regla con revisión obsoleta", async () => {
    const profile = CharacterProfileSchema.parse({
      ...JSON.parse(
        readFileSync(
          fileURLToPath(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url)),
          "utf8",
        ),
      ),
      id: "build-memory-race",
    });
    await postJson("/character", { profile });
    const initial = CharacterJournalSchema.parse(
      await jsonOf(await fetch(`${base}/journal/${profile.id}`)),
    );
    const sharedRevision = buildRecommendationMemory(initial).revision;
    const first = await postJson(`/journal/${profile.id}/build-memory`, {
      kind: "core",
      label: "Regla creada en la pestaña A",
      reason: "Debe ganar la primera escritura válida.",
      relatedItemIds: [],
      reconsiderWhen: null,
      journalRevision: sharedRevision,
    });
    expect(first.status).toBe(201);

    const stale = await postJson(`/journal/${profile.id}/build-memory`, {
      kind: "experimental",
      label: "Regla creada en la pestaña B",
      reason: "Parte de una revisión que ya quedó obsoleta.",
      relatedItemIds: [],
      reconsiderWhen: null,
      journalRevision: sharedRevision,
    });
    expect(stale.status).toBe(409);
    expect((await jsonOf(stale)).error).toBe("memoria-diario-obsoleta");

    const afterRace = CharacterJournalSchema.parse(
      await jsonOf(await fetch(`${base}/journal/${profile.id}`)),
    );
    expect(afterRace.buildMemory.map((entry) => entry.label)).toEqual([
      "Regla creada en la pestaña A",
    ]);
  });

  it("rechaza vincular memoria a un objeto que no pertenece al personaje", async () => {
    const profile = CharacterProfileSchema.parse({
      ...JSON.parse(
        readFileSync(
          fileURLToPath(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url)),
          "utf8",
        ),
      ),
      id: "build-memory-unknown-item",
    });
    await postJson("/character", { profile });
    const journal = CharacterJournalSchema.parse(
      await jsonOf(await fetch(`${base}/journal/${profile.id}`)),
    );
    const response = await postJson(`/journal/${profile.id}/build-memory`, {
      kind: "core",
      label: "Objeto ajeno",
      reason: "No debe aceptarse sin pertenecer al snapshot guardado.",
      relatedItemIds: ["item-que-no-existe"],
      reconsiderWhen: null,
      journalRevision: buildRecommendationMemory(journal).revision,
    });
    expect(response.status).toBe(400);
    expect((await jsonOf(response)).error).toBe("objeto-de-memoria-desconocido");
  });

  it("GET /health responde con el parche completo y su cobertura real", async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.ok).toBe(true);
    expect(body.patch).toEqual({
      id: "0.5.5",
      content: "0.5.5",
      hotfix: "h",
      asOf: "2026-11-22",
      source: expect.stringContaining("0.5.5h Patch Notes"),
      // La misma fuente en inglés, para la versión inglesa de la cabecera.
      sourceEn: expect.stringContaining("official patch notes forum"),
    });
    // El parche revisado coincide con el que juega la gente.
    // El juego ya va por la 1.0 (11-12-2026); los datos de la web siguen en DEFAULT_PATCH hasta que Luis lo cambie.
    expect(body.livePatch).toEqual({ id: "1.0", label: "1.0", releaseDate: "2026-12-11" });
    expect(body.services).toEqual({
      mentor: { mode: "rules-only", provider: null },
    });
    expect(body.compatibility).toMatchObject({
      patchId: "0.5.5",
      status: "limited",
      reviewedAt: "2026-11-22",
    });
    expect(
      body.compatibility.features.find(
        (feature: { id: string }) => feature.id === "item-import",
      ),
    ).toMatchObject({ status: "limited" });
    expect(
      body.compatibility.features.find(
        (feature: { id: string }) => feature.id === "basic-crafting",
      ),
    ).toMatchObject({ status: "limited" });
    expect(
      body.compatibility.features.find(
        (feature: { id: string }) => feature.id === "advanced-crafting",
      ),
    ).toMatchObject({ status: "review-required" });
    expect(body.dataUpdatedAt).toBe("2026-11-22T00:00:00.000Z");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("GET /ready solo acepta tráfico cuando SQLite y el parche están disponibles", async () => {
    const response = await fetch(`${base}/ready`);
    expect(response.status).toBe(200);
    expect(await jsonOf(response)).toEqual({
      ok: true,
      status: "ready",
      mode: "local",
      patchId: "0.5.5",
      checks: [
        expect.objectContaining({ id: "database", status: "pass" }),
        expect.objectContaining({ id: "patch-metadata", status: "pass" }),
        expect.objectContaining({ id: "patch-guidance", status: "pass" }),
        expect.objectContaining({ id: "public-config", status: "pass" }),
      ],
    });
  });

  it("GET /ready falla cerrado si el parche no tiene metadatos ni cobertura", async () => {
    const unknownApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true, defaultPatch: "1.1" },
    });
    const unknownServer = await new Promise<Server>((resolve) => {
      const candidate = unknownApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = unknownServer.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/ready`);
      const body = await jsonOf(response);
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(response.headers.get("pragma")).toBe("no-cache");
      expect(body).toMatchObject({
        ok: false,
        status: "not-ready",
        patchId: "1.1",
      });
      expect(body.checks).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: "patch-metadata", status: "block" }),
          expect.objectContaining({ id: "patch-guidance", status: "block" }),
        ]),
      );
    } finally {
      await new Promise<void>((resolve, reject) =>
        unknownServer.close((error) => (error ? reject(error) : resolve())),
      );
      closeApiApp(unknownApp);
    }
  });

  it("GET /ready detecta una SQLite cerrada aunque /health siga vivo", async () => {
    const closedApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true },
    });
    const closedServer = await new Promise<Server>((resolve) => {
      const candidate = closedApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = closedServer.address() as AddressInfo;
      const closedBase = `http://127.0.0.1:${port}`;
      expect(closeApiApp(closedApp)).toBe(true);
      expect((await fetch(`${closedBase}/health`)).status).toBe(200);
      const response = await fetch(`${closedBase}/ready`);
      expect(response.status).toBe(503);
      expect(await jsonOf(response)).toMatchObject({
        ok: false,
        checks: expect.arrayContaining([
          expect.objectContaining({ id: "database", status: "block" }),
        ]),
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        closedServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("GET /ready expone los bloqueos públicos sin filtrar secretos", async () => {
    const publicApp = createApiApp({
      dbPath: ":memory:",
      config: {
        publicDeployment: true,
        nodeEnv: "development",
        secureCookies: false,
        trustProxy: false,
        poeNinjaOffline: true,
        mentorAiEnabled: true,
        mentorAiApiKey: "clave-privada-de-prueba",
      },
    });
    const publicServer = await new Promise<Server>((resolve) => {
      const candidate = publicApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = publicServer.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/ready`);
      const raw = await response.text();
      const body = JSON.parse(raw) as Record<string, unknown>;
      expect(response.status).toBe(503);
      expect(body).toMatchObject({ ok: false, mode: "public" });
      expect(body.checks).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: "public-config", status: "block" }),
        ]),
      );
      expect(raw).not.toContain("clave-privada-de-prueba");
    } finally {
      await new Promise<void>((resolve, reject) =>
        publicServer.close((error) => (error ? reject(error) : resolve())),
      );
      closeApiApp(publicApp);
    }
  });

  it("GET /health declara la IA externa solo cuando está realmente configurada", async () => {
    const aiApp = createApiApp({
      dbPath: ":memory:",
      config: {
        poeNinjaOffline: true,
        mentorAiEnabled: true,
        mentorAiProvider: "groq",
        mentorAiApiKey: "secreto-que-no-puede-salir",
      },
    });
    const aiServer = await new Promise<Server>((resolve) => {
      const candidate = aiApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = aiServer.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      const raw = await response.text();
      const body = JSON.parse(raw);
      expect(body.services).toEqual({
        mentor: { mode: "ai-assisted", provider: "groq" },
      });
      expect(raw).not.toContain("secreto-que-no-puede-salir");
      expect(raw).not.toContain("gsk_");
    } finally {
      await new Promise<void>((resolve, reject) =>
        aiServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("importa un .build válido mayor que el límite implícito de Express", async () => {
    const description = "x".repeat(512 * 1024);
    const content = JSON.stringify({
      name: "Build grande de prueba",
      author: "Exile Copilot",
      description,
      passives: ["strength17"],
    });
    const response = await postJson("/import/build", { content, patch: "0.5.4f" });
    expect(response.status).toBe(200);
    const body = await jsonOf(response);
    expect(body.detectedFormat).toBe("ggg-build-planner-v1");
    expect(body.plan.build.description).toHaveLength(description.length);
  });

  it("distingue JSON roto de un error interno sin devolver el contenido", async () => {
    const marker = "CONTENIDO_PRIVADO_NO_REPETIR";
    const response = await fetch(`${base}/import/build`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: `{"content":"${marker}",`,
    });
    expect(response.status).toBe(400);
    const raw = await response.text();
    expect(JSON.parse(raw)).toMatchObject({ error: "json-no-valido" });
    expect(raw).not.toContain(marker);
  });

  it("rechaza una carga excesiva con 413 y un mensaje público", async () => {
    const limitedApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true, requestBodyLimitBytes: 1024 },
    });
    const limitedServer = await new Promise<Server>((resolve) => {
      const candidate = limitedApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = limitedServer.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/import/build`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "x".repeat(2_000), patch: "0.5.4f" }),
      });
      expect(response.status).toBe(413);
      expect(await jsonOf(response)).toMatchObject({
        error: "carga-demasiado-grande",
        detail: expect.stringContaining("tamaño máximo"),
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        limitedServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("rechaza ids inválidos y expedientes desmesurados antes de persistir", async () => {
    const demo = await jsonOf(await fetch(`${base}/character/demo`));
    const blankId = await postJson("/character", {
      profile: { ...demo.profile, id: "   " },
    });
    expect(blankId.status).toBe(400);

    const longId = await postJson("/character", {
      profile: { ...demo.profile, id: "x".repeat(201) },
    });
    expect(longId.status).toBe(400);

    const marker = "NOTA_PRIVADA_DE_TAMAÑO";
    const oversized = await postJson("/character", {
      profile: {
        ...demo.profile,
        id: "expediente-demasiado-grande-prueba",
        notes: marker + "x".repeat(600 * 1024),
      },
    });
    expect(oversized.status).toBe(413);
    const raw = await oversized.text();
    expect(JSON.parse(raw)).toMatchObject({ error: "expediente-demasiado-grande" });
    expect(raw).not.toContain(marker);
    expect(
      (await fetch(`${base}/character/expediente-demasiado-grande-prueba`)).status,
    ).toBe(404);
  });

  it("GET /meta: ligas desde poe.ninja (fixture offline) y parches versionados", async () => {
    const res = await fetch(`${base}/meta`);
    const body = await jsonOf(res);
    expect(body.leagues).toContain("Runes of Aldur");
    expect(body.leagues).toContain("Standard");
    expect(body.patches.map((p: { id: string }) => p.id)).toEqual([
      "0.5.4f",
      "0.5.5",
      "1.0",
      "0.5.0",
      "0.3.0",
    ]);
    expect(body.patches[0].asOf).toBe("2026-08-12");
    expect(body.patches[0].source).toContain("pathofexile.com");
    expect(body.patches[1]).toMatchObject({
      id: "0.5.5",
      status: "released",
      releaseDate: "2026-09-04",
      hotfix: "h",
      asOf: "2026-11-22",
      source: expect.stringContaining("0.5.5h"),
    });
    expect(body.patches[2]).toMatchObject({
      id: "1.0",
      status: "released",
      releaseDate: "2026-12-11",
      hotfix: null,
      asOf: "2026-12-12",
      source: expect.stringContaining("1.0.0 Hotfix 2"),
    });
    expect(body.compatibility.targetRelease).toMatchObject({
      version: "1.0",
      releaseDate: "2026-12-11",
      status: "released",
    });
    expect(body.compatibility.patches[0].features).toHaveLength(5);
    expect(
      body.compatibility.patches.find(
        (candidate: { patchId: string }) => candidate.patchId === "0.5.5",
      ),
    ).toMatchObject({
      status: "limited",
      reviewedAt: "2026-11-22",
      features: expect.arrayContaining([
        expect.objectContaining({ id: "item-import", status: "limited" }),
        expect.objectContaining({ id: "basic-crafting", status: "limited" }),
        expect.objectContaining({ id: "advanced-crafting", status: "review-required" }),
        expect.objectContaining({ id: "passive-tree", status: "limited" }),
        expect.objectContaining({ id: "market", status: "limited" }),
      ]),
    });
    expect(body.goals).toContain("survival");
    expect(body.currencies).toEqual(["chaos", "exalted", "divine", "gold"]);
  });

  it("0.5.5 revisado: opera con límites visibles y Essences/Alloys siguen detenidos", async () => {
    const reviewedApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true, defaultPatch: "0.5.5" },
    });
    const reviewedServer = await new Promise<Server>((resolve) => {
      const candidate = reviewedApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = reviewedServer.address() as AddressInfo;
      const origin = `http://127.0.0.1:${port}`;
      const health = await jsonOf(await fetch(`${origin}/health`));
      expect(health.patch).toMatchObject({ id: "0.5.5", hotfix: "h", asOf: "2026-11-22" });
      expect(health.compatibility).toMatchObject({
        patchId: "0.5.5",
        status: "limited",
        reviewedAt: "2026-11-22",
      });
      const byId = new Map(
        health.compatibility.features.map(
          (feature: { id: string; status: string; evidenceIds: string[] }) => [feature.id, feature],
        ),
      );
      // Ninguna evidencia queda anulada por el filtro de integridad.
      for (const id of ["item-import", "basic-crafting", "passive-tree", "market"]) {
        expect(byId.get(id)).toMatchObject({ status: "limited" });
      }
      expect(byId.get("advanced-crafting")).toMatchObject({ status: "review-required" });

      const ready = await fetch(`${origin}/ready`);
      expect(ready.status).toBe(200);
      expect(await jsonOf(ready)).toMatchObject({
        patchId: "0.5.5",
        checks: expect.arrayContaining([
          expect.objectContaining({ id: "patch-metadata", status: "pass" }),
          expect.objectContaining({ id: "patch-guidance", status: "pass" }),
        ]),
      });

      // Crafting básico conserva sus acciones observadas y el mercado abre con
      // su propia captura de 0.5.5, sin depender del id de 0.5.4f.
      const knowledge = await fetch(
        `${origin}/crafting/knowledge?itemClass=Ballestas&baseType=Ballesta%20barnizada&patch=0.5.5`,
      );
      expect(knowledge.status).toBe(200);
      expect((await jsonOf(knowledge)).actions.length).toBeGreaterThan(0);
      const market = await fetch(`${origin}/market/prices?names=Divine%20Orb&patch=0.5.5`);
      expect(market.status).toBe(200);
    } finally {
      await new Promise<void>((resolve, reject) =>
        reviewedServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  // Hasta el 11-12-2026 este caso era la 1.0 anunciada; ya publicada y revisada, el
  // parche sin revisar de ejemplo es uno que aún no existe.
  it("un parche sin revisar no hereda la cobertura anterior y exige revisión", async () => {
    const unknownApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true, defaultPatch: "1.1" },
    });
    const unknownServer = await new Promise<Server>((resolve) => {
      const candidate = unknownApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = unknownServer.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      const body = await jsonOf(response);
      expect(body.patch.id).toBe("1.1");
      expect(body.compatibility).toMatchObject({
        patchId: "1.1",
        status: "review-required",
        reviewedAt: null,
      });
      expect(body.compatibility.features).toHaveLength(5);
      expect(
        body.compatibility.features.every(
          (feature: { status: string }) => feature.status === "review-required",
        ),
      ).toBe(true);
    } finally {
      await new Promise<void>((resolve, reject) =>
        unknownServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("1.0 publicado tiene su propia cobertura limitada; Essences y Alloys siguen detenidos", async () => {
    const launchApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true, defaultPatch: "1.0" },
    });
    const launchServer = await new Promise<Server>((resolve) => {
      const candidate = launchApp.listen(0, () => resolve(candidate));
    });
    try {
      const { port } = launchServer.address() as AddressInfo;
      const body = await jsonOf(await fetch(`http://127.0.0.1:${port}/health`));
      expect(body.patch).toMatchObject({ id: "1.0", content: "1.0", hotfix: null, asOf: "2026-12-12" });
      expect(body.compatibility).toMatchObject({ patchId: "1.0", status: "limited", reviewedAt: "2026-12-12" });
      const status = Object.fromEntries(
        body.compatibility.features.map((feature: { id: string; status: string }) => [feature.id, feature.status]),
      );
      expect(status).toEqual({
        "item-import": "limited",
        "basic-crafting": "limited",
        "advanced-crafting": "review-required",
        "passive-tree": "limited",
        market: "limited",
      });
      const crafting = await fetch(
        `http://127.0.0.1:${port}/crafting/knowledge?itemClass=Ballestas&baseType=Ballesta%20barnizada&patch=1.0`,
      );
      expect(crafting.status).toBe(200);
      expect((await jsonOf(crafting)).actions.length).toBeGreaterThan(0);
    } finally {
      await new Promise<void>((resolve, reject) =>
        launchServer.close((error) => (error ? reject(error) : resolve())),
      );
      closeApiApp(launchApp);
    }
  });

  it("las recomendaciones responden con el parche en curso; el mentor sigue cerrado", async () => {
    const demo = await jsonOf(await fetch(`${base}/character/demo`));
    const futureProfile = { ...demo.profile, patch: "1.1" };
    const common = {
      profile: futureProfile,
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: futureProfile.league,
      patch: "1.1",
    };

    for (const patch of ["0.5.5", "1.0", "1.1"]) {
      const recommendations = await postJson("/recommendations", {
        ...common,
        profile: { ...demo.profile, patch },
        patch,
      });
      expect(recommendations.status).toBe(200);
      expect((await jsonOf(recommendations)).recommendations.length).toBeGreaterThan(0);
    }

    const mentor = await postJson("/mentor/query", {
      ...common,
      question: "¿Qué mejoro ahora?",
    });
    expect(mentor.status).toBe(422);
    expect(await jsonOf(mentor)).toMatchObject({ error: "parche-sin-revisar" });
  });

  it("rechaza mezclar el parche del personaje con otro en la petición", async () => {
    const demo = await jsonOf(await fetch(`${base}/character/demo`));
    const response = await postJson("/recommendations", {
      profile: demo.profile,
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: demo.profile.league,
      patch: "1.0",
    });
    expect(response.status).toBe(400);
    expect(await jsonOf(response)).toMatchObject({ error: "parche-no-coincide" });
  });

  it("POST /import/build con el ejemplo oficial de GGG devuelve PLAN (nunca perfil)", async () => {
    const res = await postJson("/import/build", { content: titanBuildContent, patch: "0.5.4f" });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.detectedFormat).toBe("ggg-build-planner-v1");
    // Un .build oficial es un plan objetivo: plan presente, profile ausente.
    expect(body.profile).toBeUndefined();
    expect(body.plan).toBeDefined();
    expect(body.plan.build.name).toBe("Titan Warrior");
    expect(body.plan.build.ascendancy).toBe("Warrior1");
    expect(typeof body.plan.importedAt).toBe("string");
    // El plan crudo no fabrica stats del personaje.
    expect(JSON.stringify(body.plan)).not.toContain("resistances");
    expect(body.warnings.length).toBeGreaterThan(0);
  });

  it("POST /import/build resuelve ids contra el registro oficial sin tocar el plan crudo", async () => {
    const res = await postJson("/import/build", { content: titanBuildContent, patch: "0.5.4f" });
    const body = await jsonOf(res);

    // Resolución PARALELA al plan: 34/34 pasivas y ascendencia oficial.
    expect(body.resolution).toBeDefined();
    expect(body.resolution.totalCount).toBe(34);
    expect(body.resolution.resolvedCount).toBe(34);
    expect(body.resolution.ascendancy).toEqual({
      id: "Warrior1",
      name: "Titan",
      className: "Warrior",
      verified: true,
    });
    expect(body.resolution.source.sourceCommit).toBe(
      "1e9eb2d8c1946398c3aaaacfbaead5c75c0d1fa6",
    );
    expect(body.resolution.source.testedAgainstPatch).toBe("0.5.4f");

    // El `.build` crudo del plan sigue siendo idéntico al archivo original.
    const original = JSON.parse(titanBuildContent);
    expect(body.plan.build).toEqual(original);
  });

  it("POST /import/build usa un .build como personaje parcial cuando esa es la intención", async () => {
    const res = await postJson("/import/build", {
      content: titanBuildContent,
      patch: "0.5.4f",
      intent: "character",
    });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.plan).toBeUndefined();
    expect(body.profile).toMatchObject({
      name: "Titan Warrior",
      ascendancyId: "Warrior1",
      levelSource: "placeholder",
      items: [],
    });
    expect(body.profile.passives.allocated).not.toHaveLength(0);
    expect(body.profile.skills).not.toHaveLength(0);
  });

  it("POST /import/build reconstruye la instantánea rica de un código PoB2", async () => {
    const res = await postJson("/import/build", {
      content: richPobCode,
      patch: "0.5.4f",
      intent: "character",
    });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.detectedFormat).toBe("pob-code");
    expect(CharacterProfileSchema.parse(body.profile)).toMatchObject({
      characterClass: "Ranger",
      ascendancy: "Ritualist",
      level: 90,
      levelSource: "observed",
      attributes: { str: 138, dex: 196, int: 64 },
      resistances: { fire: 75, cold: 75, lightning: 75, chaos: 36 },
      life: 2687,
      energyShield: 437,
      evasion: 5251,
      armour: 1019,
    });
    expect(body.profile.items).toHaveLength(2);
    expect(body.profile.skills).toHaveLength(1);
    expect(body.profile.passives.allocated).toHaveLength(2);
    expect(body.warnings.join(" ")).not.toContain("adaptador PoB básico");
  });

  it("POST /import/build guarda en español los objetos de PoB2, salvo con la web en inglés", async () => {
    const send = async (lang?: "en") =>
      (await jsonOf(
        await postJson("/import/build", { content: richPobCode, patch: "0.5.4f", intent: "character", ...(lang ? { lang } : {}) }),
      )).profile.items as Array<{ name: string; baseType: string; rawText: string; modifiers: Array<{ text: string }> }>;
    const spanish = await send();
    // El nombre del raro, también: «Oblivion Paw» → «Zarpa de olvido».
    expect(spanish.find((item) => item.name === "Oblivion Paw")).toBeUndefined();
    const gloves = spanish.find((item) => item.name === "Zarpa de olvido")!;
    // El nombre de un raro no tiene traducción; la base y los modificadores sí.
    expect(gloves.baseType).toBe("Vendajes vaal forjados con runas");
    expect(gloves.modifiers.map((modifier) => modifier.text)).toContain("+18% a la resistencia al fuego");
    // PoB2 vuelve a leer el texto original para calcular: sigue en inglés.
    expect(gloves.rawText).toContain("Runeforged Vaal Wraps");
    const english = await send("en");
    expect(english.find((item) => item.name === "Oblivion Paw")!.baseType).toBe("Runeforged Vaal Wraps");
  });
  it("POST /import/build conserva el plan pero no usa pasivas antiguas en un parche sin revisar", async () => {
    const res = await postJson("/import/build", { content: titanBuildContent, patch: "1.1" });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.plan.build).toEqual(JSON.parse(titanBuildContent));
    expect(body.resolution).toBeUndefined();
    expect(body.warnings.join(" ")).toContain("no está verificado para el parche 1.1");
  });

  it("POST /import/build en 1.0 resuelve contra el registro de la 1.0, no el de 0.5.4f", async () => {
    const res = await postJson("/import/build", { content: titanBuildContent, patch: "1.0" });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.plan.build).toEqual(JSON.parse(titanBuildContent));
    expect(body.resolution).toMatchObject({
      resolvedCount: 34,
      totalCount: 34,
      source: { sourceCommit: "73854d1d3484e99dac5a4f82f3b6e0ab9ee45c18", testedAgainstPatch: "1.0" },
    });
  });

  it("POST /import/build exige declarar el parche activo", async () => {
    const res = await postJson("/import/build", { content: titanBuildContent });
    expect(res.status).toBe(400);
    expect(await jsonOf(res)).toMatchObject({ error: "validacion-fallida" });
  });

  it("POST /import/build con basura devuelve 400 con ApiError", async () => {
    const res = await postJson("/import/build", { content: "basura total", patch: "0.5.4f" });
    expect(res.status).toBe(400);
    const body = await jsonOf(res);
    expect(body.error).toBeTruthy();
  });

  it("POST /import/build sin content devuelve 400", async () => {
    const res = await postJson("/import/build", {});
    expect(res.status).toBe(400);
    const body = await jsonOf(res);
    expect(body.error).toBe("validacion-fallida");
  });

  it("POST /import/item-text parsea texto del juego", async () => {
    const res = await postJson("/import/item-text", { text: demoItemText, patch: "0.5.4f" });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.item.slot).toBe("weapon");
    expect(body.item.baseType).toBe("Varnished Crossbow");
  });

  it("POST /import/item-text rechaza texto arbitrario en vez de crear un objeto de relleno", async () => {
    const res = await postJson("/import/item-text", {
      text: "esto no es un tooltip copiado desde el juego",
      patch: "0.5.4f",
    });

    expect(res.status).toBe(400);
    expect(await jsonOf(res)).toMatchObject({
      error: "texto-de-objeto-no-reconocido",
    });
  });

  it("POST /import/item-text no convierte las pasivas fijas del Amuleto distorsionado en afijos", async () => {
    const res = await postJson("/import/item-text", {
      text: distortedAmuletText,
      patch: "0.5.4f",
    });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);

    expect(body.warnings).toEqual([]);
    expect(body.item).toMatchObject({
      name: "Amuleto distorsionado",
      baseType: "Amuleto distorsionado",
      slot: "amulet",
      rarity: "normal",
      itemLevel: 79,
    });
    expect(
      body.item.modifiers.filter((modifier: { kind: string }) => modifier.kind === "explicit"),
    ).toHaveLength(0);
    expect(
      body.item.modifiers.filter((modifier: { kind: string }) => modifier.kind === "enchant"),
    ).toHaveLength(2);
    expect(
      body.item.modifiers.filter((modifier: { kind: string }) => modifier.kind === "implicit"),
    ).toHaveLength(1);
  });

  it("POST /import/item-text conserva la estructura avanzada inglesa y su bloqueo especial", async () => {
    const res = await postJson("/import/item-text", {
      text: englishFracturedAmuletText,
      patch: "0.5.4f",
    });

    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.warnings).toEqual([]);
    expect(body.item).toMatchObject({
      slot: "amulet",
      quality: 20,
      requirements: { level: 65 },
      craftingState: { fractured: true },
    });
    expect(body.item.modifiers).toEqual([
      expect.objectContaining({ kind: "enchant" }),
      expect.objectContaining({ kind: "implicit", tags: ["Special"] }),
      expect.objectContaining({ affix: "prefix", tags: ["Gem"] }),
      expect.objectContaining({ affix: "suffix", fractured: true }),
    ]);
  });

  it("POST /import/item-text lee objetos del parche en curso", async () => {
    const missingPatch = await postJson("/import/item-text", { text: demoItemText });
    expect(missingPatch.status).toBe(400);

    for (const patch of ["0.5.5", "1.0"]) {
      const res = await postJson("/import/item-text", { text: demoItemText, patch });
      expect(res.status).toBe(200);
      expect((await jsonOf(res)).item.name).toBeTruthy();
    }
  });

  it("POST /character + GET /character/:id: el personaje se recupera tras guardarlo", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    // Corrección manual del usuario: vida exacta que debe sobrevivir al round-trip.
    profile.life = 2150;
    const save = await postJson("/character", { profile });
    expect(save.status).toBe(200);

    // Recuperación (el frontend guarda el id y recarga)
    const get = await fetch(`${base}/character/${profile.id}`);
    expect(get.status).toBe(200);
    const body = await jsonOf(get);
    expect(body.profile.id).toBe(profile.id);
    expect(body.profile.name).toBe(profile.name);
    expect(body.profile.life).toBe(2150); // exacto, sin truncar ni "mejorar"
    expect(body.profile.resistances).toEqual(profile.resistances);
    expect(body.profile.skills).toEqual(profile.skills);

    // Segunda lectura: persiste más allá de la primera recuperación
    const getAgain = await fetch(`${base}/character/${profile.id}`);
    expect(getAgain.status).toBe(200);

    const missing = await fetch(`${base}/character/no-existo`);
    expect(missing.status).toBe(404);
    const missingBody = await jsonOf(missing);
    expect(missingBody.error).toBe("personaje-no-encontrado");
  });

  it("GET /character/demo?lang=es da las piezas con el texto del juego en español", async () => {
    const english = (await jsonOf(await fetch(`${base}/character/demo`))).profile;
    const spanish = (await jsonOf(await fetch(`${base}/character/demo?lang=es`))).profile;
    expect(CharacterProfileSchema.safeParse(spanish).success).toBe(true);
    const weapon = (profile: { items: Array<{ slot: string; baseType: string; modifiers: Array<{ text: string }> }> }) =>
      profile.items.find((item) => item.slot === "weapon")!;
    expect(weapon(english).baseType).toBe("Varnished Crossbow");
    expect(weapon(spanish).baseType).toBe("Ballesta barnizada");
    expect(weapon(spanish).modifiers[0]!.text).toBe("Daño físico aumentado un 28%");
    expect((spanish.items as Array<{ slot: string; name: string }>).find((item) => item.slot === "weapon")!.name).toBe("Canción de condenación");
    // Todas las bases del ejemplo existen en el juego: ninguna se queda en inglés.
    for (const item of spanish.items) expect(english.items.map((other: { baseType: string }) => other.baseType)).not.toContain(item.baseType);
    // Lo demás del personaje no cambia.
    expect(spanish.resistances).toEqual(english.resistances);
    expect(spanish.items).toHaveLength(english.items.length);
  });

  it("un personaje guardado con raros en inglés y bases en español se pone al día al abrirlo", async () => {
    const profile = (await jsonOf(await fetch(`${base}/character/demo?lang=es`))).profile;
    // Como quedaba un código de PoB2 importado antes del 8-12-2026.
    const weapon = profile.items.find((item: { slot: string }) => item.slot === "weapon");
    weapon.name = "Doom Song";
    const saved = await fetch(`${base}/character`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "" },
      body: JSON.stringify({ profile }),
    });
    expect(saved.status).toBe(200);
    const cookie = saved.headers.get("set-cookie")?.split(";")[0] ?? "";
    const opened = await jsonOf(await fetch(`${base}/character/${profile.id}`, { headers: { cookie } }));
    const names = (opened.profile.items as Array<{ slot: string; name: string }>).filter((item) => item.slot === "weapon").map((item) => item.name);
    expect(names).toEqual(["Canción de condenación"]);
  });

  it("GET /character/demo devuelve el snapshot de demostración", async () => {
    const res = await fetch(`${base}/character/demo`);
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(CharacterProfileSchema.safeParse(body.profile).success).toBe(true);
    expect(body.profile.characterClass).toBe("Mercenary");
    expect(body.profile.resistances.lightning).toBe(40);
    expect(body.profile.id).toMatch(/^demo-[0-9a-f-]{36}$/);
    expect(body.profile.items[0]).toMatchObject({
      id: "demo-item-weapon",
      craftingState: {
        corrupted: false,
        mirrored: false,
        split: false,
        unidentified: false,
      },
    });
    expect(body.profile.items[0].modifiers.map((modifier: { affix?: string }) => modifier.affix)).toEqual([
      "prefix",
      "prefix",
      "suffix",
    ]);

    const second = await jsonOf(await fetch(`${base}/character/demo`));
    expect(second.profile.id).not.toBe(body.profile.id);
  });

  it("Character Journal persiste una única próxima acción y conserva el resultado", async () => {
    const characterId = "journal-character";

    const emptyRes = await fetch(`${base}/journal/${characterId}`);
    expect(emptyRes.status).toBe(200);
    const empty = await jsonOf(emptyRes);
    expect(empty).toEqual({
      characterId,
      primaryEntryId: null,
      primaryEntry: null,
      entries: [],
      buildMemory: [],
      session: null,
      pausedSessions: [],
      sessionEvents: [],
    });

    const createRes = await postJson(`/journal/${characterId}/entries`, {
      kind: "decision",
      title: "Cubrir resistencia de rayo",
      summary: "Rayo está en 40%; es el cuello de botella defensivo conocido.",
      nextAction: "Enséñame el primer anillo candidato antes de comprarlo.",
      relatedItemIds: ["demo-item-ring1"],
      sources: [
        {
          kind: "user",
          label: "Perfil del personaje",
          retrievedAt: "2026-08-20T10:00:00.000Z",
        },
      ],
      context: {
        characterLevel: 70,
        league: "Runes of Aldur",
        patch: "0.5.4f",
        budget: { amount: 50, currency: "exalted" },
        goal: "survival",
      },
      recommendationSnapshot: null,
      makePrimary: true,
    });
    expect(createRes.status).toBe(201);
    const created = await jsonOf(createRes);
    expect(created.entry.status).toBe("active");
    expect(created.entry.result).toBeNull();
    expect(created.journal.primaryEntryId).toBe(created.entry.id);
    expect(created.journal.primaryEntry.nextAction).toContain("anillo candidato");

    // Una nota secundaria se conserva sin reemplazar la próxima acción.
    const noteRes = await postJson(`/journal/${characterId}/entries`, {
      kind: "note",
      title: "Restricción de la build",
      summary: "No perder Lightning Infusion durante la prueba.",
      nextAction: null,
      relatedItemIds: [],
      sources: [],
      context: {
        characterLevel: 70,
        league: "Runes of Aldur",
        patch: "0.5.4f",
        budget: null,
        goal: null,
      },
      recommendationSnapshot: null,
      makePrimary: false,
    });
    expect(noteRes.status).toBe(201);
    const note = await jsonOf(noteRes);
    expect(note.journal.primaryEntryId).toBe(created.entry.id);
    expect(note.journal.entries).toHaveLength(2);

    const waitingRes = await patchJson(
      `/journal/${characterId}/entries/${created.entry.id}`,
      { status: "waiting_result" },
    );
    expect(waitingRes.status).toBe(200);
    const waiting = await jsonOf(waitingRes);
    expect(waiting.entry.status).toBe("waiting_result");
    expect(waiting.journal.primaryEntryId).toBe(created.entry.id);

    const completedRes = await patchJson(
      `/journal/${characterId}/entries/${created.entry.id}`,
      {
        status: "completed",
        result: "El anillo dejó rayo en 75% sin perder vida.",
      },
    );
    expect(completedRes.status).toBe(200);
    const completed = await jsonOf(completedRes);
    expect(completed.entry.status).toBe("completed");
    expect(completed.entry.resolvedAt).toEqual(expect.any(String));
    expect(completed.journal.primaryEntryId).toBeNull();
    expect(completed.journal.primaryEntry).toBeNull();

    const persistedRes = await fetch(`${base}/journal/${characterId}`);
    const persisted = await jsonOf(persistedRes);
    expect(persisted.entries).toHaveLength(2);
    expect(
      persisted.entries.find((entry: { id: string }) => entry.id === created.entry.id).result,
    ).toContain("75%");

    const wrongCharacter = await patchJson(
      `/journal/otro-personaje/entries/${created.entry.id}`,
      { status: "cancelled" },
    );
    expect(wrongCharacter.status).toBe(404);

    const reopenResolvedAsPrimary = await patchJson(
      `/journal/${characterId}/entries/${created.entry.id}`,
      { makePrimary: true },
    );
    expect(reopenResolvedAsPrimary.status).toBe(400);
  });

  it("Character Journal no completa sin resultado ni espera una acción inexistente", async () => {
    const characterId = "journal-invariants";
    const noteRes = await postJson(`/journal/${characterId}/entries`, {
      kind: "note",
      title: "Dato pendiente",
      summary: "Todavía no hay una acción definida.",
      nextAction: null,
      relatedItemIds: [],
      sources: [],
      context: {
        characterLevel: 70,
        league: "Runes of Aldur",
        patch: "0.5.4f",
        budget: null,
        goal: null,
      },
      recommendationSnapshot: null,
      makePrimary: false,
    });
    const note = await jsonOf(noteRes);

    const waitingWithoutAction = await patchJson(
      `/journal/${characterId}/entries/${note.entry.id}`,
      { status: "waiting_result" },
    );
    expect(waitingWithoutAction.status).toBe(400);

    const actionRes = await postJson(`/journal/${characterId}/entries`, {
      kind: "experiment",
      title: "Probar el anillo",
      summary: "La hipótesis todavía necesita un resultado real.",
      nextAction: "Equipar el anillo y comprobar las resistencias.",
      relatedItemIds: [],
      sources: [],
      context: {
        characterLevel: 70,
        league: "Runes of Aldur",
        patch: "0.5.4f",
        budget: null,
        goal: "survival",
      },
      recommendationSnapshot: null,
      makePrimary: true,
    });
    const action = await jsonOf(actionRes);
    const completedWithoutResult = await patchJson(
      `/journal/${characterId}/entries/${action.entry.id}`,
      { status: "completed" },
    );
    expect(completedWithoutResult.status).toBe(400);
    const body = await jsonOf(completedWithoutResult);
    expect(body.error).toBe("resultado-requerido");
  });

  it("Character Journal no permite una próxima acción principal vacía", async () => {
    const res = await postJson("/journal/demo-gemling/entries", {
      kind: "note",
      title: "Nota sin acción",
      summary: "Información de contexto.",
      nextAction: null,
      relatedItemIds: [],
      sources: [],
      context: {
        characterLevel: 70,
        league: "Runes of Aldur",
        patch: "0.5.4f",
        budget: null,
        goal: null,
      },
      recommendationSnapshot: null,
      makePrimary: true,
    });
    expect(res.status).toBe(400);
    const body = await jsonOf(res);
    expect(body.error).toBe("validacion-fallida");
    expect(body.detail).toContain("próxima acción");
  });

  it("GET /crafting/knowledge expone acciones observadas pero bloquea probabilidades", async () => {
    const res = await fetch(
      `${base}/crafting/knowledge?itemClass=Ballestas&baseType=Ballesta%20barnizada&patch=0.5.4f`,
    );
    expect(res.status).toBe(200);
    const body = CraftingKnowledgeResponseSchema.parse(await jsonOf(res));

    expect(body.requestedPatch).toBe("0.5.4f");
    expect(body.evidencePatch).toBeNull();
    expect(body.coverage).toMatchObject({
      id: "basic-crafting",
      status: "limited",
    });
    expect(body.coverage.evidenceIds).toContain(
      "poe2-observed-currency-actions-2026-08-22",
    );
    expect(body.completeness).toBe("observed-only");
    expect(body.actions.map((action) => action.id)).toEqual([
      "transmutation",
      "augmentation",
      "regal",
      "exalted",
    ]);
    expect(body.modPool.status).toBe("unavailable");
    expect(body.modPool.probabilityBasis).toBe("insufficient");
    expect(body.modPool.limitations.join(" ")).toContain("No existe pool de modificadores");
    expect(body.modPool).not.toHaveProperty("candidates");
  });

  it("GET /crafting/knowledge exige parche y falla cerrado para un parche sin revisar", async () => {
    const withoutPatch = await fetch(
      `${base}/crafting/knowledge?itemClass=Ballestas&baseType=Ballesta%20barnizada`,
    );
    expect(withoutPatch.status).toBe(400);
    expect(await jsonOf(withoutPatch)).toMatchObject({ error: "parche-requerido" });

    const future = await fetch(
      `${base}/crafting/knowledge?itemClass=Ballestas&baseType=Ballesta%20barnizada&patch=1.1`,
    );
    expect(future.status).toBe(422);
    expect(await jsonOf(future)).toMatchObject({ error: "parche-sin-revisar" });
  });

  it("GET /market/prices offline: fixtures degradados + primaryCurrency + rates (objeto con origen)", async () => {
    const res = await fetch(
      `${base}/market/prices?names=Divine%20Orb,Cosa%20Inventada&patch=0.5.4f`,
    );
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.degraded).toBe(true);
    expect(body.primaryCurrency).toBe("divine");
    // rates es un objeto {values, origin, verified, fetchedAt}; fixture → NO verificado
    expect(body.rates.values).toEqual({ exalted: 105, chaos: 35.44 });
    expect(body.rates.origin).toBe("fixture");
    expect(body.rates.verified).toBe(false);
    expect(typeof body.rates.fetchedAt).toBe("string");
    expect(body.quotes[0].value).toBe(1); // Divine Orb = primaria del fixture
    expect(body.quotes[0].currency).toBe("divine");
    expect(body.quotes[0].verified).toBe(false); // fixture → No verificado aunque tenga valor
    expect(body.quotes[1].value).toBeNull();
    expect(body.quotes[1].detail).toContain("No verificado");
  });

  it("GET /market/prices sin names devuelve 400", async () => {
    const res = await fetch(`${base}/market/prices?patch=0.5.4f`);
    expect(res.status).toBe(400);
  });

  it("GET /market/prices no mezcla precios con un parche sin revisar", async () => {
    const missingPatch = await fetch(`${base}/market/prices?names=Divine%20Orb`);
    expect(missingPatch.status).toBe(400);
    expect(await jsonOf(missingPatch)).toMatchObject({ error: "parche-requerido" });

    const future = await fetch(`${base}/market/prices?names=Divine%20Orb&patch=1.1`);
    expect(future.status).toBe(422);
    expect(await jsonOf(future)).toMatchObject({ error: "parche-sin-revisar" });
  });

  it("POST /recommendations devuelve hasta 3 recomendaciones + inputFingerprint", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    const res = await postJson("/recommendations", {
      profile,
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: profile.league,
      patch: profile.patch,
    });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.engineVersion).toBe("1.1.0");
    expect(body.inputFingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(body.recommendations.length).toBeGreaterThan(0);
    expect(body.recommendations.length).toBeLessThanOrEqual(3);
    expect(body.recommendations[0].id).toBe("rec-resistencias-elementales");
    for (const rec of body.recommendations) {
      expect(rec.impact.isPartialMetric).toBe(true);
      expect(rec.sources.some((s: { kind: string }) => s.kind === "calculation")).toBe(true);
    }
  });

  it("POST /recommendations rechaza un borrador sin clase, nivel ni equipo", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    const response = await postJson("/recommendations", {
      profile: {
        ...profile,
        characterClass: "Desconocida",
        level: PLACEHOLDER_CHARACTER_LEVEL,
        levelSource: "placeholder",
        items: [],
      },
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: profile.league,
      patch: profile.patch,
    });

    expect(response.status).toBe(422);
    expect(await jsonOf(response)).toMatchObject({
      error: "personaje-incompleto",
      detail: expect.stringContaining("clase, nivel, equipo"),
    });
  });

  it("POST /recommendations no acepta un nivel de relleno aunque clase y equipo parezcan válidos", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    const response = await postJson("/recommendations", {
      profile: {
        ...profile,
        characterClass: "Warrior",
        level: PLACEHOLDER_CHARACTER_LEVEL,
        levelSource: "placeholder",
        items: [profile.items[0]],
      },
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: profile.league,
      patch: profile.patch,
    });

    expect(response.status).toBe(422);
    expect(await jsonOf(response)).toMatchObject({
      error: "personaje-incompleto",
      detail: expect.stringContaining("nivel"),
    });
  });

  it("POST /recommendations bloquea un árbol PoB2 de otra familia de parche", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    const response = await postJson("/recommendations", {
      profile: {
        ...profile,
        pobImport: { targetVersion: "0_1", passiveTreeVersion: "0_4" },
      },
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: profile.league,
      patch: profile.patch,
    });

    expect(response.status).toBe(422);
    expect(await jsonOf(response)).toMatchObject({
      error: "personaje-incompleto",
      detail: expect.stringContaining("versión de árbol"),
    });
  });

  it("POST /recommendations se detiene con acción activa y reconcilia un resultado previo", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    profile.id = "memory-api-character";
    const request = {
      profile,
      budget: { amount: 50, currency: "chaos" },
      goal: { kind: "survival" },
      league: profile.league,
      patch: profile.patch,
    };

    const initialRes = await postJson("/recommendations", request);
    const initial = await jsonOf(initialRes);
    const original = initial.recommendations.find(
      (entry: { id: string }) => entry.id === "rec-resistencias-elementales",
    );
    expect(original).toBeDefined();

    const createRes = await postJson(`/journal/${profile.id}/entries`, {
      kind: "decision",
      title: original.title,
      summary: original.reason,
      nextAction: original.action,
      relatedItemIds: original.relatedItemIds,
      sources: original.sources,
      context: {
        characterLevel: profile.level,
        league: profile.league,
        patch: profile.patch,
        budget: request.budget,
        goal: "survival",
      },
      recommendationSnapshot: original,
      makePrimary: true,
    });
    expect(createRes.status).toBe(201);
    const activeJournal = CharacterJournalSchema.parse(
      await jsonOf(await fetch(`${base}/journal/${profile.id}`)),
    );
    const activeMemory = buildRecommendationMemory(activeJournal);

    const blockedRes = await postJson("/recommendations", {
      ...request,
      journalRevision: activeMemory.revision,
    });
    expect(blockedRes.status).toBe(200);
    const blocked = await jsonOf(blockedRes);
    expect(blocked.recommendations).toEqual([]);
    expect(blocked.memoryImpact.blockedByPrimaryEntryId).toBe(
      activeJournal.primaryEntryId,
    );

    const completedRes = await patchJson(
      `/journal/${profile.id}/entries/${activeJournal.primaryEntryId}`,
      {
        status: "completed",
        result: "La prueba terminó; todavía debo actualizar el perfil.",
      },
    );
    expect(completedRes.status).toBe(200);

    const staleRes = await postJson("/recommendations", {
      ...request,
      journalRevision: activeMemory.revision,
    });
    expect(staleRes.status).toBe(409);
    expect((await jsonOf(staleRes)).error).toBe("memoria-diario-obsoleta");

    const completedJournal = CharacterJournalSchema.parse(
      await jsonOf(await fetch(`${base}/journal/${profile.id}`)),
    );
    const completedMemory = buildRecommendationMemory(completedJournal);
    const reconciledRes = await postJson("/recommendations", {
      ...request,
      journalRevision: completedMemory.revision,
    });
    expect(reconciledRes.status).toBe(200);
    const reconciled = await jsonOf(reconciledRes);
    expect(reconciled.memoryImpact.repeatedRecommendationIds).toContain(
      "rec-resistencias-elementales",
    );
    expect(
      reconciled.recommendations.some(
        (entry: { id: string }) =>
          entry.id === "rec-memoria-resistencias-elementales",
      ),
    ).toBe(true);
  });

  it("POST /recommendations rechaza una decisión si el diario cambia durante el cálculo", async () => {
    let releaseExplainer!: () => void;
    let markExplainerStarted!: () => void;
    const explainerGate = new Promise<void>((resolve) => {
      releaseExplainer = resolve;
    });
    const explainerStarted = new Promise<void>((resolve) => {
      markExplainerStarted = resolve;
    });
    const raceApp = createApiApp({
      dbPath: ":memory:",
      config: { poeNinjaOffline: true },
      explainer: {
        name: "delayed-test",
        explain: async (recommendation) => {
          markExplainerStarted();
          await explainerGate;
          return recommendation.reason;
        },
      },
    });
    const raceServer = await new Promise<Server>((resolve) => {
      const listening = raceApp.listen(0, () => resolve(listening));
    });
    const racePort = (raceServer.address() as AddressInfo).port;
    const raceBase = `http://127.0.0.1:${racePort}`;

    try {
      const { profile } = await jsonOf(await fetch(`${raceBase}/character/demo`));
      profile.id = "toctou-character";
      const pendingRecommendation = fetch(`${raceBase}/recommendations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          budget: { amount: 50, currency: "chaos" },
          goal: { kind: "survival" },
          league: profile.league,
          patch: profile.patch,
        }),
      });

      await explainerStarted;
      const createPrimary = await fetch(
        `${raceBase}/journal/${profile.id}/entries`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "craft",
            title: "Acción creada desde otra pestaña",
            summary: "Debe invalidar el cálculo que ya estaba esperando.",
            nextAction: "Esperar el resultado de esta acción.",
            relatedItemIds: [],
            sources: [],
            context: {
              characterLevel: profile.level,
              league: profile.league,
              patch: profile.patch,
              budget: null,
              goal: null,
            },
            recommendationSnapshot: null,
            makePrimary: true,
          }),
        },
      );
      expect(createPrimary.status).toBe(201);
      releaseExplainer();

      const response = await pendingRecommendation;
      expect(response.status).toBe(409);
      expect((await jsonOf(response)).error).toBe("memoria-diario-obsoleta");
    } finally {
      releaseExplainer();
      await new Promise<void>((resolve, reject) =>
        raceServer.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("POST /export/build devuelve JSON {fileName .build, content, report} con mejoras legibles", async () => {
    const demoRes = await fetch(`${base}/character/demo`);
    const { profile } = await jsonOf(demoRes);
    const res = await postJson("/export/build", {
      profile,
      appliedRecommendations: ["rec-resistencias-elementales"],
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const body = await jsonOf(res);

    expect(body.fileName.endsWith(".build")).toBe(true);
    expect(GggBuildPlannerV1Schema.safeParse(JSON.parse(body.content)).success).toBe(true);
    expect(body.report.notExportable.length).toBeGreaterThan(0);
    expect(body.report.skippedUnverified.length).toBeGreaterThan(0); // pasivas/skills del demo sin id oficial
    expect(body.report.exported.inventorySlots).toBeGreaterThan(0);
    // La recomendación aplicada aparece como texto legible en el .build
    expect(body.content).toContain("Mejoras planificadas:");
    expect(body.content).toContain("Cubrir resistencias elementales hasta el cap");
  });
});

describe("POST /passive-tree/advice", () => {
  it("devuelve los próximos notables con el árbol oficial", async () => {
    const res = await postJson("/passive-tree/advice", {
      characterClass: "Bruja",
      ascendancy: null,
      passives: ["54447"],
      skills: ["Drenar esencia", "Contagio"],
      weapons: ["wand"],
      defence: "life",
      usesArmour: false,
      usesEvasion: false,
      treeVersion: "0_5",
      lang: "es",
    });
    expect(res.status).toBe(200);
    const body = await jsonOf(res);
    expect(body.offence.length).toBeGreaterThan(0);
    expect(body.skills).toEqual(["Drenar esencia", "Contagio"]);
    expect(body.allocated).toContain("54447");
  });

  it("rechaza una petición mal formada", async () => {
    const res = await postJson("/passive-tree/advice", { passives: "nada" });
    expect(res.status).toBe(400);
  });
});
