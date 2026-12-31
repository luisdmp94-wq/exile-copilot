/**
 * Sinergias y claves reales del arquetipo de la build (21-12-2026).
 *
 * Módulo puro que detecta qué estilo juega el personaje (veneno con arco,
 * veneno, sangrado, caos con el tiempo, elemental, esbirros o físico cuerpo a
 * cuerpo) y señala únicamente las piezas clave y mecánicas de PoE2 1.0 que de
 * verdad le FALTAN ahora mismo (respetando su nivel, sus gemas ya equipadas,
 * sus objetos y sus pasivas).
 *
 * Todos los nombres de gemas y notables están verificados contra
 * `server/data/gems.es.json` y `server/data/passives/tree.json`.
 */
import { countsForAdvice, readCharacterLevel, type CharacterProfile } from "./domain.js";
import type { PassiveTreeData } from "./passiveTree.js";
import { maxGemLevelFor } from "./quickReview.js";

export type BuildArchetypeId =
  | "poison_bow"
  | "poison"
  | "bleed"
  | "chaos_dot"
  | "elemental_attack"
  | "elemental_spell"
  | "minions"
  | "physical_melee"
  | "general";

export interface BuildSynergyTip {
  id: string;
  title: string;
  summary: string;
  detail: string;
  kind: "mechanic" | "combo" | "gear" | "tree";
  status: "missing" | "warning";
}

export interface BuildSynergyReport {
  archetype: BuildArchetypeId;
  archetypeLabel: string;
  tips: BuildSynergyTip[];
}

export interface SynergySkillsInput {
  mainSkill: { name: string; level: number | null; supports: number } | null;
  coherentDamage: ReadonlyArray<{ name: string; level: number | null; supports: number }>;
  supporting: ReadonlyArray<{ name: string; level: number | null; supports: number }>;
}

const POISON_NOTABLE_IDS = ["15986", "63759"] as const; // Toxinas generadoras / Toxinas acumulativas
const QUIVER_NOTABLE_IDS = ["30132", "30341"] as const; // Carcaj envuelto / Maestro flechero

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const BOW_HINT = /\b(bow|arco|quiver|carcaj)\b/;
const MELEE_WEAPON_HINT = /\b(mace|maza|sword|espada|axe|hacha|quarterstaff|baston|spear|lanza|flail|mayal|dagger|daga|claw|garra|talisman)\b/;
const POISON_HINT = /\b(poison[a-z]*|venen[a-z]*|gas arrow|flecha de gas|gas grenade|granada de gas|toxic[a-z]*|plagu[a-z]*|plaga[a-z]*|acid[a-z]*|vine arrow|flecha de enredaderas)\b/;
const BLEED_HINT = /\b(bleed[a-z]*|sangrad[a-z]*|desangrar|hemorrag[a-z]*|blood hunt|caceria de sangre|exanguin[a-z]*)\b/;
const CHAOS_DOT_HINT = /\b(contagion|contagio|essence drain|drenar esencia|dark effigy|efigie oscura|despair|desesperacion|withering presence|presencia marchitante|wither|marchitar)\b/;
const MINION_HINT = /\b(skeleton[a-z]*|esquelet[a-z]*|minion[a-z]*|esbirr[a-z]*|spectr[a-z]*|espectr[a-z]*|zombi[a-z]*|raging spirit|espiritu furioso)\b/;
const ELEM_SPELL_HINT = /\b(arc|arco electrico|spark|chispa|fireball|bola de fuego|frostbolt|descarga de escarcha|ice nova|nova de hielo|comet|cometa|flame wall|muro de llamas|lightning conduit|conducto|solar orb|orbe solar)\b/;
const ELEM_ATTACK_HINT = /\b(lightning arrow|flecha electrica|ice shot|disparo helado|lightning rod|pararrayos|explosive shot|disparo explosivo|glacial bolt|virote glacial|storm wave|ola de tormenta|tempest|tempestad)\b/;

export function archetypeLabelFor(archetype: BuildArchetypeId, lang: "es" | "en"): string {
  if (lang === "en") {
    switch (archetype) {
      case "poison_bow": return "poison bow";
      case "poison": return "poison";
      case "bleed": return "bleed";
      case "chaos_dot": return "chaos DoT";
      case "elemental_attack": return "elemental attack";
      case "elemental_spell": return "elemental spell";
      case "minions": return "minion";
      case "physical_melee": return "physical melee";
      default: return "current";
    }
  }
  switch (archetype) {
    case "poison_bow": return "veneno con arco";
    case "poison": return "veneno";
    case "bleed": return "sangrado";
    case "chaos_dot": return "caos con el tiempo";
    case "elemental_attack": return "ataques elementales";
    case "elemental_spell": return "hechizos elementales";
    case "minions": return "esbirros";
    case "physical_melee": return "físico cuerpo a cuerpo";
    default: return "actual";
  }
}

export function detectBuildArchetype(
  profile: CharacterProfile,
  skills?: SynergySkillsInput | null,
): BuildArchetypeId {
  const worn = profile.items.filter(countsForAdvice);
  const hasBow = worn.some(
    (item) => (item.slot === "weapon" || item.slot === "offhand") && BOW_HINT.test(fold(`${item.baseType ?? ""} ${item.name ?? ""}`)),
  );
  const hasMelee = worn.some(
    (item) => item.slot === "weapon" && MELEE_WEAPON_HINT.test(fold(`${item.baseType ?? ""} ${item.name ?? ""}`)),
  );
  const mainName = fold(skills?.mainSkill?.name ?? profile.skills[0]?.mainSkill ?? "");
  const allNames = fold(
    [
      mainName,
      ...(skills?.coherentDamage ?? []).map((s) => s.name),
      ...(skills?.supporting ?? []).map((s) => s.name),
      ...profile.skills.flatMap((s) => [s.mainSkill, ...s.supports.map((sup) => sup.name)]),
    ].join(" "),
  );

  if (POISON_HINT.test(mainName) || (POISON_HINT.test(allNames) && !BLEED_HINT.test(mainName) && !MINION_HINT.test(mainName))) {
    return hasBow ? "poison_bow" : "poison";
  }
  if (MINION_HINT.test(mainName) || (profile.skills.filter((s) => MINION_HINT.test(fold(s.mainSkill))).length >= 2)) {
    return "minions";
  }
  if (BLEED_HINT.test(mainName)) {
    return "bleed";
  }
  if (CHAOS_DOT_HINT.test(mainName) || (CHAOS_DOT_HINT.test(allNames) && !hasBow && !hasMelee)) {
    return "chaos_dot";
  }
  if (ELEM_SPELL_HINT.test(mainName)) {
    return "elemental_spell";
  }
  if (ELEM_ATTACK_HINT.test(mainName)) {
    return "elemental_attack";
  }
  if (hasMelee) {
    return "physical_melee";
  }
  return "general";
}

function hasAnySkill(foldedSkillNames: string, pattern: RegExp): boolean {
  return pattern.test(foldedSkillNames);
}

function hasAnySupport(foldedSupportNames: string, pattern: RegExp): boolean {
  return pattern.test(foldedSupportNames);
}

function weaponDamageProfile(profile: CharacterProfile): {
  hasElemental: boolean;
  hasPhysicalFlat: boolean;
  hasPhysicalPct: boolean;
  hasChaos: boolean;
  hasBow: boolean;
  hasQuiver: boolean;
} {
  const worn = profile.items.filter(countsForAdvice);
  const weapon = worn.find((item) => item.slot === "weapon") ?? null;
  const offhand = worn.find((item) => item.slot === "offhand") ?? null;
  const hasBow =
    (weapon !== null && BOW_HINT.test(fold(`${weapon.baseType ?? ""} ${weapon.name ?? ""}`))) ||
    (offhand !== null && /\b(quiver|carcaj)\b/.test(fold(`${offhand.baseType ?? ""} ${offhand.name ?? ""}`)));
  const hasQuiver = offhand !== null && /\b(quiver|carcaj)\b/.test(fold(`${offhand.baseType ?? ""} ${offhand.name ?? ""}`));

  const lines = weapon ? weapon.modifiers.map((m) => fold(m.text)).join(" | ") : "";
  const stats = weapon?.weaponStats;
  const hasElemental =
    Boolean(stats?.fire || stats?.cold || stats?.lightning) ||
    /\b(adds \d+ to \d+ (fire|cold|lightning) damage|anade \d+ a \d+ de dano de (fuego|hielo|rayo)|dano de (fuego|hielo|rayo))\b/.test(lines);
  const hasPhysicalFlat =
    /\b(adds \d+ to \d+ physical damage|anade \d+ a \d+ de dano fisico)\b/.test(lines);
  const hasPhysicalPct = /\b(\d+ increased physical damage|dano fisico aumentado)\b/.test(lines);
  const hasChaos = Boolean(stats?.chaos) || /\b(chaos damage|dano de caos)\b/.test(lines);
  return { hasElemental, hasPhysicalFlat, hasPhysicalPct, hasChaos, hasBow, hasQuiver };
}

function allocatedNodeSet(profile: CharacterProfile, tree?: PassiveTreeData | null): Set<string> {
  const set = new Set<string>();
  for (const node of profile.passives.allocated) {
    const ref = node.ref.trim();
    if (!ref) continue;
    set.add(ref);
    if (tree) {
      const numMatch = ref.match(/^\d+$/);
      if (numMatch && tree.nodes[ref]) set.add(ref);
    }
  }
  return set;
}

export function analyzeBuildSynergies(params: {
  profile: CharacterProfile;
  skills: SynergySkillsInput;
  tree?: PassiveTreeData | null;
  lang: "es" | "en";
}): BuildSynergyReport {
  const { profile, skills, tree = null, lang } = params;
  const en = lang === "en";
  const archetype = detectBuildArchetype(profile, skills);
  const charLevel = readCharacterLevel(profile).level ?? 0;
  const maxGem = charLevel > 0 ? maxGemLevelFor(charLevel) : 10;

  const foldedSkills = fold(
    [
      skills.mainSkill?.name ?? "",
      ...skills.coherentDamage.map((s) => s.name),
      ...skills.supporting.map((s) => s.name),
      ...profile.skills.map((s) => s.mainSkill),
    ].join(" | "),
  );
  const foldedSupports = fold(profile.skills.flatMap((s) => s.supports.map((sup) => sup.name)).join(" | "));
  const allocated = allocatedNodeSet(profile, tree);
  const weaponInfo = weaponDamageProfile(profile);

  const tips: BuildSynergyTip[] = [];

  if (archetype === "poison_bow" || archetype === "poison") {
    // 1. Límite de acumulaciones de veneno (+1 veneno a la vez)
    const hasEscalatingPoison = hasAnySupport(foldedSupports, /\b(veneno intensificado|escalating poison)\b/);
    const hasPoisonLimitNode = POISON_NOTABLE_IDS.some((id) => allocated.has(id));
    if (!hasEscalatingPoison && !hasPoisonLimitNode) {
      tips.push({
        id: "poison-stack-limit",
        title: en ? "Raise your poison stack limit (+1)" : "Sube tu límite de venenos (+1 a la vez)",
        summary: en
          ? "By default enemies only take 1 poison at a time: Escalating Poison or Building/Stacking Toxins multiplies boss DPS."
          : "Por defecto un enemigo solo sufre 1 veneno a la vez: Veneno intensificado o Toxinas generadoras/acumulativas multiplican tu daño a jefes.",
        detail: en
          ? "In PoE2 a stronger hit overwrites the previous poison unless you raise the limit. Socket Escalating Poison (grade 1 support) on your main skill, or path toward Building Toxins / Stacking Toxins on the tree."
          : "En PoE2 cada golpe sobrescribe el veneno anterior si no subes el límite. Pon «Veneno intensificado» (asistencia de grado 1) en tu habilidad principal o busca «Toxinas generadoras» / «Toxinas acumulativas» en el árbol.",
        kind: "mechanic",
        status: "warning",
      });
    }

    // 2. Daño base del arma (físico y caos, no elemental)
    if (weaponInfo.hasElemental && !weaponInfo.hasChaos && !weaponInfo.hasPhysicalFlat && !weaponInfo.hasPhysicalPct) {
      tips.push({
        id: "poison-weapon-base",
        title: en ? "Your weapon adds elemental damage instead of physical/chaos" : "Tu arma mete daño elemental, que no escala el veneno",
        summary: en
          ? "Poison only scales from physical and chaos hit damage — look for flat/increased physical or chaos and attack speed."
          : "El veneno solo escala del daño físico y de caos del golpe: al cambiar de arma busca daño físico, caos y velocidad de ataque.",
        detail: en
          ? "Fire, cold and lightning rolls on a bow do not increase your base poison damage unless a special mechanic converts them. Prioritise Physical damage, Chaos damage, Attack Speed and +level to projectile skills."
          : "El daño de fuego, hielo o rayo en el arco no aumenta tu veneno base. Prioriza daño físico plano/aumentado, daño de caos, velocidad de ataque y «+ al nivel de habilidades de proyectil».",
        kind: "gear",
        status: "warning",
      });
    }

    // 3. Combo completo de veneno (solo lo que ya tiene nivel de gema para usar y aún no lleva)
    const missingPieces: string[] = [];
    if (maxGem >= 8 && !hasAnySkill(foldedSkills, /\b(heraldo de plaga|herald of plague)\b/)) {
      missingPieces.push(
        en
          ? "Herald of Plague (grade 8, spreads your strongest poison on kill for clear)"
          : "Heraldo de plaga (grado 8, espíritu: propaga tu veneno más fuerte al matar)",
      );
    }
    if (maxGem >= 9 && !hasAnySkill(foldedSkills, /\b(desesperacion|despair)\b/)) {
      missingPieces.push(
        en
          ? "Despair (grade 9 curse, lowers boss chaos resistance)"
          : "Desesperación (grado 9, maldición: baja la resistencia al caos de los jefes)",
      );
    }
    if (archetype === "poison_bow" && maxGem >= 5 && !hasAnySkill(foldedSkills, /\b(crecimiento toxico|toxic growth)\b/)) {
      missingPieces.push(
        en
          ? "Toxic Growth (grade 5, pustules burst for strong boss damage)"
          : "Crecimiento tóxico (grado 5, sus pústulas estallan y ayudan mucho contra jefes)",
      );
    }
    if (
      hasAnySkill(foldedSkills, /\b(flecha de gas|gas arrow)\b/) &&
      charLevel >= 30 &&
      !hasAnySupport(foldedSupports, /\b(mata de viboras|cloud of vipers)\b/)
    ) {
      missingPieces.push(
        en
          ? "Cloud Of Vipers (grade 3 support for Gas Arrow: spawns vipers inside the gas cloud)"
          : "Mata de víboras (asistencia grado 3 para Flecha de gas: saca víboras dentro de la nube)",
      );
    }
    if (charLevel >= 18 && !hasAnySupport(foldedSupports, /\b(plaga pustulosa|bursting plague)\b/)) {
      missingPieces.push(
        en
          ? "Bursting Plague (grade 2 support: stores poison damage as a plague that pops packs)"
          : "Plaga pustulosa (asistencia grado 2: guarda el veneno y estalla al limpiar grupos)",
      );
    }
    if (missingPieces.length > 0) {
      const picked = missingPieces.slice(0, 3);
      tips.push({
        id: "poison-combo",
        title: en ? "Missing poison synergies you can add now" : "Piezas de veneno que aún no llevas",
        summary: en ? picked.slice(0, 2).join(" · ") : picked.slice(0, 2).join(" · "),
        detail: picked.map((line) => `• ${line}`).join("\n"),
        kind: "combo",
        status: "missing",
      });
    }

    // 4. Carcaj multiplicado en arco
    if (archetype === "poison_bow" && weaponInfo.hasBow && !QUIVER_NOTABLE_IDS.some((id) => allocated.has(id))) {
      tips.push({
        id: "bow-quiver-scaling",
        title: en ? "Scale your quiver bonuses (+20%)" : "Multiplica tu carcaj (+20 %)",
        summary: en
          ? "Master Fletching / Wrapped Quiver boost every stat on your quiver — huge value with +projectile levels and physical/chaos damage."
          : "Maestro flechero y Carcaj envuelto suben un 20 % todo lo que da tu carcaj (daño, velocidad y nivel de proyectiles).",
        detail: en
          ? "A good quiver with flat physical/chaos damage, attack speed and +level to projectile skills scales hard once you pick Master Fletching or Wrapped Quiver."
          : "Un buen carcaj con daño físico o de caos, velocidad de ataque y «+ al nivel de habilidades de proyectil» se dispara al coger «Maestro flechero» o «Carcaj envuelto».",
        kind: "tree",
        status: "missing",
      });
    }
  } else if (archetype === "chaos_dot") {
    const hasContagion = hasAnySkill(foldedSkills, /\b(contagio|contagion)\b/);
    const hasEssenceDrain = hasAnySkill(foldedSkills, /\b(drenar esencia|essence drain)\b/);
    if (hasContagion !== hasEssenceDrain) {
      tips.push({
        id: "chaos-ed-contagion",
        title: en ? "Complete the Contagion + Essence Drain combo" : "Completa el combo Contagio + Drenar esencia",
        summary: en
          ? "Essence Drain spreads to nearby packs when combined with Contagion."
          : "Drenar esencia se propaga a todo el grupo cuando lo combinas con Contagio.",
        detail: en
          ? "Add the missing piece of the pair: cast Contagion first and hit the target with Essence Drain so the chaos damage over time jumps on death."
          : "Añade la pieza que te falta: lanza Contagio primero y golpea con Drenar esencia para que el daño de caos salte al morir.",
        kind: "combo",
        status: "missing",
      });
    }
    const missingChaos: string[] = [];
    if (maxGem >= 9 && !hasAnySkill(foldedSkills, /\b(desesperacion|despair)\b/)) {
      missingChaos.push(en ? "Despair (grade 9 curse)" : "Desesperación (grado 9, maldición)");
    }
    if (maxGem >= 4 && !hasAnySkill(foldedSkills, /\b(presencia marchitante|withering presence)\b/)) {
      missingChaos.push(en ? "Withering Presence (grade 4 persistent aura)" : "Presencia marchitante (grado 4, aura)");
    }
    if (maxGem >= 9 && !hasAnySkill(foldedSkills, /\b(efigie oscura|dark effigy)\b/)) {
      missingChaos.push(en ? "Dark Effigy (grade 9 totem for bosses)" : "Efigie oscura (grado 9, tótem para jefes)");
    }
    if (missingChaos.length > 0) {
      tips.push({
        id: "chaos-boss-kit",
        title: en ? "Key chaos DoT pieces missing" : "Piezas clave de caos que te faltan",
        summary: missingChaos.join(" · "),
        detail: missingChaos.map((line) => `• ${line}`).join("\n"),
        kind: "combo",
        status: "missing",
      });
    }
  } else if (archetype === "bleed") {
    if (weaponInfo.hasElemental && !weaponInfo.hasPhysicalFlat && !weaponInfo.hasPhysicalPct) {
      tips.push({
        id: "bleed-weapon-base",
        title: en ? "Bleed scales from physical weapon hits" : "El sangrado solo escala del daño físico",
        summary: en
          ? "Elemental damage on your weapon doesn't raise bleed — prioritise physical damage."
          : "El daño elemental del arma no mejora tu sangrado: prioriza daño físico alto.",
        detail: en
          ? "Look for flat and increased physical damage on your weapon so every hit inflicts a stronger bleed."
          : "Busca daño físico plano y aumentado en tu arma para que cada golpe deje un sangrado mucho más fuerte.",
        kind: "gear",
        status: "warning",
      });
    }
    const missingBleed: string[] = [];
    if (maxGem >= 7 && !hasAnySkill(foldedSkills, /\b(vulnerabilidad|vulnerability)\b/)) {
      missingBleed.push(en ? "Vulnerability (grade 7 curse, lowers armour)" : "Vulnerabilidad (grado 7, baja la armadura)");
    }
    if (maxGem >= 4 && !hasAnySkill(foldedSkills, /\b(heraldo de sangre|herald of blood)\b/)) {
      missingBleed.push(en ? "Herald of Blood (grade 4, helps clear)" : "Heraldo de sangre (grado 4, limpieza)");
    }
    if (missingBleed.length > 0) {
      tips.push({
        id: "bleed-combo",
        title: en ? "Missing bleed support skills" : "Apoyos de sangrado que te faltan",
        summary: missingBleed.join(" · "),
        detail: missingBleed.map((line) => `• ${line}`).join("\n"),
        kind: "combo",
        status: "missing",
      });
    }
  } else if (archetype === "elemental_attack" || archetype === "elemental_spell") {
    const missingElem: string[] = [];
    if (maxGem >= 7 && !hasAnySkill(foldedSkills, /\b(debilidad elemental|elemental weakness)\b/)) {
      missingElem.push(en ? "Elemental Weakness (grade 7 curse for bosses)" : "Debilidad elemental (grado 7, maldición para jefes)");
    }
    if (
      archetype === "elemental_attack" &&
      maxGem >= 4 &&
      !hasAnySkill(foldedSkills, /\b(heraldo de (hielo|trueno|ceniza)|herald of (ice|thunder|ash))\b/)
    ) {
      missingElem.push(
        en
          ? "Herald of Ice / Thunder / Ash (grade 4, matches your element for clear)"
          : "Heraldo de hielo, trueno o ceniza (grado 4, según tu elemento)",
      );
    }
    if (missingElem.length > 0) {
      tips.push({
        id: "elemental-combo",
        title: en ? "Key elemental synergies you can add" : "Sinergias elementales que te faltan",
        summary: missingElem.join(" · "),
        detail: missingElem.map((line) => `• ${line}`).join("\n"),
        kind: "combo",
        status: "missing",
      });
    }
    tips.push({
      id: "elemental-levels",
      title: en ? "Prioritise +skill levels on your weapon" : "Busca «+ al nivel de habilidades» en tu arma",
      summary: en
        ? archetype === "elemental_spell"
          ? "For spells, +level to spell gems is usually the biggest single DPS upgrade."
          : "For bow/crossbow attacks, +level to projectile skills scales hard together with weapon damage."
        : archetype === "elemental_spell"
          ? "En hechizos, «+ al nivel de las gemas de hechizo» suele ser la mayor mejora de daño."
          : "En ataques con arco o ballesta, «+ al nivel de proyectiles» junto a daño del arma escala muchísimo.",
      detail: en
        ? "Check vendors on every level-up for higher-tier bases with +skill levels."
        : "Revisa los vendedores al subir de nivel para encontrar una base más alta con «+ al nivel».",
      kind: "gear",
      status: "missing",
    });
  } else if (archetype === "minions") {
    tips.push({
      id: "minion-spirit",
      title: en ? "Stack Spirit and +minion levels" : "Prioriza espíritu y «+ al nivel de esbirros»",
      summary: en
        ? "Every bit of Spirit on sceptre/body/amulet lets you run more minions at once."
        : "Cada punto de espíritu en cetro, armadura o amuleto te deja llevar más esbirros a la vez.",
      detail:
        maxGem >= 13 && !hasAnySkill(foldedSkills, /\b(clerigo esqueleto|skeleton cleric)\b/)
          ? en
            ? "At your level you can also add Skeleton Cleric (grade 13) to heal and revive your army."
            : "A tu nivel también puedes añadir Clérigo esqueleto (grado 13) para curar y revivir a tus esbirros."
          : en
            ? "Prioritise +level to minion skills on your sceptre and helmet."
            : "Prioriza «+ al nivel de habilidades de esbirro» en cetro y casco.",
      kind: "gear",
      status: "missing",
    });
  } else if (archetype === "physical_melee") {
    const missingPhys: string[] = [];
    if (maxGem >= 7 && !hasAnySkill(foldedSkills, /\b(vulnerabilidad|vulnerability)\b/)) {
      missingPhys.push(en ? "Vulnerability (grade 7 curse)" : "Vulnerabilidad (grado 7, maldición)");
    }
    if (!hasAnySupport(foldedSupports, /\b(brutalidad|brutality|peso|heft)\b/)) {
      missingPhys.push(en ? "Brutality I/II or Heft (pure physical multiplier)" : "Brutalidad I/II o Peso (multiplicador físico)");
    }
    if (missingPhys.length > 0) {
      tips.push({
        id: "phys-melee-kit",
        title: en ? "Big physical melee upgrades" : "Claves de daño físico cuerpo a cuerpo",
        summary: missingPhys.join(" · "),
        detail: missingPhys.map((line) => `• ${line}`).join("\n"),
        kind: "combo",
        status: "missing",
      });
    }
  }

  // Ordenar: avisos y mecánicas primero, luego combos, equipo y árbol. Máximo 3 tips.
  const weight = (tip: BuildSynergyTip) =>
    (tip.status === "warning" ? 0 : 10) +
    (tip.kind === "mechanic" ? 0 : tip.kind === "gear" ? 1 : tip.kind === "combo" ? 2 : 3);
  tips.sort((a, b) => weight(a) - weight(b));

  return {
    archetype,
    archetypeLabel: archetypeLabelFor(archetype, lang),
    tips: tips.slice(0, 3),
  };
}
