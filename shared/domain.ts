import { z } from "zod";
import { BuildTargetPlanSchema } from "./gggBuildPlanner.js";

/**
 * Modelo de dominio normalizado de Exile Copilot.
 * Compartido entre backend (server/) y frontend (src/).
 */

// ---------------------------------------------------------------------------
// Fuentes y evidencia
// ---------------------------------------------------------------------------

export const EvidenceSourceKind = z.enum([
  "ggg", // datos oficiales de GGG
  "internal", // datos propios versionados y verificados
  "calculation", // cálculos deterministas
  "poe.ninja", // economía
  "community", // builds/guías comunitarias (referencia, nunca verdad absoluta)
  "user", // proporcionado por el usuario
]);
export type EvidenceSourceKind = z.infer<typeof EvidenceSourceKind>;

export const SourceEvidenceSchema = z.object({
  kind: EvidenceSourceKind,
  label: z.string(),
  url: z.string().optional(),
  retrievedAt: z.string(), // ISO 8601
  patch: z.string().optional(),
});
export type SourceEvidence = z.infer<typeof SourceEvidenceSchema>;

export const PatchVersionSchema = z.object({
  id: z.string(), // p. ej. "0.5.0"
  label: z.string(),
  /** Un anuncio puede mostrarse como próximo destino, pero no operar todavía. */
  // Ausente en registros históricos equivale a publicado. Solo `announced`
  // bloquea explícitamente el uso operativo.
  status: z.enum(["announced", "released"]).optional(),
  releaseDate: z.string().optional(),
  /** Versión de contenido (p. ej. "0.5.0") y hotfix (p. ej. "f") por separado. */
  content: z.string().optional(),
  hotfix: z.string().nullable().optional(),
  /** Fecha y fuente del dato; nunca etiquetar una versión hardcodeada como "actual". */
  asOf: z.string().optional(),
  source: z.string().optional(),
  /** Los mismos textos para la versión inglesa; si faltan se enseña el español. */
  labelEn: z.string().optional(),
  sourceEn: z.string().optional(),
});
export type PatchVersion = z.infer<typeof PatchVersionSchema>;

// ---------------------------------------------------------------------------
// Objetos y modificadores
// ---------------------------------------------------------------------------

export const ModifierKind = z.enum([
  "explicit",
  "implicit",
  "enchant",
  "rune",
  "quality",
]);
export type ModifierKind = z.infer<typeof ModifierKind>;

export const ModifierSchema = z.object({
  id: z.string(),
  text: z.string(), // p. ej. "+45% increased Physical Damage"
  kind: ModifierKind.default("explicit"),
  values: z.array(z.number()).default([]),
  verified: z.boolean().default(false),
  /** Posición observada en el texto avanzado; ausente si no se pudo determinar. */
  affix: z.enum(["prefix", "suffix"]).optional(),
  /** Nombre localizado mostrado en la cabecera avanzada del modificador. */
  name: z.string().optional(),
  /** Grado mostrado por el cliente. No equivale a una probabilidad ni a un peso. */
  tier: z.number().int().positive().optional(),
  /**
   * Valores y rangos que el cliente muestra dentro del texto avanzado, por
   * ejemplo `15(10-15)`. Describen esta tirada, no el pool ni su probabilidad.
   */
  observedRolls: z.array(z.object({
    value: z.number(),
    min: z.number(),
    max: z.number(),
  })).optional(),
  /** Etiquetas literales mostradas por el cliente, sin reinterpretarlas. */
  tags: z.array(z.string()).optional(),
  crafted: z.boolean().optional(),
  desecrated: z.boolean().optional(),
  fractured: z.boolean().optional(),
  mutated: z.boolean().optional(),
});
export type Modifier = z.infer<typeof ModifierSchema>;

export const ItemSlot = z.enum([
  "weapon",
  "offhand",
  // Juego de armas 2 (la tecla X del juego). Se guarda y se enseña, pero los
  // consejos miran solo el juego 1: ver `countsForAdvice`.
  "weapon2",
  "offhand2",
  "helmet",
  "body",
  "gloves",
  "boots",
  "belt",
  "amulet",
  "ring1",
  "ring2",
  "flask",
  "charm",
  "other",
]);
export type ItemSlot = z.infer<typeof ItemSlot>;

export const ItemRarity = z.enum([
  "normal",
  "magic",
  "rare",
  "unique",
  "currency",
  "gem",
  "other",
]);
export type ItemRarity = z.infer<typeof ItemRarity>;

export const ItemRequirementsSchema = z.object({
  level: z.number().int().optional(),
  str: z.number().int().optional(),
  dex: z.number().int().optional(),
  int: z.number().int().optional(),
});
export type ItemRequirements = z.infer<typeof ItemRequirementsSchema>;

/** Estados que el texto copiado del juego declara de forma explícita. */
export const CraftingItemStateSchema = z.object({
  corrupted: z.boolean(),
  mirrored: z.boolean(),
  split: z.boolean(),
  unidentified: z.boolean(),
  /** Estados adicionales solo se incluyen cuando la entrada los declara. */
  doubleCorrupted: z.boolean().optional(),
  sanctified: z.boolean().optional(),
  unmodifiable: z.boolean().optional(),
  unmodifiableExceptChaos: z.boolean().optional(),
  mutated: z.boolean().optional(),
  desecrated: z.boolean().optional(),
  fractured: z.boolean().optional(),
});
export type CraftingItemState = z.infer<typeof CraftingItemStateSchema>;

/** Valores visibles que el propio tooltip del arma ya ha calculado. */
export const DamageRangeSchema = z.object({
  min: z.number().nonnegative(),
  max: z.number().nonnegative(),
});
export type DamageRange = z.infer<typeof DamageRangeSchema>;

export const WeaponCombatStatsSchema = z.object({
  physical: DamageRangeSchema.optional(),
  fire: DamageRangeSchema.optional(),
  cold: DamageRangeSchema.optional(),
  lightning: DamageRangeSchema.optional(),
  chaos: DamageRangeSchema.optional(),
  criticalChance: z.number().nonnegative().optional(),
  attacksPerSecond: z.number().positive().optional(),
  reloadTime: z.number().nonnegative().optional(),
});
export type WeaponCombatStats = z.infer<typeof WeaponCombatStatsSchema>;

/** Una etiqueta de PoB2 («<ModRange id="1" range="0.5"/>») guardada como si fuera una línea del objeto. */
export function isPobMarkupLine(line: string): boolean {
  return /^\s*<\/?[A-Za-z][^<>]*>\s*$/.test(line);
}

export const ItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Clase literal del texto del juego; no se deduce de la base. */
  itemClass: z.string().optional(),
  baseType: z.string(),
  slot: ItemSlot.default("other"),
  rarity: ItemRarity.default("rare"),
  itemLevel: z.number().int().optional(),
  quality: z.number().int().optional(),
  // Los personajes importados antes del 3-12-2026 guardaron las etiquetas de
  // PoB2 como modificadores: se quitan al leerlos, estén donde estén.
  modifiers: z
    .array(ModifierSchema)
    .default([])
    .transform((list) =>
      list.some((modifier) => isPobMarkupLine(modifier.text)) ? list.filter((modifier) => !isPobMarkupLine(modifier.text)) : list,
    ),
  requirements: ItemRequirementsSchema.optional(),
  /** Ausente cuando el texto pegado no declara propiedades visibles de arma. */
  weaponStats: WeaponCombatStatsSchema.optional(),
  /** Ausente = la procedencia no permite afirmar estos estados. */
  craftingState: CraftingItemStateSchema.optional(),
  rawText: z.string().optional(),
  sources: z.array(SourceEvidenceSchema).default([]),
  /**
   * `false` = el jugador la está mirando (la pegó para analizarla) pero NO la
   * lleva puesta. Ausente = equipada, como todos los objetos anteriores a este
   * campo y los que llegan de PoB. Una pieza que solo se mira no ocupa hueco
   * ni cuenta para los consejos del personaje.
   */
  equipped: z.boolean().optional(),
});
export type Item = z.infer<typeof ItemSchema>;

/** ¿La lleva puesta? Solo es falso cuando el jugador dijo que solo la miraba. */
export function isEquippedItem(item: Pick<Item, "equipped">): boolean {
  return item.equipped !== false;
}

/** ¿Es un hueco del juego de armas 2? */
export function isSecondWeaponSetSlot(slot: ItemSlot): slot is "weapon2" | "offhand2" {
  return slot === "weapon2" || slot === "offhand2";
}

/**
 * ¿Cuenta para los consejos? Solo lo que lleva puesto Y está en el juego de
 * armas 1. El juego 2 se guarda como en el juego, pero sus números no suman:
 * mientras no lo empuñas, sus resistencias y atributos no te valen.
 */
export function countsForAdvice(item: Pick<Item, "equipped" | "slot">): boolean {
  return isEquippedItem(item) && !isSecondWeaponSetSlot(item.slot);
}

/** El mismo personaje con solo las piezas que cuentan para los consejos. */
export function withEquippedItemsOnly<T extends { items: Item[] }>(profile: T): T {
  if (profile.items.every(countsForAdvice)) return profile;
  return { ...profile, items: profile.items.filter(countsForAdvice) };
}

/** El mismo personaje sin el juego de armas 2 (lo que solo se mira, se queda). */
export function withoutSecondWeaponSet<T extends { items: Item[] }>(profile: T): T {
  if (profile.items.every((item) => !isSecondWeaponSetSlot(item.slot))) return profile;
  return { ...profile, items: profile.items.filter((item) => !isSecondWeaponSetSlot(item.slot)) };
}

const sameItemLine = (a: string | undefined, b: string | undefined) =>
  (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();

/**
 * Ordena las armas guardadas antes de existir el juego 2. «Conservar ambas»
 * dejaba la segunda arma como otra pieza puesta en el mismo hueco: no se veía
 * en el muñeco y, al quitar la visible, saltaba sola a su sitio (aviso de un
 * jugador, 29-11-2026). Aquí la copia repetida se borra, la segunda arma
 * distinta pasa al juego 2 y, si ya no cabe, queda como pieza que solo miras.
 * No toca nada más. Devuelve la misma lista si no había nada que ordenar.
 */
export function tidyWeaponSets(items: Item[]): Item[] {
  let changed = false;
  const taken = new Set<ItemSlot>();
  const kept: Item[] = [];
  for (const item of items) {
    const hand = item.slot === "weapon" || item.slot === "offhand" ? item.slot : null;
    if (!isEquippedItem(item) || hand === null) {
      if (isEquippedItem(item) && isSecondWeaponSetSlot(item.slot)) taken.add(item.slot);
      kept.push(item);
      continue;
    }
    if (!taken.has(hand)) {
      taken.add(hand);
      kept.push(item);
      continue;
    }
    changed = true;
    const copy = kept.some(
      (other) =>
        isEquippedItem(other) &&
        sameItemLine(other.name, item.name) &&
        sameItemLine(other.baseType, item.baseType) &&
        sameItemLine(other.rawText, item.rawText),
    );
    if (copy) continue;
    const second: ItemSlot = hand === "weapon" ? "weapon2" : "offhand2";
    const free =
      !taken.has(second) &&
      !items.some((other) => isEquippedItem(other) && other.slot === second);
    if (free) {
      taken.add(second);
      kept.push({ ...item, slot: second });
    } else {
      kept.push({ ...item, equipped: false });
    }
  }
  return changed ? kept : items;
}

// ---------------------------------------------------------------------------
// Skills y pasivas
// ---------------------------------------------------------------------------

export const SupportGemSchema = z.object({
  name: z.string(),
  /** Id oficial de BaseItemTypes (p. ej. "Metadata/Items/Gems/SupportGemMomentum"). null = no verificado. */
  gemId: z.string().nullable().default(null),
});
export type SupportGem = z.infer<typeof SupportGemSchema>;

export const SkillSetupSchema = z.object({
  id: z.string(),
  label: z.string(),
  mainSkill: z.string(),
  /** Id oficial de BaseItemTypes de la gema principal. null = no verificado. */
  mainSkillGemId: z.string().nullable().default(null),
  supports: z.array(SupportGemSchema).default([]),
  /** Nivel de la gema principal (de PoB2 o escrito). Ausente = no se sabe. */
  level: z.number().int().min(1).max(40).optional(),
  /** Calidad de la gema principal, si se sabe. */
  quality: z.number().int().min(0).max(40).optional(),
});
export type SkillSetup = z.infer<typeof SkillSetupSchema>;

/** Nodo de pasiva: puede ser un id oficial de PassiveSkills o un nombre no verificado. */
export const PassiveNodeSchema = z.object({
  ref: z.string(),
  /** true si `ref` es un id oficial de la tabla PassiveSkills (exportable); false si es solo un nombre. */
  isOfficialId: z.boolean().default(false),
  additionalText: z.string().optional(),
});
export type PassiveNode = z.infer<typeof PassiveNodeSchema>;

export const PassiveSelectionSchema = z.object({
  allocated: z.array(PassiveNodeSchema).default([]),
  /**
   * Atributo elegido en cada nodo «+5 a cualquier atributo» (clave del árbol →
   * str/dex/int). Ausente en perfiles viejos y en los que no lo dicen.
   */
  attributeChoices: z.record(z.string(), z.enum(["str", "dex", "int"])).optional(),
});
export type PassiveSelection = z.infer<typeof PassiveSelectionSchema>;

// ---------------------------------------------------------------------------
// Presupuesto y objetivo
// ---------------------------------------------------------------------------

export const CurrencyKind = z.enum(["chaos", "exalted", "divine", "gold"]);
export type CurrencyKind = z.infer<typeof CurrencyKind>;

export const BudgetSchema = z.object({
  amount: z.number().nonnegative(),
  currency: CurrencyKind.default("exalted"),
});
export type Budget = z.infer<typeof BudgetSchema>;

export const GoalKind = z.enum([
  "damage",
  "survival",
  "mapping",
  "bossing",
  "balanced",
]);
export type GoalKind = z.infer<typeof GoalKind>;

export const GoalSchema = z.object({
  kind: GoalKind,
  note: z.string().optional(),
});
export type Goal = z.infer<typeof GoalSchema>;

// ---------------------------------------------------------------------------
// Perfil de personaje
// ---------------------------------------------------------------------------

export const ResistancesSchema = z.object({
  /** null = desconocido (NUNCA convertir a 0; un desconocido no es "tienes 0%"). */
  fire: z.number().nullable().default(null),
  cold: z.number().nullable().default(null),
  lightning: z.number().nullable().default(null),
  chaos: z.number().nullable().default(null),
});
export type Resistances = z.infer<typeof ResistancesSchema>;

export type ResistanceKind = keyof Resistances;

/**
 * Nombres en español de las resistencias, para el TEXTO que lee el jugador.
 *
 * Las claves estructuradas del dominio siguen siendo `fire`/`cold`/`lightning`/
 * `chaos` y no cambian: este mapa existe para que el motor redacte en español
 * EN EL ORIGEN, en vez de que la interfaz parchee cadenas ya escritas en
 * inglés. En minúsculas porque siempre aparecen dentro de una frase
 * («Sube hielo 61%…»); quien necesite capitalizarlas lo hace en su vista.
 */
export const RESISTANCE_LABELS: Record<ResistanceKind, string> = {
  fire: "fuego",
  cold: "hielo",
  lightning: "rayo",
  chaos: "caos",
};

export const RESISTANCE_LABELS_EN: Record<ResistanceKind, string> = {
  fire: "fire",
  cold: "cold",
  lightning: "lightning",
  chaos: "chaos",
};

export const AttributesSchema = z.object({
  /** null = desconocido. */
  str: z.number().int().nullable().default(null),
  dex: z.number().int().nullable().default(null),
  int: z.number().int().nullable().default(null),
});
export type Attributes = z.infer<typeof AttributesSchema>;

/**
 * Nivel mínimo técnico. Es el único número que la app ha escrito nunca en
 * `level` SIN evidencia (perfil manual recién creado, importación PoB sin
 * nivel). No representa un personaje de nivel 1.
 */
export const PLACEHOLDER_CHARACTER_LEVEL = 1;

/**
 * Procedencia declarada de `CharacterProfile.level`.
 *  - `observed`: nivel real importado o escrito por el jugador.
 *  - `placeholder`: `PLACEHOLDER_CHARACTER_LEVEL` puesto por compatibilidad.
 * Ausente = perfil legacy anterior a este contrato (ver `readCharacterLevel`).
 */
export const CharacterLevelSourceSchema = z.enum(["observed", "placeholder"]);
export type CharacterLevelSource = z.infer<typeof CharacterLevelSourceSchema>;

/**
 * Procedencia RESUELTA, ya incluidos los perfiles legacy. `legacy-declared` y
 * `legacy-placeholder` nunca se convierten en `observed`: solo declaran si el
 * número heredado es distinguible del mínimo técnico.
 */
export const CharacterLevelProvenanceSchema = z.enum([
  "observed",
  "placeholder",
  "legacy-declared",
  "legacy-placeholder",
]);
export type CharacterLevelProvenance = z.infer<typeof CharacterLevelProvenanceSchema>;

export type CharacterLevelReading =
  | { known: true; level: number; provenance: "observed" | "legacy-declared" }
  | { known: false; level: null; provenance: "placeholder" | "legacy-placeholder" };

export const MAX_CHARACTER_ID_LENGTH = 200;

/** Procedencia técnica conservada al importar una instantánea de PoB2. */
export const PobImportProvenanceSchema = z.object({
  /** Versión interna de compatibilidad de PoB2; no equivale al parche del juego. */
  targetVersion: z.string().trim().min(1).max(40).optional(),
  /** Versión del árbol pasivo activo, comparable con la familia del parche. */
  passiveTreeVersion: z.string().trim().min(1).max(40).optional(),
  /**
   * El XML original de PoB2. Con él, «Tus números» calcula con el mismo equipo,
   * joyas, atributos y configuración que el PoB2 del jugador.
   */
  xml: z.string().max(2_000_000).optional(),
  /** Huella de objetos y gemas al importar: si cambian en la web, se reescriben. */
  itemsDigest: z.string().max(40).optional(),
  skillsDigest: z.string().max(40).optional(),
  /**
   * Las habilidades ya están ordenadas con las que hacen el daño delante
   * (2-12-2026). Ausente en los personajes guardados antes: se ordenan una
   * vez al abrirlos (`repairStoredSkillOrder`).
   */
  damageSkillsFirst: z.boolean().optional(),
});
export type PobImportProvenance = z.infer<typeof PobImportProvenanceSchema>;

export const CharacterProfileSchema = z.object({
  id: z.string().trim().min(1).max(MAX_CHARACTER_ID_LENGTH),
  name: z.string(),
  characterClass: z.string(), // p. ej. "Mercenary"; "Desconocida" si no verificable
  ascendancy: z.string().nullable().default(null), // nombre visible, p. ej. "Gemling Legionnaire"
  /** Id oficial de ascendencia del esquema GGG (p. ej. "Warrior1"). null = no verificado. */
  ascendancyId: z.string().nullable().default(null),
  /**
   * Número técnico SIEMPRE presente por compatibilidad. No leerlo a secas para
   * decidir nada: pasa por `readCharacterLevel`, que dice si es real.
   */
  level: z.number().int().min(1).max(100).default(1),
  /**
   * Procedencia de `level`. Opcional a propósito: los perfiles guardados antes
   * de este contrato no la traen y deben seguir cargando tal cual.
   */
  levelSource: CharacterLevelSourceSchema.optional(),
  /** Arquetipo opcional declarado por el usuario; NUNCA hardcodeado por defecto. */
  archetype: z.string().nullable().default(null),
  league: z.string(),
  patch: z.string(),
  items: z.array(ItemSchema).default([]),
  skills: z.array(SkillSetupSchema).default([]),
  passives: PassiveSelectionSchema.default({ allocated: [] }),
  attributes: AttributesSchema.default({ str: null, dex: null, int: null }),
  resistances: ResistancesSchema.default({
    fire: null,
    cold: null,
    lightning: null,
    chaos: null,
  }),
  life: z.number().int().optional(),
  /**
   * El maná según el propio código de PoB2 al exportarlo (4-12-2026): cuánto
   * tiene, cuánto regenera por segundo y lo que gasta la habilidad que PoB2
   * tenía marcada. Opcional: solo lo traen los personajes importados desde
   * entonces, y solo si el código venía con sus números calculados.
   */
  mana: z
    .object({
      max: z.number().int().nonnegative(),
      /** Maná que regenera por segundo. */
      regen: z.number().nonnegative().nullable().default(null),
      /** La habilidad marcada en PoB2, tal como la escribe el código (en inglés). */
      skill: z.string().max(200).nullable().default(null),
      /** Lo que cuesta usarla una vez y lo que gasta por segundo usándola sin parar. */
      cost: z.number().nonnegative().nullable().default(null),
      perSecond: z.number().nonnegative().nullable().default(null),
    })
    .optional(),
  energyShield: z.number().int().optional(),
  evasion: z.number().int().optional(),
  armour: z.number().int().optional(),
  notes: z.string().optional(),
  /** Ausente para perfiles manuales, .build oficiales y expedientes legacy. */
  pobImport: PobImportProvenanceSchema.optional(),
  sources: z.array(SourceEvidenceSchema).default([]),
  importedAt: z.string(), // ISO 8601
});
export type CharacterProfile = z.infer<typeof CharacterProfileSchema>;

/**
 * Única lectura autorizada del nivel del personaje.
 *
 * Regla de migración para perfiles sin `levelSource`: el único valor que la app
 * escribía sin evidencia es `PLACEHOLDER_CHARACTER_LEVEL`, así que SOLO ese es
 * ambiguo y se devuelve como desconocido. Cualquier otro número heredado se
 * declara `legacy-declared` (comparable, pero jamás etiquetado `observed`).
 * No se infiere nivel a partir del objeto, la clase ni la build objetivo.
 */
export function readCharacterLevel(
  profile: Pick<CharacterProfile, "level" | "levelSource">,
): CharacterLevelReading {
  if (profile.levelSource === "observed") {
    return { known: true, level: profile.level, provenance: "observed" };
  }
  if (profile.levelSource === "placeholder") {
    return { known: false, level: null, provenance: "placeholder" };
  }
  return profile.level === PLACEHOLDER_CHARACTER_LEVEL
    ? { known: false, level: null, provenance: "legacy-placeholder" }
    : { known: true, level: profile.level, provenance: "legacy-declared" };
}

// ---------------------------------------------------------------------------
// Build objetivo (referencia, nunca verdad absoluta)
// ---------------------------------------------------------------------------

export const BuildTargetSchema = z.object({
  name: z.string(),
  sourceUrl: z.string().optional(), // p. ej. enlace Mobalytics guardado como referencia
  summary: z.string().optional(),
  desiredMods: z.array(z.string()).default([]),
  referenceOnly: z.literal(true).default(true),
  /**
   * Plan oficial importado de un `.build` de GGG (Build Planner v1).
   * Se conserva crudo para reexportarlo con fidelidad. Es un PLAN,
   * no una captura del personaje: el motor no ejecuta reglas de equipo
   * sobre sus inventory_slots.
   */
  plan: BuildTargetPlanSchema.nullable().default(null),
});
export type BuildTarget = z.infer<typeof BuildTargetSchema>;

// ---------------------------------------------------------------------------
// Precios
// ---------------------------------------------------------------------------

export const PriceQuoteSchema = z.object({
  itemName: z.string(),
  currency: CurrencyKind,
  value: z.number().nullable(), // null = "No verificado"
  source: EvidenceSourceKind,
  league: z.string(),
  fetchedAt: z.string(), // ISO 8601
  fromCache: z.boolean().default(false),
  verified: z.boolean(),
  detail: z.string().optional(),
});
export type PriceQuote = z.infer<typeof PriceQuoteSchema>;

// ---------------------------------------------------------------------------
// Recomendaciones
// ---------------------------------------------------------------------------

export const ConfidenceLevel = z.enum(["low", "medium", "high"]);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevel>;

export const RiskLevel = z.enum(["low", "medium", "high"]);
export type RiskLevel = z.infer<typeof RiskLevel>;

export const CostEstimateSchema = z.object({
  min: z.number().nullable(), // null = "No verificado"
  max: z.number().nullable(),
  currency: CurrencyKind,
  known: z.boolean(), // false = estimado
});
export type CostEstimate = z.infer<typeof CostEstimateSchema>;

export const ExpectedImpactSchema = z.object({
  metric: z.string(), // p. ej. "resistencias", "daño del arma"
  description: z.string(),
  magnitude: z.enum(["low", "medium", "high"]),
  isPartialMetric: z.boolean().default(true), // nunca DPS ficticio
});
export type ExpectedImpact = z.infer<typeof ExpectedImpactSchema>;

export const RecommendationActionKind = z.enum([
  "game_change",
  "profile_sync",
  "session_gate",
]);
export type RecommendationActionKind = z.infer<typeof RecommendationActionKind>;

export const RecommendationSchema = z.object({
  id: z.string(),
  priority: z.number().int().min(1).max(3),
  title: z.string(),
  action: z.string(), // acción concreta
  reason: z.string(), // motivo
  /** `profile_sync` corrige datos de la app. `session_gate` es un freno de sesión (evidencia o restricción). Ninguna se exporta al `.build`. */
  actionKind: RecommendationActionKind.default("game_change"),
  cost: CostEstimateSchema,
  impact: ExpectedImpactSchema,
  risk: z.object({
    level: RiskLevel,
    description: z.string(),
  }),
  mayLoseValuableMods: z.boolean(),
  irreversible: z.boolean(),
  patch: z.string(),
  sources: z.array(SourceEvidenceSchema),
  dataUpdatedAt: z.string(), // ISO 8601 de los datos usados
  confidence: ConfidenceLevel,
  unverified: z.array(z.string()).default([]), // información que falta por verificar
  /**
   * Ids de objetos del perfil que la regla leyó REALMENTE para emitir esta
   * recomendación (vínculo estructurado, nunca inferido por texto). Vacío
   * cuando la recomendación no se refiere a una pieza equipada concreta.
   */
  relatedItemIds: z.array(z.string().min(1).max(200)).max(100).default([]),
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

// ---------------------------------------------------------------------------
// Character Journal — memoria persistente del mentor
// ---------------------------------------------------------------------------

export const JournalEntryKind = z.enum([
  "decision",
  "experiment",
  "craft",
  "milestone",
  "note",
]);
export type JournalEntryKind = z.infer<typeof JournalEntryKind>;

export const JournalEntryStatus = z.enum([
  "active",
  "waiting_result",
  "completed",
  "cancelled",
]);
export type JournalEntryStatus = z.infer<typeof JournalEntryStatus>;

export const MAX_JOURNAL_TITLE_LENGTH = 160;

const HIGH_SURROGATE_START = 0xd800;
const HIGH_SURROGATE_END = 0xdbff;
const LOW_SURROGATE_START = 0xdc00;
const LOW_SURROGATE_END = 0xdfff;

/**
 * Descarta un surrogate aislado al final del texto.
 *
 * Recortar por unidades UTF-16 puede partir un par (p. ej. un emoji) y dejar
 * el alto surrogate suelto. También se descarta un bajo surrogate final que no
 * venga precedido de su alto, que solo puede llegar de una entrada malformada.
 */
function dropLoneTrailingSurrogate(text: string): string {
  if (text.length === 0) return text;
  const last = text.charCodeAt(text.length - 1);
  if (last >= HIGH_SURROGATE_START && last <= HIGH_SURROGATE_END) {
    // Un alto surrogate al final siempre está suelto: su pareja iría después.
    return text.slice(0, -1);
  }
  if (last >= LOW_SURROGATE_START && last <= LOW_SURROGATE_END) {
    const previous = text.length >= 2 ? text.charCodeAt(text.length - 2) : 0;
    const emparejado = previous >= HIGH_SURROGATE_START && previous <= HIGH_SURROGATE_END;
    if (!emparejado) return text.slice(0, -1);
  }
  return text;
}

/**
 * Mantiene cualquier título generado dentro del contrato persistente
 * (máximo `MAX_JOURNAL_TITLE_LENGTH` unidades UTF-16, elipsis incluida) sin
 * dejar nunca un surrogate aislado al cortar.
 */
export function compactJournalTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length <= MAX_JOURNAL_TITLE_LENGTH) return trimmed;
  const cortado = dropLoneTrailingSurrogate(
    trimmed.slice(0, MAX_JOURNAL_TITLE_LENGTH - 1),
  );
  return `${cortado.trimEnd()}…`;
}

/**
 * Contexto congelado en el momento de tomar la decisión. No sustituye al
 * snapshot actual: permite recordar con qué nivel, liga, parche y presupuesto
 * se tomó una decisión aunque el personaje cambie después.
 */
export const JournalContextSchema = z.object({
  characterLevel: z.number().int().min(1).max(100).nullable().default(null),
  /** Procedencia congelada; ausente en entradas anteriores a este contrato. */
  characterLevelProvenance: CharacterLevelProvenanceSchema.optional(),
  league: z.string().nullable().default(null),
  patch: z.string().nullable().default(null),
  budget: BudgetSchema.nullable().default(null),
  goal: GoalKind.nullable().default(null),
});
export type JournalContext = z.infer<typeof JournalContextSchema>;

/**
 * Lee el nivel congelado del diario sin convertir el antiguo placeholder `1`
 * en un hecho. Las entradas nuevas conservan la procedencia; para las legacy
 * se aplica la misma decisión conservadora que al perfil.
 */
export function readJournalCharacterLevel(
  context: Pick<JournalContext, "characterLevel" | "characterLevelProvenance">,
): number | null {
  if (context.characterLevel === null) return null;
  if (
    context.characterLevelProvenance === "placeholder" ||
    context.characterLevelProvenance === "legacy-placeholder"
  ) {
    return null;
  }
  if (
    context.characterLevelProvenance === "observed" ||
    context.characterLevelProvenance === "legacy-declared"
  ) {
    return context.characterLevel;
  }
  return context.characterLevel === PLACEHOLDER_CHARACTER_LEVEL
    ? null
    : context.characterLevel;
}

/**
 * Una entrada es memoria, no una orden ejecutada. `nextAction` expresa el
 * único paso siguiente; `result` solo se rellena cuando el jugador informa de
 * lo ocurrido. Las recomendaciones se conservan como snapshot para no perder
 * coste, riesgo, confianza ni evidencia cuando el motor vuelva a ejecutarse.
 */
export const JournalEntrySchema = z.object({
  id: z.string().min(1),
  characterId: z.string().min(1),
  kind: JournalEntryKind,
  status: JournalEntryStatus,
  title: z.string().trim().min(1).max(MAX_JOURNAL_TITLE_LENGTH),
  summary: z.string().trim().min(1).max(4000),
  nextAction: z.string().trim().min(1).max(2000).nullable().default(null),
  result: z.string().trim().min(1).max(4000).nullable().default(null),
  relatedItemIds: z.array(z.string().min(1).max(200)).max(100).default([]),
  sources: z.array(SourceEvidenceSchema).max(50).default([]),
  context: JournalContextSchema,
  recommendationSnapshot: RecommendationSchema.nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
  resolvedAt: z.string().nullable().default(null),
});
export type JournalEntry = z.infer<typeof JournalEntrySchema>;

// ---------------------------------------------------------------------------
// Memoria estructural de la build — identidad que sobrevive a una sesión
// ---------------------------------------------------------------------------

export const BuildMemoryKind = z.enum([
  "core",
  "flexible",
  "experimental",
  "discarded",
]);
export type BuildMemoryKind = z.infer<typeof BuildMemoryKind>;

/**
 * Una regla declarada por el jugador. El texto es memoria, no una estadística:
 * el motor solo puede protegerla automáticamente por ids estructurados de
 * objetos o por una coincidencia textual explícita ya soportada por el freno.
 */
export const BuildMemoryEntrySchema = z.object({
  id: z.string().min(1).max(100),
  characterId: z.string().min(1),
  kind: BuildMemoryKind,
  label: z.string().trim().min(1).max(200),
  reason: z.string().trim().min(1).max(1000),
  relatedItemIds: z.array(z.string().min(1).max(200)).max(20).default([]),
  reconsiderWhen: z.string().trim().min(1).max(1000).nullable().default(null),
  active: z.boolean().default(true),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type BuildMemoryEntry = z.infer<typeof BuildMemoryEntrySchema>;

export const CharacterJournalSchema = z.object({
  characterId: z.string().min(1),
  primaryEntryId: z.string().nullable(),
  primaryEntry: JournalEntrySchema.nullable(),
  entries: z.array(JournalEntrySchema),
  buildMemory: z.array(BuildMemoryEntrySchema).max(100).default([]),
});
export type CharacterJournal = z.infer<typeof CharacterJournalSchema>;

/**
 * Vista mínima y acotada del diario que puede consumir el motor. El texto del
 * resultado se conserva como evidencia del usuario, pero el motor nunca lo
 * interpreta para deducir estadísticas, mods o cantidades.
 */
export const RecommendationMemoryEntrySchema = z.object({
  entryId: z.string().min(1),
  status: JournalEntryStatus,
  title: z.string().min(1).max(160),
  nextAction: z.string().min(1).max(2000).nullable(),
  result: z.string().min(1).max(4000).nullable(),
  recommendationId: z.string().min(1).nullable(),
  relatedItemIds: z.array(z.string().min(1).max(200)).max(100),
  updatedAt: z.string(),
  patch: z.string().nullable(),
});
export type RecommendationMemoryEntry = z.infer<
  typeof RecommendationMemoryEntrySchema
>;

export const RecommendationMemorySchema = z.object({
  /** Revisión determinista para detectar que la interfaz usa memoria obsoleta. */
  revision: z.string().min(1).max(4000),
  primaryEntry: RecommendationMemoryEntrySchema.nullable(),
  recentCompleted: z.array(RecommendationMemoryEntrySchema).max(10),
  /** Identidad persistente de la build. Solo las entradas core frenan cambios. */
  build: z
    .object({
      entries: z.array(BuildMemoryEntrySchema).max(100),
      coreLabels: z.array(z.string().min(1).max(200)).max(30),
      coreItemIds: z.array(z.string().min(1).max(200)).max(100),
    })
    .default({ entries: [], coreLabels: [], coreItemIds: [] }),
  /**
   * Digest de la sesión adaptativa (Hito 6B). Vacío si no hay sesión.
   * Forma parte del fingerprint: un cambio de restricción invalida recomendaciones.
   */
  session: z
    .object({
      sessionId: z.string().min(1).nullable(),
      status: z.string().min(1).max(40).nullable(),
      constraintLabels: z.array(z.string()).max(20),
      constraintItemIds: z.array(z.string()).max(100),
      unresolvedBlockingUnknowns: z.array(z.string()).max(15),
      soonReplacedItemIds: z.array(z.string()).max(20),
      characterFingerprint: z.string().nullable(),
    })
    .optional(),
});
export type RecommendationMemory = z.infer<typeof RecommendationMemorySchema>;

export const RecommendationMemoryImpactSchema = z.object({
  revision: z.string().nullable(),
  blockedByPrimaryEntryId: z.string().nullable(),
  usedEntryIds: z.array(z.string()),
  repeatedRecommendationIds: z.array(z.string()),
});
export type RecommendationMemoryImpact = z.infer<
  typeof RecommendationMemoryImpactSchema
>;
