/**
 * La habilidad que hace el daño, la primera del personaje (2-12-2026).
 *
 * Toda la web toma la primera habilidad como «la principal»: la regla del
 * motor «Ponle apoyos a tu habilidad principal», el árbol de pasivas y su
 * tarjeta, la revisión rápida. Un código de PoB2 las trae en el orden en que
 * el jugador las fue creando, y a veces la primera es la que da el arma (caso
 * real: la Liche de Luis, con «Descarga de caos» de la varita delante de
 * Drenar esencia y Contagio).
 *
 * Aquí se ordenan una vez, al importar: delante las que hacen el daño
 * (`damageSkillsOf`), en su orden; el resto, como venía. Nada más cambia: ni
 * las gemas, ni sus asistencias, ni sus ids. Las huellas del motor y las del
 * código de PoB2 no miran el orden, así que no invalida nada.
 */
import type { CharacterProfile, SkillSetup } from "../../shared/domain.js";
import { findSkillAnyLang } from "../advice/gemLocale.js";
import { readPobXml } from "../adapters/pobXml.js";
import { damageSkillsOf } from "../mentor/damageSkills.js";
import type { GemKnowledge } from "../mentor/gemQuestion.js";

/** Las habilidades del personaje con las que hacen el daño delante. Sin ninguna reconocida, igual que estaban. */
export function damageSkillsFirst(gems: GemKnowledge, skills: readonly SkillSetup[], profile: CharacterProfile): SkillSetup[] {
  const damage = damageSkillsOf(gems, { ...profile, skills: [...skills] }, "es");
  if (damage.length === 0) return [...skills];
  const slugOf = (setup: SkillSetup) => findSkillAnyLang(gems.data, gems.locale, setup.mainSkill || setup.label)?.slug ?? null;
  const front: SkillSetup[] = [];
  for (const entry of damage) {
    // La misma habilidad dos veces (PoB2 repite la del arma): va delante la que lleva asistencias.
    const same = skills.filter((setup) => slugOf(setup) === entry.skill.slug);
    const chosen = same.reduce<SkillSetup | null>(
      (best, setup) => (best === null || setup.supports.length > best.supports.length ? setup : best),
      null,
    );
    if (chosen && !front.includes(chosen)) front.push(chosen);
  }
  return [...front, ...skills.filter((setup) => !front.includes(setup))];
}

/** Un personaje recién leído de un código de PoB2, con su orden ya puesto y apuntado. */
export function withDamageSkillsFirst(gems: GemKnowledge, profile: CharacterProfile): CharacterProfile {
  if (!profile.pobImport) return profile;
  return {
    ...profile,
    skills: damageSkillsFirst(gems, profile.skills, profile),
    pobImport: { ...profile.pobImport, damageSkillsFirst: true },
  };
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Los personajes guardados antes de este cambio: se ordenan una sola vez, al
 * abrirlos. Si el jugador ya había movido su principal a mano (su primera
 * habilidad no es la primera del código que pegó), se respeta su orden y solo
 * se apunta que ya está mirado.
 */
export function repairStoredSkillOrder(
  gems: GemKnowledge,
  profile: CharacterProfile,
): { profile: CharacterProfile; changed: boolean } {
  const imported = profile.pobImport;
  if (!imported || imported.damageSkillsFirst === true) return { profile, changed: false };
  let untouched = true;
  if (imported.xml && profile.skills[0]) {
    const read = readPobXml(imported.xml);
    const first = read.ok ? read.partial.skills[0]?.mainSkill : undefined;
    if (first) untouched = sameName(first, profile.skills[0].mainSkill);
  }
  return {
    profile: {
      ...profile,
      skills: untouched ? damageSkillsFirst(gems, profile.skills, profile) : profile.skills,
      pobImport: { ...imported, damageSkillsFirst: true },
    },
    changed: true,
  };
}
