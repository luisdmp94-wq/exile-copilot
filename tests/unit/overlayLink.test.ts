import { readFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DELETE_VISITOR_DATA_CONFIRMATION } from "../../shared/api.js";
import { CharacterProfileSchema, ItemSchema, type Item } from "../../shared/domain.js";
import { OverlayLinkResponseSchema } from "../../shared/ventanita.js";
import { createOverlayPairings, PAIRING_TTL_MS } from "../../server/overlay/pairing.js";
import { decodeOverlayLink, encodeOverlayLink, overlayPairHash, overlayPairKey, sanitizeOverlayLink, type OverlayLink } from "../../shared/overlayLink.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { createApiApp } from "../../server/app.js";
import { gearShortList } from "../../server/mentor/gearAdvice.js";
import { buildOverlayLink } from "../../server/overlay/overlayLink.js";

/**
 * El «código para el overlay» (3-12-2026): lo que un personaje de la web le
 * lleva al overlay de PoE2 por el portapapeles. Solo reglas, sin IA.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const tree = { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale };
const demoRaw = JSON.parse(readFileSync(fileURLToPath(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url)), "utf8"));
const demo = CharacterProfileSchema.parse(demoRaw.profile ?? demoRaw);
const TODAY = new Date("2026-12-03T12:00:00Z");

const LINK: OverlayLink = {
  v: 1,
  name: "Arquera",
  level: 76,
  day: "2026-12-03",
  res: { fire: 75, cold: 75, lightning: 75, chaos: 25 },
  life: 1872,
  lifeTarget: 2280,
  todo: [{ id: "equipo:gloves:vida", kind: "equipo", text: "Guantes: vida" }],
  passives: [{ name: "Chacra de vida", points: 3 }],
};

function piece(name: string, slot: Item["slot"], lines: string[], rawText?: string): Item {
  return ItemSchema.parse({
    id: `it-${slot}`,
    name,
    baseType: name,
    slot,
    rarity: "rare",
    explicitMods: lines.map((text) => ({ text })),
    ...(rawText ? { rawText } : {}),
  });
}

describe("el código para el overlay", () => {
  it("va y vuelve igual, también con tildes, y se encuentra dentro de otro texto", () => {
    const code = encodeOverlayLink({ ...LINK, name: "Señora del Rayo «ñ»" });
    expect(code).toMatch(/^EC1\.[A-Za-z0-9_-]+$/);
    expect(decodeOverlayLink(`mira esto:\n${code}\ny ya`)).toEqual({ ...LINK, name: "Señora del Rayo «ñ»" });
  });

  it("lo que no es un código no se lee: nada inventado", () => {
    expect(decodeOverlayLink("")).toBeNull();
    expect(decodeOverlayLink("un texto cualquiera del portapapeles")).toBeNull();
    expect(decodeOverlayLink("EC1.esto-no-es-base64-de-nada-util-0000")).toBeNull();
    expect(decodeOverlayLink(`EC1.${Buffer.from(JSON.stringify({ v: 2, name: "x", day: "2026-12-03" })).toString("base64url")}`)).toBeNull();
    expect(decodeOverlayLink(`${encodeOverlayLink(LINK)}${"x".repeat(30_000)}`)).toBeNull();
  });

  it("recorta lo que se sale de sus límites y quita saltos de línea", () => {
    const link = sanitizeOverlayLink({
      ...LINK,
      level: 999,
      res: { fire: "75", cold: 75.4, lightning: null, chaos: -30 },
      todo: [
        { id: "a", kind: "equipo", text: "Guantes:\nvida" },
        { id: "a", kind: "equipo", text: "repetido" },
        { id: "b", kind: "inventado", text: "no entra" },
        ...Array.from({ length: 20 }, (_, at) => ({ id: `c${at}`, kind: "runa", text: "x".repeat(500) })),
      ],
      passives: [{ name: "Buena", points: 2 }, { name: "Mala", points: 0 }, { name: "", points: 3 }],
    })!;
    expect(link.level).toBeNull();
    expect(link.res).toEqual({ fire: null, cold: 75, lightning: null, chaos: -30 });
    expect(link.todo).toHaveLength(8);
    expect(link.todo[0]).toEqual({ id: "a", kind: "equipo", text: "Guantes: vida" });
    expect(link.todo.every((item) => item.text.length <= 140)).toBe(true);
    expect(link.passives).toEqual([{ name: "Buena", points: 2 }]);
  });
});

describe("el resumen de un personaje para el overlay", () => {
  it("lleva las resistencias en mapas, la vida orientativa y los consejos del Mentor, una línea cada uno", () => {
    const link = buildOverlayLink(demo, { gems, tree }, TODAY);
    expect(link.name).toBe(demo.name);
    expect(link.day).toBe("2026-12-03");
    expect(link.level).toBe(70);
    expect(link.res).toEqual({ fire: 75, cold: 61, lightning: 40, chaos: -10 });
    expect(link.lifeTarget).toBe(2100);
    expect(link.todo[0]).toEqual({
      id: "res:cold+lightning",
      kind: "resistencia",
      text: "Resistencias en mapas: te faltan 14 de hielo y 35 de rayo",
    });
    // Una cosa de cada tipo delante: una pieza y la pasiva antes que las demás piezas.
    expect(link.todo.slice(1, 3).map((item) => item.kind)).toEqual(["equipo", "arbol"]);
    expect(link.todo.every((item) => item.text.length <= 70 && !item.text.includes("\n"))).toBe(true);
    expect(link.passives.length).toBeGreaterThan(0);
    expect(link.todo.find((item) => item.kind === "arbol")?.text).toBe(
      `Árbol: ${link.passives[0]!.name} (${link.passives[0]!.points === 1 ? "1 punto" : `${link.passives[0]!.points} puntos`})`,
    );
    // Y el código que sale de ahí se lee igual en el overlay.
    expect(decodeOverlayLink(encodeOverlayLink(link))).toEqual(link);
  });

  it("sin resistencias, sin vida y sin árbol no afirma nada", () => {
    const bare = CharacterProfileSchema.parse({
      id: "vacio",
      name: "  ",
      characterClass: "Ranger",
      league: "Standard",
      patch: "0.5.5",
      importedAt: "2026-12-03T00:00:00.000Z",
    });
    const link = buildOverlayLink(bare, { gems, tree }, TODAY);
    expect(link).toMatchObject({ name: "Tu personaje", level: null, life: null, lifeTarget: null, todo: [], passives: [] });
    expect(link.res).toEqual({ fire: null, cold: null, lightning: null, chaos: null });
  });

  it("de quien vive del escudo de energía no juzga la vida", () => {
    const shield = { ...demo, life: 900, energyShield: 3000 };
    expect(buildOverlayLink(shield, { gems, tree }, TODAY).lifeTarget).toBeNull();
  });

  it("con la vida corta, el notable que protege va el primero", () => {
    const low = buildOverlayLink({ ...demo, life: 500 }, { gems, tree }, TODAY);
    const fine = buildOverlayLink({ ...demo, life: 9000 }, { gems, tree }, TODAY);
    // Los mismos notables en los dos; cambia el orden solo si el consejero da uno de defensa.
    expect([...low.passives].map((step) => step.name).sort()).toEqual([...fine.passives].map((step) => step.name).sort());
    expect(low.passives[0]!.name).toBe(fine.passives.at(-1)!.name);
  });
});

describe("la lista corta de equipo", () => {
  const base = CharacterProfileSchema.parse({
    id: "corto",
    name: "Corta",
    characterClass: "Ranger",
    level: 76,
    levelSource: "observed",
    league: "Standard",
    patch: "0.5.5",
    importedAt: "2026-12-03T00:00:00.000Z",
    resistances: { fire: 60, cold: 75, lightning: 75, chaos: 0 },
    items: [
      piece("Botas viejas", "boots", ["+20 to maximum Life"], "Rune: None"),
      piece("Aro soso", "ring1", ["+12% to Fire Resistance"]),
    ],
  });

  it("con resistencias por llenar dice qué runa y qué pedirle a cada pieza", () => {
    const list = gearShortList(gems, base);
    expect(list[0]).toEqual({ id: "runa:boots:fire", kind: "runa", text: "Runa de fuego en las botas (tiene un hueco vacío)" });
    expect(list.find((item) => item.id.startsWith("equipo:boots"))?.text).toMatch(/^Botas: velocidad de movimiento, vida y unos \d+ % de resistencia$/);
    expect(list.find((item) => item.id.startsWith("equipo:ring1"))?.text).toMatch(/^Anillo «Aro soso»: unos \d+ % de resistencia$/);
  });

  it("con las resistencias llenas no se inventa qué runa: solo dice que el hueco está vacío", () => {
    const capped = { ...base, resistances: { fire: 75, cold: 75, lightning: 75, chaos: 0 } };
    expect(gearShortList(gems, capped)[0]).toEqual({ id: "runa:boots:vacio", kind: "runa", text: "Hueco de runa vacío en las botas" });
    // Y si va corto de vida, al anillo se le pide vida.
    expect(gearShortList(gems, capped, true).find((item) => item.id.startsWith("equipo:ring1"))?.text).toBe("Anillo «Aro soso»: vida");
  });
});

describe("GET /character/:id/overlay-link", () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    const app = createApiApp({ dbPath: ":memory:", config: { poeNinjaOffline: true } });
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  it("se lo da a su dueño y a nadie más", async () => {
    const profile = { ...demo, id: "overlay-link-1", name: "Mía" };
    const saved = await fetch(`${base}/character`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-exile-copilot-test-session": "overlay-owner" },
      body: JSON.stringify({ profile }),
    });
    expect(saved.status).toBe(200);

    const mine = await fetch(`${base}/character/overlay-link-1/overlay-link`, { headers: { "x-exile-copilot-test-session": "overlay-owner" } });
    expect(mine.status).toBe(200);
    const body = (await mine.json()) as { code: string; name: string; level: number; todo: number; passives: number };
    expect(body).toMatchObject({ name: "Mía", level: 70 });
    const link = decodeOverlayLink(body.code)!;
    expect(link.name).toBe("Mía");
    expect(link.todo).toHaveLength(body.todo);
    expect(link.passives).toHaveLength(body.passives);

    const other = await fetch(`${base}/character/overlay-link-1/overlay-link`, { headers: { "x-exile-copilot-test-session": "overlay-otro" } });
    expect(other.status).toBe(404);
    const missing = await fetch(`${base}/character/no-existe/overlay-link`, { headers: { "x-exile-copilot-test-session": "overlay-owner" } });
    expect(missing.status).toBe(404);
  });

  it("empareja el overlay que abrió la web con el personaje que elige su dueño, y con ninguno más", async () => {
    const as = (who: string) => ({ "Content-Type": "application/json", "x-exile-copilot-test-session": who });
    const save = (who: string, id: string, name: string) =>
      fetch(`${base}/character`, { method: "POST", headers: as(who), body: JSON.stringify({ profile: { ...demo, id, name } }) });
    const pair = (who: string, key: unknown, characterId: string) =>
      fetch(`${base}/overlay/pair`, { method: "POST", headers: as(who), body: JSON.stringify({ key, characterId }) });
    const key = "ab".repeat(16);
    await save("pareja-1", "pareja-a", "Primera");
    await save("pareja-1", "pareja-b", "Segunda");
    await save("pareja-2", "pareja-c", "Ajena");

    // Mientras no se elige, el overlay solo sabe que toca esperar.
    expect(await (await fetch(`${base}/overlay/pair/${key}`)).json()).toEqual({ waiting: true });
    expect((await pair("pareja-2", key, "pareja-a")).status).toBe(404);
    expect((await pair("pareja-1", "clave-corta", "pareja-a")).status).toBe(400);
    expect((await pair("pareja-1", key, "pareja-a")).status).toBe(200);

    const answer = OverlayLinkResponseSchema.parse(await (await fetch(`${base}/overlay/pair/${key}?build=1`)).json());
    const link = decodeOverlayLink(answer.code)!;
    expect(link.name).toBe("Primera");
    // Después se pone al día con la clave de siempre, no con la de un solo uso.
    expect(link.sync).toMatch(/^[a-f0-9]{32}$/);
    expect(link.sync).not.toBe(key);
    expect((await fetch(`${base}/overlay/sync/${link.sync}`)).status).toBe(200);
    expect((await fetch(`${base}/overlay/sync/${key}`)).status).toBe(404);

    // Su dueño puede cambiar de idea; otra persona no puede meter el suyo.
    expect((await pair("pareja-2", key, "pareja-c")).status).toBe(409);
    expect((await pair("pareja-1", key, "pareja-b")).status).toBe(200);
    expect(await (await fetch(`${base}/overlay/pair/${key}`)).json()).toMatchObject({ name: "Segunda" });
  });

  it("la clave del overlay caduca a los diez minutos y va detrás de la almohadilla", () => {
    let now = 1_000;
    const pairings = createOverlayPairings(() => now);
    expect(pairings.claim("k", "yo", "t")).toBe(true);
    expect(pairings.tokenFor("k")).toBe("t");
    now += PAIRING_TTL_MS;
    expect(pairings.tokenFor("k")).toBeNull();
    expect(pairings.claim("k", "otra", "u")).toBe(true);
    const key = "0f".repeat(16);
    expect(overlayPairKey(overlayPairHash(key))).toBe(key);
    expect(overlayPairKey("#clave=nada")).toBeNull();
    expect(overlayPairKey("")).toBeNull();
  });

  it("POST /overlay/from-pob: de un código de PoB2 sale el código del overlay, sin guardar nada", async () => {
    const pob = deflateSync(Buffer.from(readFileSync(fileURLToPath(new URL("../../server/fixtures/pob2/richCharacter.synthetic.xml", import.meta.url)), "utf8"), "utf8"))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_");
    const answer = await fetch(`${base}/overlay/from-pob`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-exile-copilot-test-session": "overlay-pob" },
      body: JSON.stringify({ content: pob, name: "Warincoming" }),
    });
    expect(answer.status).toBe(200);
    const body = (await answer.json()) as { code: string; name: string; level: number | null; todo: number; passives: number };
    expect(body.name).toBe("Warincoming");
    const link = decodeOverlayLink(body.code)!;
    expect(link.name).toBe("Warincoming");
    expect(link.level).toBe(body.level);
    expect(link.todo).toHaveLength(body.todo);
    // La build entera solo va si el overlay la pide.
    expect(body).not.toHaveProperty("build");
    const withBuild = await fetch(`${base}/overlay/from-pob`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-exile-copilot-test-session": "overlay-pob" },
      body: JSON.stringify({ content: pob, name: "Warincoming", build: true }),
    });
    const { build } = OverlayLinkResponseSchema.parse(await withBuild.json());
    expect(inflateSync(Buffer.from(build!.xml, "base64")).toString("utf8")).toContain("<PathOfBuilding2");
    expect(build!.skills[0]!.group).toBe(1);
    // No queda ningún personaje guardado para ese visitante.
    const recent = await fetch(`${base}/visitor/character/recent`, { headers: { "x-exile-copilot-test-session": "overlay-pob" } });
    expect(((await recent.json()) as { profile: unknown }).profile ?? null).toBeNull();

    const junk = await fetch(`${base}/overlay/from-pob`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-exile-copilot-test-session": "overlay-pob" },
      body: JSON.stringify({ content: "hola, esto no es un código" }),
    });
    expect(junk.status).toBeGreaterThanOrEqual(400);
    expect(junk.status).toBeLessThan(500);
  });

  it("GET /overlay/sync/:clave trae el último personaje con ese nombre y clase, aunque la importación sea nueva", async () => {
    // 5-12-2026, Luis: «he actualizado el personaje en la web pero no se actualiza el overlay».
    const owner = { "x-exile-copilot-test-session": "overlay-sync" };
    const save = (profile: object) =>
      fetch(`${base}/character`, { method: "POST", headers: { "Content-Type": "application/json", ...owner }, body: JSON.stringify({ profile }) });
    const first = { ...demo, id: "sync-viejo", name: "Arquera", level: 76 };
    expect((await save(first)).status).toBe(200);
    const copied = (await (await fetch(`${base}/character/sync-viejo/overlay-link`, { headers: owner })).json()) as { code: string };
    const sync = decodeOverlayLink(copied.code)!.sync!;
    expect(sync).toMatch(/^[a-f0-9]{32}$/);
    // La misma clave cada vez que se copia.
    const again = (await (await fetch(`${base}/character/sync-viejo/overlay-link`, { headers: owner })).json()) as { code: string };
    expect(decodeOverlayLink(again.code)!.sync).toBe(sync);

    // Otra importación del mismo personaje: id nuevo, nivel nuevo. Y uno distinto (otra clase) más reciente aún.
    expect((await save({ ...demo, id: "sync-nuevo", name: "Arquera", level: 79 })).status).toBe(200);
    expect((await save({ ...demo, id: "sync-otro", name: "Arquera", ascendancy: "Otra clase", level: 90 })).status).toBe(200);
    // Sin cookie: el overlay no tiene la del navegador.
    const fresh = await fetch(`${base}/overlay/sync/${sync}`, { headers: { "x-exile-copilot-test-session": "overlay-programa" } });
    expect(fresh.status).toBe(200);
    const link = decodeOverlayLink(((await fresh.json()) as { code: string }).code)!;
    expect(link.level).toBe(79);
    expect(link.sync).toBe(sync);
    // Con `?build=1`, además, la build de ese mismo personaje para medir piezas (31-12-2026).
    const full = OverlayLinkResponseSchema.parse(await (await fetch(`${base}/overlay/sync/${sync}?build=1`)).json());
    expect(decodeOverlayLink(full.code)).toEqual(link);
    const xml = inflateSync(Buffer.from(full.build!.xml, "base64")).toString("utf8");
    expect(xml).toMatch(/<Build\b[^>]*level="79"/);
    expect(full.build!.skills.length).toBeGreaterThan(0);

    // Clave inventada o con mala forma: nada.
    expect((await fetch(`${base}/overlay/sync/${"0".repeat(32)}`)).status).toBe(404);
    expect((await fetch(`${base}/overlay/sync/hola`)).status).toBe(404);
    // Al borrar sus datos, la clave deja de valer.
    const wipe = await fetch(`${base}/visitor/data`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json", ...owner },
      body: JSON.stringify({ confirmation: DELETE_VISITOR_DATA_CONFIRMATION }),
    });
    expect(wipe.status).toBe(200);
    expect((await fetch(`${base}/overlay/sync/${sync}`)).status).toBe(404);
  });

  it("el código hecho desde un código de PoB2 no lleva clave: no hay personaje en la web que seguir", () => {
    expect(buildOverlayLink(demo, { gems, tree }, TODAY).sync).toBeUndefined();
    expect(sanitizeOverlayLink({ ...LINK, sync: "no-es-una-clave" })!.sync).toBeUndefined();
  });
});
