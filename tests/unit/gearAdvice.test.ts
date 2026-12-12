import { describe, expect, it } from "vitest";
import { CharacterProfileSchema, ItemSchema, RecommendationMemorySchema, type Item } from "../../shared/domain.js";
import { resistancesFromItems } from "../../shared/itemResistances.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { damageSkillsOf, playStyleOf, wastedGearLines } from "../../server/mentor/damageSkills.js";
import { answerDamageQuestion } from "../../server/mentor/gameQuestions.js";
import {
  answerGearSearchQuestion,
  answerMyResistances,
  isGearSearchQuestion,
  isMyResistanceQuestion,
  resistanceStatus,
} from "../../server/mentor/gearAdvice.js";
import { gearReading } from "../../server/mentor/gearQuestion.js";
import { answerImproveSkillQuestion, answerSupportGemQuestion } from "../../server/mentor/gemQuestion.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { topicLines } from "../../server/mentor/mentorWriter.js";

/**
 * Equipo, resistencias y daño con los datos del personaje (2-12-2026): salió
 * de una Liche de caos real, ya en mapas, a la que el Mentor contestaba con
 * los consejos de los actos o con «esto aún no lo sé».
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };

function piece(name: string, slot: Item["slot"], lines: string[], rawText?: string): Item {
  return ItemSchema.parse({
    id: name,
    name,
    baseType: name,
    slot,
    rarity: "rare",
    itemLevel: 60,
    modifiers: lines.map((text, index) => ({ id: `${name}-m${index}`, text, kind: "explicit", values: [], verified: true })),
    sources: [],
    ...(rawText ? { rawText } : {}),
  });
}

const CASTER_GEAR = [
  piece("Tempest Eye", "ring1", ["+13% to Fire Resistance", "+27% to Lightning Resistance", "Adds 5 to 10 Physical Damage to Attacks"]),
  piece("Empyrean Spiral", "ring2", ["+21% to Fire Resistance", "12% increased Rarity of Items found"]),
  piece("Horror Visage", "helmet", ["+18% to Cold Resistance", "+28 to Accuracy Rating"]),
  piece("Havoc Spur", "boots", ["+24% to Fire Resistance", "+14% to Cold Resistance", "+18% to Lightning Resistance", "+23 to maximum Life"]),
  piece("Woe Veil", "body", ["+60 to maximum Life", "+20% to Cold Resistance"], "Woe Veil\nRune: None\n+60 to maximum Life"),
  piece("Grim Cry", "weapon", ["+2 to Level of all Chaos Spell Skills"], "Grim Cry\nGrants Skill: Level 13 Chaos Bolt\n+2 to Level of all Chaos Spell Skills"),
];

interface Setup {
  name: string;
  supports?: string[];
  level?: number;
}

const CASTER_SKILLS: Setup[] = [
  { name: "Descarga de caos", supports: ["Encadenamiento II"], level: 13 },
  { name: "Drenar esencia", supports: ["Encadenamiento II", "Impulso"], level: 14 },
  { name: "Contagio", supports: ["Encadenamiento II", "Impulso"], level: 14 },
  { name: "Blasfemia", supports: ["Desesperación"] },
];

function character(extra: Record<string, unknown> = {}, skills: Setup[] = CASTER_SKILLS) {
  return CharacterProfileSchema.parse({
    id: "liche",
    name: "Liche de prueba",
    characterClass: "Bruja",
    ascendancy: "Liche",
    level: 65,
    levelSource: "observed",
    league: "Standard",
    patch: "0.5.5",
    importedAt: "2026-12-02T00:00:00.000Z",
    resistances: { fire: 37, cold: 44, lightning: 47, chaos: 0 },
    items: CASTER_GEAR,
    skills: skills.map((setup, index) => ({
      id: `s${index}`,
      label: setup.name,
      mainSkill: setup.name,
      supports: (setup.supports ?? []).map((name) => ({ name, gemId: null })),
      ...(setup.level !== undefined ? { level: setup.level } : {}),
    })),
    ...extra,
  });
}

const ask = (question: string) => normalizeQuestion(question);

describe("las runas de una pieza importada de PoB2 cuentan", () => {
  it("«{enchant}{rune}+18% to Cold Resistance» suma al hielo", () => {
    const boots = piece("Botas", "boots", ["+14% to Cold Resistance", "{enchant}{rune}+18% to Cold Resistance"]);
    expect(resistancesFromItems([boots]).cold).toBe(32);
  });
});

describe("las habilidades que hacen el daño", () => {
  it("son las que llevan asistencias, no la primera del código", () => {
    const profile = character();
    const names = damageSkillsOf(gems, profile, "es").map((entry) => entry.name);
    expect(names.slice(0, 2).sort()).toEqual(["Contagio", "Drenar esencia"]);
  });

  it("una lanzadora de hechizos no aprovecha las líneas de ataque ni la rareza", () => {
    const profile = character();
    const style = playStyleOf(gems, profile, damageSkillsOf(gems, profile, "es"));
    expect(style.spells).toBe(true);
    expect(style.attacks).toBe(false);
    const wasted = wastedGearLines(profile, style).map((entry) => entry.reason);
    expect(wasted).toContain("attack");
    expect(wasted).toContain("rarity");
  });

  it("«me falta daño» nombra las gemas atrasadas", () => {
    const answer = answerDamageQuestion(gems, character(), "es")!;
    expect(answer).toContain("Tu daño lo hacen");
    expect(answer).toMatch(/1\. Drenar esencia y Contagio están a nivel 14 y puedes llevarlas a 15/);
    expect(answer).not.toContain("Tu gema principal");
    // La habilidad que da la varita no se sube con gemas: se dice.
    expect(answer).toContain("te la da tu pieza «Grim Cry»");
  });
});

describe("«me faltan resistencias» ya en mapas", () => {
  it("dice cuánto falta de cada una para el 75 %", () => {
    const answer = answerMyResistances(gems, ask("me faltan resistencias"), character(), "es")!;
    expect(answer).toContain("fuego 37 %, hielo 44 %, rayo 47 %");
    expect(answer).toContain("Te faltan 38 de fuego, 31 de hielo y 28 de rayo: 97 puntos en total.");
    expect(answer).toContain("«Woe Veil» tiene un hueco de runa vacío");
    expect(answer).not.toContain("nivel 15");
  });

  it("antes de mapas no contesta: siguen las guías por acto", () => {
    expect(answerMyResistances(gems, ask("me faltan resistencias"), character({ level: 30 }), "es")).toBeNull();
    // Salvo que la pregunta diga que ya está en mapas.
    expect(answerMyResistances(gems, ask("me faltan resistencias en mapas"), character({ level: 30 }), "es")).not.toBeNull();
  });

  it("sin números no contesta, y sin personaje tampoco", () => {
    const blank = character({ resistances: { fire: null, cold: null, lightning: null, chaos: null } });
    expect(answerMyResistances(gems, ask("me faltan resistencias"), blank, "es")).toBeNull();
    expect(answerMyResistances(gems, ask("me faltan resistencias"), null, "es")).toBeNull();
    expect(resistanceStatus(blank)).toBeNull();
  });

  it("si ya están al tope, lo dice", () => {
    const capped = character({ resistances: { fire: 75, cold: 80, lightning: 75, chaos: 0 } });
    expect(answerMyResistances(gems, ask("como voy de resistencias"), capped, "es")).toContain("no hay nada que arreglar");
  });

  it("un código de PoB2 sin la penalización de mapas: cuenta lo que sobra por encima del 75 %", () => {
    // 5-12-2026, Luis: «me sigue diciendo que suba las resis cuando ya las tengo al 75+».
    // Con «Penalización: ninguna» la hoja enseña 75 topado; en mapas se quitan 60 de lo de verdad.
    const xml = (fire: number, cold: number, lightning: number) =>
      `<PathOfBuilding2><Build><PlayerStat stat="FireResistOverCap" value="${fire}"/><PlayerStat stat="ColdResistOverCap" value="${cold}"/>` +
      `<PlayerStat stat="LightningResistOverCap" value="${lightning}"/></Build>` +
      `<Config><ConfigSet id="1"><Input name="resistancePenalty" number="0"/></ConfigSet></Config></PathOfBuilding2>`;
    const sheet = { fire: 75, cold: 75, lightning: 70, chaos: 10 };
    const status = resistanceStatus(character({ resistances: sheet, pobImport: { xml: xml(70, 60, 0) } }))!;
    expect(status.inMaps).toEqual({ fire: 75, cold: 75, lightning: 10 });
    expect(status.missing).toEqual({ fire: 0, cold: 0, lightning: 65 });
    // Si sobra menos de lo que quitan los mapas, se queda corta: 75 + 20 − 60 = 35.
    expect(resistanceStatus(character({ resistances: sheet, pobImport: { xml: xml(20, 0, 0) } }))!.inMaps.fire).toBe(35);
    // Con la penalización de mapas puesta (lo normal), nada cambia: lo que sobra no se suma.
    const usual = xml(70, 60, 0).replace('number="0"', 'number="-60"');
    expect(resistanceStatus(character({ resistances: sheet, pobImport: { xml: usual } }))!.inMaps).toEqual({ fire: 75, cold: 75, lightning: 70 });
  });

  it("si preguntan por el caos, dice lo que lleva y que cuenta las tres elementales", () => {
    const answer = answerMyResistances(gems, ask("me falta resistencia al caos"), character(), "es")!;
    expect(answer).toContain("De caos llevas 0 %");
  });

  it("reconoce la frase en los dos idiomas", () => {
    expect(isMyResistanceQuestion(ask("voy corto de resistencias"))).toBe(true);
    expect(isMyResistanceQuestion(ask("I'm missing resistances"))).toBe(true);
    expect(isMyResistanceQuestion(ask("¿qué es la resistencia al caos?"))).toBe(false);
  });
});

describe("«¿qué anillos busco?» y «¿qué cambio de mi equipo?»", () => {
  it("reconoce las preguntas de equipo y deja en paz las demás", () => {
    for (const question of ["¿Qué anillos busco?", "¿Qué cambio de mi equipo?", "¿qué casco me conviene?", "which rings should I look for?"]) {
      expect(isGearSearchQuestion(ask(question)), question).toBe(true);
    }
    for (const question of ["¿Qué gemas de asistencia pongo?", "¿qué joyas busco?", "¿cambio el anillo por otro?", "¿cómo mejoro Drenar esencia?"]) {
      expect(isGearSearchQuestion(ask(question)), question).toBe(false);
    }
  });

  it("anillos de una lanzadora: resistencia, velocidad de lanzamiento y los filtros en inglés", () => {
    const answer = answerGearSearchQuestion(gems, ask("¿qué anillos busco?"), character(), "es")!;
    expect(answer).toContain("«Tempest Eye»");
    expect(answer).toContain("unos 70 % de resistencia elemental en cada uno");
    expect(answer).toContain("velocidad de lanzamiento, inteligencia, daño de caos o vida");
    expect(answer).toContain("Que no gaste líneas en daño a los ataques, precisión ni rareza");
    expect(answer).toContain("«Item Category»: Ring");
    expect(answer).toContain("«+#% total Elemental Resistance» con mínimo 70");
    expect(answer).toContain("«#% increased Cast Speed»");
    expect(answer).toContain("máximo 65");
    expect(answer).toContain("No sé precios");
  });

  it("unas botas que ya dan mucha resistencia no son por donde empezar", () => {
    const answer = answerGearSearchQuestion(gems, ask("¿qué botas busco?"), character(), "es")!;
    expect(answer).toContain("no es la pieza por la que empezar");
    // Nunca se pide menos resistencia de la que ya da la que lleva (56 %).
    expect(answer).toContain("unos 60 % de resistencia elemental");
    expect(answer).toContain("Velocidad de movimiento");
  });

  it("el equipo entero: las piezas que menos dan, por orden", () => {
    const answer = answerGearSearchQuestion(gems, ask("¿qué cambio de mi equipo?"), character(), "es")!;
    expect(answer).toMatch(/1\. «Horror Visage» \(casco\)/);
    expect(answer).toContain("No te sirve: «+28 to Accuracy Rating»");
    expect(answer).not.toContain("«Havoc Spur»");
  });

  it("quien pega con ataques recibe lo suyo", () => {
    const archer = character(
      { characterClass: "Exploradora", ascendancy: null },
      [{ name: "Flecha de rayo", supports: ["Encadenamiento II"], level: 14 }],
    );
    const answer = answerGearSearchQuestion(gems, ask("¿qué anillos busco?"), archer, "es")!;
    expect(answer).toContain("daño añadido a los ataques");
    expect(answer).not.toContain("velocidad de lanzamiento,");
  });

  it("sin personaje da la regla general y pide el código de PoB2", () => {
    const answer = answerGearSearchQuestion(gems, ask("¿qué anillos busco?"), null, "es")!;
    expect(answer).toContain("En un anillo:");
    expect(answer).toContain("código de PoB2");
  });

  it("lo que no tiene lista comprobada, lo dice", () => {
    const answer = answerGearSearchQuestion(gems, ask("¿qué escudo busco?"), character(), "es");
    if (answer !== null) expect(answer).toContain("no me la voy a inventar");
  });

  it("en inglés sale entera en inglés", () => {
    const answer = answerGearSearchQuestion(gems, ask("which rings should I look for?"), character(), "en")!;
    expect(answer).toContain("about 70% elemental resistance on each");
    expect(answer).not.toMatch(/\bLlevas\b|\bpedir\b/);
  });
});

describe("el Mentor completo, sin IA", () => {
  const memory = RecommendationMemorySchema.parse({
    revision: "journal-memory-v1:0000000000000000",
    primaryEntry: null,
    recentCompleted: [],
  });
  const query = (question: string) => ({
    question,
    profile: character(),
    budget: null,
    goal: { kind: "balanced" as const },
    league: "Standard",
    patch: "0.5.5",
    memory,
  });

  it("las tres preguntas reales reciben su respuesta de reglas", async () => {
    const expected: Array<[string, string]> = [
      ["¿Qué anillos busco?", "«Item Category»: Ring"],
      ["¿Qué cambio de mi equipo?", "Empieza por el casco. «Horror Visage»"],
      ["Me faltan resistencias", "97 puntos en total"],
    ];
    for (const [question, fragment] of expected) {
      const answer = await answerMentorQuery(query(question), { gems });
      expect(answer.answer, question).toContain(fragment);
      expect(answer.responseMode, question).toBe("rules");
      expect(answer.unsupported, question).toBeNull();
    }
  });
});

/**
 * «Tu principal» es la que hace el daño (2-12-2026). El Mentor cogía la primera
 * del código de PoB2, que en la Liche de Luis es la que le da la varita:
 * «¿Qué gemas de asistencia pongo?» contestaba para Descarga de caos.
 */
describe("la principal es la que hace el daño, no la primera del código", () => {
  const supportsFor = (question: string, profile = character()) => answerSupportGemQuestion(gems, question, profile, "es")!;

  it("sin decir habilidad, contesta para la primera de daño y nombra las otras", () => {
    const answer = supportsFor("¿Qué gemas de asistencia pongo?");
    expect(answer).toContain("No dices la habilidad, así que te contesto para Drenar esencia, una de las que hacen tu daño.");
    expect(answer).toContain("Para Drenar esencia, las asistencias que mejor le van son:");
    expect(answer).toContain(
      "También haces daño con Contagio y Descarga de caos (te la da tu pieza «Grim Cry», no es una gema tuya). " +
        "Pregúntame por una: «¿Qué asistencia le pongo a Contagio?».",
    );
    expect(answer).not.toContain("tu principal");
  });

  it("quien nombra la habilidad recibe la suya, sin la lista de las otras", () => {
    const answer = supportsFor("¿Qué asistencia le pongo a Contagio?");
    expect(answer.startsWith("Para Contagio, las asistencias que mejor le van son:")).toBe(true);
    expect(answer).not.toContain("También haces daño");
    expect(answer).not.toContain("no es una gema tuya");
  });

  it("si la habilidad la da una pieza, lo dice", () => {
    const answer = supportsFor("¿Qué asistencia le pongo a Descarga de caos?");
    expect(answer).toContain("Ojo: Descarga de caos no es una gema tuya, te la da tu pieza «Grim Cry». Si cambias esa pieza, la pierdes.");
    const improve = answerImproveSkillQuestion(gems, "¿Cómo mejoro Descarga de caos?", character(), "es")!;
    expect(improve).toContain("No es una gema tuya: te la da tu pieza «Grim Cry» (nivel 13). Su nivel no se sube con gemas sin tallar.");
    expect(improve).not.toContain("Súbela con una gema sin tallar");
    // Dicho una vez, no dos.
    expect(improve.match(/Grim Cry/g)).toHaveLength(1);
  });

  it("un heraldo va siempre puesto: no es la habilidad de daño aunque lleve más asistencias", () => {
    const ranger = character({ items: [] }, [
      { name: "Heraldo de trueno", supports: ["Impulso", "Encadenamiento II"] },
      { name: "Esquirlas de estallido eléctrico", supports: ["Impulso"] },
    ]);
    expect(damageSkillsOf(gems, ranger, "es").map((entry) => entry.name)).toEqual(["Esquirlas de estallido eléctrico"]);
    const answer = supportsFor("¿Qué gemas de asistencia pongo?", ranger);
    expect(answer).toContain("te contesto para la que hace tu daño, Esquirlas de estallido eléctrico.");
    expect(answer).not.toContain("También haces daño");
  });

  it("si no reconoce ninguna de daño (solo esbirros), contesta para la primera y no la llama principal", () => {
    const summoner = character({ items: [] }, [{ name: "Guerrero esqueleto", supports: ["Impulso"] }]);
    expect(supportsFor("¿Qué gemas de asistencia pongo?", summoner)).toContain(
      "No dices la habilidad, así que te contesto para la primera que llevas, Guerrero esqueleto.",
    );
  });

  it("lo que ve la IA habla de la misma habilidad que las reglas", () => {
    const temas = topicLines(gems, "¿Qué gemas de asistencia pongo?", character(), "es").map((line) => line.tema);
    expect(temas).toContain("la habilidad Drenar esencia");
    expect(temas.join(" | ")).not.toContain("Descarga de caos");
  });

  it("«¿me sirve esta pieza?» mira las líneas que le llegan a la que hace el daño", () => {
    const found = piece("Anillo nuevo", "ring1", ["+30 to maximum Life", "Adds 3 to 7 Physical Damage to Attacks"]);
    const reading = gearReading(character(), { found, wornId: "Tempest Eye", style: "caster", minions: false }, "es", gems);
    expect(reading.skillName).toBe("Drenar esencia");
  });
});
