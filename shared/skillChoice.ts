/**
 * Elegir habilidades: con qué arma sale cada una (tarea 16, 27-11-2026).
 *
 * Los datos son los de las tablas de tallado del juego (`cutGroups` en
 * `gems.es.json`): cada habilidad se talla dentro de un grupo. Cinco grupos
 * son un arma de verdad (la habilidad solo vale con esa arma en la mano); tres
 * son escuelas de hechizos, que no piden arma; «Espíritu» son las gemas que
 * reservan espíritu.
 *
 * Aquí no se calcula daño: se dice si una habilidad SE PUEDE usar con un arma.
 */
import { z } from "zod";
import { exportClassName } from "./passiveTree.js";
import { GemAttributeSchema, type AdviceLang } from "./supportGemAdvice.js";

// «Espada», «Daga» y «Trampa» son de la 1.0 (Duelista y Sombra).
export const WEAPON_GROUPS = ["Maza", "Arco", "Lanza", "Ballesta", "Bastón", "Espada", "Daga", "Trampa"] as const;
export type WeaponGroup = (typeof WEAPON_GROUPS)[number];
export const SPELL_GROUPS = ["Elemental", "Ocultismo", "Primalismo"] as const;
export type SpellGroup = (typeof SPELL_GROUPS)[number];
export const SPIRIT_GROUP = "Espíritu";

export const isWeaponGroup = (group: string): group is WeaponGroup => (WEAPON_GROUPS as readonly string[]).includes(group);
export const isSpellGroup = (group: string): group is SpellGroup => (SPELL_GROUPS as readonly string[]).includes(group);

/** El nombre del grupo como se le dice al jugador, en minúsculas («con arco»). */
export const GROUP_LABEL: Record<AdviceLang, Record<string, string>> = {
  es: {
    Maza: "maza",
    Arco: "arco",
    Lanza: "lanza",
    Ballesta: "ballesta",
    Bastón: "bastón",
    Espada: "espada",
    Daga: "daga",
    Trampa: "trampa",
    Elemental: "elemental",
    Ocultismo: "ocultismo",
    Primalismo: "primalismo",
    Espíritu: "espíritu",
  },
  en: {
    Maza: "mace",
    Arco: "bow",
    Lanza: "spear",
    Ballesta: "crossbow",
    Bastón: "quarterstaff",
    Espada: "sword",
    Daga: "dagger",
    Trampa: "trap",
    Elemental: "elemental",
    Ocultismo: "occult",
    Primalismo: "primal",
    Espíritu: "spirit",
  },
};

/** Sin tildes ni mayúsculas, con espacios a los lados para buscar palabras enteras. */
const plain = (text: string) =>
  ` ${text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, " ")
    .trim()} `;

// «Ballesta» va antes que «Arco»: en inglés «crossbow» no debe leerse como «bow».
const WEAPON_WORDS: ReadonlyArray<{ group: WeaponGroup; pattern: RegExp }> = [
  { group: "Ballesta", pattern: / (ballestas?|crossbows?) / },
  { group: "Arco", pattern: / (arcos?|bows?) / },
  { group: "Lanza", pattern: / (lanzas?|spears?) / },
  { group: "Bastón", pattern: / (baston|bastones|quarterstaff|quarterstaves) / },
  { group: "Maza", pattern: / (mazas?|mazos?|martillos?|garrotes?|maces?|mauls?|hammers?|clubs?) / },
  { group: "Espada", pattern: / (espadas?|espadones?|mandobles?|swords?|greatswords?) / },
  { group: "Daga", pattern: / (dagas?|punales?|daggers?) / },
  { group: "Trampa", pattern: / (trampas?|traps?) / },
];
/** Armas de quien lanza hechizos: no atan a ninguna habilidad de arma. */
const CASTER_WORDS = / (baculos?|varitas?|cetros?|staff|staves|wands?|sceptres?|scepters?) /;

export interface WeaponRead {
  /** El grupo de habilidades que abre el arma; null si es un arma de hechicero. */
  group: WeaponGroup | null;
  /** Báculo, varita o cetro: hechizos. */
  caster: boolean;
}

/**
 * Qué arma nombra un texto (el nombre de una pieza o una pregunta), o null.
 * Solo reconoce las palabras de arriba: un arma con otro nombre no se adivina.
 */
export function weaponInText(text: string): WeaponRead | null {
  const padded = plain(text);
  for (const entry of WEAPON_WORDS) if (entry.pattern.test(padded)) return { group: entry.group, caster: false };
  return CASTER_WORDS.test(padded) ? { group: null, caster: true } : null;
}

export type SkillWeaponFit =
  /** Habilidad de arma: vale o no con la que se pregunta. `fits` es null si no se sabe qué arma lleva. */
  | { kind: "weapon"; weapons: WeaponGroup[]; fits: boolean | null }
  /** Hechizo: no pide un arma concreta. */
  | { kind: "spell"; school: SpellGroup }
  /** Gema de espíritu. */
  | { kind: "spirit" }
  /** No está en las tablas de tallado: no se sabe con qué arma sale. */
  | { kind: "unknown" };

/** ¿Se puede usar la habilidad con esa arma? Solo con los grupos de tallado. */
export function skillWeaponFit(groups: readonly string[], weapon: WeaponGroup | null): SkillWeaponFit {
  const weapons = groups.filter(isWeaponGroup);
  if (weapons.length > 0) return { kind: "weapon", weapons, fits: weapon === null ? null : weapons.includes(weapon) };
  const school = groups.find(isSpellGroup);
  if (school) return { kind: "spell", school };
  if (groups.includes(SPIRIT_GROUP)) return { kind: "spirit" };
  return { kind: "unknown" };
}

export const SkillChoiceSchema = z.object({
  name: z.string(),
  /** El nombre en el otro idioma: un personaje importado trae sus habilidades en inglés. */
  alias: z.string(),
  /** Nivel de la gema de habilidad sin tallar que hace falta. */
  grade: z.number().int(),
  attribute: GemAttributeSchema.nullable(),
  tags: z.array(z.string()),
  /** Grupos de tallado, con los nombres de `WEAPON_GROUPS` y `SPELL_GROUPS`. */
  groups: z.array(z.string()),
  /** Qué hace, en una frase. */
  summary: z.string(),
  needsShield: z.boolean(),
  /** Gema del avance de la 1.0: aún no está en los archivos del juego y solo hay texto en inglés. */
  preview: z.boolean().optional(),
});
export type SkillChoice = z.infer<typeof SkillChoiceSchema>;

export const SkillChoiceListResponseSchema = z.object({
  skills: z.array(SkillChoiceSchema),
  source: z.string(),
  fetchedAt: z.string(),
});
export type SkillChoiceListResponse = z.infer<typeof SkillChoiceListResponseSchema>;

/**
 * Con qué empieza cada clase (7-12-2026): el grupo de tallado de sus primeras
 * habilidades. La clave es el nombre de la clase en el árbol oficial
 * (`exportClassName`). Una clase que no está aquí no tiene lista de inicio:
 * el jugador escribe su habilidad.
 */
export const CLASS_STARTER_GROUP: Readonly<Record<string, WeaponGroup | SpellGroup>> = {
  Warrior: "Maza",
  Ranger: "Arco",
  Huntress: "Lanza",
  Mercenary: "Ballesta",
  Monk: "Bastón",
  Witch: "Ocultismo",
  Sorceress: "Elemental",
  Druid: "Primalismo",
  // 1.0: del avance de poe2db hasta que lleguen los archivos del juego (`server/advice/gemPreview.ts`).
  Duelist: "Espada",
  Shadow: "Daga",
};

/**
 * La segunda arma de una clase: la Sombra empieza con daga y además lleva
 * trampas (web oficial de la 1.0). Solo sirve para decirlo al presentarla; las
 * primeras habilidades siguen saliendo de `CLASS_STARTER_GROUP`.
 */
export const CLASS_SECOND_GROUP: Readonly<Record<string, WeaponGroup>> = {
  Shadow: "Trampa",
};

/**
 * Clases anunciadas que aún no tienen habilidades en los datos (7-12-2026): con
 * qué empiezan, tal como lo dice la web oficial de Grinding Gear Games
 * (pathofexile2.com/es/fullrelease). Sirve para presentarlas en el alta sin
 * inventar su lista. Una clase sale de aquí el día que entra en
 * `CLASS_STARTER_GROUP` (lo vigila `tests/unit/clasesUnoCero.test.ts`).
 * Vacía desde el 8-12-2026: Duelista y Sombra ya tienen sus habilidades, del
 * avance de poe2db.
 */
export const CLASS_ANNOUNCED_START: Readonly<Record<string, { es: string; en: string }>> = {};

/** Con qué empieza una clase anunciada que aún no tiene lista («Duelista» → «espada»), o null. */
export function announcedStartFor(characterClass: string | null | undefined, lang: AdviceLang): string | null {
  const name = exportClassName(characterClass);
  if (!name || CLASS_STARTER_GROUP[name]) return null;
  return CLASS_ANNOUNCED_START[name]?.[lang] ?? null;
}

/** El grupo con el que empieza esa clase («Guerrero» o «Warrior» → «Maza»), o null. */
export function starterGroupFor(characterClass: string | null | undefined): WeaponGroup | SpellGroup | null {
  const name = exportClassName(characterClass);
  return name ? (CLASS_STARTER_GROUP[name] ?? null) : null;
}

/**
 * Las habilidades con las que empieza esa clase: las de su grupo que se
 * tallan con la primera gema sin tallar (nivel 1). Son tres o cuatro. Sin
 * clase reconocida, ninguna.
 */
export function starterSkills(choices: readonly SkillChoice[], characterClass: string | null | undefined): SkillChoice[] {
  const group = starterGroupFor(characterClass);
  if (group === null) return [];
  const inGroup = choices.filter((skill) => skill.groups.includes(group));
  if (inGroup.length === 0) return [];
  const first = Math.min(...inGroup.map((skill) => skill.grade));
  return inGroup.filter((skill) => skill.grade === first).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Etiquetas del juego que dicen cómo se juega una habilidad, con la palabra
 * que se le enseña al jugador. Las demás (AdE, Duración, Repetible…) las lleva
 * casi todo o son de mecánica interna: no presentan una clase.
 */
export const STYLE_TAGS: Readonly<Record<string, Record<AdviceLang, string>>> = {
  Ataque: { es: "ataques", en: "attacks" },
  Hechizo: { es: "hechizos", en: "spells" },
  Esbirro: { es: "esbirros", en: "minions" },
  "Cuerpo a cuerpo": { es: "cuerpo a cuerpo", en: "melee" },
  Proyectil: { es: "proyectiles", en: "projectiles" },
  Embate: { es: "embates", en: "slams" },
  Golpe: { es: "golpes", en: "strikes" },
  Munición: { es: "munición", en: "ammunition" },
  Granada: { es: "granadas", en: "grenades" },
  Transformación: { es: "transformaciones", en: "shapeshifting" },
  Fuego: { es: "fuego", en: "fire" },
  Hielo: { es: "hielo", en: "cold" },
  Rayo: { es: "rayo", en: "lightning" },
  Caos: { es: "caos", en: "chaos" },
  Físico: { es: "daño físico", en: "physical damage" },
};

/** Las mismas etiquetas dichas de UNA habilidad («embate», «hielo»), más las formas del druida. */
const STYLE_ONE: Readonly<Record<string, Record<AdviceLang, string>>> = {
  Hechizo: { es: "hechizo", en: "spell" },
  Esbirro: { es: "esbirros", en: "minions" },
  "Cuerpo a cuerpo": { es: "cuerpo a cuerpo", en: "melee" },
  Proyectil: { es: "proyectil", en: "projectile" },
  Embate: { es: "embate", en: "slam" },
  Golpe: { es: "golpe", en: "strike" },
  Munición: { es: "munición", en: "ammunition" },
  Granada: { es: "granada", en: "grenade" },
  Oso: { es: "oso", en: "bear" },
  Lobo: { es: "lobo", en: "wolf" },
  Guiverno: { es: "guiverno", en: "wyvern" },
  Fuego: { es: "fuego", en: "fire" },
  Hielo: { es: "hielo", en: "cold" },
  Rayo: { es: "rayo", en: "lightning" },
  Caos: { es: "caos", en: "chaos" },
  Físico: { es: "físico", en: "physical" },
};

/**
 * En qué se distingue una habilidad de las otras entre las que se elige
 * (7-12-2026: «¿cómo quieres que sea tu build?»). Son sus etiquetas del juego
 * que no llevan todas las demás: lo que comparten ya lo dice la presentación
 * de la clase. Como mucho tres; ninguna si no se distingue en nada.
 */
export function skillStyle(skill: SkillChoice, siblings: readonly SkillChoice[], lang: AdviceLang): string[] {
  const shared = (tag: string) => siblings.length > 1 && siblings.every((other) => other.tags.includes(tag));
  return skill.tags
    .filter((tag) => STYLE_ONE[tag] !== undefined && !shared(tag))
    .slice(0, 3)
    .map((tag) => STYLE_ONE[tag][lang]);
}

export interface ClassStyle {
  group: WeaponGroup | SpellGroup;
  /** Cuántas habilidades tiene ese grupo en el juego. */
  count: number;
  /** Lo que más se repite entre ellas, de más a menos («ataques», «cuerpo a cuerpo»). Tres, o cuatro si empatan. */
  traits: string[];
  /** La segunda arma de la clase y cuántas habilidades tiene (las trampas de la Sombra). */
  also?: { group: WeaponGroup; count: number };
}

/**
 * Cómo se juega lo que da el arma con la que empieza una clase (7-12-2026: el
 * hermano de Luis pedía que la web presentara cada personaje). Se cuenta: de
 * las habilidades de ese grupo, qué etiquetas del juego llevan más. No dice
 * qué clase es mejor ni calcula daño.
 */
export function classStyle(choices: readonly SkillChoice[], characterClass: string | null | undefined, lang: AdviceLang): ClassStyle | null {
  const group = starterGroupFor(characterClass);
  if (group === null) return null;
  const inGroup = choices.filter((skill) => skill.groups.includes(group));
  if (inGroup.length === 0) return null;
  const counts = new Map<string, number>();
  for (const skill of inGroup) for (const tag of skill.tags) if (STYLE_TAGS[tag]) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  // Lo que lleva menos de una de cada cuatro no define el grupo.
  const ranked = [...counts.entries()].filter(([, count]) => count * 4 >= inGroup.length).sort((a, b) => b[1] - a[1]);
  const cut = ranked[2]?.[1] ?? 0;
  const top = ranked.filter(([, count], index) => index < 3 || count === cut).slice(0, 4);
  const name = exportClassName(characterClass);
  const second = name ? CLASS_SECOND_GROUP[name] : undefined;
  const secondCount = second ? choices.filter((skill) => skill.groups.includes(second)).length : 0;
  return {
    group,
    count: inGroup.length,
    traits: top.map(([tag]) => STYLE_TAGS[tag][lang]),
    ...(second && secondCount > 0 ? { also: { group: second, count: secondCount } } : {}),
  };
}
