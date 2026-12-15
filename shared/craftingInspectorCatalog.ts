/**
 * Esquema del catálogo bilingüe de modificadores, grados, pesos y monedas de
 * crafteo generado directamente de los archivos del juego (`server/data/craftingInspector.json`).
 *
 * 100 % código y datos propios extraídos del cliente oficial de PoE2 (ES/EN),
 * sin código de terceros ni lecturas de poe2db.
 */

export type CraftAffixKind = "prefix" | "suffix";
export type AbyssLordKind = "ulaman" | "amanamu" | "kurgal" | "breach";

export interface InspectorClassInfo {
  id: string;
  en: string;
  es: string;
  domain: number;
  canBeRare: boolean;
  isMartialWeapon: boolean;
  maxMagicPrefixes: number;
  maxMagicSuffixes: number;
  maxRarePrefixes: number;
  maxRareSuffixes: number;
  defaultTagGroup: number;
  tagGroups: number[];
}

export interface InspectorModTier {
  /** Grado en PoE2 1.0: 1 = mejor tramo (mayor ilvl), N = tramo más bajo. */
  tier: number;
  /** Nivel de objeto requerido (`Mods.Level`). */
  ilvl: number;
  /** Nombre del afijo en inglés y en español («Vapourising» / «vibrante»). */
  nameEn: string;
  nameEs: string;
  /** Línea con sus rangos en inglés y en español. */
  en: string;
  es: string;
  /** Intervalos `[min, max]` por cada `#` de la plantilla en inglés. */
  numsEn: Array<[number, number]>;
  /** Solo presente cuando el orden o los valores difieren en español. */
  numsEs?: Array<[number, number]>;
  /**
   * Pesos reales del juego por índice de `tagGroups` (`weight > 0`).
   * En el dominio 28 (Pozo de las Almas / huesos abisales) vale `1` como marca
   * de elegibilidad (el juego no publica probabilidades relativas de profanación).
   */
  w: Record<string, number>;
}

export interface InspectorModGroup {
  id: string;
  domain: number;
  affix: CraftAffixKind;
  /** Familias de exclusión del juego (`ModFamily.Id`). Dos mods con familia común no conviven. */
  families: string[];
  /** Etiquetas semánticas (`ImplicitTags` / `Tags`: `attack`, `fire`, `life`, `speed`…). */
  tags: string[];
  /** Plantillas normalizadas con `#` para identificar líneas copiadas con Ctrl+C o Ctrl+Alt+C. */
  keyEn: string;
  keyEs: string;
  /** Solo en modificadores profanados de señor abisal (dominio 28). */
  abyssLord?: AbyssLordKind;
  /** Tramos ordenados de mejor (`tier: 1`, mayor `ilvl`) a más bajo (`tier: N`). */
  tiers: InspectorModTier[];
}

export interface InspectorCurrencyTierVariant {
  id: "base" | "greater" | "perfect";
  en: string;
  es: string;
  minModLevel: number;
}

export interface InspectorBasicCurrency {
  id:
    | "transmutation"
    | "augmentation"
    | "regal"
    | "alchemy"
    | "exalted"
    | "chaos"
    | "annulment"
    | "divine"
    | "fracturing"
    | "vaal";
  en: string;
  es: string;
  descEn: string;
  descEs: string;
  variants: InspectorCurrencyTierVariant[];
}

export interface InspectorEssenceOutcome {
  classes: string[];
  affix: CraftAffixKind | "both";
  ilvl: number;
  en: string;
  es: string;
  families: string[];
  tags: string[];
}

export interface InspectorEssenceEntry {
  id: string;
  en: string;
  es: string;
  kind: "lesser" | "normal" | "greater" | "perfect" | "corrupted" | "special" | "alloy";
  /** `false`: mejora mágico → raro; `true`: sustituye un mod aleatorio de un raro (destructivo). */
  replacesRareMod: boolean;
  outcomes: InspectorEssenceOutcome[];
}

export interface InspectorBoneEntry {
  id: string;
  en: string;
  es: string;
  classes: string[];
  /** `null` = sin tope de nivel de objeto. */
  maxItemLevel: number | null;
  minModLevel: number;
  abyssLord: AbyssLordKind | null;
}

export interface InspectorOmenEntry {
  id: string;
  en: string;
  es: string;
  descEn: string;
  descEs: string;
  appliesTo: Array<
    | "chaos"
    | "alchemy"
    | "regal"
    | "exalted"
    | "annulment"
    | "divine"
    | "vaal"
    | "essence-rare"
    | "bone"
  >;
  /** Restringe lo que se añade a solo prefijos o solo sufijos. */
  addAffix?: CraftAffixKind;
  /** Restringe lo que se elimina a solo prefijos o solo sufijos. */
  removeAffix?: CraftAffixKind;
  /** Homogeneización: exige compartir al menos una etiqueta con algún mod actual. */
  homogenise?: boolean;
  /** Tallado (`Whittling`): elimina el mod de menor nivel requerido. */
  removeLowest?: boolean;
  /** Añade o elimina dos modificadores (`Greater Exaltation` / `Greater Annulment`). */
  doubleCount?: boolean;
  /** Garantiza un mod de señor abisal concreto al profanar. */
  abyssLord?: Exclude<AbyssLordKind, "breach">;
  /** Reemplaza todos los mods y corrompe al profanar (`Putrefaction`). */
  putrefaction?: boolean;
  /** Solo elimina modificadores profanados (`Omen of Light`). */
  removeDesecratedOnly?: boolean;
  /** Excluye una etiqueta en Piedras guía con Caos (`Chaotic *`). */
  excludeModTag?: string;
}

export interface CraftingInspectorCatalog {
  source: string;
  patch: string;
  generatedAt: string;
  classes: Record<string, InspectorClassInfo>;
  /** Nombre en minúsculas de `Clase de objeto` / `Item Class` (ES y EN) → `classId`. */
  classLabels: Record<string, string>;
  /** Conjuntos únicos de etiquetas (`BaseItemTypes.Tags` + herencia `.it` + `default`). */
  tagGroups: string[][];
  /** Nombre de base en minúsculas (ES y EN) → `[classId, tagGroupIndex]`. */
  bases: Record<string, [string, number]>;
  /** Grupos de modificadores con sus grados y pesos reales por `tagGroupIndex`. */
  mods: InspectorModGroup[];
  /** Orbes básicos y especiales con sus variantes Superior / Perfecto. */
  currencies: InspectorBasicCurrency[];
  /** Esencias y aleaciones con su efecto garantizado por clase de objeto. */
  essences: InspectorEssenceEntry[];
  /** Huesos abisales del Pozo de las Almas. */
  bones: InspectorBoneEntry[];
  /** Augurios (`Omens`) que alteran el resultado del crafteo. */
  omens: InspectorOmenEntry[];
  /** Nombres bilingües (en minúsculas → texto oficial) de bases, runas, ídolos, núcleos de alma y habilidades otorgadas. */
  itemNames?: {
    enToEs: Record<string, string>;
    esToEn: Record<string, string>;
  };
}
