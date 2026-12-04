import { describe, expect, it } from "vitest";
import { CharacterProfileSchema, ItemSchema, RecommendationMemorySchema, type Item } from "../../shared/domain.js";
import { foldedMentorAnswer, MENTOR_DETAIL_MARK, splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { pathTo, reachFrom } from "../../shared/passiveTree.js";
import { readPobXml } from "../../server/adapters/pobXml.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { classStartKey, loadPassiveTree, treeGraphFor } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { answerGearSearchQuestion, isGearSearchQuestion, slotPlanForTests } from "../../server/mentor/gearAdvice.js";
import { loadItemModPool, poolClassByBase, poolMod } from "../../server/mentor/itemModPool.js";
import { answerManaQuestion, isManaQuestion } from "../../server/mentor/manaQuestion.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";

/**
 * Las preguntas reales de Luis con su arquera de veneno (4-12-2026):
 * Rastreadora de nivel 75, ya en mapas. El Mentor falló en cinco cosas:
 * «¿qué me compro?» no se entendía, mandaba cambiar unos guantes únicos que dan
 * a su veneno, de arcos no tenía lista de líneas, a «me quedo sin maná» soltaba
 * el texto de frascos para novatos y citaba poe2db como fuente.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const tree = loadPassiveTree();
const pool = loadItemModPool();
const ask = (question: string) => normalizeQuestion(question);

interface PieceSetup {
  name: string;
  base: string;
  slot: Item["slot"];
  rarity?: Item["rarity"];
  level?: number;
  lines: string[];
  implicit?: string[];
}

function piece({ name, base, slot, rarity = "rare", level = 70, lines, implicit = [] }: PieceSetup): Item {
  return ItemSchema.parse({
    id: name,
    name,
    baseType: base,
    slot,
    rarity,
    itemLevel: level,
    modifiers: [
      ...implicit.map((text, index) => ({ id: `${name}-i${index}`, text, kind: "implicit", values: [], verified: true })),
      ...lines.map((text, index) => ({ id: `${name}-m${index}`, text, kind: "explicit", values: [], verified: true })),
    ],
    sources: [],
  });
}

const LAVIANGA = piece({
  name: "Lavianga's Spirits",
  base: "Gargantuan Mana Flask",
  slot: "flask",
  rarity: "unique",
  lines: ["This Flask cannot be Used but applies its Effect constantly", "77% reduced Amount Recovered"],
});

/** Las piezas de la arquera, tal como las trae su código de PoB2 (en inglés). */
const ARCHER_GEAR: Item[] = [
  piece({ name: "Rune Volley", base: "Ironwood Shortbow", slot: "weapon", level: 67, lines: ["109% increased Physical Damage", "+88 to Accuracy Rating", "14% increased Attack Speed", "Gain 41 Life per enemy killed", "Adds 19 to 32 Physical Damage"] }),
  piece({ name: "Hate Impaler", base: "Broadhead Quiver", slot: "offhand", level: 53, implicit: ["Adds 1 to 3 Physical Damage to Attacks"], lines: ["Adds 6 to 11 Physical Damage to Attacks", "28% increased Critical Hit Chance for Attacks", "+23 to Dexterity", "Gain 18 Mana per enemy killed", "41% increased Damage with Bow Skills"] }),
  piece({ name: "Snakebite", base: "Spined Bracers", slot: "gloves", rarity: "unique", level: 75, lines: ["47% increased Evasion Rating", "+8% to Chaos Resistance", "7.2 Life Regeneration per second", "22% chance to Poison on Hit", "Targets can be affected by +1 of your Poisons at the same time"] }),
  piece({ name: "Hypnotic Choker", base: "Jade Amulet", slot: "amulet", level: 9, implicit: ["+14 to Dexterity"], lines: ["+27 to maximum Life", "+24 to maximum Mana", "+3 to all Attributes"] }),
  piece({ name: "Damnation Whorl", base: "Iron Ring", slot: "ring1", lines: ["+83 to maximum Life", "+8% to all Elemental Resistances", "+13% to Lightning Resistance"] }),
  piece({ name: "Oblivion Hold", base: "Topaz Ring", slot: "ring2", implicit: ["+25% to Lightning Resistance"], lines: ["+97 to maximum Life", "+20% to Fire Resistance", "+36% to Cold Resistance", "+20% to Lightning Resistance"] }),
  piece({ name: "Pain Visor", base: "Desert Cap", slot: "helmet", lines: ["+112 to maximum Life", "+35% to Fire Resistance", "+37% to Cold Resistance", "+26% to Lightning Resistance", "+32 to maximum Mana"] }),
  piece({ name: "Demon Dash", base: "Treerunner Shoes", slot: "boots", lines: ["25% increased Movement Speed", "+114 to maximum Life", "+34% to Cold Resistance", "+32% to Lightning Resistance"] }),
  piece({ name: "Ghoul Pelt", base: "Ascetic Garb", slot: "body", lines: ["+44 to Spirit", "+14 to Dexterity", "+26% to Fire Resistance"] }),
  piece({ name: "Chimeric Clasp", base: "Fine Belt", slot: "belt", lines: ["+124 to maximum Life", "39% increased Flask Mana Recovery rate", "+36 to Strength"] }),
  LAVIANGA,
];

const ARCHER_SKILLS = [
  { name: "Poisonburst Arrow", supports: ["Escalating Poison", "Deadly Poison II", "Rapid Attacks II"] },
  { name: "Toxic Growth", supports: ["Escalating Poison", "Concentrated Area", "Deadly Poison II"] },
  { name: "Gas Arrow", supports: ["Multishot II", "Deadly Poison II"] },
  { name: "Herald of Plague", supports: [] },
];

function archer(extra: Record<string, unknown> = {}) {
  return CharacterProfileSchema.parse({
    id: "arquera",
    name: "Arquera de prueba",
    characterClass: "Ranger",
    ascendancy: "Pathfinder",
    level: 75,
    levelSource: "observed",
    league: "Standard",
    patch: "0.5.5",
    importedAt: "2026-12-04T00:00:00.000Z",
    resistances: { fire: 67, cold: 75, lightning: 75, chaos: 8 },
    life: 1689,
    mana: { max: 628, regen: 31.4, skill: "Toxic Growth", cost: 65, perSecond: 163.6 },
    items: ARCHER_GEAR,
    skills: ARCHER_SKILLS.map((setup, index) => ({
      id: `s${index}`,
      label: setup.name,
      mainSkill: setup.name,
      supports: setup.supports.map((name) => ({ name, gemId: null })),
      level: 15,
    })),
    ...extra,
  });
}

const gear = (question: string, profile = archer(), lang: "es" | "en" = "es") => answerGearSearchQuestion(gems, ask(question), profile, lang)!;
const mana = (question: string, profile: ReturnType<typeof archer> | null = archer(), lang: "es" | "en" = "es") =>
  answerManaQuestion(gems, tree, ask(question), profile, lang);
const mainLines = (answer: string) => splitMentorAnswer(answer).main.split("\n");

describe("lo esencial arriba y el detalle plegado", () => {
  it("un texto con detalle se parte por la línea que lo anuncia", () => {
    const text = foldedMentorAnswer("Uno.\n• Dos.", "Tres.\n\nCuatro.", "es");
    expect(text).toContain(MENTOR_DETAIL_MARK.es);
    expect(splitMentorAnswer(text)).toEqual({ main: "Uno.\n• Dos.", detail: "Tres.\n\nCuatro." });
    expect(splitMentorAnswer(foldedMentorAnswer("One.", "Two.", "en"))).toEqual({ main: "One.", detail: "Two." });
  });

  it("sin detalle no hay nada que plegar", () => {
    expect(foldedMentorAnswer("Uno.", "  ", "es")).toBe("Uno.");
    expect(splitMentorAnswer("Una respuesta\nde dos líneas.")).toEqual({ main: "Una respuesta\nde dos líneas.", detail: null });
  });
});

describe("la tabla de líneas que el juego da a cada tipo de pieza", () => {
  it("trae las líneas de un arco, de un carcaj y la regeneración de maná de un anillo", () => {
    expect(pool).not.toBeNull();
    for (const key of ["#% increased physical damage", "adds # to # physical damage", "#% increased attack speed", "+# to level of all projectile skills"]) {
      expect(poolMod(pool, "Bow", key), key).not.toBeNull();
    }
    expect(poolMod(pool, "Quiver", "#% increased damage with bow skills")).not.toBeNull();
    expect(poolMod(pool, "Ring", "#% increased mana regeneration rate")?.es).toMatch(/regeneración de maná/);
    // Un arco no trae resistencias ni velocidad de lanzamiento.
    expect(poolMod(pool, "Bow", "+#% to fire resistance")).toBeNull();
    expect(poolMod(pool, "Bow", "#% increased cast speed")).toBeNull();
  });

  it("sabe de qué clase es un arma por su base, en inglés y en español", () => {
    expect(poolClassByBase(pool, { baseType: "Ironwood Shortbow", name: "Rune Volley" })).toBe("Bow");
    expect(poolClassByBase(pool, { baseType: "Arco de palofierro", name: "Rune Volley" })).toBe("Bow");
    expect(poolClassByBase(pool, { baseType: "Broadhead Quiver", name: "Hate Impaler" })).toBe("Quiver");
  });

  it("todo lo que el Mentor pide a un hueco existe en esa tabla", () => {
    const slots: Array<Item["slot"]> = ["ring1", "amulet", "belt", "helmet", "body", "gloves", "boots", "weapon", "offhand"];
    for (const slot of slots) {
      const plan = slotPlanForTests(gems, archer(), slot, true);
      expect(plan, slot).not.toBeNull();
      for (const key of [...plan!.first, ...plan!.extras]) {
        expect(poolMod(pool, plan!.pool, key), `${slot}: ${key}`).not.toBeNull();
      }
    }
  });

  it("en las piezas de siempre, la tabla no quita nada de lo que ya se pedía", () => {
    for (const slot of ["ring1", "amulet", "belt", "helmet", "body", "gloves", "boots"] as const) {
      expect(slotPlanForTests(gems, archer(), slot, true), slot).toEqual(slotPlanForTests(gems, archer(), slot, false));
    }
  });
});

describe("«¿qué me compro?» con la arquera", () => {
  it("se entiende como pregunta de equipo, en los dos idiomas", () => {
    for (const question of ["¿Qué me compro?", "¿Qué compro primero?", "What should I buy?"]) {
      expect(isGearSearchQuestion(ask(question)), question).toBe(true);
    }
  });

  it("dice por qué pieza empezar, con sus números, y que no cambie los guantes", () => {
    const answer = gear("¿Qué me compro?");
    expect(answer).toMatch(/^Empieza por el amuleto\. «Hypnotic Choker»/);
    expect(answer).toContain("Es de nivel de objeto 9 y tú vas por el 75");
    expect(answer).toContain("te faltan 8 de fuego");
    expect(answer).toContain("No cambies «Snakebite» (guantes): le da a tu veneno.");
    expect(mainLines(answer).length).toBeLessThanOrEqual(4);
  });

  it("los guantes únicos que dan a su veneno no entran en «las que menos dan»", () => {
    const answer = gear("¿Qué cambio de mi equipo?");
    expect(answer).not.toMatch(/\d\. «Snakebite»/);
    const gloves = gear("¿Qué guantes busco?");
    expect(gloves).toMatch(/^No es la pieza por la que empezar\. «Snakebite» es única y le da a tu veneno «22% chance to Poison on Hit»/);
  });

  it("con las piezas en español (como quedan en la web) contesta lo mismo", () => {
    const spanish = archer({
      items: ARCHER_GEAR.map((item) =>
        item.slot === "gloves"
          ? piece({ name: "Mordedura de víbora", base: "Brazales afilados", slot: "gloves", rarity: "unique", lines: ["Evasión aumentada un 47%", "22% de probabilidad de envenenar al impactar", "Los objetivos pueden estar afectados por +1 de tus venenos a la vez"] })
          : item,
      ),
    });
    expect(gear("¿Qué me compro?", spanish)).toContain("No cambies «Mordedura de víbora» (guantes): le da a tu veneno.");
  });
});

describe("«¿qué arco busco?»", () => {
  it("da la lista de líneas, con lo que lleva y lo más que da el juego", () => {
    const answer = gear("¿Qué arco busco?");
    expect(answer).toMatch(/^Llevas «Rune Volley»: «109% increased Physical Damage»/);
    expect(answer).toContain("Pide: daño físico aumentado y daño físico agregado.");
    expect(answer).toContain("magnitud del veneno");
    expect(answer).toContain("(170—179)%. Llevas «109% increased Physical Damage».");
    expect(answer).toContain("«Item Category»: Bow");
    expect(answer).toContain("«#% increased Physical Damage» y «Adds # to # Physical Damage»");
    expect(answer).toContain("«Physical DPS»");
    expect(mainLines(answer).length).toBeLessThanOrEqual(4);
  });

  it("el carcaj también tiene su lista", () => {
    const answer = gear("¿Qué carcaj busco?");
    expect(answer).toContain("daño con habilidades de arco");
    expect(answer).toContain("«Item Category»: Quiver");
  });

  it("en inglés sale en inglés", () => {
    const answer = gear("Which bow should I look for?", archer(), "en");
    expect(answer).toContain("“Item Category”: Bow");
    expect(answer).toContain(MENTOR_DETAIL_MARK.en);
    expect(answer).not.toMatch(/\bLlevas\b|\bPide\b/);
  });

  it("ninguna respuesta de equipo cita ya poe2db", () => {
    for (const question of ["¿Qué me compro?", "¿Qué arco busco?", "¿Qué anillos busco?", "¿Qué guantes busco?", "¿Qué amuleto busco?", "¿Qué cambio de mi equipo?"]) {
      expect(gear(question), question).not.toMatch(/poe2db/i);
    }
    expect(answerGearSearchQuestion(gems, ask("¿Qué anillos busco?"), null, "es")).not.toMatch(/poe2db/i);
  });
});

describe("«me quedo sin maná»", () => {
  it("reconoce la queja y deja en paz las preguntas de frascos", () => {
    for (const question of ["Me quedo sin maná", "Me quedo sin mana en los jefes", "No tengo maná", "Se me acaba el maná enseguida", "¿Cómo recupero maná?", "¿Cómo consigo más maná?", "I keep running out of mana"]) {
      expect(isManaQuestion(ask(question)), question).toBe(true);
    }
    for (const question of ["Me quedo sin frascos de maná", "¿Cómo funcionan los frascos?", "¿Cuánto maná cuesta Flecha de gas?", "¿Qué es el espíritu?"]) {
      expect(isManaQuestion(ask(question)), question).toBe(false);
    }
  });

  it("hace la cuenta con los números del código de PoB2", () => {
    const answer = mana("Me quedo sin maná")!;
    expect(answer).toMatch(/^Usada sin parar, «Crecimiento tóxico» gasta 164 de maná por segundo y tú regeneras 31: tus 628 de maná duran unos 5 segundos\./);
    expect(answer).toContain("cuesta 65 de maná cada vez");
    expect(mainLines(answer).length).toBeLessThanOrEqual(4);
  });

  it("ve que su frasco de maná no se pulsa y le manda poner uno normal", () => {
    const answer = mana("Me quedo sin maná")!;
    expect(answer).toContain("«Lavianga's Spirits», no se pulsa");
    expect(answer).toContain("«77% reduced Amount Recovered»");
    expect(answer).toContain("frasco de maná normal");
    expect(answer).toContain("«Item Category»: Mana Flask");
  });

  it("también con el frasco en español, como queda en la web", () => {
    const spanishFlask = piece({
      name: "Espíritus de Lavianga",
      base: "Frasco de maná gigantesco",
      slot: "flask",
      rarity: "unique",
      lines: ["Este frasco no se puede usar, pero aplica su efecto constantemente", "Cantidad recuperada reducida un 77%"],
    });
    const answer = mana("Me quedo sin maná", archer({ items: [...ARCHER_GEAR.filter((item) => item.slot !== "flask"), spanishFlask] }))!;
    expect(answer).toContain("«Espíritus de Lavianga», no se pulsa");
    expect(answer).toContain("«Cantidad recuperada reducida un 77%»");
  });

  it("un frasco de maná normal no se toca, y sin ninguno lo dice", () => {
    const normal = piece({ name: "Gargantuan Mana Flask", base: "Gargantuan Mana Flask", slot: "flask", rarity: "magic", lines: ["25% increased Recovery rate"] });
    const life = piece({ name: "Gargantuan Life Flask", base: "Gargantuan Life Flask", slot: "flask", rarity: "magic", lines: [] });
    const others = ARCHER_GEAR.filter((item) => item.slot !== "flask");
    expect(mana("Me quedo sin maná", archer({ items: [...others, normal] }))).not.toMatch(/frasco de maná normal|No llevas frasco/);
    expect(mana("Me quedo sin maná", archer({ items: [...others, life] }))).toContain("No llevas frasco de maná.");
    // Sin frascos en el personaje no se sabe: no se dice nada.
    expect(mana("Me quedo sin maná", archer({ items: others }))).not.toMatch(/frasco de maná normal|No llevas frasco/);
    expect(mana("Me quedo sin maná", archer({ items: others }))).toContain("Un frasco de maná: púlsalo en plena pelea.");
  });

  it("pide regeneración de maná en un anillo o el amuleto, con lo que da el juego", () => {
    const answer = mana("Me quedo sin maná")!;
    expect(answer).toContain("«velocidad de regeneración de maná»: el juego da hasta un 60—69 % en una pieza rara");
    expect(answer).toContain("«#% increased Mana Regeneration Rate»");
    expect(answer).toContain("«Gain 18 Mana per enemy killed» en «Hate Impaler»");
  });

  it("nombra los notables de maná que tiene cerca en el árbol, con sus puntos", () => {
    // El camino más corto desde el inicio de la clase hasta «Fortaleza mental», menos los dos últimos nodos.
    const graph = treeGraphFor(tree, "Ranger");
    const start = classStartKey(tree, "Ranger")!;
    const target = Object.entries(graph.data.nodes).find(([, node]) => node.nameEs === "Fortaleza mental")![0];
    const path = pathTo(reachFrom(graph, new Set([start]), start), target);
    expect(path.length).toBeGreaterThan(2);
    const allocated = [start, ...path.slice(0, -2)].map((ref) => ({ ref }));
    const answer = mana("Me quedo sin maná", archer({ passives: { allocated } }))!;
    expect(answer).toContain("«Fortaleza mental» (a 2 puntos)");
    expect(answer).toContain("Velocidad de regeneración de maná aumentada un 18%");
    expect(answer).toContain("Tienes el maná bajo si tienes el 35% de tu maná máximo o menos.");
  });

  it("no inventa: sin números lo dice, y del coste por nivel de gema dice que no lo tiene", () => {
    const answer = mana("Me quedo sin maná", archer({ mana: undefined }))!;
    expect(answer).toMatch(/^No tengo tus números de maná/);
    expect(answer).not.toMatch(/por segundo y tú regeneras/);
    expect(answer).toContain("Cuánto por nivel no lo tengo");
    expect(answer).not.toMatch(/poe2db/i);
  });

  it("si su habilidad gasta menos de lo que regenera, no le dice que se queda sin maná con ella", () => {
    const answer = mana("Me quedo sin maná", archer({ mana: { max: 628, regen: 80, skill: "Toxic Growth", cost: 20, perSecond: 50 } }))!;
    expect(answer).toContain("ella sola no debería dejarte sin maná");
    expect(answer).not.toContain("duran unos");
  });

  it("sin personaje da los tres sitios donde se arregla", () => {
    const answer = mana("Me quedo sin maná", null)!;
    expect(answer).toMatch(/^Te quedas sin maná cuando tus habilidades gastan más de lo que recuperas/);
    expect(mainLines(answer).length).toBeLessThanOrEqual(4);
    expect(mana("I keep running out of mana", null, "en")).toMatch(/^You run out of mana/);
  });

  it("el Mentor completo, sin IA, contesta con esa regla y no roba la de frascos", async () => {
    const memory = RecommendationMemorySchema.parse({ revision: "journal-memory-v1:0000000000000000", primaryEntry: null, recentCompleted: [] });
    const query = (question: string) => ({ question, profile: archer(), budget: null, goal: { kind: "balanced" as const }, league: "Standard", patch: "0.5.5", memory });
    const deps = { gems, tree: { tree, gems: gems.data, locale: gems.locale } };
    const answer = await answerMentorQuery(query("Me quedo sin maná"), deps);
    expect(answer.responseMode).toBe("rules");
    expect(answer.unsupported).toBeNull();
    expect(answer.answer).toContain("«Lavianga's Spirits», no se pulsa");
    const bought = await answerMentorQuery(query("¿Qué me compro?"), deps);
    expect(bought.unsupported).toBeNull();
    expect(bought.answer).toMatch(/^Empieza por el amuleto/);
  });
});

describe("el maná del código de PoB2", () => {
  const xml = (stats: string, group = "2") =>
    `<PathOfBuilding2><Build level="75" className="Ranger" ascendClassName="Pathfinder" mainSocketGroup="${group}">${stats}</Build>` +
    `<Skills activeSkillSet="1"><SkillSet id="1">` +
    `<Skill enabled="true"><Gem nameSpec="Sniper's Mark" skillId="SnipersMarkPlayer" level="15" enabled="true"/></Skill>` +
    `<Skill enabled="true"><Gem nameSpec="Toxic Growth" skillId="ToxicGrowthPlayer" level="15" enabled="true"/><Gem nameSpec="Deadly Poison II" skillId="SupportDeadlyPoisonPlayerTwo" level="1" enabled="true"/></Skill>` +
    `</SkillSet></Skills></PathOfBuilding2>`;

  it("guarda el maná, lo que regenera y lo que gasta la habilidad marcada", () => {
    const read = readPobXml(
      xml('<PlayerStat stat="Life" value="1689"/><PlayerStat stat="Mana" value="628"/><PlayerStat stat="ManaRegenRecovery" value="31.4"/><PlayerStat stat="ManaCost" value="65"/><PlayerStat stat="ManaPerSecondCost" value="163.592"/>'),
    );
    expect(read.ok).toBe(true);
    expect(read.partial?.mana).toEqual({ max: 628, regen: 31.4, skill: "Toxic Growth", cost: 65, perSecond: 163.6 });
  });

  it("sin coste no nombra habilidad, y sin maná no guarda nada", () => {
    const noCost = readPobXml(xml('<PlayerStat stat="Mana" value="728"/><PlayerStat stat="ManaRegenRecovery" value="39"/>'));
    expect(noCost.partial?.mana).toEqual({ max: 728, regen: 39, skill: null, cost: null, perSecond: null });
    expect(readPobXml(xml('<PlayerStat stat="Life" value="900"/>')).partial?.mana).toBeUndefined();
  });
});
