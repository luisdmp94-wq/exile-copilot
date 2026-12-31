/**
 * «¿Por dónde sigo en el árbol?»: los próximos notables de un personaje.
 *
 * Las reglas eligen siempre (nada de IA): cada línea de un nodo se puntúa
 * según lo que usa el personaje (sus habilidades, su arma, si va de vida o de
 * escudo) y cada notable vale lo que dan él y el camino, dividido entre los
 * puntos que cuesta. Se eligen de uno en uno: el segundo ya cuenta con el
 * camino del primero, así el orden que se enseña es el que se puede seguir.
 *
 * Las líneas se leen en inglés (el texto oficial del export de GGG); lo que
 * se enseña al jugador va en su idioma.
 */
import {
  RESISTANCE_LABELS,
  RESISTANCE_LABELS_EN,
  type ResistanceKind,
} from "./domain.js";
import {
  nodeName,
  nodeStats,
  pathTo,
  reachFrom,
  type TreeGraph,
  type TreeNodeData,
} from "./passiveTree.js";
import { isRangedOnlyWeapons } from "./pobAutoConfig.js";

export type TreeLang = "es" | "en";

export type Family =
  | "chaos"
  | "fire"
  | "cold"
  | "lightning"
  | "physical"
  | "spell"
  | "attack"
  | "melee"
  | "projectile"
  | "area"
  | "minion"
  | "dot"
  | "poison"
  | "bleed"
  | "ignite"
  | "curse"
  | "duration"
  | "totem"
  | "companion"
  | "grenade"
  | "herald"
  | "warcry"
  | "banner"
  | "plant"
  | "shapeshift"
  | "offering"
  | "trigger"
  | "spirit"
  | "mark"
  | "slow"
  | "stun";

export type WeaponKind =
  | "wand"
  | "staff"
  | "sceptre"
  | "focus"
  | "shield"
  | "bow"
  | "crossbow"
  | "mace"
  | "sword"
  | "axe"
  | "dagger"
  | "claw"
  | "spear"
  | "flail"
  | "quarterstaff"
  | "talisman";

export type DefenceStyle = "life" | "energyShield" | "hybrid";

export type ElementalResistanceKind = Exclude<ResistanceKind, "chaos">;

export interface ElementalResistancesInput {
  fire: number | null;
  cold: number | null;
  lightning: number | null;
  chaos?: number | null;
}

export interface ElementalResistGap {
  /** La resistencia elemental más baja que está por debajo del mínimo de su fase. */
  worst: ElementalResistanceKind;
  /** Su valor actual (p. ej. -18). */
  value: number;
  /** El mínimo exigible en esta fase del juego (30 % actos, 50 % actos finales, 75 % mapas). */
  floor: number;
  /** Cuántos puntos le faltan para llegar al mínimo de la fase. */
  deficit: number;
  /** Está por debajo de 0 %: peligro directo de morir de un golpe de ese elemento. */
  negative: boolean;
  /** Déficit de cada resistencia elemental que esté por debajo del mínimo. */
  deficits: Partial<Record<ElementalResistanceKind, number>>;
}

/** Mínimo razonable de resistencia elemental según la fase del personaje. */
export function elementalResistFloor(level: number | null | undefined): number {
  if (typeof level === "number" && Number.isFinite(level)) {
    if (level >= 65) return 75;
    if (level >= 50) return 50;
  }
  return 30;
}

const ELEMENTAL_ORDER: readonly ElementalResistanceKind[] = ["fire", "cold", "lightning"];

/**
 * Detecta si alguna resistencia elemental conocida está por debajo del mínimo de
 * la fase y devuelve el agujero más urgente (la más baja primero).
 * `null` en una resistencia significa «no se sabe», nunca `0 %`.
 */
export function worstElementalResistGap(
  resistances: ElementalResistancesInput | null | undefined,
  level: number | null | undefined,
): ElementalResistGap | null {
  if (!resistances) return null;
  const floor = elementalResistFloor(level);
  const deficits: Partial<Record<ElementalResistanceKind, number>> = {};
  let worst: ElementalResistanceKind | null = null;
  let worstValue = Infinity;
  for (const kind of ELEMENTAL_ORDER) {
    const raw = resistances[kind];
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    if (raw < floor) {
      deficits[kind] = floor - raw;
      if (raw < worstValue) {
        worst = kind;
        worstValue = raw;
      }
    }
  }
  if (worst === null) return null;
  return {
    worst,
    value: Math.round(worstValue),
    floor,
    deficit: floor - worstValue,
    negative: worstValue < 0,
    deficits,
  };
}

/** Una habilidad del personaje, ya con sus etiquetas del juego en español. */
export interface TreeSkill {
  /** Nombre en el idioma de la respuesta. */
  name: string;
  tags: string[];
  /** Descripción y efectos de la gema, en cualquier idioma. */
  description: string;
  main: boolean;
  /** Nombre interno de la gema («Herald_of_Plague»): dice qué heraldo lleva. */
  slug?: string;
  /** Solo aporta condiciones (señal, ralentización), no familias de daño propias. */
  conditionOnly?: boolean;
}

export interface TreeAdviceContext {
  skills: TreeSkill[];
  weapons: WeaponKind[];
  /** null = no se sabe: se supone vida, con menos peso. */
  defence: DefenceStyle | null;
  /** Lleva armadura o evasión en el equipo. */
  usesArmour: boolean;
  usesEvasion: boolean;
  lang: TreeLang;
  /** Nivel real del personaje, si se conoce, para exigir el mínimo de resistencias de su fase. */
  level?: number | null;
  /** Resistencias actuales conocidas del personaje (`null` = desconocida). */
  resistances?: ElementalResistancesInput | null;
  /** Pasivas ya asignadas que ralentizan o lisian por sí mismas (p. ej. «Toxinas incapacitantes»). */
  allocatedSlowSources?: string[];
}

export interface TreeSuggestion {
  key: string;
  name: string;
  /** Lo que hay que escribir en «Busca aquí» del árbol del juego. */
  search: string;
  stats: string[];
  /** Puntos nuevos para llegar desde lo anterior (el notable incluido). */
  points: number;
  /** Los nodos que hay que coger, en orden; el último es el notable. */
  path: string[];
  /** Lo que se coge por el camino, agrupado: «4 × 8% de daño de caos aumentado». */
  onTheWay: Array<{ count: number; text: string }>;
  reasons: string[];
  kind: "offence" | "defence";
}

export interface TreeAdvice {
  offence: TreeSuggestion[];
  defence: TreeSuggestion | null;
}

// ---------------------------------------------------------------------------
// Qué usa el personaje
// ---------------------------------------------------------------------------

const TAG_FAMILY: Record<string, Family[]> = {
  caos: ["chaos"],
  fuego: ["fire"],
  hielo: ["cold"],
  rayo: ["lightning"],
  fisico: ["physical"],
  hechizo: ["spell"],
  ataque: ["attack"],
  "cuerpo a cuerpo": ["melee"],
  proyectil: ["projectile"],
  ade: ["area"],
  duracion: ["duration"],
  totem: ["totem"],
  companero: ["companion"],
  granada: ["grenade"],
  heraldo: ["herald"],
  "grito de guerra": ["warcry"],
  estandarte: ["banner"],
  planta: ["plant"],
  transformacion: ["shapeshift"],
  oso: ["shapeshift"],
  lobo: ["shapeshift"],
  guiverno: ["shapeshift"],
};

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export type SkillRole = "damage" | "minion" | "curse" | "reserve";

/** Qué hace la habilidad: daño, esbirros, maldición o algo que se deja puesto. */
export function skillRole(skill: TreeSkill): SkillRole {
  const tags = skill.tags.map(fold);
  if (tags.includes("maldicion")) return "curse";
  if (tags.includes("esbirro")) return "minion";
  const dealsDamage = tags.some((tag) => tag === "ataque" || tag === "hechizo");
  if (!dealsDamage && (tags.includes("persistente") || tags.includes("metahabilidad") || tags.includes("aura"))) {
    return "reserve";
  }
  return "damage";
}

export interface BuildProfile {
  weights: Partial<Record<Family, number>>;
  /** Habilidades que se benefician de cada familia, para explicar el porqué. */
  skillsBy: Partial<Record<Family, string[]>>;
  /** Su daño es sobre todo con el tiempo: los críticos le sirven poco. */
  mostlyDot: boolean;
  /** Los heraldos que lleva puestos: «herald of plague» → su nombre para el jugador. */
  heralds: Record<string, string>;
  /** Agujero urgente de resistencia elemental, si existe. */
  resistGap: ElementalResistGap | null;
  ctx: TreeAdviceContext;
}

export function buildProfile(ctx: TreeAdviceContext): BuildProfile {
  const weights: Partial<Record<Family, number>> = {};
  const skillsBy: Partial<Record<Family, string[]>> = {};
  const add = (family: Family, weight: number, skill: string) => {
    weights[family] = Math.max(weights[family] ?? 0, weight);
    const list = skillsBy[family] ?? [];
    if (!list.includes(skill)) list.push(skill);
    skillsBy[family] = list;
  };
  const hasMain = ctx.skills.some((skill) => skill.main && !skill.conditionOnly && skillRole(skill) === "damage");
  let dotMain = false;
  const heralds: Record<string, string> = {};
  for (const skill of ctx.skills) {
    const role = skillRole(skill);
    const tags = skill.tags.map(fold);
    const text = fold(`${skill.name} ${skill.description}`);
    // Lo que hace que una condición del árbol se cumpla (3-12-2026: la arquera
    // de veneno de Luis lleva señal, enredaderas y Heraldo de plaga, y el
    // consejero no contaba ningún nodo «contra señalados» ni «con el heraldo»).
    // La señal va sobre un solo enemigo, pero es el que importa: el jefe o el raro.
    if (tags.includes("senal") || tags.includes("marca") || tags.includes("mark")) add("mark", 0.85, skill.name);
    if (/ralentiz|entumec|lisia|enfria|\bslow|\bhinder|\bmaim|\bchill/.test(text)) add("slow", 0.85, skill.name);
    const herald = /^herald[_ ]of[_ ]([a-z]+)$/i.exec(skill.slug ?? "");
    if (herald) heralds[`herald of ${herald[1].toLowerCase()}`] = skill.name;
    if (skill.conditionOnly) continue;
    if (/ofrenda|offering/.test(fold(skill.name))) add("offering", 1, skill.name);
    // «Lanzar al…» y demás metahabilidades que activan hechizos.
    if (tags.includes("metahabilidad") && /\bactiva|trigger/.test(text)) add("trigger", 0.8, skill.name);
    if (role === "curse") {
      add("curse", 0.8, skill.name);
      continue;
    }
    if (role === "minion") {
      // Si tu daño es un hechizo o un ataque, los esbirros de otra gema son de
      // apoyo (Exhumar para los cadáveres): sus notables no van los primeros
      // (2-12-2026: «Enjambre mortal» encabezaba la lista de una Liche de caos).
      add("minion", skill.main || !hasMain ? 1 : 0.3, skill.name);
      add("spirit", 0.6, skill.name);
      continue;
    }
    if (role === "reserve") {
      add("spirit", 0.6, skill.name);
      continue;
    }
    const weight = skill.main || !hasMain ? 1 : 0.6;
    for (const tag of tags) for (const family of TAG_FAMILY[tag] ?? []) add(family, weight, skill.name);
    const dot = /con el tiempo|por segundo|degenerativ|marchit|envenen|veneno|ignici|sangrad|over time|per second|wither|poison|ignite|bleed/.test(text);
    if (dot) {
      add("dot", weight, skill.name);
      if (skill.main) dotMain = true;
    }
    // Las que dicen que aturden: sirve para explicar los nodos «contra enemigos aturdidos».
    if (/aturd|\bstun/.test(text)) add("stun", weight, skill.name);
    // Lo que solo propaga un estado no lo aplica: Contagio, en la 1.0, «cada veneno
    // que se propaga…», y una bruja de caos no envenena (12-12-2026).
    const applies = text.replace(/[^.]*\b(?:se propagan?|spreads?)\b[^.]*/g, "");
    if (/envenen|veneno|poison/.test(applies)) add("poison", weight, skill.name);
    if (/sangrad|bleed/.test(applies)) add("bleed", weight, skill.name);
    if (/ignici|ignite/.test(applies)) add("ignite", weight, skill.name);
  }
  for (const source of ctx.allocatedSlowSources ?? []) {
    add("slow", 0.85, source);
  }
  const resistGap = worstElementalResistGap(ctx.resistances, ctx.level);
  return { weights, skillsBy, mostlyDot: dotMain, heralds, resistGap, ctx };
}

// ---------------------------------------------------------------------------
// Cuánto vale una línea
// ---------------------------------------------------------------------------

/** Cosas que una línea exige tener para servir de algo. */
const REQUIRES: Array<[RegExp, Family]> = [
  [/\bminions?\b/, "minion"],
  [/\btotems?\b|\bballista/, "totem"],
  [/\bcompanions?\b/, "companion"],
  [/\bgrenades?\b/, "grenade"],
  [/\bheralds?\b/, "herald"],
  [/\bwarcr(y|ies)\b/, "warcry"],
  [/\bbanners?\b|\bglory\b/, "banner"],
  [/\bplant\b/, "plant"],
  [/\btriggered\b/, "trigger"],
  [/\bofferings?\b/, "offering"],
  [/\bshapeshift|\bbear\b|\bwolf\b|\bwyvern\b/, "shapeshift"],
  [/\bpoison/, "poison"],
  [/\bbleed/, "bleed"],
  [/\bignite/, "ignite"],
  [/\battacks?\b|\baccuracy\b/, "attack"],
  [/\bmelee\b|\bstrikes?\b/, "melee"],
  [/\bspells?\b|\bcast speed\b/, "spell"],
  [/\bprojectiles?\b/, "projectile"],
  // «Contra enemigos señalados», «las habilidades de señal»: hace falta una señal.
  [/\bmark(ed|s)?\b/, "mark"],
  [/\bslowed enemies\b/, "slow"],
];

const WEAPON_WORDS: Array<[RegExp, WeaponKind]> = [
  [/\bquarterstaff|\bquarterstaves\b/, "quarterstaff"],
  [/\bcrossbows?\b/, "crossbow"],
  [/\bbows?\b/, "bow"],
  [/\bmaces?\b/, "mace"],
  [/\bswords?\b/, "sword"],
  [/\baxes?\b/, "axe"],
  [/\bdaggers?\b/, "dagger"],
  [/\bclaws?\b/, "claw"],
  [/\bspears?\b/, "spear"],
  [/\bflails?\b/, "flail"],
  [/\btalismans?\b/, "talisman"],
  [/\bwands?\b/, "wand"],
  [/\bsceptres?\b/, "sceptre"],
  [/\bfoci\b|\bfocus\b/, "focus"],
  [/\bholding a shield\b|\bwith a shield\b|\bshields? raised\b|\braised shield\b|\bparry|\bblock\b/, "shield"],
];

/** Cosas que el consejero no sabe valorar: no se recomiendan. */
const NEVER =
  /\bthorns\b|\brage\b|\bfrenzy charge|\bpower charge|\bendurance charge|\bdual wield|\bunarmed\b|\btwo handed\b|\bone handed\b|\bvolatility\b|\bincision\b|\binfusion\b|\bremnants?\b|\binvocat|\bherald\b|\bmeta\b|\bpresence\b|\bsurrounded\b|\bstationary\b|\bwhile moving\b|\bcharm|\bcosts? life\b|\blife costs?\b|\bsacrific|\bcombo\b/;

const ELEMENTS: Array<[RegExp, Family[]]> = [
  [/\bchaos\b/, ["chaos"]],
  [/\bfire\b/, ["fire"]],
  [/\bcold\b/, ["cold"]],
  [/\blightning\b/, ["lightning"]],
  [/\bphysical\b/, ["physical"]],
  [/\belemental\b/, ["fire", "cold", "lightning"]],
];

export interface LineValue {
  offence: number;
  defence: number;
  /** Qué hace por el personaje, para el porqué. */
  reasons: ReasonId[];
}

export type ReasonId =
  | "level"
  | "damage"
  | "curse"
  | "duration"
  | "minion"
  | "area"
  | "castSpeed"
  | "attackSpeed"
  | "crit"
  | "projectile"
  | "life"
  | "energyShield"
  | "resist"
  | "urgentResist"
  | "armour"
  | "evasion"
  | "spirit"
  | "mana"
  | "speed"
  | "poison"
  | "bleed"
  | "ignite"
  | "mark"
  | "slow"
  | "herald";

const NONE: LineValue = { offence: 0, defence: 0, reasons: [] };

/** Condiciones que el personaje cumple porque lleva la habilidad que las provoca. */
const MET_CONDITIONS: Array<[RegExp, "mark" | "slow"]> = [
  [/\bmarked enemies\b|\benemies you mark\b/, "mark"],
  [/\bslowed enemies\b/, "slow"],
];

export function lineValue(rawLine: string, build: BuildProfile): LineValue {
  let line = rawLine.toLowerCase();
  const { weights, ctx } = build;
  const met: ReasonId[] = [];
  // «…mientras estás afectado por Heraldo de plaga»: si lo lleva puesto, la
  // línea vale entera, como si no tuviera condición; si no, nada.
  const herald = /\s*\bwhile affected by (herald of [a-z]+|a herald)\b/.exec(line);
  if (herald) {
    const worn = herald[1] === "a herald" ? Object.keys(build.heralds).length > 0 : herald[1] in build.heralds;
    if (!worn) return NONE;
    line = line.replace(herald[0], "");
    met.push("herald");
  }
  if (NEVER.test(line)) return NONE;
  // Con arma a distancia (arco, ballesta o varita) no se pelea pegado a <2-3 m:
  // evita recomendar trampas de corto alcance como «La bolsa o la vida».
  if (
    isRangedOnlyWeapons(ctx.weapons) &&
    /\bwithin [123](?:\.\d+)?\s*m(?:etres?)?\b|\bat close range\b/.test(line)
  ) {
    return NONE;
  }

  // Lo que dura menos o pega menos «sobre ti» es defensa, la uses tú o no.
  const onYou = /\bon you\b/.test(line);
  // Requisitos: si falta alguno, la línea no sirve.
  let requirement = 1;
  for (const [pattern, family] of REQUIRES) {
    if (!onYou && pattern.test(line)) requirement = Math.min(requirement, weights[family] ?? 0);
  }
  for (const [pattern, reason] of MET_CONDITIONS) if (pattern.test(line)) met.push(reason);
  for (const [pattern, weapon] of WEAPON_WORDS) {
    if (pattern.test(line) && !ctx.weapons.includes(weapon)) return NONE;
  }
  const minionLine = /\bminions?\b/.test(line);
  if (requirement === 0) return NONE;
  const value = signed(line, scaleConditional(line, scaleSize(line, lineValueCore(line, build, requirement, minionLine))));
  // El porqué dice también qué condición cumple el personaje, y con qué.
  return value.offence > 0 && met.length > 0 ? { ...value, reasons: [...value.reasons, ...met] } : value;
}

/** Veneno, sangrado y quemadura: el daño con el tiempo que dejan los golpes. */
const AILMENTS: Array<[RegExp, "poison" | "bleed" | "ignite"]> = [
  [/\bpoisons?\b/, "poison"],
  [/\bbleeding\b|\bbleeds?\b/, "bleed"],
  [/\bignites?\b/, "ignite"],
];

/**
 * «Magnitud del veneno que aplicas aumentada un 20 %»: para quien vive del
 * veneno o del sangrado es lo que más sube su daño, y antes no contaba nada
 * (una exploradora de veneno recién empezada no recibía ni un nodo de veneno).
 * Devuelve null si la línea no va de eso o el personaje no usa ese estado.
 */
function ailmentValue(line: string, build: BuildProfile): { value: number; reason: ReasonId } | null {
  // Los que no hacen daño, los elementales y «en las bestias» no son esto.
  if (/\bnon-damaging\b|\belemental ailments?\b|\bflammability\b|\bthreshold\b|\bon beasts\b/.test(line)) return null;
  const { weights } = build;
  const named = AILMENTS.filter(([pattern]) => pattern.test(line)).map(([, family]) => family);
  // «Estados alterados» a secas: cuenta por el que más use.
  const pool = named.length > 0 ? named : /\bailments\b/.test(line) ? AILMENTS.map(([, family]) => family) : [];
  let family: "poison" | "bleed" | "ignite" | null = null;
  for (const candidate of pool) {
    if ((weights[candidate] ?? 0) > (family === null ? 0 : (weights[family] ?? 0))) family = candidate;
  }
  if (family === null) return null;
  // Las líneas que nombran el estado ya pasaron por los requisitos; las de «estados» en general, no.
  const weight = named.length > 0 ? 1 : (weights[family] ?? 0);
  let base: number;
  if (/\bcan be affected by \+\d+ of your\b/.test(line)) base = 1.4;
  else if (/\bmagnitude\b/.test(line)) base = 1.1;
  else if (/\bdeal damage \d+% faster\b/.test(line)) base = 0.8;
  else if (/\bduration\b/.test(line)) {
    const pct = /(\d+)%\s+increased\b/.exec(line);
    const size = pct ? Math.min(1.85, Math.max(0.8, Number(pct[1]) / 20)) : 1;
    base = 0.6 * size;
  }
  else if (/\bchance to\b/.test(line)) base = 0.25;
  else return null;
  // Solo el primer veneno de cada enemigo, o solo con críticos: la mitad o menos.
  if (/\bnot poisoned\b|\bnot bleeding\b/.test(line)) base *= 0.5;
  if (/\bcritical hits?\b/.test(line)) base *= 0.4;
  return { value: base * weight, reason: family };
}

/** Las defensas propias que se miden en «X% increased»: cuánto dan cuenta. */
const SIZED_DEFENCE = new Set<ReasonId>(["life", "energyShield", "armour", "evasion"]);

/**
 * «+50 % de escudo de energía» vale más que «+25 %» (2-12-2026: a la Liche de
 * Luis le proponía un notable de 5 puntos con +25 % antes que uno de 3 con
 * +50 %). Solo la defensa, y solo en porcentajes: 20 % cuenta como antes; la
 * de un nodo pequeño (8 %), algo más de la mitad; el doble, como mucho.
 */
function scaleSize(line: string, value: LineValue): LineValue {
  if (!value.reasons.some((reason) => SIZED_DEFENCE.has(reason))) return value;
  const percent = /(\d+)% increased\b/.exec(line);
  if (!percent) return value;
  // «…from Equipped Helmet»: es una pieza, no todo el equipo; cuenta como un tercio.
  const share = /\bfrom equipped\b/.test(line) ? 0.3 : 1;
  const size = Math.min(2, Math.max(0.6, (Number(percent[1]) * share) / 20));
  return { ...value, defence: value.defence * size };
}

/**
 * «Velocidad de ataque reducida un 5 %»: lo que resta cuenta en contra y no
 * se usa para explicar el porqué. «Daño recibido reducido» sí suma. Tampoco
 * suman la recarga del escudo que empieza «más lenta» ni el daño que
 * «atraviesa» el escudo: son la pega del notable, no escudo (2-12-2026).
 */
function signed(line: string, value: LineValue): LineValue {
  const harmful =
    (/\b(reduced|less|slower)\b/.test(line) &&
      !/\bdamage taken\b|\bbreak taken\b|\breduced damage\b|\bless damage\b|\bcost|\breservation\b|\benem(y|ies)\b|\bagainst you\b|\bon you\b/.test(line)) ||
    /\bbypasses energy shield\b/.test(line);
  if (!harmful) return value;
  return { offence: -0.5 * Math.abs(value.offence), defence: -0.5 * Math.abs(value.defence), reasons: [] };
}

/** «Mientras tengas la vida llena», «si has matado recientemente»: valen menos. */
function scaleConditional(line: string, value: LineValue): LineValue {
  // «Contra enemigos con aturdimiento fuerte»: hay que aturdirlos del todo
  // antes, y quien dispara de lejos casi nunca lo hace. Vale bastante menos
  // (5-12-2026: «Desata el fuego» salía el primero para una arquera de veneno).
  if (/\bheavy stunned enemies\b|\bagainst stunned enemies\b|\bafter heavy stunning\b/.test(line)) {
    return { ...value, offence: value.offence * 0.25, defence: value.defence * 0.25 };
  }
  if (!/\bwhile\b|\bif you\b|\bif you've\b|\brecently\b|\bwhen you\b|\bon kill\b|\bagainst enemies that\b/.test(line)) return value;
  return { ...value, offence: value.offence * 0.55, defence: value.defence * 0.55 };
}

function lineValueCore(line: string, build: BuildProfile, requirement: number, minionLine: boolean): LineValue {
  const { weights, ctx } = build;
  // «Las ofrendas / los tótems / los compañeros tienen más vida»: es su vida,
  // no la tuya. Ayuda un poco a esa habilidad y nada más.
  if (!minionLine && /\b(offerings?|totems?|companions?|allies|ally)\b/.test(line)) {
    return { offence: 0.2 * requirement, defence: 0, reasons: [] };
  }
  // Antes de mirar palabras sueltas: de QUIÉN habla la línea. «Armadura»,
  // «vida», «resistencias» o «maldición» también salen en líneas sobre el
  // enemigo o que te quitan algo, y el «Por qué» decía lo contrario del nodo
  // («Más armadura, que ya llevas» en uno que ROMPE la armadura del enemigo).
  if (!minionLine) {
    // Lo que te quita no es una ventaja: «-7% to Chaos Resistance», «Lose 3% of maximum Life…».
    if (/^-\d/.test(line) || /^lose\b/.test(line)) return NONE;
    // Romper la armadura del enemigo es ataque; aguantar mejor que te la rompan, un poco de defensa.
    if (/\bbreak\b.*\barmour\b|\barmour break\b/.test(line)) {
      return /\btaken\b/.test(line) ? { offence: 0, defence: 0.2, reasons: [] } : { offence: 0.2 * requirement, defence: 0, reasons: [] };
    }
    // La exposición baja las resistencias del enemigo, no sube las tuyas.
    if (/\bexposure\b/.test(line)) return { offence: 0.2 * requirement, defence: 0, reasons: [] };
    // Maldiciones que llevas TÚ encima: nada que ver con las que lanzas.
    if (/\bcurses? on you\b/.test(line)) {
      return /\breduced effect\b/.test(line) ? { offence: 0, defence: 0.15, reasons: [] } : NONE;
    }
    // Umbral de aturdimiento o de estados sacado de tu vida o de tu escudo: da umbral, no vida ni escudo.
    if (/\bthreshold\b/.test(line)) return { offence: 0, defence: 0.35, reasons: [] };
    // El veneno, el sangrado o el enfriamiento que llevas TÚ encima: aguantas algo más.
    if (/\b(poison|bleeding|ignite|ailments?|chill|shock|freeze)\b.*\bon you\b/.test(line)) {
      return { offence: 0, defence: 0.15, reasons: [] };
    }
  }
  // Defensas (las de los esbirros cuentan como ayuda a los esbirros).
  if (!minionLine) {
    const defenceStyle = ctx.defence ?? "life";
    const sure = ctx.defence === null ? 0.7 : 1;
    if (/\bresistances?\b/.test(line) && !/\bpenetrat|\benem(y|ies)\b/.test(line)) {
      const gap = build.resistGap;
      const isChaosOnly = /\bchaos\b/.test(line) && !/\bfire\b|\bcold\b|\blightning\b|\belemental\b/.test(line);
      if (isChaosOnly) return { offence: 0, defence: 0.6, reasons: ["resist"] };
      if (!gap) return { offence: 0, defence: 0.9, reasons: ["resist"] };
      const allElem = /\belemental resistances?\b/.test(line);
      const grantsWorst =
        allElem ||
        (gap.worst === "fire" && /\bfire\b/.test(line)) ||
        (gap.worst === "cold" && /\bcold\b/.test(line)) ||
        (gap.worst === "lightning" && /\blightning\b/.test(line));
      if (grantsWorst) {
        const pct = /\+(\d+)%/.exec(line);
        const pctScale = pct ? Math.min(1.6, Math.max(0.85, Number(pct[1]) / 8)) : 1;
        const urgentBase = gap.negative ? 2.6 : 1.9;
        return { offence: 0, defence: urgentBase * pctScale, reasons: ["urgentResist"] };
      }
      const helpsOtherDeficit =
        (/\bfire\b/.test(line) && (gap.deficits.fire ?? 0) > 0) ||
        (/\bcold\b/.test(line) && (gap.deficits.cold ?? 0) > 0) ||
        (/\blightning\b/.test(line) && (gap.deficits.lightning ?? 0) > 0);
      return { offence: 0, defence: helpsOtherDeficit ? 0.55 : 0.35, reasons: ["resist"] };
    }
    // «…dealing a tenth of their maximum Life as Fire Damage»: la vida es la del enemigo que explota.
    if (
      /\bmaximum life\b|\blife regeneration\b|\blife recovery\b|\blife recoup|\blife leech|\blife on kill\b|\bto maximum life\b/.test(line) &&
      !/\btheir maximum life\b/.test(line)
    ) {
      const value = defenceStyle === "life" ? 1 * sure : defenceStyle === "hybrid" ? 0.6 : 0.15;
      return { offence: 0, defence: value, reasons: ["life"] };
    }
    if (/\benergy shield\b/.test(line)) {
      const base = defenceStyle === "energyShield" ? 1 : defenceStyle === "hybrid" ? 0.6 : 0.1;
      const value = /\brecharge\b/.test(line) ? base * 0.6 : base;
      return { offence: 0, defence: value, reasons: ["energyShield"] };
    }
    // «Armour and Evasion Rating»: cuenta por la que use (2-12-2026: al dejar de
    // contar 300 de armadura junto a 2.200 de evasión, «Desafío» se leía solo como armadura).
    if (/\barmour\b/.test(line) && /\bevasion\b/.test(line) && ctx.usesEvasion && !ctx.usesArmour) {
      return { offence: 0, defence: 0.7, reasons: ["evasion"] };
    }
    if (/\barmour\b/.test(line)) return { offence: 0, defence: ctx.usesArmour ? 0.7 : 0.15, reasons: ["armour"] };
    if (/\bevasion\b|\bdeflect/.test(line)) return { offence: 0, defence: ctx.usesEvasion ? 0.7 : 0.15, reasons: ["evasion"] };
    if (/\bspirit\b/.test(line)) return { offence: 0, defence: (weights.spirit ?? 0) > 0 ? 0.8 : 0.2, reasons: ["spirit"] };
    // «Los enemigos malditos se mueven más despacio» no es tu velocidad.
    if (/\bmovement speed\b/.test(line) && !/\benem(y|ies)\b/.test(line)) {
      return { offence: 0, defence: 0.4, reasons: ["speed"] };
    }
    if (/\bstun threshold\b|\bailment threshold\b|\bdamage taken\b|\bless damage\b|\breduced damage\b/.test(line)) {
      return { offence: 0, defence: 0.35, reasons: [] };
    }
    if (/\bmana\b/.test(line)) return { offence: (weights.spell ?? 0) > 0 ? 0.25 : 0.05, defence: 0, reasons: ["mana"] };
    if (/\bflask\b|\bstrength\b|\bdexterity\b|\bintelligence\b|\battribute\b/.test(line)) {
      return { offence: 0, defence: 0.12, reasons: [] };
    }
  }

  if (!minionLine) {
    const ailment = ailmentValue(line, build);
    if (ailment) {
      return { offence: ailment.value * requirement, defence: 0, reasons: ailment.value >= 0.5 ? [ailment.reason] : [] };
    }
  }

  // Elementos: alguno de los que nombra la línea tiene que usarlo el personaje.
  const elementWeights = ELEMENTS.filter(([pattern]) => pattern.test(line)).map(([, families]) =>
    Math.max(...families.map((family) => weights[family] ?? 0)),
  );
  // Para los esbirros, su elemento no es el del personaje: no se exige.
  const element = minionLine || elementWeights.length === 0 ? 1 : Math.max(...elementWeights);
  if (element === 0) return NONE;
  const scale = requirement * element;

  if (/\bto level of all\b/.test(line)) {
    return { offence: 3 * scale, defence: 0, reasons: [minionLine ? "minion" : "level"] };
  }
  if (minionLine) {
    // Para los esbirros: el daño y la velocidad son su ataque; la vida y las
    // resistencias, que aguanten; revivir o moverse más rápido, poca cosa.
    if (/\blife\b|\bresist|\bdamage taken\b|\breduced damage\b|\benergy shield\b|\barmour\b|\bevasion\b/.test(line)) {
      return { offence: 0.45 * scale, defence: 0.2, reasons: ["minion"] };
    }
    if (/\bdamage\b/.test(line)) return { offence: 0.9 * scale, defence: 0, reasons: ["minion"] };
    if (/\battack\b|\bcast speed\b|\bcritical\b/.test(line)) return { offence: 0.7 * scale, defence: 0, reasons: ["minion"] };
    return { offence: 0.25 * scale, defence: 0, reasons: ["minion"] };
  }
  if (/\bcurses?\b|\bhex/.test(line)) {
    const curse = weights.curse ?? 0;
    if (curse === 0) return NONE;
    // Lo que importa de una maldición es cuánto hace (magnitud) y a cuántos llega.
    const share = /\bduration\b|\bcast speed\b|\bactivation\b/.test(line) ? 0.3 : /\barea\b/.test(line) ? 0.6 : 0.9;
    return { offence: share * curse, defence: 0.1, reasons: ["curse"] };
  }
  if (/\bcritical\b/.test(line)) {
    return { offence: (build.mostlyDot ? 0.15 : 0.6) * scale, defence: 0, reasons: ["crit"] };
  }
  // Un daño con el tiempo que no se acumula no gana mucho lanzándose más rápido.
  if (/\bcast speed\b/.test(line)) return { offence: (build.mostlyDot ? 0.3 : 0.6) * scale, defence: 0, reasons: ["castSpeed"] };
  if (/\battack speed\b/.test(line)) return { offence: 0.8 * scale, defence: 0, reasons: ["attackSpeed"] };
  if (/\bskill effect duration\b|\bduration of skill/.test(line) || (/\bduration\b/.test(line) && !/\bcharge|\bflask|\bailment|\bstun|\bfreeze|\bchill|\bshock|\bslow/.test(line))) {
    return (weights.duration ?? 0) > 0 ? { offence: 0.7 * (weights.duration ?? 0), defence: 0, reasons: ["duration"] } : NONE;
  }
  if (/\barea of effect\b/.test(line)) {
    return (weights.area ?? 0) > 0 ? { offence: 0.6 * (weights.area ?? 0), defence: 0, reasons: ["area"] } : NONE;
  }
  if (/\bprojectile speed\b/.test(line)) return { offence: 0.3 * scale, defence: 0, reasons: ["projectile"] };
  if (/\bdamage over time\b|\bwither/.test(line)) {
    return (weights.dot ?? 0) > 0 ? { offence: 1 * (weights.dot ?? 0) * scale, defence: 0, reasons: ["damage"] } : NONE;
  }
  if (/\bdamage\b|\bpenetrat|\bexposure\b|\bas extra\b/.test(line)) {
    // «Daño aumentado» a secas sirve un poco a todos; con familia, más.
    const specific = elementWeights.length > 0 || REQUIRES.some(([pattern]) => pattern.test(line));
    // Lo que se gana «como daño extra» y la penetración solo valen en impactos.
    const hitOnly = /\bas extra\b|\bpenetrat|\bon hit\b|\bwith hits\b/.test(line) && build.mostlyDot;
    const value = (specific ? 1 : 0.5) * scale * (hitOnly ? 0.35 : 1);
    return { offence: value, defence: 0, reasons: ["damage"] };
  }
  return { offence: 0.05, defence: 0.05, reasons: [] };
}

interface NodeValue {
  offence: number;
  defence: number;
  reasons: ReasonId[];
}

function nodeValue(node: TreeNodeData, build: BuildProfile, cache: Map<TreeNodeData, NodeValue>): NodeValue {
  const known = cache.get(node);
  if (known) return known;
  const total: NodeValue = { offence: 0, defence: 0, reasons: [] };
  // El porqué va en orden de lo que más aporta.
  const weight = new Map<ReasonId, number>();
  for (const line of node.statsEn) {
    const value = lineValue(line, build);
    total.offence += value.offence;
    total.defence += value.defence;
    const size = value.offence + value.defence;
    if (size < 0.2) continue;
    for (const reason of value.reasons) weight.set(reason, Math.max(weight.get(reason) ?? 0, size));
  }
  total.reasons = [...weight.entries()].sort((a, b) => b[1] - a[1]).map(([reason]) => reason);
  cache.set(node, total);
  return total;
}

// ---------------------------------------------------------------------------
// Elegir
// ---------------------------------------------------------------------------

/** Lo más lejos que se busca: más de esto ya no es «el siguiente paso». */
const MAX_POINTS_OFFENCE = 14;
const MAX_POINTS_DEFENCE = 12;
const PATH_SHARE = 0.35;

interface Candidate {
  key: string;
  path: string[];
  score: number;
  value: NodeValue;
}

function best(
  graph: TreeGraph,
  allocated: ReadonlySet<string>,
  start: string | null,
  build: BuildProfile,
  kind: "offence" | "defence",
  skip: ReadonlySet<string>,
  cache: Map<TreeNodeData, NodeValue>,
): Candidate | null {
  const reach = reachFrom(graph, allocated, start);
  const limit = kind === "offence" ? MAX_POINTS_OFFENCE : MAX_POINTS_DEFENCE;
  let winner: Candidate | null = null;
  for (const [key, points] of reach.dist) {
    if (points === 0 || points > limit || skip.has(key)) continue;
    const node = graph.data.nodes[key];
    if (node.kind !== "notable") continue;
    const own = nodeValue(node, build, cache);
    const main = kind === "offence" ? own.offence : own.defence;
    if (main < (kind === "offence" ? 0.9 : 0.8)) continue;
    const path = pathTo(reach, key);
    let offence = own.offence;
    let defence = own.defence;
    for (const step of path.slice(0, -1)) {
      const value = nodeValue(graph.data.nodes[step], build, cache);
      offence += PATH_SHARE * value.offence;
      defence += PATH_SHARE * value.defence;
    }
    const gain = kind === "offence" ? offence + 0.25 * defence : defence + 0.25 * offence;
    const score = gain / Math.pow(path.length, 0.85);
    if (winner === null || score > winner.score || (score === winner.score && key < winner.key)) {
      winner = { key, path, score, value: own };
    }
  }
  return winner;
}

/** Lo que hace falta para escribir un motivo con sentido: de qué daño se habla y cómo concuerda la frase. */
interface ReasonInfo {
  /** Varias habilidades (o «tus primeras habilidades»): el verbo va en plural. */
  plural: boolean;
  /** El tipo de daño que nombra el nodo y que el personaje usa; null si es daño a secas. */
  kind: Family | null;
  /** El motivo anterior ya nombró a estas mismas habilidades: no se repiten. */
  repeated: boolean;
}

const KIND_TEXT: Partial<Record<Family, Record<TreeLang, string>>> = {
  melee: { es: "el daño cuerpo a cuerpo", en: "melee damage" },
  projectile: { es: "el daño de proyectiles", en: "projectile damage" },
  chaos: { es: "el daño de caos", en: "chaos damage" },
  fire: { es: "el daño de fuego", en: "fire damage" },
  cold: { es: "el daño de hielo", en: "cold damage" },
  lightning: { es: "el daño de rayo", en: "lightning damage" },
  physical: { es: "el daño físico", en: "physical damage" },
  dot: { es: "el daño con el tiempo", en: "damage over time" },
  spell: { es: "el daño de hechizos", en: "spell damage" },
  attack: { es: "el daño de ataques", en: "attack damage" },
};

/** Del más concreto al más general: «cuerpo a cuerpo» dice más que «de ataques». */
const KIND_ORDER: Family[] = ["melee", "projectile", "chaos", "fire", "cold", "lightning", "physical", "dot", "spell", "attack"];

const REASON_TEXT: Record<ReasonId, Record<TreeLang, (skills: string, info: ReasonInfo) => string>> = {
  level: { es: (s) => `Sube un nivel ${s}.`, en: (s) => `Raises ${s} by one level.` },
  // 7-12-2026: el hermano de Luis quería el motivo con sustancia («si vas por
  // aquí es daño de embate… aturdimiento»), no un «más daño» a secas.
  damage: {
    es: (s, { kind, plural, repeated }) => {
      const what = kind ? KIND_TEXT[kind]?.es : undefined;
      if (!what) return repeated ? "Y también más daño." : `Más daño para ${s}.`;
      return repeated ? `Sube también ${what}.` : `Sube ${what}: es el que ${plural ? "hacen" : "hace"} ${s}.`;
    },
    en: (s, { kind, plural, repeated }) => {
      const what = kind ? KIND_TEXT[kind]?.en : undefined;
      if (!what) return repeated ? "And more damage too." : `More damage for ${s}.`;
      return repeated ? `It also raises ${what}.` : `Raises ${what}: that is what ${s} ${plural ? "deal" : "deals"}.`;
    },
  },
  curse: { es: (s) => `Tus maldiciones (${s}) pegan más fuerte.`, en: (s) => `Your curses (${s}) hit harder.` },
  duration: { es: (s) => `Duran más los efectos de ${s}.`, en: (s) => `The effects of ${s} last longer.` },
  minion: { es: (s) => `Ayuda a tus esbirros (${s}).`, en: (s) => `It helps your minions (${s}).` },
  area: {
    es: (s, { repeated }) => `Más área${repeated ? "" : ` para ${s}`}: llega a más enemigos a la vez.`,
    en: (s, { repeated }) => `More area${repeated ? "" : ` for ${s}`}: it reaches more enemies at once.`,
  },
  castSpeed: {
    es: () => "Lanzas tus hechizos más rápido: más daño en el mismo tiempo.",
    en: () => "You cast your spells faster: more damage in the same time.",
  },
  attackSpeed: {
    es: () => "Atacas más rápido: más golpes en el mismo tiempo.",
    en: () => "You attack faster: more hits in the same time.",
  },
  crit: {
    es: (s, { repeated }) => `Más críticos${repeated ? "" : ` para ${s}`}: algunos impactos hacen mucho más daño.`,
    en: (s, { repeated }) => `More critical hits${repeated ? "" : ` for ${s}`}: some hits deal much more damage.`,
  },
  projectile: { es: (s) => `Tus proyectiles (${s}) van más rápido.`, en: (s) => `Your projectiles (${s}) fly faster.` },
  life: { es: () => "Más vida, que es tu defensa.", en: () => "More life, which is your defence." },
  energyShield: { es: () => "Más escudo de energía, que es tu defensa.", en: () => "More energy shield, which is your defence." },
  resist: { es: () => "Te acerca al 75 % de resistencias.", en: () => "It brings you closer to 75% resistances." },
  urgentResist: {
    es: () => "Sube la resistencia elemental que tienes más baja.",
    en: () => "Raises your lowest elemental resistance.",
  },
  armour: { es: () => "Más armadura, que ya llevas en el equipo.", en: () => "More armour, which your gear already has." },
  evasion: { es: () => "Más evasión, que ya llevas en el equipo.", en: () => "More evasion, which your gear already has." },
  spirit: { es: () => "Más espíritu para tus esbirros y auras.", en: () => "More spirit for your minions and auras." },
  mana: { es: () => "Más maná para lanzar sin parar.", en: () => "More mana to keep casting." },
  speed: { es: () => "Te mueves más rápido.", en: () => "You move faster." },
  poison: { es: () => "Tu veneno hace más daño.", en: () => "Your poison deals more damage." },
  bleed: { es: () => "Tu sangrado hace más daño.", en: () => "Your bleeding deals more damage." },
  ignite: { es: () => "Tu quemadura hace más daño.", en: () => "Your ignite deals more damage." },
  mark: {
    es: (s) => `Cuenta contra enemigos señalados, y tú llevas ${s}.`,
    en: (s) => `It counts against marked enemies, and you use ${s}.`,
  },
  slow: {
    es: (s) => `Cuenta contra enemigos ralentizados, y tú los ralentizas con ${s}.`,
    en: (s) => `It counts against slowed enemies, and you slow them with ${s}.`,
  },
  herald: {
    es: (s) => `Cuenta mientras llevas ${s}, y ya lo llevas puesto.`,
    en: (s) => `It counts while ${s} is on, and you already run it.`,
  },
};

const REASON_FAMILY: Partial<Record<ReasonId, Family[]>> = {
  level: ["chaos", "fire", "cold", "lightning", "physical", "spell", "attack", "projectile", "minion"],
  // «Daño de proyectiles» ayuda a las que disparan proyectiles, no a todas
  // (2-12-2026: «Tiros de honda» decía «más daño para Contagio», que no dispara nada).
  damage: ["chaos", "fire", "cold", "lightning", "physical", "spell", "attack", "melee", "projectile", "dot"],
  curse: ["curse"],
  duration: ["duration"],
  minion: ["minion"],
  area: ["area"],
  crit: ["spell", "attack"],
  projectile: ["projectile"],
  mark: ["mark"],
  slow: ["slow"],
  // El heraldo sale de `build.heralds`, no de una familia: ver `skillsFor`.
  herald: [],
};

function joinNames(names: string[], lang: TreeLang): string {
  const list = names.slice(0, 2);
  if (list.length <= 1) return list[0] ?? "";
  return `${list[0]} ${lang === "es" ? "y" : "and"} ${list[1]}`;
}

/** Con qué palabra nombra el árbol (en inglés) cada tipo de daño. */
const FAMILY_WORDS: Partial<Record<Family, RegExp>> = {
  chaos: /\bchaos\b/,
  fire: /\bfire\b|\belemental\b/,
  cold: /\bcold\b|\belemental\b/,
  lightning: /\blightning\b|\belemental\b/,
  physical: /\bphysical\b/,
  spell: /\bspells?\b/,
  attack: /\battacks?\b/,
  melee: /\bmelee\b/,
  projectile: /\bprojectiles?\b/,
  minion: /\bminions?\b/,
  dot: /\bover time\b|\bwither/,
};

function mainFirst(names: string[], build: BuildProfile): string[] {
  const main = build.ctx.skills.filter((skill) => skill.main).map((skill) => skill.name);
  return [...new Set(names)].sort((a, b) => Number(main.includes(b)) - Number(main.includes(a)));
}

/** El tipo de daño que el nodo nombra y que alguna habilidad del personaje hace. */
function damageKind(node: TreeNodeData, build: BuildProfile): Family | null {
  const text = node.statsEn.join(" ").toLowerCase();
  return KIND_ORDER.find((family) => (FAMILY_WORDS[family]?.test(text) ?? false) && (build.skillsBy[family]?.length ?? 0) > 0) ?? null;
}

/** Las habilidades a las que de verdad toca esta línea (las principales delante). */
function skillsFor(reason: ReasonId, node: TreeNodeData, build: BuildProfile): string[] {
  const families = REASON_FAMILY[reason] ?? [];
  const text = node.statsEn.join(" ").toLowerCase();
  if (reason === "herald") {
    const namedHere = Object.entries(build.heralds).filter(([key]) => text.includes(key));
    return (namedHere.length > 0 ? namedHere : Object.entries(build.heralds)).map(([, name]) => name);
  }
  const named = families.filter((family) => {
    if (reason === "level" || reason === "damage") return FAMILY_WORDS[family]?.test(text) ?? false;
    return true;
  });
  const pool = (named.length > 0 ? named : families).flatMap((family) => build.skillsBy[family] ?? []);
  return mainFirst(pool, build);
}

function reasonsFor(node: TreeNodeData, value: NodeValue, build: BuildProfile, lang: TreeLang): string[] {
  const out: string[] = [];
  // «Tus primeras habilidades» es un solo nombre para varias: también va en plural.
  const pluralOf = (names: string[]) =>
    names.slice(0, 2).length > 1 || build.ctx.skills.filter((skill) => skill.name === names[0]).length > 1;
  let previous: string | null = null;
  for (const reason of value.reasons) {
    const kind = reason === "damage" ? damageKind(node, build) : null;
    const names = kind ? mainFirst(build.skillsBy[kind] ?? [], build) : skillsFor(reason, node, build);
    const needsNames = REASON_FAMILY[reason] !== undefined;
    if (needsNames && names.length === 0) continue;
    const joined = joinNames(names, lang);
    const text =
      reason === "urgentResist" && build.resistGap
        ? lang === "es"
          ? `Sube tu resistencia al ${RESISTANCE_LABELS[build.resistGap.worst]} (${build.resistGap.value} %), que es la que tienes más baja.`
          : `Raises your ${RESISTANCE_LABELS_EN[build.resistGap.worst]} resistance (${build.resistGap.value}%), your lowest resistance right now.`
        : REASON_TEXT[reason][lang](joined, { plural: pluralOf(names), kind, repeated: needsNames && joined === previous });
    if (!out.includes(text)) out.push(text);
    if (needsNames) previous = joined;
    if (out.length === 2) break;
  }
  // El aturdimiento no puntúa aparte, pero explica el nodo: «pega más a los
  // aturdidos» solo dice algo si se cuenta que el personaje aturde.
  const stunners = mainFirst(build.skillsBy.stun ?? [], build);
  if (out.length > 0 && out.length < 2 && stunners.length > 0) {
    const text = node.statsEn.join(" ").toLowerCase();
    const joined = joinNames(stunners, lang);
    const plural = pluralOf(stunners);
    if (/\bstunned enemies\b|\bheavy stunned\b/.test(text)) {
      if (lang === "es") {
        out.push(joined === previous ? "Pega más fuerte a los enemigos aturdidos, y tú los aturdes." : `Pega más fuerte a los enemigos aturdidos, y ${joined} los ${plural ? "aturden" : "aturde"}.`);
      } else {
        out.push(joined === previous ? "It hits stunned enemies harder, and you stun them." : `It hits stunned enemies harder, and ${joined} ${plural ? "stun" : "stuns"} them.`);
      }
    } else if (/\bstun buildup\b/.test(text)) {
      out.push(lang === "es" ? "Además aturdes antes a los enemigos." : "You also stun enemies sooner.");
    }
  }
  if (out.length === 0) out.push(lang === "es" ? "Encaja con lo que usa tu personaje." : "It fits what your character uses.");
  return out;
}

function onTheWay(graph: TreeGraph, path: string[], lang: TreeLang): Array<{ count: number; text: string }> {
  const groups = new Map<string, number>();
  for (const key of path.slice(0, -1)) {
    const text = nodeStats(graph.data.nodes[key], lang).join(" · ");
    if (!text) continue;
    groups.set(text, (groups.get(text) ?? 0) + 1);
  }
  return [...groups.entries()]
    .map(([text, count]) => ({ count, text }))
    .sort((a, b) => b.count - a.count);
}

function suggestion(
  graph: TreeGraph,
  candidate: Candidate,
  build: BuildProfile,
  kind: "offence" | "defence",
): TreeSuggestion {
  const { lang } = build.ctx;
  const node = graph.data.nodes[candidate.key];
  const name = nodeName(node, lang);
  return {
    key: candidate.key,
    name,
    search: name,
    stats: nodeStats(node, lang),
    points: candidate.path.length,
    path: candidate.path,
    onTheWay: onTheWay(graph, candidate.path, lang),
    reasons: reasonsFor(node, candidate.value, build, lang),
    kind,
  };
}

const ALLOCATED_SLOW_RE =
  /\bto (?:maim|hinder|chill)\b|\b(?:maim|hinder)s? (?:on hit|enemies)\b|\benemies .* are (?:hindered|maimed|chilled|slowed)\b|\bslows? enemies\b/i;

function allocatedSlowNames(graph: TreeGraph, allocated: ReadonlySet<string>, lang: TreeLang): string[] {
  const names: string[] = [];
  for (const key of allocated) {
    const node = graph.data.nodes[key];
    if (!node) continue;
    if (node.statsEn.some((line) => ALLOCATED_SLOW_RE.test(line))) {
      const name = nodeName(node, lang);
      if (name && !names.includes(name)) names.push(name);
    }
  }
  return names;
}

/**
 * Los próximos notables: hasta tres para el daño, en el orden en que se
 * cogen, y uno de defensa contado desde el árbol de hoy.
 */
export function adviseTree(
  graph: TreeGraph,
  allocated: ReadonlySet<string>,
  start: string | null,
  ctx: TreeAdviceContext,
): TreeAdvice {
  const slowFromTree = allocatedSlowNames(graph, allocated, ctx.lang);
  const mergedSlow = [...new Set([...(ctx.allocatedSlowSources ?? []), ...slowFromTree])];
  const build = buildProfile(mergedSlow.length > 0 ? { ...ctx, allocatedSlowSources: mergedSlow } : ctx);
  const cache = new Map<TreeNodeData, NodeValue>();
  const offence: TreeSuggestion[] = [];
  const taken = new Set(allocated);
  const chosen = new Set<string>();
  for (let index = 0; index < 3; index += 1) {
    const candidate = best(graph, taken, start, build, "offence", chosen, cache);
    if (candidate === null) break;
    offence.push(suggestion(graph, candidate, build, "offence"));
    chosen.add(candidate.key);
    for (const key of candidate.path) taken.add(key);
  }
  const defenceCandidate = best(graph, allocated, start, build, "defence", chosen, cache);
  return {
    offence,
    defence: defenceCandidate ? suggestion(graph, defenceCandidate, build, "defence") : null,
  };
}
