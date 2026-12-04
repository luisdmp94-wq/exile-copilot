import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CharacterProfileSchema, ItemSchema, type Item } from "../../shared/domain.js";
import { decodeOverlayLink, encodeOverlayLink, sanitizeOverlayLink, type OverlayLink } from "../../shared/overlayLink.js";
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
});
