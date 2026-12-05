import { readCharacterLevel, type CharacterProfile } from "../../shared/domain.js";
import { sanitizeOverlayLink, type OverlayLink, type OverlayPassive, type OverlayTodo } from "../../shared/overlayLink.js";
import { treeRequestFromProfile } from "../../shared/passiveTreeRequest.js";
import { advisePassiveTree, type TreeKnowledge } from "../advice/passiveTreeAdvisor.js";
import { LIFE_PER_LEVEL } from "../engine/rules.js";
import { gearShortList, resistanceStatus } from "../mentor/gearAdvice.js";
import type { GemKnowledge } from "../mentor/gemQuestion.js";

/**
 * El resumen de un personaje para el overlay de PoE2 (`shared/overlayLink.ts`).
 *
 * Aquí no se decide nada nuevo: cada número y cada frase sale de una regla que
 * la web ya usa (las resistencias llevadas a mapas, la vida orientativa por
 * nivel, «¿qué cambio de mi equipo?» y el consejero del árbol). Solo reglas,
 * sin IA: generarlo no gasta cupo. Siempre en español: el overlay solo existe
 * en español.
 */

const ELEMENT_NAMES = { fire: "fuego", cold: "hielo", lightning: "rayo" } as const;

export interface OverlayLinkDeps {
  gems: GemKnowledge | null;
  tree: TreeKnowledge | null;
}

const listEs = (parts: readonly string[]) => (parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`);

/** Nombre y clase con los que la clave del overlay reconoce al personaje entre los del visitante. */
export function overlaySyncIdentity(profile: Pick<CharacterProfile, "name" | "characterClass" | "ascendancy">): { name: string; className: string } {
  return { name: profile.name.trim() || "Tu personaje", className: (profile.ascendancy ?? profile.characterClass ?? "").trim() };
}

export function buildOverlayLink(profile: CharacterProfile, deps: OverlayLinkDeps, today: Date = new Date(), sync?: string): OverlayLink {
  const levelReading = readCharacterLevel(profile);
  const level = levelReading.known ? levelReading.level : null;
  const status = resistanceStatus(profile);
  const life = typeof profile.life === "number" && profile.life > 0 ? profile.life : null;
  // Quien vive del escudo de energía lleva poca vida a propósito: de ese no se juzga la vida.
  const livesOnShield = typeof profile.energyShield === "number" && life !== null && profile.energyShield > life;
  const lifeTarget = level !== null && life !== null && !livesOnShield ? level * LIFE_PER_LEVEL : null;

  const todo: OverlayTodo[] = [];
  if (status && status.totalMissing > 0) {
    const missing = (["fire", "cold", "lightning"] as const).filter((key) => status.missing[key] > 0);
    todo.push({
      id: `res:${missing.join("+")}`,
      kind: "resistencia",
      text: `Resistencias en mapas: te faltan ${listEs(missing.map((key) => `${status.missing[key]} de ${ELEMENT_NAMES[key]}`))}`,
    });
  }

  const lowLife = life !== null && lifeTarget !== null && life < lifeTarget;
  let passives: OverlayPassive[] = [];
  if (deps.tree && profile.passives.allocated.length > 0) {
    const advice = advisePassiveTree(deps.tree, treeRequestFromProfile(profile, "es"));
    const offence = advice.offence.map((step) => ({ name: step.name, points: step.points }));
    const defence = advice.defence ? [{ name: advice.defence.name, points: advice.defence.points }] : [];
    // Con la vida por debajo de lo orientativo, primero el notable que protege: es el «si mueres mucho» del Mentor.
    const ordered = lowLife ? [...defence, ...offence] : [...offence, ...defence];
    passives = ordered.filter((step, at) => ordered.findIndex((other) => other.name === step.name) === at);
  }

  const gear = gearShortList(deps.gems, profile, lowLife);
  const pieces = gear.filter((item) => item.kind === "equipo");
  const rune = gear.filter((item) => item.kind === "runa");
  const tree: OverlayTodo[] = passives[0]
    ? [
        {
          id: `arbol:${passives[0].name}`,
          kind: "arbol",
          text: `Árbol: ${passives[0].name} (${passives[0].points === 1 ? "1 punto" : `${passives[0].points} puntos`})`,
        },
      ]
    : [];
  // Una cosa de cada tipo delante (una pieza, la runa, la pasiva); las demás piezas, después.
  todo.push(...pieces.slice(0, 1), ...rune, ...tree, ...pieces.slice(1));

  const link = sanitizeOverlayLink({
    v: 1,
    name: profile.name.trim() || "Tu personaje",
    level,
    day: today.toISOString().slice(0, 10),
    res: {
      fire: status?.inMaps.fire ?? null,
      cold: status?.inMaps.cold ?? null,
      lightning: status?.inMaps.lightning ?? null,
      // El caos no lleva la penalización de los actos: va como está en la hoja.
      chaos: profile.resistances.chaos ?? null,
    },
    life,
    lifeTarget,
    todo,
    passives,
    ...(sync !== undefined ? { sync } : {}),
  });
  if (link === null) throw new Error("El resumen para el overlay no tiene la forma esperada.");
  return link;
}
