import { describe, expect, it } from "vitest";
import type { CharacterProfile } from "../../shared/domain.js";
import { characterSessionFingerprint } from "../../shared/decisionSession.js";
import { pobContentDigests } from "../../shared/pobBuild.js";
import { treeRequestFromProfile } from "../../shared/passiveTreeRequest.js";
import { readPobXml } from "../../server/adapters/pobXml.js";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { advisePassiveTree, loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { skillLinksRule } from "../../server/engine/rules.js";
import { damageSkillsFirst, repairStoredSkillOrder, withDamageSkillsFirst } from "../../server/importers/mainSkillOrder.js";
import { profileFromPob } from "../../server/importers/pobProfile.js";
import { mergeImportedProfile } from "../../src/lib/profileFromReads.js";

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };

const gem = (name: string, level = 14) => `<Gem nameSpec="${name}" level="${level}" quality="0" enabled="true"/>`;
const group = (main: string, supports: string[] = [], attrs = "") =>
  `<Skill enabled="true"${attrs}>${gem(main)}${supports.map((name) => gem(name, 1)).join("")}</Skill>`;

/**
 * El caso de Luis (2-12-2026), sin su código: la varita da «Chaos Bolt» y PoB2
 * la trae la primera, con una asistencia; su daño lo hacen Essence Drain y
 * Contagion, que vienen después de una maldición.
 */
const LICH_XML = [
  "<PathOfBuilding2>",
  '<Build level="65" className="Witch" ascendClassName="Lich" targetVersion="0_1"/>',
  '<Tree activeSpec="1"><Spec id="1" treeVersion="0_5" nodes="50459"/></Tree>',
  '<Skills activeSkillSet="1"><SkillSet id="1">',
  group("Chaos Bolt", ["Controlled Destruction"]),
  group("Despair", ["Heightened Curse"]),
  group("Essence Drain", ["Swift Affliction I", "Intense Agony", "Acrimony"]),
  group("Contagion", ["Swift Affliction I", "Intense Agony", "Acrimony"]),
  group("Unearth", ["Feeding Frenzy I"]),
  group("Chaos Bolt"),
  "</SkillSet></Skills>",
  '<Items activeItemSet="1"><Item id="1">Rarity: RARE\nGrim Cry\nWithered Wand\nGrants Skill: Level 13 Chaos Bolt\n+20 to maximum Mana</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items>',
  "</PathOfBuilding2>",
].join("\n");

function imported(xml = LICH_XML): CharacterProfile {
  const read = readPobXml(xml);
  expect(read.ok).toBe(true);
  return profileFromPob(read.partial, read.warnings, { league: "Standard", patch: "0.5.5" }).profile;
}

const names = (profile: Pick<CharacterProfile, "skills">) => profile.skills.map((setup) => setup.mainSkill);

describe("al importar un código de PoB2, la habilidad que hace el daño va la primera", () => {
  it("PoB2 trae delante la de la varita; al importar, delante van las que llevan el daño", () => {
    const raw = imported();
    expect(names(raw)[0]).toBe("Chaos Bolt");
    const ordered = withDamageSkillsFirst(gems, raw);
    // Las dos de gema con más asistencias; luego la de la varita (lleva una); el resto, como venía.
    expect(names(ordered)).toEqual(["Essence Drain", "Contagion", "Chaos Bolt", "Despair", "Unearth", "Chaos Bolt"]);
    expect(ordered.skills[2]!.supports).toHaveLength(1);
    expect(ordered.pobImport?.damageSkillsFirst).toBe(true);
  });

  it("no cambia nada más: mismas gemas, mismas asistencias, mismos ids", () => {
    const raw = imported();
    const ordered = withDamageSkillsFirst(gems, raw);
    expect([...ordered.skills].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      [...raw.skills].sort((a, b) => a.id.localeCompare(b.id)),
    );
    expect(ordered.items).toEqual(raw.items);
  });

  it("no invalida nada: las huellas del motor y del código de PoB2 no miran el orden", () => {
    const raw = imported();
    const ordered = withDamageSkillsFirst(gems, raw);
    expect(pobContentDigests(ordered)).toEqual(pobContentDigests(raw));
    const { damageSkillsFirst: _marker, ...sameImport } = ordered.pobImport!;
    void _marker;
    expect(characterSessionFingerprint({ ...ordered, pobImport: sameImport })).toBe(characterSessionFingerprint(raw));
  });

  it("sin ninguna habilidad de daño reconocida (solo esbirros y maldiciones), el orden no se toca", () => {
    const xml = LICH_XML.replace(/<Skill enabled="true"><Gem nameSpec="(?:Chaos Bolt|Essence Drain|Contagion)".*?<\/Skill>\n?/g, "");
    const raw = imported(xml);
    expect(names(raw)).toEqual(["Despair", "Unearth"]);
    expect(names(withDamageSkillsFirst(gems, raw))).toEqual(["Despair", "Unearth"]);
  });

  it("un personaje que no viene de PoB2 no se toca", () => {
    const { pobImport: _gone, ...manual } = imported();
    void _gone;
    expect(withDamageSkillsFirst(gems, manual as CharacterProfile)).toBe(manual);
    expect(repairStoredSkillOrder(gems, manual as CharacterProfile)).toEqual({ profile: manual, changed: false });
  });

  it("damageSkillsFirst es estable: ordenar dos veces da lo mismo", () => {
    const raw = imported();
    const once = damageSkillsFirst(gems, raw.skills, raw);
    expect(damageSkillsFirst(gems, once, raw)).toEqual(once);
  });
});

describe("lo que cambia con el orden", () => {
  it("la regla del motor «Ponle apoyos a tu habilidad principal» mira la que hace el daño", () => {
    const raw = imported();
    const options = { league: "Standard", patch: "0.5.5" };
    // Antes: «Chaos Bolt lleva 1 apoyo», la de la varita.
    expect(skillLinksRule({ profile: raw, ...options })[0]?.action).toContain('"Chaos Bolt" lleva 1 apoyo');
    // Ahora mira Essence Drain, que lleva tres: no hay nada que decir.
    expect(skillLinksRule({ profile: withDamageSkillsFirst(gems, raw), ...options })).toEqual([]);
  });

  it("el árbol aconseja para Drenar esencia y Contagio, no para la de la varita", () => {
    const tree = { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale };
    const asked = (profile: CharacterProfile) => advisePassiveTree(tree, treeRequestFromProfile(profile, "es")).skills.slice(0, 2);
    const raw = imported();
    expect(asked(raw)[0]).toBe("Descarga de caos");
    expect(asked(withDamageSkillsFirst(gems, raw))).toEqual(["Drenar esencia", "Contagio"]);
  });

  it("al pegar el código sobre un personaje que ya existe, la principal de la revisión rápida es la del daño", () => {
    const current = { ...imported(), id: "mi-liche", name: "Likewow" };
    const merged = mergeImportedProfile(current, withDamageSkillsFirst(gems, imported()));
    expect(merged.review.mainSkill).toBe("Essence Drain");
    expect(merged.profile.id).toBe("mi-liche");
    expect(merged.profile.pobImport?.damageSkillsFirst).toBe(true);
  });
});

describe("los personajes guardados antes del cambio", () => {
  it("se ordenan solos una vez, al abrirlos", () => {
    const stored = imported();
    const first = repairStoredSkillOrder(gems, stored);
    expect(first.changed).toBe(true);
    expect(names(first.profile).slice(0, 2)).toEqual(["Essence Drain", "Contagion"]);
    const second = repairStoredSkillOrder(gems, first.profile);
    expect(second.changed).toBe(false);
    expect(second.profile).toBe(first.profile);
  });

  it("si el jugador ya había puesto otra la primera a mano, se respeta su orden", () => {
    const stored = imported();
    const moved = { ...stored, skills: [stored.skills[4]!, ...stored.skills.filter((_, index) => index !== 4)] };
    expect(names(moved)[0]).toBe("Unearth");
    const repaired = repairStoredSkillOrder(gems, moved);
    expect(repaired.changed).toBe(true);
    expect(names(repaired.profile)).toEqual(names(moved));
    expect(repaired.profile.pobImport?.damageSkillsFirst).toBe(true);
  });

  it("sin el XML guardado (personajes muy viejos o códigos enormes) también se ordena", () => {
    const stored = imported();
    const { xml: _xml, ...rest } = stored.pobImport!;
    void _xml;
    const repaired = repairStoredSkillOrder(gems, { ...stored, pobImport: rest });
    expect(names(repaired.profile)[0]).toBe("Essence Drain");
  });
});
