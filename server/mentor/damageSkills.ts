/**
 * Las habilidades que de verdad hacen el daño de un personaje, y las líneas de
 * su equipo que no les llegan (2-12-2026).
 *
 * Caso real: la Liche de Luis, nivel 65, daño de caos con el tiempo. El código
 * de PoB2 trae primero «Descarga de caos», que se la da la varita, y el Mentor
 * la tomaba por «tu gema principal»: «está a nivel 13 y puedes llevarla a 15»,
 * sin nombrarla y sin mirar Drenar esencia ni Contagio. Además una habilidad
 * que da una pieza no se sube con gemas sin tallar.
 *
 * Aquí no se calcula daño. Se mira, con los datos de gemas del juego:
 *  - qué habilidades hacen daño (no maldiciones, auras, esbirros ni curas);
 *  - en cuáles ha puesto asistencias el jugador, que son las que usa;
 *  - cuáles hacen daño con el tiempo y cuáles vienen de una pieza.
 */
import type { CharacterProfile, Item } from "../../shared/domain.js";
import { skillRole } from "../../shared/passiveTreeAdvice.js";
import type { AdviceLang, GemSkill } from "../../shared/supportGemAdvice.js";
import { findSkillAnyLang, localizeSkill } from "../advice/gemLocale.js";
import { lineNeeds } from "./gearSkillFit.js";
import type { GemKnowledge } from "./gemQuestion.js";

export interface DamageSkill {
  /** La habilidad en los datos del juego (en español). */
  skill: GemSkill;
  /** Su nombre en el idioma de la respuesta. */
  name: string;
  /** Nivel de la gema, si se sabe. */
  level: number | null;
  /** Cuántas asistencias le ha puesto el jugador. */
  supports: number;
  /** Hace daño con el tiempo (degenerativo, «por segundo»). */
  overTime: boolean;
  /** La pieza que la da («Grants Skill: Level 13 Chaos Bolt»): su nivel no se sube con gemas. */
  grantedBy: string | null;
}

const DEALS_DAMAGE = /inflig\w*[^.|]*\bdaño\b|\bdaño\b[^.|]*por segundo/i;
const OVER_TIME = /\bdaño\b[^.|]*por segundo|degenerativ/i;
/** «Grants Skill: Level 13 Chaos Bolt», «Otorga la habilidad: Descarga de caos de nivel 13». */
const GRANTS_SKILL = /^(?:grants skill|otorga (?:la )?habilidad):\s*(.+)$/i;

const gemText = (skill: GemSkill) => [skill.description, ...skill.effects].join(" | ");

/** ¿Hace daño por sí misma? Un ataque siempre; un hechizo, si su texto lo dice. */
function dealsDamage(skill: GemSkill): boolean {
  // Un heraldo o una barrera llevan la etiqueta «Ataque» o «Hechizo», pero van
  // siempre puestos y acompañan: no son con lo que pega el personaje (2-12-2026,
  // el personaje de ejemplo: «Heraldo de trueno» salía como su habilidad de daño).
  if (skill.tags.includes("Persistente")) return false;
  if (skillRole({ name: skill.name, tags: skill.tags, description: gemText(skill), main: false }) !== "damage") return false;
  return skill.tags.includes("Ataque") || DEALS_DAMAGE.test(gemText(skill));
}

/** Las habilidades que dan las piezas del personaje, con la pieza que las da. */
function grantedSkills(gems: GemKnowledge, items: readonly Item[]): Map<string, string> {
  const granted = new Map<string, string>();
  for (const item of items) {
    for (const raw of (item.rawText ?? "").split(/\r\n?|\n/)) {
      const match = GRANTS_SKILL.exec(raw.trim());
      if (!match) continue;
      const named = match[1]!
        .replace(/\b(?:level|nivel)\s+\d+\b/gi, " ")
        .replace(/\bde\s*$/i, " ")
        .replace(/\s+/g, " ")
        .trim();
      const skill = findSkillAnyLang(gems.data, gems.locale, named);
      if (skill && !granted.has(skill.slug)) granted.set(skill.slug, item.name);
    }
  }
  return granted;
}

/** La pieza del personaje que le da esta habilidad, o null si es una gema suya (o no se sabe). */
export function grantingItemOf(gems: GemKnowledge, profile: CharacterProfile | null, skill: GemSkill): string | null {
  return profile ? (grantedSkills(gems, profile.items).get(skill.slug) ?? null) : null;
}

/**
 * Las habilidades de daño del personaje, de la que más asistencias lleva a la
 * que menos. Si alguna lleva asistencias, solo esas: son en las que el jugador
 * ha invertido. Sin ninguna con asistencias (un personaje escrito a mano),
 * todas las que hacen daño.
 */
export function damageSkillsOf(gems: GemKnowledge, profile: CharacterProfile | null, lang: AdviceLang): DamageSkill[] {
  if (!profile) return [];
  const granted = grantedSkills(gems, profile.items);
  const bySlug = new Map<string, DamageSkill>();
  for (const setup of profile.skills) {
    const skill = findSkillAnyLang(gems.data, gems.locale, setup.mainSkill || setup.label);
    if (!skill || !dealsDamage(skill)) continue;
    const entry: DamageSkill = {
      skill,
      name: localizeSkill(skill, lang, gems.locale).name,
      level: typeof setup.level === "number" && setup.level > 0 ? setup.level : null,
      supports: setup.supports.length,
      overTime: OVER_TIME.test(gemText(skill)),
      grantedBy: granted.get(skill.slug) ?? null,
    };
    const seen = bySlug.get(skill.slug);
    // La misma habilidad dos veces (PoB repite la del arma): vale la que lleva asistencias.
    if (!seen || entry.supports > seen.supports) bySlug.set(skill.slug, { ...entry, level: entry.level ?? seen?.level ?? null });
  }
  const all = [...bySlug.values()];
  const invested = all.filter((entry) => entry.supports > 0);
  const chosen = invested.length > 0 ? invested : all;
  // Estable: a igualdad de asistencias, las de gema antes que la que da una pieza.
  return chosen
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        b.entry.supports - a.entry.supports ||
        Number(a.entry.grantedBy !== null) - Number(b.entry.grantedBy !== null) ||
        a.index - b.index,
    )
    .map(({ entry }) => entry);
}

/** Con qué pega el personaje, visto en sus habilidades de daño y en lo que lleva. */
export interface PlayStyle {
  /** Alguna de sus habilidades de daño es un hechizo. */
  spells: boolean;
  /** Alguna es un ataque. */
  attacks: boolean;
  /** Lleva alguna gema de esbirros (aunque sean de apoyo). */
  minions: boolean;
  /** El elemento de sus habilidades de daño, si casi todas comparten uno. */
  element: "Caos" | "Fuego" | "Hielo" | "Rayo" | "Físico" | null;
  /** Se sabe algo: hay al menos una habilidad de daño reconocida. */
  known: boolean;
}

const ELEMENTS = ["Caos", "Fuego", "Hielo", "Rayo", "Físico"] as const;

export function playStyleOf(gems: GemKnowledge, profile: CharacterProfile | null, damage: readonly DamageSkill[]): PlayStyle {
  const minions = (profile?.skills ?? []).some((setup) =>
    findSkillAnyLang(gems.data, gems.locale, setup.mainSkill || setup.label)?.tags.includes("Esbirro"),
  );
  const counts = ELEMENTS.map((element) => ({
    element,
    count: damage.filter((entry) => entry.skill.tags.includes(element)).length,
  })).sort((a, b) => b.count - a.count);
  const top = counts[0]!;
  return {
    spells: damage.some((entry) => entry.skill.tags.includes("Hechizo")),
    attacks: damage.some((entry) => entry.skill.tags.includes("Ataque")),
    minions,
    // «Casi todas»: más de la mitad, y sin empate con otro elemento.
    element: damage.length > 0 && top.count * 2 > damage.length && top.count > (counts[1]?.count ?? 0) ? top.element : null,
    known: damage.length > 0,
  };
}

/**
 * Las líneas de una pieza limpias para leerlas: sin las marcas de PoB2
 * («{enchant}{rune}»), sin sus rangos («<ModRange…/>»), sin la línea que
 * nombra la runa y sin las de «Bonded:», que solo cuentan con una ascendencia
 * concreta.
 */
export function readableLines(item: Pick<Item, "modifiers">): string[] {
  const lines: string[] = [];
  for (const modifier of item.modifiers) {
    for (const raw of modifier.text.split("\n")) {
      const line = raw.replace(/\{[a-z_]+\}/gi, "").replace(/\s+/g, " ").trim();
      if (!line || line.startsWith("<") || /^(?:rune|runa|bonded|vinculad[oa]):/i.test(line)) continue;
      if (!lines.includes(line)) lines.push(line);
    }
  }
  return lines;
}

export type WastedReason = "attack" | "spell" | "minion" | "rarity";

export interface WastedLine {
  line: string;
  item: string;
  slot: Item["slot"];
  reason: WastedReason;
}

const RARITY_LINE = /rareza de los objetos|rarity of items/i;
const WORN: ReadonlySet<Item["slot"]> = new Set([
  "weapon",
  "offhand",
  "helmet",
  "body",
  "gloves",
  "boots",
  "belt",
  "amulet",
  "ring1",
  "ring2",
]);

/** ¿Por qué esta línea no le sirve a este personaje? null: le sirve, o no se sabe. */
export function wastedReason(line: string, style: PlayStyle): WastedReason | null {
  if (RARITY_LINE.test(line)) return "rarity";
  if (!style.known) return null;
  const needs = lineNeeds(line);
  if (needs.includes("Esbirro")) return style.minions ? null : "minion";
  if (needs.includes("Ataque") && !style.attacks) return "attack";
  if (needs.includes("Hechizo") && !style.spells) return "spell";
  return null;
}

/** Las líneas de lo que lleva puesto que no le llegan a su forma de pegar (la rareza va aparte). */
export function wastedGearLines(profile: CharacterProfile | null, style: PlayStyle): WastedLine[] {
  const out: WastedLine[] = [];
  for (const item of profile?.items ?? []) {
    if (!WORN.has(item.slot)) continue;
    for (const line of readableLines(item)) {
      const reason = wastedReason(line, style);
      if (reason !== null) out.push({ line, item: item.name, slot: item.slot, reason });
    }
  }
  return out;
}
