/**
 * Con qué pega un monstruo, sacado de las estadísticas de sus habilidades en
 * los archivos del juego. Puro: recibe los nombres de las estadísticas de cada
 * habilidad y devuelve los tipos de daño, de más a menos.
 *
 * Cómo se lee cada habilidad:
 * - un hechizo dice su daño base («spell_minimum_base_fire_damage»);
 * - un ataque no lo dice: pega con físico, que es el daño base de un monstruo;
 * - «…physical_damage_%_to_convert_to_fire = 40» pasa esa parte a fuego;
 * - «base_fire_damage_to_deal_per_minute» es daño con el tiempo (suelo ardiente);
 * - «base_deal_no_damage» y las acciones vacías no pegan.
 *
 * Cada habilidad que pega cuenta lo mismo. No se sabe cuánto usa el jefe cada
 * una ni cuánto daño hace: por eso el resultado dice de qué tipos pega, no
 * cuánto. Una habilidad «es» de un tipo si le da al menos `SKILL_SHARE` de su
 * daño; un tipo se nombra si lo son al menos `MIN_SHARE` de las habilidades
 * que pegan (el yeti: dos golpes de ocho pasan un 30 % a hielo → físico y
 * hielo). Uno suelto entre doce (el géiser de Elzarah) no se nombra.
 */

export type DamageKind = "fisico" | "fuego" | "hielo" | "rayo" | "caos";
export type Ailment = "veneno" | "sangrado";

export interface SkillFacts {
  /** Id de la habilidad activa («melee», «geometry_spell», «empty_action_attack»…). */
  activeSkill: string;
  /** Tipos de la habilidad activa («Attack», «Spell», «Damage»…). */
  types: readonly string[];
  /** Estadísticas de sus conjuntos, con su valor fijo cuando lo tienen. */
  stats: ReadonlyMap<string, number | null>;
}

export interface BossDamage {
  /** De más a menos habilidades. Vacío: no se sabe con qué pega. */
  kinds: DamageKind[];
  ailments: Ailment[];
  /** Cuántas habilidades suyas pegan (para el informe). */
  hits: number;
}

const GAME_KIND: Record<string, DamageKind> = { physical: "fisico", fire: "fuego", cold: "hielo", lightning: "rayo", chaos: "caos" };
const KINDS = Object.keys(GAME_KIND);
/** Un tipo con menos de esta parte de las habilidades que pegan no se nombra. */
export const MIN_SHARE = 0.15;
/** Una habilidad cuenta para un tipo si le da al menos esta parte de su daño. */
export const SKILL_SHARE = 0.25;

const NO_DAMAGE = ["base_deal_no_damage", "spell_skills_deal_no_damage", "base_deal_no_spell_damage"];
const POISON = ["global_poison_on_hit", "base_chance_to_poison_on_hit_%", "chance_to_poison_on_hit_with_attacks_%"];
const BLEED = ["base_chance_to_inflict_bleeding_%", "bleed_on_hit_with_attacks_%", "attacks_inflict_bleeding_on_hit", "local_chance_to_bleed_on_hit_%"];
const CONVERSION = /^(?:(?:active_skill_base|non_skill_base|skill|base)_)?(physical|fire|cold|lightning)_damage_%_to_convert_to_(fire|cold|lightning|chaos)$/;

/** El reparto de una habilidad entre los tipos de daño (suma 1), o null si no pega. */
export function skillShares(skill: SkillFacts): Record<string, number> | null {
  if (NO_DAMAGE.some((stat) => skill.stats.has(stat))) return null;
  if (/^empty_action/.test(skill.activeSkill)) return null;
  const spellBases = KINDS.filter((kind) => skill.stats.has(`spell_minimum_base_${kind}_damage`));
  const overTime = KINDS.filter((kind) => skill.stats.has(`base_${kind}_damage_to_deal_per_minute`));
  const isAttack = skill.types.includes("Attack");
  const shares: Record<string, number> = {};
  if (spellBases.length > 0) for (const kind of spellBases) shares[kind] = 1 / spellBases.length;
  else if (isAttack) shares.physical = 1;
  else if (overTime.length > 0) {
    // Solo daño con el tiempo: ese es su tipo, y no se convierte.
    for (const kind of overTime) shares[kind] = 1 / overTime.length;
    return shares;
  } else return null;

  // Conversiones: primero lo físico a un elemento, luego un elemento a caos.
  for (const from of ["physical", "fire", "cold", "lightning"]) {
    const have = shares[from] ?? 0;
    if (have <= 0) continue;
    const moves = [...skill.stats].flatMap(([stat, value]) => {
      const match = CONVERSION.exec(stat);
      return match && match[1] === from && typeof value === "number" && value > 0 ? [{ to: match[2]!, percent: value }] : [];
    });
    const total = moves.reduce((sum, move) => sum + move.percent, 0);
    if (total <= 0) continue;
    // Más de un 100 % se reparte a escala, como hace el juego.
    const scale = total > 100 ? 100 / total : 1;
    for (const move of moves) {
      const part = (have * move.percent * scale) / 100;
      shares[move.to] = (shares[move.to] ?? 0) + part;
      shares[from] = (shares[from] ?? 0) - part;
    }
  }
  return shares;
}

export function bossDamage(skills: readonly SkillFacts[]): BossDamage {
  const totals: Record<string, number> = {};
  const carriers: Record<string, number> = {};
  let hits = 0;
  for (const skill of skills) {
    const shares = skillShares(skill);
    if (!shares) continue;
    hits += 1;
    for (const [kind, share] of Object.entries(shares)) {
      totals[kind] = (totals[kind] ?? 0) + share;
      if (share >= SKILL_SHARE) carriers[kind] = (carriers[kind] ?? 0) + 1;
    }
  }
  const kinds = Object.entries(totals)
    .filter(([kind]) => hits > 0 && (carriers[kind] ?? 0) / hits >= MIN_SHARE)
    .sort((a, b) => b[1] - a[1] || KINDS.indexOf(a[0]) - KINDS.indexOf(b[0]))
    .map(([kind]) => GAME_KIND[kind]!);
  const has = (names: readonly string[]) => skills.some((skill) => skillShares(skill) !== null && names.some((stat) => skill.stats.has(stat)));
  return { kinds, ailments: [...(has(POISON) ? (["veneno"] as const) : []), ...(has(BLEED) ? (["sangrado"] as const) : [])], hits };
}
