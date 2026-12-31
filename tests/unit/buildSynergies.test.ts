import { describe, expect, it } from "vitest";
import { analyzeBuildSynergies } from "../../shared/buildSynergies.js";
import { CharacterProfileSchema } from "../../shared/domain.js";

const poisonBowMissing = CharacterProfileSchema.parse({
  id: "pb-missing",
  name: "Rastreadora",
  characterClass: "Exploradora",
  level: 48,
  levelSource: "observed",
  league: "Conquerors of Wraeclast",
  patch: "1.0",
  importedAt: "2026-12-21T00:00:00.000Z",
  resistances: { fire: 20, cold: 30, lightning: 10, chaos: 0 },
  items: [
    {
      id: "bow1",
      slot: "weapon",
      name: "Arco de tormenta",
      baseType: "Dualstring Bow",
      rarity: "rare",
      itemLevel: 44,
      modifiers: [{ id: "m1", text: "Adds 12 to 24 Lightning Damage", kind: "explicit" }],
    },
    {
      id: "q1",
      slot: "offhand",
      name: "Carcaj fino",
      baseType: "Broadhead Quiver",
      rarity: "rare",
      itemLevel: 40,
      modifiers: [],
    },
  ],
  skills: [
    {
      id: "s1",
      label: "Flecha de estallido venenoso",
      mainSkill: "Flecha de estallido venenoso",
      level: 10,
      supports: [{ name: "Ataques rápidos I" }],
    },
    {
      id: "s2",
      label: "Flecha de gas",
      mainSkill: "Flecha de gas",
      level: 9,
      supports: [{ name: "Corrosión" }],
    },
  ],
  passives: { allocated: [] },
});

describe("sinergias reales por arquetipo", () => {
  it("detecta poison_bow y avisa de límite de veneno, arma elemental y piezas ausentes", () => {
    const report = analyzeBuildSynergies({
      profile: poisonBowMissing,
      skills: {
        mainSkill: { name: "Flecha de estallido venenoso", level: 10, supports: 1 },
        coherentDamage: [{ name: "Flecha de gas", level: 9, supports: 1 }],
        supporting: [],
      },
      lang: "es",
    });
    expect(report.archetype).toBe("poison_bow");
    expect(report.archetypeLabel).toBe("veneno con arco");
    const ids = report.tips.map((tip) => tip.id);
    expect(ids).toContain("poison-stack-limit");
    expect(ids).toContain("poison-weapon-base");
    expect(ids).toContain("poison-combo");
    expect(report.tips.length).toBeLessThanOrEqual(3);
    const combo = report.tips.find((tip) => tip.id === "poison-combo")!;
    expect(combo.detail).toContain("Heraldo de plaga");
    expect(combo.detail).toContain("Desesperación");
  });

  it("no repite el aviso de límite de veneno si ya lleva Veneno intensificado o Toxinas generadoras", () => {
    const withSupport = CharacterProfileSchema.parse({
      ...poisonBowMissing,
      skills: [
        {
          ...poisonBowMissing.skills[0]!,
          supports: [{ name: "Veneno intensificado" }],
        },
        poisonBowMissing.skills[1]!,
      ],
    });
    const r1 = analyzeBuildSynergies({
      profile: withSupport,
      skills: {
        mainSkill: { name: "Flecha de estallido venenoso", level: 10, supports: 1 },
        coherentDamage: [{ name: "Flecha de gas", level: 9, supports: 1 }],
        supporting: [],
      },
      lang: "es",
    });
    expect(r1.tips.map((t) => t.id)).not.toContain("poison-stack-limit");

    const withNotable = CharacterProfileSchema.parse({
      ...poisonBowMissing,
      passives: { allocated: [{ ref: "15986" }] },
    });
    const r2 = analyzeBuildSynergies({
      profile: withNotable,
      skills: {
        mainSkill: { name: "Flecha de estallido venenoso", level: 10, supports: 1 },
        coherentDamage: [{ name: "Flecha de gas", level: 9, supports: 1 }],
        supporting: [],
      },
      lang: "es",
    });
    expect(r2.tips.map((t) => t.id)).not.toContain("poison-stack-limit");
  });

  it("funciona en inglés y cubre chaos_dot, bleed y minions", () => {
    const edEn = CharacterProfileSchema.parse({
      ...poisonBowMissing,
      id: "chaos-1",
      items: [],
      skills: [{ id: "s1", label: "Essence Drain", mainSkill: "Essence Drain", level: 10, supports: [] }],
    });
    const chaos = analyzeBuildSynergies({
      profile: edEn,
      skills: { mainSkill: { name: "Essence Drain", level: 10, supports: 0 }, coherentDamage: [], supporting: [] },
      lang: "en",
    });
    expect(chaos.archetype).toBe("chaos_dot");
    expect(chaos.tips.some((t) => t.id === "chaos-ed-contagion")).toBe(true);
    expect(chaos.tips.some((t) => /Contagion/i.test(t.title))).toBe(true);

    const bleed = analyzeBuildSynergies({
      profile: CharacterProfileSchema.parse({
        ...poisonBowMissing,
        items: [
          {
            id: "m1",
            slot: "weapon",
            name: "Espada elemental",
            baseType: "Two Handed Sword",
            rarity: "rare",
            itemLevel: 40,
            modifiers: [{ id: "x", text: "Adds 10 to 20 Fire Damage", kind: "explicit" }],
          },
        ],
        skills: [{ id: "s1", label: "Desangrar", mainSkill: "Desangrar", level: 10, supports: [] }],
      }),
      skills: { mainSkill: { name: "Desangrar", level: 10, supports: 0 }, coherentDamage: [], supporting: [] },
      lang: "es",
    });
    expect(bleed.archetype).toBe("bleed");
    expect(bleed.tips.some((t) => t.id === "bleed-weapon-base")).toBe(true);

    const minions = analyzeBuildSynergies({
      profile: CharacterProfileSchema.parse({
        ...poisonBowMissing,
        items: [],
        skills: [
          { id: "m1", label: "Guerrero esqueleto", mainSkill: "Guerrero esqueleto", level: 10, supports: [] },
          { id: "m2", label: "Tirador esqueleto", mainSkill: "Tirador esqueleto", level: 10, supports: [] },
        ],
      }),
      skills: { mainSkill: { name: "Guerrero esqueleto", level: 10, supports: 0 }, coherentDamage: [], supporting: [] },
      lang: "es",
    });
    expect(minions.archetype).toBe("minions");
    expect(minions.tips[0]?.id).toBe("minion-spirit");
  });
});
