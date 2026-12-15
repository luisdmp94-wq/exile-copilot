import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  applicableBonesForClass,
  applicableEssencesForClass,
  applicableOmensForTool,
  inspectCraftItem,
  inspectPastedItemText,
} from "../../shared/craftingInspector.js";
import type { CraftingInspectorCatalog } from "../../shared/craftingInspectorCatalog.js";
import type { Item } from "../../shared/domain.js";

const catalog = JSON.parse(
  readFileSync(new URL("../../server/data/craftingInspector.json", import.meta.url), "utf8"),
) as CraftingInspectorCatalog;

const SPANISH_RARE_CROSSBOW_CTRL_C = [
  "Clase de objeto: Ballestas",
  "Rareza: Raro",
  "Aguijón de trueno",
  "Ballesta tensa",
  "--------",
  "Calidad: +10%",
  "Daño físico: 22-88",
  "Daño elemental: 4-96 (lightning)",
  "Probabilidad de impacto crítico: 5.00%",
  "Ataques por segundo: 1.60",
  "Tiempo de recarga: 0.80",
  "--------",
  "Nivel de objeto: 65",
  "--------",
  "Agrega de 4 a 96 de daño de rayo",
  "+120 a la precisión",
  "+22 a la destreza",
].join("\n");

const ENGLISH_RARE_BOW_ADVANCED = [
  "Item Class: Bows",
  "Rarity: Rare",
  "Storm Reach",
  "Expert Dualstring Bow",
  "--------",
  "Physical Damage: 40-80",
  "Attacks per Second: 1.25",
  "--------",
  "Item Level: 78",
  "--------",
  '{ Prefix Modifier "Vapourising" (Tier: 1) — Damage, Elemental, Lightning, Attack }',
  "Adds 2 to 210(180-220) Lightning Damage",
  '{ Prefix Modifier "Hawkeye\'s" (Tier: 3) — Attack }',
  "+260(237-318) to Accuracy Rating",
  '{ Prefix Modifier "Heavy" (Tier: 7) — Physical, Damage, Attack }',
  "55(50-64)% increased Physical Damage",
  '{ Suffix Modifier "of the Wind" (Tier: 9) — Attack, Speed }',
  "6(5-7)% increased Attack Speed",
].join("\n");

describe("craftingInspector (1.0 game data, ES & EN)", () => {
  it("contiene las 37 clases crafteables, orbes con grados, esencias, huesos abisales y augurios", () => {
    expect(Object.keys(catalog.classes).length).toBeGreaterThanOrEqual(35);
    expect(catalog.classes["Bow"]?.isMartialWeapon).toBe(true);
    expect(catalog.classes["Wand"]?.isMartialWeapon).toBe(false);
    expect(catalog.classes["Jewel"]?.maxRarePrefixes).toBe(2);
    expect(catalog.classes["UtilityFlask"]?.es).toBe("Viales");
    expect(catalog.currencies.map((c) => c.id)).toEqual([
      "transmutation",
      "augmentation",
      "regal",
      "alchemy",
      "exalted",
      "chaos",
      "annulment",
      "divine",
      "fracturing",
      "vaal",
    ]);
    const ex = catalog.currencies.find((c) => c.id === "exalted")!;
    expect(ex.variants.map((v) => [v.id, v.minModLevel])).toEqual([
      ["base", 1],
      ["greater", 35],
      ["perfect", 50],
    ]);
    expect(catalog.essences.length).toBeGreaterThan(80);
    expect(catalog.bones.length).toBeGreaterThanOrEqual(12);
    expect(catalog.omens.length).toBeGreaterThanOrEqual(25);
  });

  it("deduce prefijos, sufijos, grados y DPS a 20 % de calidad desde un Ctrl+C simple en español", () => {
    const report = inspectPastedItemText(
      SPANISH_RARE_CROSSBOW_CTRL_C,
      catalog,
      { tool: { kind: "none" }, omenIds: [] },
      "es",
    );

    expect(report.recognized).toBe(true);
    expect(report.classInfo?.id).toBe("Crossbow");
    expect(report.prefixCount).toBe(2);
    expect(report.suffixCount).toBe(1);
    expect(report.freePrefixes).toBe(1);
    expect(report.freeSuffixes).toBe(2);
    expect(report.prefixes.every((p) => p.tier !== null && p.totalTiers !== null)).toBe(true);
    expect(report.suffixes[0]?.tier).not.toBeNull();

    // DPS: (22+88)/2 * 1.6 = 88 físico (+10% calidad) -> al 20% calidad: 88 * 1.2 / 1.1 = 96.0
    // Elemental: (4+96)/2 * 1.6 = 80
    expect(report.weapon).not.toBeNull();
    expect(report.weapon?.physicalDps).toBe(88);
    expect(report.weapon?.elementalDps).toBe(80);
    expect(report.weapon?.totalDps).toBe(168);
    expect(report.weapon?.physicalDpsAt20Quality).toBe(96);
    expect(report.weapon?.totalDpsAt20Quality).toBe(176);

    // En ballesta (2 manos), daño de rayo plano tiene exactamente 10 tramos propios (no 20 mezclados con 1 mano).
    const rayoPrefix = report.prefixes.find((p) => /daño de rayo/i.test(p.text))!;
    expect(rayoPrefix.totalTiers).toBe(10);

    // No ofrece otra vez daño de rayo plano ni precisión pura porque esas familias ya están en la ballesta.
    expect(report.candidatePrefixes.some((c) => /daño de rayo/i.test(c.bestText) && !/fuego|hielo/i.test(c.bestText))).toBe(false);
    const totalPct =
      report.candidatePrefixes.reduce((s, c) => s + (c.chancePercent ?? 0), 0) +
      report.candidateSuffixes.reduce((s, c) => s + (c.chancePercent ?? 0), 0);
    expect(totalPct).toBeGreaterThan(99);
    expect(totalPct).toBeLessThan(101);
  });

  it("respeta prefijos llenos (3/3) con Exaltado y filtra niveles mínimos con Exaltado perfecto (nv. 50+)", () => {
    const report = inspectPastedItemText(
      ENGLISH_RARE_BOW_ADVANCED,
      catalog,
      { tool: { kind: "currency", id: "exalted", variant: "perfect" }, omenIds: [] },
      "en",
    );

    expect(report.craftStatus).toBe("compatible");
    expect(report.isDestructive).toBe(false);
    expect(report.freePrefixes).toBe(0);
    expect(report.freeSuffixes).toBe(2);
    // Con 3 prefijos ocupados, un Exaltado solo puede añadir sufijos.
    expect(report.candidatePrefixes).toEqual([]);
    expect(report.candidateSuffixes.length).toBeGreaterThan(0);
    // Exaltado perfecto exige ilvl >= 50 en cada tramo elegible.
    for (const cand of report.candidateSuffixes) {
      for (const tier of cand.eligibleTiers) {
        expect(tier.ilvl).toBeGreaterThanOrEqual(50);
      }
    }

    // Si además se marca Exaltación izquierda (solo prefijos), queda bloqueado porque prefijos = 3/3.
    const blockedSinistral = inspectPastedItemText(
      ENGLISH_RARE_BOW_ADVANCED,
      catalog,
      {
        tool: { kind: "currency", id: "exalted", variant: "base" },
        omenIds: ["omen-of-sinistral-exaltation"],
      },
      "en",
    );
    expect(blockedSinistral.craftStatus).toBe("blocked");
  });

  it("marca en rojo los crafteos destructivos y localiza el mod más bajo con Augurio de tallado (Whittling)", () => {
    const whittling = inspectPastedItemText(
      ENGLISH_RARE_BOW_ADVANCED,
      catalog,
      {
        tool: { kind: "currency", id: "chaos", variant: "base" },
        omenIds: ["omen-of-whittling"],
      },
      "en",
    );

    expect(whittling.craftStatus).toBe("compatible");
    expect(whittling.isDestructive).toBe(true);
    // El sufijo T9 Attack Speed (ilvl 1) es el de menor nivel entre T1 Lightning, T3 Accuracy, T7 Phys% y T9 Speed.
    const atRisk = [...whittling.prefixes, ...whittling.suffixes].filter((a) => a.atRiskOfRemoval);
    expect(atRisk).toHaveLength(1);
    expect(atRisk[0]?.text).toContain("Attack Speed");
    expect(atRisk[0]?.targetActionPercent).toBe(100);

    // Alquimia sobre objeto mágico es destructiva (reemplaza sus mods), pero sobre objeto normal no.
    const magicBow = [
      "Clase de objeto: Arcos",
      "Rareza: Mágico",
      "Arco tribal vibrante de ira",
      "--------",
      "Nivel de objeto: 50",
      "--------",
      '{ Mod. de prefijo "vibrante" (Grado: 10) — Daño, Elemental, Rayo, Ataque }',
      "Agrega de 1 a 5 de daño de rayo",
    ].join("\n");
    const alchMagic = inspectPastedItemText(
      magicBow,
      catalog,
      { tool: { kind: "currency", id: "alchemy", variant: "base" }, omenIds: [] },
      "es",
    );
    expect(alchMagic.classInfo?.id).toBe("Bow");
    expect(alchMagic.craftStatus).toBe("compatible");
    expect(alchMagic.isDestructive).toBe(true);
  });

  it("simula esencias sobre mágicos/raros y huesos abisales con señores del Pozo de las Almas", () => {
    const bowEssences = applicableEssencesForClass(catalog, "Bow");
    expect(bowEssences.length).toBeGreaterThan(10);
    const perfectEssence = bowEssences.find((e) => e.essence.replacesRareMod)!;

    const essReport = inspectPastedItemText(
      SPANISH_RARE_CROSSBOW_CTRL_C,
      catalog,
      { tool: { kind: "essence", id: perfectEssence.essence.id }, omenIds: [] },
      "es",
    );
    expect(essReport.craftStatus).toBe("compatible");
    expect(essReport.isDestructive).toBe(true);
    expect(
      essReport.candidatePrefixes.length +
        essReport.candidateSuffixes.length +
        essReport.guaranteedEither.length,
    ).toBe(1);

    // Hueso abisal con Augurio del soberano (Ulaman) muestra solo mods profanados ◆ de Ulaman sin % inventado.
    const bowBones = applicableBonesForClass(catalog, "Crossbow");
    const preservedJawbone = bowBones.find((b) => b.maxItemLevel === null && b.minModLevel === 0)!;
    const boneOmens = applicableOmensForTool(catalog, { kind: "bone", id: preservedJawbone.id }, "Crossbow");
    expect(boneOmens.some((o) => o.id === "omen-of-the-sovereign")).toBe(true);

    const boneReport = inspectPastedItemText(
      SPANISH_RARE_CROSSBOW_CTRL_C,
      catalog,
      {
        tool: { kind: "bone", id: preservedJawbone.id },
        omenIds: ["omen-of-the-sovereign"],
      },
      "es",
    );
    expect(boneReport.craftStatus).toBe("compatible");
    expect(boneReport.chancesKnown).toBe(false);
    const allRolled = [...boneReport.candidatePrefixes, ...boneReport.candidateSuffixes];
    expect(allRolled.length).toBeGreaterThan(0);
    expect(allRolled.every((c) => c.isAbyssal && c.abyssLord === "ulaman" && c.chancePercent === null)).toBe(true);
  });

  it("soporta viales (charms), joyas (máx. 2P+2S) y piedras guía", () => {
    const charmText = [
      "Clase de objeto: Viales",
      "Rareza: Mágico",
      "Vial de rubí",
      "--------",
      "Nivel de objeto: 45",
      "--------",
      "+25% de resistencia al fuego (implicit)",
      "--------",
      "20% de aumento de duración",
    ].join("\n");
    const charmReport = inspectPastedItemText(
      charmText,
      catalog,
      { tool: { kind: "currency", id: "regal", variant: "base" }, omenIds: [] },
      "es",
    );
    expect(charmReport.classInfo?.id).toBe("UtilityFlask");
    // Los viales no pueden ser raros: Regio queda bloqueado.
    expect(charmReport.craftStatus).toBe("blocked");

    const jewelText = [
      "Item Class: Jewels",
      "Rarity: Rare",
      " Grim Spark",
      "Ruby Jewel",
      "--------",
      "Item Level: 70",
    ].join("\n");
    const jewelReport = inspectPastedItemText(
      jewelText,
      catalog,
      { tool: { kind: "currency", id: "exalted", variant: "base" }, omenIds: [] },
      "en",
    );
    expect(jewelReport.classInfo?.id).toBe("Jewel");
    expect(jewelReport.maxPrefixes).toBe(2);
    expect(jewelReport.maxSuffixes).toBe(2);
    expect(jewelReport.candidatePrefixes.length).toBeGreaterThan(5);
  });

  it("aplica Augurio de exaltación homogeneizadora filtrando solo etiquetas presentes en el objeto", () => {
    const fireLifeRing = [
      "Item Class: Rings",
      "Rarity: Rare",
      "Ember Loop",
      "Ruby Ring",
      "--------",
      "Item Level: 75",
      "--------",
      '{ Prefix Modifier "Rapturous" (Tier: 2) — Resource, Life }',
      "+95 to maximum Life",
      '{ Suffix Modifier "of Tzteosh" (Tier: 2) — Elemental, Fire, Resistance }',
      "+34% to Fire Resistance",
    ].join("\n");

    const plainExalt = inspectPastedItemText(
      fireLifeRing,
      catalog,
      { tool: { kind: "currency", id: "exalted", variant: "base" }, omenIds: [] },
      "en",
    );
    const homogExalt = inspectPastedItemText(
      fireLifeRing,
      catalog,
      {
        tool: { kind: "currency", id: "exalted", variant: "base" },
        omenIds: ["omen-of-homogenising-exaltation"],
      },
      "en",
    );

    expect(homogExalt.craftStatus).toBe("compatible");
    expect(
      homogExalt.candidatePrefixes.length + homogExalt.candidateSuffixes.length,
    ).toBeLessThan(plainExalt.candidatePrefixes.length + plainExalt.candidateSuffixes.length);
    // Todos los candidatos con homogeneización deben compartir etiqueta semántica con vida o fuego/resistencia elemental.
    for (const cand of [...homogExalt.candidatePrefixes, ...homogExalt.candidateSuffixes]) {
      const sharesTag = cand.tags.some((tag) =>
        ["life", "resource", "fire", "elemental", "resistance", "fire_resistance", "elemental_resistance"].includes(tag),
      );
      expect(sharesTag).toBe(true);
    }
  });

  it("respeta modificadores fracturados ante Caos/Anulación y exige 4 mods en Orbe de fractura", () => {
    // 3 mods en la ballesta: Orbe de fractura bloqueado.
    const blockedFracture = inspectPastedItemText(
      SPANISH_RARE_CROSSBOW_CTRL_C,
      catalog,
      { tool: { kind: "currency", id: "fracturing", variant: "base" }, omenIds: [] },
      "es",
    );
    expect(blockedFracture.craftStatus).toBe("blocked");

    // 4 mods en el arco, con el sufijo de velocidad fracturado: Orbe del caos nunca marca la línea fracturada en riesgo.
    const fracturedBow = `${ENGLISH_RARE_BOW_ADVANCED} (fractured)`;
    const chaosOnFractured = inspectPastedItemText(
      fracturedBow,
      catalog,
      { tool: { kind: "currency", id: "chaos", variant: "base" }, omenIds: ["omen-of-whittling"] },
      "en",
    );
    const speedSuffix = chaosOnFractured.suffixes[0]!;
    expect(speedSuffix.fractured).toBe(true);
    expect(speedSuffix.atRiskOfRemoval).toBe(false);
    // Tallado salta el T9 fracturado y apunta al siguiente menor (T7 Physical%).
    const physPrefix = chaosOnFractured.prefixes.find((p) => p.text.includes("increased Physical Damage"))!;
    expect(physPrefix.atRiskOfRemoval).toBe(true);
    expect(physPrefix.targetActionPercent).toBe(100);
  });

  it("reconoce híbridos de 2 líneas con Ctrl+C y ofrece augurios caóticos exclusivos en Piedras guía", () => {
    const hybridCrossbow = [
      "Item Class: Crossbows",
      "Rarity: Rare",
      "Eagle Shot",
      "Tense Crossbow",
      "--------",
      "Item Level: 60",
      "--------",
      "+48 to Accuracy Rating",
      "15% increased Light Radius",
    ].join("\n");
    const hybridReport = inspectPastedItemText(
      hybridCrossbow,
      catalog,
      { tool: { kind: "none" }, omenIds: [] },
      "en",
    );
    expect(hybridReport.suffixCount).toBe(1);
    expect(hybridReport.prefixCount).toBe(0);
    expect(hybridReport.suffixes[0]?.tier).toBe(1);
    expect(hybridReport.suffixes[0]?.id).toBe("affix-0");

    const mapOmens = applicableOmensForTool(
      catalog,
      { kind: "currency", id: "chaos", variant: "base" },
      "Map",
    );
    const bowOmens = applicableOmensForTool(
      catalog,
      { kind: "currency", id: "chaos", variant: "base" },
      "Bow",
    );
    expect(mapOmens.length).toBeGreaterThan(bowOmens.length);
  });

  it("clasifica al 100 % las piezas de Cargar ejemplo y prefijos PoB2 ({fractured}, {desecrated}, {enchant}{rune}) sin líneas sin grado", () => {
    const demoProfile = JSON.parse(
      readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8"),
    ) as { items: Item[] };

    for (const demoItem of demoProfile.items) {
      const rep = inspectCraftItem(demoItem, catalog, { tool: { kind: "none" }, omenIds: [] }, "es");
      expect(rep.unclassifiedCount).toBe(0);
      expect([...rep.prefixes, ...rep.suffixes].every((a) => a.tier !== null)).toBe(true);
    }

    const pobBowItem: Item = {
      id: "pob-bow",
      name: "Golpe de plaga",
      baseType: "Arco recurvo",
      slot: "weapon",
      rarity: "rare",
      itemLevel: 80,
      sources: [],
      modifiers: [
        { id: "m1", kind: "explicit", text: "{fractured}Adds 11 to 18 Physical Damage", values: [11, 18], verified: true },
        { id: "m2", kind: "explicit", text: "{desecrated}Grants 3 Life per Enemy Hit", values: [3], verified: true },
        { id: "m3", kind: "explicit", text: "{enchant}{rune}Rune: Greater Iron Rune", values: [], verified: true },
        { id: "m4", kind: "explicit", text: "{enchant}{rune}+14% to Fire Resistance", values: [14], verified: true },
        { id: "m5", kind: "explicit", text: "{enchant}{rune}Bonded: +20 to maximum Life", values: [20], verified: true },
        { id: "m6", kind: "explicit", text: "Rune: None", values: [], verified: true },
      ],
    };

    const pobRep = inspectCraftItem(
      pobBowItem,
      catalog,
      { tool: { kind: "currency", id: "chaos", variant: "perfect" }, omenIds: ["omen-of-whittling"] },
      "es",
    );
    expect(pobRep.unclassifiedCount).toBe(0);
    expect(pobRep.prefixCount).toBe(1);
    expect(pobRep.prefixes[0]?.fractured).toBe(true);
    expect(pobRep.prefixes[0]?.tier).not.toBeNull();
    expect(pobRep.prefixes[0]?.text).toBe("Agrega de 11 a 18 de daño físico");
    expect(pobRep.suffixCount).toBe(1);
    expect(pobRep.suffixes[0]?.desecrated).toBe(true);
    expect(pobRep.suffixes[0]?.tier).not.toBeNull();
    expect(pobRep.suffixes[0]?.text).toBe("Otorga 3 de vida por cada enemigo impactado");
    expect(pobRep.implicitsAndRunes).toEqual([
      "Runa: Runa de hierro mayor",
      "+14% a la resistencia al fuego",
      "Vinculado: +20 a la vida máxima",
    ]);
    expect(pobRep.activeCurrencyDisplayNames).toEqual({
      "Perfect Chaos Orb": "Orbe de caos perfecto",
      "Omen of Whittling": "Augurio de tallado",
    });

    // Ningún candidato en español para arco ni carcaj tiene texto sin traducir («Surpassing chance to Pierce»).
    const quiverRep = inspectPastedItemText(
      "Clase de objeto: Carcajes\nRareza: Raro\nPincho vil\nCarcaj ancho\n--------\nNivel de objeto: 80",
      catalog,
      { tool: { kind: "none" }, omenIds: [] },
      "es",
    );
    const allEsTexts = [
      ...pobRep.candidatePrefixes,
      ...pobRep.candidateSuffixes,
      ...quiverRep.candidatePrefixes,
      ...quiverRep.candidateSuffixes,
    ].map((c) => c.bestText);
    expect(allEsTexts.some((txt) => /probabilidad sobrepasante de perforar a un objetivo/i.test(txt))).toBe(true);
    expect(allEsTexts.some((txt) => /Surpassing|Pierce|Shapeshifting|Invocated/i.test(txt))).toBe(false);
  });
});
