import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { CharacterProfileSchema, type CharacterProfile } from "../../shared/domain.js";
import {
  buildProfile,
  elementalResistFloor,
  lineValue,
  worstElementalResistGap,
  type TreeAdviceContext,
  type TreeSkill,
} from "../../shared/passiveTreeAdvice.js";
import { treeRequestFromProfile } from "../../shared/passiveTreeRequest.js";
import { configurePobXmlForSimulation, detectAutoPobConditions, RANGED_COMBAT_DISTANCE_UNITS } from "../../shared/pobAutoConfig.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { advisePassiveTree, loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";

const tree = loadPassiveTree();
const gems = loadGemData();
const locale = loadEnglishGemLocale();
const knowledge = { tree, gems, locale };

/** Árbol real de la Exploradora de veneno de nivel 41 (con Toxinas incapacitantes 43677 asignado, a 1 punto de Lodo tóxico 261). */
const PATHFINDER_41_NODES = [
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
];

function poisonExplorer41(overrides: Partial<z.input<typeof CharacterProfileSchema>> = {}): CharacterProfile {
  return CharacterProfileSchema.parse({
    id: "exploradora-veneno-41",
    name: "Exploradora",
    characterClass: "Ranger",
    ascendancy: "Pathfinder",
    level: 41,
    levelSource: "observed",
    league: "Conquerors of Wraeclast",
    patch: "1.0",
    importedAt: "2026-12-15T00:00:00.000Z",
    life: 664,
    energyShield: 118,
    evasion: 920,
    armour: 32,
    resistances: { fire: -18, cold: 13, lightning: 9, chaos: 6 },
    items: [
      { id: "bow", name: "Arco recurvo", baseType: "Recurve Bow", itemClass: "Bows", slot: "weapon" },
      { id: "quiver", name: "Carcaj tóxico", baseType: "Toxic Quiver", itemClass: "Quivers", slot: "offhand" },
    ],
    skills: [
      {
        id: "pb",
        label: "",
        mainSkill: "Flecha de estallido venenoso",
        level: 8,
        supports: [{ name: "Veneno intensificado" }, { name: "Ataques rápidos I" }],
      },
      {
        id: "gas",
        label: "",
        mainSkill: "Flecha de gas",
        level: 8,
        supports: [{ name: "Veneno mortífero I" }, { name: "Duración prolongada I" }, { name: "Afinidad con el fuego" }],
      },
      {
        id: "vine",
        label: "",
        mainSkill: "Flecha de enredaderas",
        level: 7,
        supports: [{ name: "Área amplificada I" }],
      },
      // Gemas sueltas o de otro arquetipo olvidadas en el equipo:
      {
        id: "det",
        label: "",
        mainSkill: "Flecha detonadora",
        level: 9,
        supports: [{ name: "Llama abrasadora I" }, { name: "Ignición I" }],
      },
      {
        id: "la",
        label: "",
        mainSkill: "Flecha de rayo",
        level: 4,
        supports: [],
      },
      {
        id: "cont",
        label: "",
        mainSkill: "Contagio",
        level: 1,
        supports: [{ name: "Lanzamiento rápido I" }, { name: "Aflicción veloz I" }],
      },
      {
        id: "hop",
        label: "",
        mainSkill: "Heraldo de plaga",
        level: 8,
        supports: [],
      },
    ],
    passives: {
      allocated: PATHFINDER_41_NODES.map((ref) => ({ ref, isOfficialId: true })),
    },
    ...overrides,
  });
}

function treeSkill(slug: string, main = false): TreeSkill {
  const gem = gems.skills.find((entry) => entry.slug === slug);
  if (!gem) throw new Error(`Falta gema ${slug}`);
  return { name: gem.name, tags: gem.tags, description: [gem.description, ...gem.effects].join(" "), main, slug };
}

describe("ranking de pasivas: Exploradora de veneno nivel 41 (3 correcciones)", () => {
  it("configuración automática de PoB2: fija 5 m con arco y activa ralentización, lisiado y veneno sin pisar ajustes propios", () => {
    const profile = poisonExplorer41({
      passives: {
        allocated: [{ ref: "43677", isOfficialId: true, additionalText: "Toxinas incapacitantes" }],
      },
    });
    const auto = detectAutoPobConditions(profile);
    expect(auto.enemyDistance).toBe(RANGED_COMBAT_DISTANCE_UNITS);
    expect(auto.enemyHindered).toBe(true);
    expect(auto.enemyMaimed).toBe(true);
    expect(auto.enemyPoisoned).toBe(true);

    const baseXml = '<PathOfBuilding2><Build level="41"/><Config activeConfigSet="1"><ConfigSet id="1"/></Config></PathOfBuilding2>';
    const configured = configurePobXmlForSimulation(baseXml, profile);
    expect(configured).toContain('<Input name="enemyDistance" number="50"/>');
    expect(configured).toContain('<Input name="conditionEnemyMaimed" boolean="true"/>');
    expect(configured).toContain('<Input name="conditionEnemyHindered" boolean="true"/>');
    expect(configured).toContain('<Input name="conditionEnemyPoisoned" boolean="true"/>');

    // Si el jugador ya fijó su distancia en PoB2, se respeta.
    const manualXml =
      '<PathOfBuilding2><Build level="41"/><Config activeConfigSet="1"><ConfigSet id="1"><Input name="enemyDistance" number="15"/></ConfigSet></Config></PathOfBuilding2>';
    const preserved = configurePobXmlForSimulation(manualXml, profile);
    expect(preserved).toContain('<Input name="enemyDistance" number="15"/>');
    expect(preserved).not.toContain('number="50"');

    // Con maza cuerpo a cuerpo no fuerza distancia de 5 m.
    const melee = poisonExplorer41({
      items: [{ id: "mace", name: "Maza", baseType: "Marching Mace", itemClass: "Maces", slot: "weapon" }],
    });
    expect(detectAutoPobConditions(melee).enemyDistance).toBeNull();
  });

  it("descarta líneas a <2 m («La bolsa o la vida») cuando el personaje lleva arma a distancia", () => {
    const baseCtx: TreeAdviceContext = {
      skills: [treeSkill("Poisonburst_Arrow", true)],
      weapons: ["bow"],
      defence: "life",
      usesArmour: false,
      usesEvasion: true,
      lang: "es",
    };
    expect(lineValue("40% increased Projectile Damage against Enemies within 2m", buildProfile(baseCtx)).offence).toBe(0);
    expect(
      lineValue(
        "40% increased Projectile Damage against Enemies within 2m",
        buildProfile({ ...baseCtx, weapons: ["spear"] }),
      ).offence,
    ).toBeGreaterThan(0);
  });

  it("filtra gemas sueltas o de otro arquetipo («Flecha detonadora», «Flecha de rayo», «Contagio» nv 1): sin «Catálisis» ni «La bolsa o la vida», y «Lodo tóxico» sale #1 a 1 punto", () => {
    const profile = poisonExplorer41();
    const adviceEs = advisePassiveTree(knowledge, treeRequestFromProfile(profile, "es"));

    expect(adviceEs.skills).toEqual(["Flecha de estallido venenoso", "Flecha de gas", "Flecha de enredaderas"]);
    const offenceKeys = adviceEs.offence.map((step) => step.key);
    expect(offenceKeys).not.toContain("5802"); // La bolsa o la vida
    expect(offenceKeys).not.toContain("31433"); // Catálisis
    expect(adviceEs.offence[0]?.key).toBe("261"); // Lodo tóxico
    expect(adviceEs.offence[0]?.name).toBe("Lodo tóxico");
    expect(adviceEs.offence[0]?.points).toBe(1);
    expect(adviceEs.offence[0]?.reasons.join(" ")).toMatch(/ralentizados/);

    // También cuenta la ralentización/lisiado cuando viene solo de una pasiva ya cogida (Toxinas incapacitantes 43677), sin Flecha de enredaderas.
    const withoutVines = poisonExplorer41({
      skills: profile.skills.filter((setup) => setup.id !== "vine" && setup.id !== "hop"),
    });
    const adviceFromPassiveSlow = advisePassiveTree(knowledge, treeRequestFromProfile(withoutVines, "es"));
    expect(adviceFromPassiveSlow.offence[0]?.key).toBe("261");
    expect(adviceFromPassiveSlow.offence[0]?.reasons.join(" ")).toContain("Toxinas incapacitantes");
  });

  it("«Si mueres mucho» detecta la peor resistencia elemental baja y prioriza tapar Fuego (-18 %) con «Primera lección del protector» frente a «Primer principio del hueco»", () => {
    expect(elementalResistFloor(41)).toBe(30);
    expect(elementalResistFloor(55)).toBe(50);
    expect(elementalResistFloor(72)).toBe(75);
    // Resistencias desconocidas (null) nunca se confunden con 0 %.
    expect(worstElementalResistGap({ fire: null, cold: null, lightning: null }, 41)).toBeNull();
    expect(worstElementalResistGap({ fire: -18, cold: 13, lightning: 9 }, 41)).toMatchObject({
      worst: "fire",
      value: -18,
      floor: 30,
      negative: true,
    });

    const profile = poisonExplorer41();
    const adviceEs = advisePassiveTree(knowledge, treeRequestFromProfile(profile, "es"));
    expect(adviceEs.defence?.key).toBe("59657"); // Primera lección del protector (+5 % fuego)
    expect(adviceEs.defence?.name).toBe("Primera lección del protector");
    expect(adviceEs.defence?.key).not.toBe("49356"); // Primer principio del hueco (+hielo/+rayo)
    expect(adviceEs.defence?.reasons.join(" ")).toContain("resistencia al fuego (-18 %)");

    const adviceEn = advisePassiveTree(knowledge, treeRequestFromProfile(profile, "en"));
    expect(adviceEn.defence?.key).toBe("59657");
    expect(adviceEn.defence?.name).toBe("First Teachings of the Keeper");
    expect(adviceEn.defence?.reasons.join(" ")).toContain("fire resistance (-18%)");
  });
});
