/** Lo que viaja entre la web y el motor de Path of Building 2. */

export interface PobBundleMeta {
  /** Repositorio y commit de PoB2 empaquetado. */
  repository: string;
  commit: string;
  commitDate: string;
  /** Versión que declara PoB2 (manifest.xml), p. ej. «0.23.1». */
  pobVersion: string;
  /** Versión del árbol que lleva el paquete (la última de PoB2), p. ej. «0_5». */
  treeVersion: string;
  generatedAt: string;
  files: number;
  bytes: number;
}

export interface PobBundle {
  meta: PobBundleMeta;
  files: Record<string, string>;
}

export interface PobResist {
  value: number;
  max: number;
  /** Sin tope (lo que sobra por encima del máximo cuenta en penalizaciones). */
  total: number;
}

export interface PobSummary {
  dps: number;
  hitDps: number;
  dotDps: number;
  minionDps: number;
  averageHit: number;
  speed: number;
  critChance: number;
  life: number;
  energyShield: number;
  mana: number;
  spirit: number;
  armour: number;
  evasion: number;
  ehp: number;
  blockChance: number;
  movementSpeed: number;
  resists: Record<"fire" | "cold" | "lightning" | "chaos", PobResist>;
}

export interface PobCandidate {
  /** Lo que la web llama al camino (la clave del notable). */
  id: string;
  /** Nodos del árbol (claves numéricas de PoB2) que se cogerían. */
  path: string[];
}

export interface PobSupportCandidate {
  /** Identificador estable (nombre en español/inglés mostrado en la tarjeta). */
  id: string;
  /** Nombre exacto en inglés que conoce PoB2 (sin «Support»). */
  name: string;
  /** Si se indica, sustituye temporalmente esta asistencia equipada (nombre en inglés de PoB2). */
  replace?: string;
}

export interface PobSupportResult {
  id: string;
  name: string;
  replace?: string;
  after: PobSummary;
}

export interface PobEquippedSupportResult {
  name: string;
  afterWithout: PobSummary;
}

export interface PobAnalyseArgs {
  xml: string;
  candidates?: PobCandidate[];
  /** Buscar los mejores notables a como mucho `maxPoints` puntos. */
  explore?: { maxPoints: number };
  /** Si es true, mide el impacto real de cada asistencia equipada en la habilidad principal. */
  auditEquippedSupports?: boolean;
  /** Simular gemas de asistencia candidatas en el grupo principal. */
  supports?: PobSupportCandidate[];
}

export interface PobGroup {
  index: number;
  label: string;
  enabled: boolean;
  main: boolean;
  gems: string[];
}

export interface PobAnalysis {
  main: PobSummary;
  skill: { name: string | null; level: number | null };
  groups: PobGroup[];
  /** Líneas de los objetos equipados que PoB2 no entiende. */
  unsupported: Array<{ item: string; line: string }>;
  candidates: Array<{ id: string; points: number; after: PobSummary }>;
  explore: Array<{ id: string; points: number; path: string[]; after: PobSummary }>;
  equippedSupports?: PobEquippedSupportResult[];
  supports?: PobSupportResult[];
  scanned?: number;
}

/** Los números de un personaje al cambiar una pieza (`openGear` y `tryItem`). */
export interface PobGearSummary extends PobSummary {
  /** El golpe más fuerte que aguanta de cada tipo de daño. */
  maxHit: Record<"physical" | "fire" | "cold" | "lightning" | "chaos", number>;
  /** Atributos que le faltan para lo que lleva puesto; 0 si le llegan. */
  lacks: Record<"str" | "dex" | "int", number>;
}

export interface PobGearOpened {
  main: PobGearSummary;
  skill: { name: string | null; level: number | null };
  groups: PobGroup[];
  level: number;
}

export interface PobGearSlot {
  /** El hueco de PoB2: «Ring 1», «Weapon 1», «Body Armour»… */
  slot: string;
  /** Lo que lleva ahí; sin nada, el hueco está vacío. */
  worn?: { name: string; base: string; runes: number };
  after: PobGearSummary;
}

export interface PobGearTried {
  /** PoB2 no conoce esa base. */
  unknown?: boolean;
  main: PobGearSummary;
  base: string;
  type: string;
  runes: number;
  /** Líneas de la pieza que PoB2 no entiende (no cuentan). */
  unsupported: string[];
  slots: PobGearSlot[];
}
