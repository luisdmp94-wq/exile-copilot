import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiApp } from "../../server/app.js";
import type { CharacterProfile } from "../../shared/domain.js";
import { pobContentDigests } from "../../shared/pobBuild.js";

const gem = (name: string) => `<Gem nameSpec="${name}" level="14" quality="0" enabled="true"/>`;
const group = (main: string, supports: string[] = []) => `<Skill enabled="true">${gem(main)}${supports.map(gem).join("")}</Skill>`;

/** El caso de Luis (2-12-2026): PoB2 trae delante la habilidad que da la varita. */
const LICH_XML = [
  "<PathOfBuilding2>",
  '<Build level="65" className="Witch" ascendClassName="Lich" targetVersion="0_1"/>',
  '<Tree activeSpec="1"><Spec id="1" treeVersion="0_5" nodes="50459"/></Tree>',
  '<Skills activeSkillSet="1"><SkillSet id="1">',
  group("Chaos Bolt", ["Controlled Destruction"]),
  group("Despair"),
  group("Essence Drain", ["Swift Affliction I", "Intense Agony", "Acrimony"]),
  group("Contagion", ["Swift Affliction I", "Intense Agony"]),
  "</SkillSet></Skills>",
  '<Items activeItemSet="1"><Item id="1">Rarity: RARE\nGrim Cry\nWithered Wand\nGrants Skill: Level 13 Chaos Bolt</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items>',
  "</PathOfBuilding2>",
].join("\n");

const pobCode = deflateSync(Buffer.from(LICH_XML, "utf8")).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("la habilidad que hace el daño va la primera, por la API", () => {
  let server: Server;
  let base: string;
  let cookie = "";

  beforeAll(async () => {
    const app = createApiApp({ dbPath: ":memory:", config: { poeNinjaOffline: true } });
    server = await new Promise<Server>((resolve) => {
      const listening = app.listen(0, () => resolve(listening));
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  const call = async (path: string, body?: unknown) => {
    const response = await fetch(`${base}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const set = response.headers.getSetCookie?.() ?? [];
    if (set.length > 0) cookie = set.map((entry) => entry.split(";")[0]).join("; ");
    return response;
  };
  const names = (profile: CharacterProfile) => profile.skills.map((setup) => setup.mainSkill);

  it("POST /import/build devuelve el personaje con Essence Drain delante, no la de la varita", async () => {
    const response = await call("/import/build", { content: pobCode, patch: "0.5.5", intent: "character" });
    expect(response.status).toBe(200);
    const { profile } = (await response.json()) as { profile: CharacterProfile };
    expect(names(profile)).toEqual(["Essence Drain", "Contagion", "Chaos Bolt", "Despair"]);
    expect(profile.pobImport?.damageSkillsFirst).toBe(true);
  });

  // 3-12-2026: la huella del equipo se tomaba con las bases en inglés y luego
  // se traducían: todo personaje importado en español parecía «cambiado en la
  // web» y PoB2 recibía sus objetos rehechos en vez de los del código.
  it("recién importado en español, el equipo no cuenta como cambiado en la web", async () => {
    const response = await call("/import/build", { content: pobCode, patch: "0.5.5", intent: "character", lang: "es" });
    const { profile } = (await response.json()) as { profile: CharacterProfile };
    expect(profile.items[0].baseType).not.toBe("Withered Wand");
    expect(profile.pobImport?.itemsDigest).toBe(pobContentDigests(profile).items);
  });

  it("un personaje guardado con el orden viejo se ordena solo al abrirlo, y queda guardado así", async () => {
    const imported = (await (await call("/import/build", { content: pobCode, patch: "0.5.5", intent: "character" })).json()) as {
      profile: CharacterProfile;
    };
    // Como estaba guardado antes del cambio: en el orden del código y sin la marca.
    const { damageSkillsFirst: _marker, ...oldImport } = imported.profile.pobImport!;
    void _marker;
    const byName = (name: string) => imported.profile.skills.find((setup) => setup.mainSkill === name)!;
    const old: CharacterProfile = {
      ...imported.profile,
      pobImport: oldImport,
      skills: ["Chaos Bolt", "Despair", "Essence Drain", "Contagion"].map(byName),
    };
    expect((await call("/character", { profile: old })).status).toBe(200);

    for (let visit = 0; visit < 2; visit += 1) {
      const response = await call(`/character/${old.id}`);
      expect(response.status).toBe(200);
      const { profile } = (await response.json()) as { profile: CharacterProfile };
      expect(names(profile)).toEqual(["Essence Drain", "Contagion", "Chaos Bolt", "Despair"]);
      expect(profile.pobImport?.damageSkillsFirst).toBe(true);
    }
  });
});
