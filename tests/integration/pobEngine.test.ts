/**
 * El motor de Path of Building 2 (Lua 5.2 en WebAssembly) arranca en Node con
 * el paquete de `npm run data:pob` y calcula una build escrita por la web.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { CharacterProfileSchema } from "../../shared/domain.js";
import { configurePobXmlForSimulation } from "../../shared/pobAutoConfig.js";
import { pobXmlForProfile, type PobBuildData, type PobGemInfo } from "../../shared/pobBuild.js";
import { PobEngine, type GlueFactory } from "../../src/pob/pobEngine.js";
import type { PobBundle } from "../../src/pob/pobTypes.js";

const require = createRequire(import.meta.url);
const gluePath = require.resolve("lua-wasm-bindings/dist/glue/glue-lua-5.2.4.js");

const gemsFile = JSON.parse(readFileSync("server/data/pob/gems.json", "utf8")) as {
  levelTables: number[][];
  gems: Array<Omit<PobGemInfo, "levels"> & { levels: number[] | number }>;
  spanish: Record<string, string>;
};
const data: PobBuildData = {
  treeVersion: (JSON.parse(readFileSync("server/data/pob/meta.json", "utf8")) as { treeVersion: string }).treeVersion,
  classes: JSON.parse(readFileSync("server/data/pob/classes.json", "utf8")),
  gems: gemsFile.gems.map((gem) => ({ ...gem, levels: Array.isArray(gem.levels) ? gem.levels : gemsFile.levelTables[gem.levels] })),
  spanishGems: gemsFile.spanish,
  itemTranslations: JSON.parse(readFileSync("server/data/pob/item-translations.json", "utf8")),
};

const witch = CharacterProfileSchema.parse({
  id: "bruja",
  name: "Bruja",
  characterClass: "Bruja",
  ascendancy: null,
  level: 30,
  levelSource: "observed",
  league: "Estándar",
  patch: "0.5.5",
  importedAt: "2026-11-22T00:00:00.000Z",
  skills: [
    { id: "1", label: "", mainSkill: "Drenar esencia", supports: [{ name: "Aflicción veloz I" }] },
    { id: "2", label: "", mainSkill: "Contagio", supports: [] },
  ],
  items: [
    {
      id: "varita",
      name: "Canción fatal",
      baseType: "Varita marchita",
      slot: "weapon",
      rarity: "rare",
      modifiers: [
        { id: "a", text: "Daño de hechizos aumentado un 40%", kind: "explicit" },
        { id: "b", text: "+30 a la vida máxima", kind: "explicit" },
      ],
    },
  ],
});

let engine: PobEngine;

beforeAll(async () => {
  const bundle = JSON.parse(gunzipSync(readFileSync("server/data/pob/engine.json.gz")).toString("utf8")) as PobBundle;
  engine = await PobEngine.start({
    glue: require(gluePath) as GlueFactory,
    wasm: { binary: readFileSync(gluePath.replace(/\.js$/, ".wasm")) },
    bundle,
    boot: readFileSync("src/pob/engine/boot.lua", "utf8"),
    commands: readFileSync("src/pob/engine/commands.lua", "utf8"),
  });
}, 120_000);

describe("Path of Building 2 en WebAssembly", () => {
  it("calcula daño, vida y resistencias de una build de la web", () => {
    const built = pobXmlForProfile(witch, data, { mainSkill: "Drenar esencia" });
    const analysis = engine.analyse({ xml: built.xml });
    expect(analysis.skill.name).toBe("Essence Drain");
    expect(analysis.main.dps).toBeGreaterThan(0);
    expect(analysis.main.life).toBeGreaterThan(0);
    expect(analysis.main.resists.fire.max).toBe(75);
    // Penalización del acto por nivel: a nivel 30 (acto 3, −20) se pierde 40 menos que en el final del juego (−60).
    const endgame = engine.analyse({ xml: pobXmlForProfile({ ...witch, level: 80 }, data).xml }).main;
    expect(analysis.main.resists.fire.value - endgame.resists.fire.value).toBe(40);
  });

  it("el daño es el de la habilidad elegida, aunque el código marque otra para «Full DPS»", () => {
    // Como llega un código de guía: Drenar esencia marcada con «Include in Full DPS», Contagio no.
    const flagged = (mainSkill: string) => {
      const xml = pobXmlForProfile(witch, data, { mainSkill }).xml;
      const marked = xml.replace('includeInFullDPS="false"', 'includeInFullDPS="true"');
      expect(marked).not.toBe(xml);
      return engine.analyse({ xml: marked });
    };
    const drain = flagged("Drenar esencia");
    const contagion = flagged("Contagio");
    expect(drain.skill.name).toBe("Essence Drain");
    expect(contagion.skill.name).toBe("Contagion");
    expect(drain.main.dps).toBeGreaterThan(0);
    // Antes las dos daban el mismo número: el de la marcada.
    expect(contagion.main.dps).not.toBe(drain.main.dps);
    // Y es el mismo que sin marcar nada.
    const plain = engine.analyse({ xml: pobXmlForProfile(witch, data, { mainSkill: "Contagio" }).xml });
    expect(contagion.main.dps).toBe(plain.main.dps);
  });

  it("los objetos en español traducidos cuentan: la vida de la varita suma", () => {
    const withWand = engine.analyse({ xml: pobXmlForProfile(witch, data).xml }).main;
    const withoutWand = engine.analyse({ xml: pobXmlForProfile({ ...witch, items: [] }, data).xml }).main;
    expect(withWand.life).toBeGreaterThan(withoutWand.life);
  });

  it("lo que da un camino y los mejores notables cercanos", () => {
    const built = pobXmlForProfile(witch, data, { mainSkill: "Drenar esencia" });
    const analysis = engine.analyse({ xml: built.xml, candidates: [{ id: "camino", path: ["62797"] }], explore: { maxPoints: 5 } });
    expect(analysis.explore.length).toBeGreaterThan(0);
    for (const entry of analysis.explore) {
      expect(entry.points).toBeLessThanOrEqual(5);
      expect(entry.path).toContain(entry.id);
    }
  });

  it("Exploradora de veneno nv 41: suma impacto + veneno, descarta <2 m con arco y coloca Lodo tóxico #1 por punto", () => {
    const ranger = CharacterProfileSchema.parse({
      id: "exploradora-41",
      name: "Exploradora",
      characterClass: "Exploradora",
      ascendancy: "Rastreadora",
      level: 41,
      levelSource: "observed",
      league: "Conquerors of Wraeclast",
      patch: "1.0",
      importedAt: "2026-12-15T00:00:00.000Z",
      resistances: { fire: -18, cold: 13, lightning: 9, chaos: 6 },
      skills: [
        {
          id: "1",
          label: "",
          mainSkill: "Flecha de estallido venenoso",
          level: 8,
          supports: [{ name: "Veneno intensificado" }, { name: "Ataques rápidos I" }],
        },
        {
          id: "2",
          label: "",
          mainSkill: "Flecha de enredaderas",
          level: 7,
          supports: [{ name: "Área amplificada I" }],
        },
        {
          id: "3",
          label: "",
          mainSkill: "Flecha detonadora",
          level: 9,
          supports: [],
        },
      ],
      items: [
        {
          id: "arco",
          name: "Arco recurvo",
          baseType: "Arco recurvo",
          slot: "weapon",
          rarity: "rare",
          modifiers: [
            { id: "m1", text: "Añade de 12 a 22 de daño físico", kind: "explicit" },
            { id: "m2", text: "Velocidad de ataque aumentada un 10%", kind: "explicit" },
          ],
        },
      ],
      passives: {
        allocated: [
          "1583",
          "4083",
          "5048",
          "6951",
          "11825",
          "12253",
          "12498",
          "14508",
          "14658",
          "14882",
          "18548",
          "22049",
          "22795",
          "23608",
          "24401",
          "26565",
          "26598",
          "27500",
          "28050",
          "28992",
          "29074",
          "29517",
          "30341",
          "32183",
          "32701",
          "33463",
          "34015",
          "35234",
          "35644",
          "35660",
          "35901",
          "40024",
          "42781",
          "43677",
          "43877",
          "45193",
          "45304",
          "48116",
          "49503",
          "49996",
          "50459",
          "51522",
          "54984",
          "55429",
          "56493",
          "56651",
          "57141",
          "60505",
          "61119",
          "61356",
          "61741",
          "63431",
          "63759",
          "63888",
          "64325",
          "65009",
        ].map((ref) => ({ ref, isOfficialId: true })),
      },
    });

    const built = pobXmlForProfile(ranger, data, { mainSkill: "Flecha de estallido venenoso" });
    const xml = configurePobXmlForSimulation(built.xml, ranger);
    const analysis = engine.analyse({
      xml,
      candidates: [
        { id: "261", path: ["261"] }, // Lodo tóxico (1 pt)
        { id: "5802", path: ["13092", "49650", "5802"] }, // La bolsa o la vida (<2 m)
        { id: "31433", path: ["55521", "31433"] }, // Catálisis (elemental)
        { id: "59657", path: ["6949", "56029", "59657"] }, // Primera lección del protector (+5 % fuego)
        { id: "49356", path: ["52407", "36943", "59070", "49356"] }, // Primer principio del hueco (+hielo/+rayo)
      ],
      explore: { maxPoints: 6 },
    });

    // 1. Métrica combinada (impacto + veneno/DoT): ambos mayores que 0 y sumados en dps.
    expect(analysis.main.hitDps).toBeGreaterThan(0);
    expect(analysis.main.dotDps).toBeGreaterThan(0);
    expect(analysis.main.dps).toBeCloseTo(analysis.main.hitDps + analysis.main.dotDps, 2);

    const byId = new Map(analysis.candidates.map((entry) => [entry.id, entry]));
    const gainPct = (id: string) => ((byId.get(id)!.after.dps - analysis.main.dps) / analysis.main.dps) * 100;

    // 2. A 5 m con arco, «La bolsa o la vida» (<2 m) da 0 % y «Catálisis» (elemental) no entra en el top.
    expect(gainPct("5802")).toBeCloseTo(0, 3);
    expect(gainPct("31433")).toBeLessThan(2);

    // 3. Con ralentización activa, «Lodo tóxico» (1 punto) sube claramente el DPS combinado y encabeza el ranking por punto.
    expect(gainPct("261")).toBeGreaterThan(15);
    const topExplore = [...analysis.explore]
      .map((entry) => ({
        id: entry.id,
        perPoint: (((entry.after.dps - analysis.main.dps) / analysis.main.dps) * 100) / entry.points,
      }))
      .sort((a, b) => b.perPoint - a.perPoint);
    expect(topExplore[0]?.id).toBe("261");

    // 4. «Primera lección del protector» sube Fuego +5 puntos, mientras que «Primer principio del hueco» no toca Fuego.
    expect(byId.get("59657")!.after.resists.fire.value - analysis.main.resists.fire.value).toBe(5);
    expect(byId.get("49356")!.after.resists.fire.value - analysis.main.resists.fire.value).toBe(0);
  });
});

describe("medir una pieza (el overlay, Alt+A)", () => {
  const xml = pobXmlForProfile(witch, data, { mainSkill: "Drenar esencia" }).xml;

  it("abre la build con los mismos números que el análisis de la web", () => {
    const analysis = engine.analyse({ xml });
    const opened = engine.openGear(xml);
    expect(opened.skill.name).toBe("Essence Drain");
    expect(opened.main.dps).toBeCloseTo(analysis.main.dps, 5);
    expect(opened.main.ehp).toBeCloseTo(analysis.main.ehp, 5);
  });

  it("un anillo se mide en los dos huecos; la vida y la resistencia suben, y lo que lleva no cambia", () => {
    engine.openGear(xml);
    const ring = "Rarity: RARE\nPrueba\nRuby Ring\nImplicits: 0\n+50 to maximum Life\n+30% to Fire Resistance";
    const tried = engine.tryItem(ring);
    expect(tried.slots.map((slot) => slot.slot)).toEqual(["Ring 1", "Ring 2"]);
    for (const { worn, after } of tried.slots) {
      expect(worn).toBeUndefined();
      expect(after.life).toBeGreaterThanOrEqual(tried.main.life + 50);
      expect(after.resists.fire.value).toBe(tried.main.resists.fire.value + 30);
      expect(after.maxHit.physical).toBeGreaterThan(tried.main.maxHit.physical);
    }
    // Medir otra vez da lo mismo: la prueba anterior no se ha quedado puesta.
    expect(engine.tryItem(ring)).toEqual(tried);
  });

  it("un arma se compara con la que lleva", () => {
    engine.openGear(xml);
    const [slot] = engine.tryItem("Rarity: RARE\nPrueba\nWithered Wand\nImplicits: 0\n120% increased Spell Damage").slots;
    expect(slot!.slot).toBe("Weapon 1");
    expect(slot!.worn?.base).toBe("Withered Wand");
    expect(slot!.after.dps).toBeGreaterThan(engine.openGear(xml).main.dps);
  });

  it("con la segunda arma mejor que la primera, se mide con la segunda", () => {
    const swapped = xml
      .replace(/(<Slot\b[^>]*name="Weapon 1"[^>]*itemId=")(\d+)/, "$10")
      .replace(/(<Slot\b[^>]*itemId=")(\d+)("[^>]*name="Weapon 1")/, "$10$3");
    const wand = /<Slot\b[^>]*name="Weapon 1"[^>]*>/.exec(xml)![0];
    const second = swapped.replace("</ItemSet>", `${wand.replace('name="Weapon 1"', 'name="Weapon 1 Swap"')}</ItemSet>`);
    engine.openGear(second);
    const [slot] = engine.tryItem("Rarity: RARE\nPrueba\nWithered Wand\nImplicits: 0").slots;
    expect(slot!.slot).toBe("Weapon 1 Swap");
  });

  it("una base que PoB2 no conoce se dice, y sin build abierta da error", () => {
    engine.openGear(xml);
    expect(engine.tryItem("Rarity: RARE\nPrueba\nBase Inventada\nImplicits: 0")).toMatchObject({ unknown: true, slots: [] });
    engine.analyse({ xml });
    expect(() => engine.tryItem("Rarity: RARE\nPrueba\nRuby Ring\nImplicits: 0")).toThrow();
  });
});

// La última: tras una build rota el motor ya no carga bien otra, y quien lo usa lo arranca de nuevo.
describe("una build rota", () => {
  it("da un error, no un cuelgue", () => {
    expect(() => engine.analyse({ xml: "<PathOfBuilding2><Build" })).toThrow();
  });
});
