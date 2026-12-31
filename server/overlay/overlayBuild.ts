import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import type { CharacterProfile } from "../../shared/domain.js";
import type { ItemTranslations } from "../../shared/itemTranslation.js";
import type { OverlayBuild } from "../../shared/overlayBuild.js";
import { buildTreeGraph, type PassiveTreeData } from "../../shared/passiveTree.js";
import { configurePobXmlForSimulation } from "../../shared/pobAutoConfig.js";
import { pobXmlForProfile, type PobBuildData, type PobClassInfo } from "../../shared/pobBuild.js";
import { pobBuildDataFrom, type PobGemsFile } from "../../shared/pobBuildData.js";
import { damageSkillsOf } from "../mentor/damageSkills.js";
import type { GemKnowledge } from "../mentor/gemQuestion.js";

const readData = <T>(name: string): T =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../data/pob/${name}`, import.meta.url)), "utf8")) as T;

export function loadPobBuildData(tree: PassiveTreeData, translations: ItemTranslations): PobBuildData {
  return pobBuildDataFrom({
    classes: readData<PobClassInfo[]>("classes.json"),
    gems: readData<PobGemsFile>("gems.json"),
    treeVersion: readData<{ treeVersion: string }>("meta.json").treeVersion,
    translations,
    graph: buildTreeGraph(tree),
  });
}

/** Cuántas habilidades se ofrecen para medir. */
const MAX_SKILLS = 6;

/**
 * El personaje entero para que el overlay mida piezas (`shared/overlayBuild.ts`).
 * null si no se sabe la clase: sin ella PoB2 no lee el árbol y los números serían de otro.
 */
export function buildOverlayBuild(profile: CharacterProfile, gems: GemKnowledge, data: PobBuildData): OverlayBuild | null {
  const damage = damageSkillsOf(gems, profile, "es").slice(0, MAX_SKILLS);
  const built = pobXmlForProfile(profile, data, { mainSkill: damage[0]?.name ?? profile.skills[0]?.mainSkill ?? null });
  if (built.notes.noClass) return null;
  const skills: OverlayBuild["skills"] = [];
  for (const { name } of damage) {
    const { mainGroup: group, mainSkill } = pobXmlForProfile(profile, data, { mainSkill: name });
    // `mainGroup` es 1 también cuando no la encuentra: esa habilidad no se puede medir.
    if (mainSkill === null || skills.some((skill) => skill.group === group)) continue;
    skills.push({ name, group });
  }
  return { xml: deflateSync(Buffer.from(configurePobXmlForSimulation(built.xml, profile), "utf8")).toString("base64"), skills };
}
