/**
 * Configuración realista de Path of Building 2 antes de simular el daño.
 *
 * Sin esto, un código recién exportado de PoB2 llega con sus valores por
 * defecto: distancia al enemigo de 2 m (20 unidades, donde 10 = 1 m), lo que
 * activa trampas cuerpo a cuerpo como «La bolsa o la vida» (<2 m) llevando
 * arco, y todas las condiciones del enemigo apagadas («ralentizado»,
 * «lisiado», «envenenado»), dejando a 0 % notables como «Lodo tóxico».
 *
 * Respeta siempre cualquier opción que el jugador ya haya marcado en su PoB2.
 */
import { countsForAdvice, type CharacterProfile } from "./domain.js";
import type { WeaponKind } from "./passiveTreeAdvice.js";
import { weaponKindOf } from "./passiveTreeRequest.js";

const RANGED_WEAPONS = new Set<WeaponKind>(["bow", "crossbow", "wand"]);
const MELEE_WEAPONS = new Set<WeaponKind>([
  "quarterstaff",
  "mace",
  "sword",
  "axe",
  "dagger",
  "claw",
  "spear",
  "flail",
  "talisman",
  "staff",
]);

/** Distancia realista en PoB2 para armas a distancia: 50 unidades = 5 metros. */
export const RANGED_COMBAT_DISTANCE_UNITS = 50;

export interface AutoPobConditions {
  /** 50 (5 m) si lleva arma a distancia sin arma cuerpo a cuerpo; null si no aplica. */
  enemyDistance: number | null;
  enemyMaimed: boolean;
  enemyHindered: boolean;
  enemyPoisoned: boolean;
  enemyBleeding: boolean;
}

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Lleva arco, ballesta o varita en el juego de armas 1 y ningún arma cuerpo a cuerpo. */
export function isRangedOnlyWeapons(weapons: readonly WeaponKind[]): boolean {
  let hasRanged = false;
  for (const weapon of weapons) {
    if (MELEE_WEAPONS.has(weapon)) return false;
    if (RANGED_WEAPONS.has(weapon)) hasRanged = true;
  }
  return hasRanged;
}

const POISON_SKILL_OR_SUPPORT =
  /\b(poison|poisonburst|veneno|envenen|gas arrow|flecha de gas|gas grenade|granada de gas|poison trap|trampa de veneno|toxic growth|crecimiento toxico|toxic domain|dominio toxico|acidic concoction|sustancia acida|plague bearer|portador de plaga|herald of plague|heraldo de plaga|comorbidity|comorbilidad|envenom)\b/;

const BLEED_SKILL_OR_SUPPORT = /\b(bleed|bleeding|sangrad|hemorrag|lacerat|blood hunt|caza sangrienta|herald of blood|heraldo de sangre)\b/;

const MAIM_SKILL_OR_SUPPORT = /\b(maim|lisiar|lisiad|toxinas incapacitantes|crippling toxins)\b/;

const SLOW_SKILL_OR_SUPPORT =
  /\b(vine arrow|flecha de enredaderas|entangle|enredar|temporal chains|cadenas temporales|herald of plague|heraldo de plaga|hinder|entumec|ralentiz|slow|chill|escarcha|pin|inmoviliz)\b/;

/** Detecta distancia y condiciones activas a partir del equipo y las gemas del personaje. */
export function detectAutoPobConditions(profile: CharacterProfile): AutoPobConditions {
  const weapons: WeaponKind[] = [];
  for (const item of profile.items.filter(countsForAdvice)) {
    if (item.slot !== "weapon" && item.slot !== "offhand") continue;
    const kind = weaponKindOf(item);
    if (kind) weapons.push(kind);
  }

  let enemyMaimed = false;
  let enemyHindered = false;
  let enemyPoisoned = false;
  let enemyBleeding = false;

  for (const setup of profile.skills) {
    const names = [setup.mainSkill, setup.label, ...setup.supports.map((support) => support.name)].map(fold).join(" | ");
    if (!names) continue;
    if (MAIM_SKILL_OR_SUPPORT.test(names)) enemyMaimed = true;
    if (SLOW_SKILL_OR_SUPPORT.test(names)) enemyHindered = true;
    if (POISON_SKILL_OR_SUPPORT.test(names)) enemyPoisoned = true;
    if (BLEED_SKILL_OR_SUPPORT.test(names)) enemyBleeding = true;
  }

  for (const node of profile.passives.allocated) {
    const extra = fold(`${node.ref} ${node.additionalText ?? ""}`);
    if (MAIM_SKILL_OR_SUPPORT.test(extra)) enemyMaimed = true;
    if (SLOW_SKILL_OR_SUPPORT.test(extra)) enemyHindered = true;
  }

  if (enemyMaimed) enemyHindered = true;

  return {
    enemyDistance: isRangedOnlyWeapons(weapons) ? RANGED_COMBAT_DISTANCE_UNITS : null,
    enemyMaimed,
    enemyHindered,
    enemyPoisoned,
    enemyBleeding,
  };
}

function hasConfigInput(xml: string, name: string): boolean {
  const pattern = new RegExp(`<Input\\b[^>]*\\bname="${name}"`);
  return pattern.test(xml);
}

/**
 * Añade a una build XML de PoB2 las entradas de `<Config>` que faltan según lo
 * que lleva el personaje, sin pisar ninguna que ya venga escrita en el XML.
 */
export function configurePobXmlForSimulation(xml: string, profile: CharacterProfile): string {
  if (!/<PathOfBuilding2\b/.test(xml)) return xml;
  const auto = detectAutoPobConditions(profile);
  const additions: string[] = [];

  if (auto.enemyDistance !== null && !hasConfigInput(xml, "enemyDistance") && !hasConfigInput(xml, "conditionAtCloseRange")) {
    additions.push(`<Input name="enemyDistance" number="${auto.enemyDistance}"/>`);
  }
  if (auto.enemyMaimed && !hasConfigInput(xml, "conditionEnemyMaimed")) {
    additions.push('<Input name="conditionEnemyMaimed" boolean="true"/>');
  }
  if (auto.enemyHindered && !hasConfigInput(xml, "conditionEnemyHindered")) {
    additions.push('<Input name="conditionEnemyHindered" boolean="true"/>');
  }
  if (auto.enemyPoisoned && !hasConfigInput(xml, "conditionEnemyPoisoned")) {
    additions.push('<Input name="conditionEnemyPoisoned" boolean="true"/>');
  }
  if (auto.enemyBleeding && !hasConfigInput(xml, "conditionEnemyBleeding")) {
    additions.push('<Input name="conditionEnemyBleeding" boolean="true"/>');
  }

  if (additions.length === 0) return xml;
  const joined = additions.join("");

  if (/<ConfigSet\b[^>]*\/>/.test(xml)) {
    return xml.replace(/<ConfigSet\b([^>]*)\/>/, `<ConfigSet$1>${joined}</ConfigSet>`);
  }
  if (/<\/ConfigSet>/.test(xml)) {
    return xml.replace(/<\/ConfigSet>/, `${joined}</ConfigSet>`);
  }
  if (/<Config\b[^>]*\/>/.test(xml)) {
    return xml.replace(/<Config\b([^>]*)\/>/, `<Config$1>${joined}</Config>`);
  }
  if (/<\/Config>/.test(xml)) {
    return xml.replace(/<\/Config>/, `${joined}</Config>`);
  }
  return xml.replace(
    /<\/PathOfBuilding2>/,
    `<Config activeConfigSet="1"><ConfigSet id="1" title="Default">${joined}</ConfigSet></Config>\n</PathOfBuilding2>`,
  );
}
