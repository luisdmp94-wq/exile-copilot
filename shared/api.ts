import { z } from "zod";
import {
  BuildTargetSchema,
  BudgetSchema,
  CharacterJournalSchema,
  CharacterProfileSchema,
  CurrencyKind,
  GoalKind,
  GoalSchema,
  ItemSchema,
  JournalContextSchema,
  JournalEntryKind,
  JournalEntrySchema,
  BuildMemoryEntrySchema,
  BuildMemoryKind,
  JournalEntryStatus,
  MAX_JOURNAL_TITLE_LENGTH,
  PatchVersionSchema,
  PriceQuoteSchema,
  RecommendationSchema,
  RecommendationMemoryImpactSchema,
  SourceEvidenceSchema,
} from "./domain.js";
import {
  CraftingExperimentSchema,
  DecisionConclusionKind,
  DecisionOutcome,
  DecisionSessionEventSchema,
  DecisionSessionKind,
  DecisionSessionSchema,
  MAX_IDEMPOTENCY_KEY_LENGTH,
  MAX_SESSIONS_PER_CHARACTER,
  MAX_SESSION_EVENTS,
  SessionEvidenceKind,
} from "./decisionSession.js";
import {
  BuildTargetPlanSchema,
  ExportReportSchema,
} from "./gggBuildPlanner.js";
import { PlanResolutionSchema } from "./passiveRegistry.js";
import { ObservedCraftingActionSchema } from "./craftingActions.js";
import {
  PatchFeatureCoverageSchema,
  PatchCompatibilityRecordSchema,
  PatchCompatibilityRegistrySchema,
} from "./patchCompatibility.js";
export {
  FeaturedBuildsResponseSchema,
  type FeaturedBuildsResponse,
} from "./featuredBuilds.js";

/**
 * Contrato de la API REST v1 (toda bajo /api).
 * Los esquemas validan tanto las peticiones como las respuestas.
 */

/** Un `.build` pegado o leído desde archivo puede ocupar hasta 2 MiB de texto. */
export const MAX_BUILD_IMPORT_CHARACTERS = 2 * 1024 * 1024;
/** Un tooltip de objeto real es pequeño; este margen admite localización y metadatos. */
export const MAX_ITEM_TEXT_CHARACTERS = 100_000;
/** Tope del snapshot normalizado que puede persistirse en SQLite por personaje. */
export const MAX_STORED_CHARACTER_BYTES = 512 * 1024;

// GET /api/health — versión de contenido y hotfix por separado, con fuente y fecha.
export const HealthResponseSchema = z.object({
  ok: z.literal(true),
  patch: z.object({
    id: z.string(), // id completo, incluido el hotfix
    content: z.string(), // versión de contenido, p. ej. "0.5.0"
    hotfix: z.string().nullable(), // hotfix, p. ej. "f"
    asOf: z.string(), // fecha del dato
    source: z.string(), // fuente del dato
    sourceEn: z.string().optional(), // la misma fuente, en inglés
  }),
  services: z.object({
    mentor: z.discriminatedUnion("mode", [
      z.object({
        mode: z.literal("rules-only"),
        provider: z.null(),
      }),
      z.object({
        mode: z.literal("ai-assisted"),
        provider: z.enum(["groq", "openai"]),
      }),
    ]),
  }),
  compatibility: PatchCompatibilityRecordSchema,
  /** Evidencia más reciente usada por parche/compatibilidad; nunca la hora de respuesta. */
  dataUpdatedAt: z.string(),
  /**
   * Parche publicado más reciente del juego (lo que juega la gente). Puede ser
   * más nuevo que `patch`, que es contra el que se revisaron los datos.
   */
  livePatch: z
    .object({ id: z.string(), label: z.string(), releaseDate: z.string().nullable() })
    .nullable()
    .default(null),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

// GET /api/meta
export const MetaResponseSchema = z.object({
  leagues: z.array(z.string()),
  /**
   * La lista viene ahora mismo de poe.ninja (no de la reserva sin red). Solo
   * entonces se puede decir que una liga que falta ha terminado.
   */
  leaguesLive: z.boolean().optional(),
  patches: z.array(PatchVersionSchema),
  compatibility: PatchCompatibilityRegistrySchema,
  goals: z.array(z.enum(["damage", "survival", "mapping", "bossing", "balanced"])),
  currencies: z.array(z.enum(["chaos", "exalted", "divine", "gold"])),
  archetypes: z.array(z.object({ id: z.string(), label: z.string() })),
});
export type MetaResponse = z.infer<typeof MetaResponseSchema>;

// POST /api/import/build
// El mismo `.build` puede usarse como objetivo o como borrador parcial del
// personaje. La intención procede de la pantalla donde el jugador lo importa.
export const ImportBuildRequestSchema = z.object({
  content: z
    .string()
    .min(1)
    .max(
      MAX_BUILD_IMPORT_CHARACTERS,
      "El build supera el máximo admitido de 2 MB de texto.",
    ),
  /** Parche activo: la resolución de ids nunca hereda el registro de otro parche. */
  patch: z.string().min(1),
  /** Destino explícito: nunca se deduce silenciosamente del formato. */
  intent: z.enum(["character", "target"]).default("target"),
  /**
   * Idioma de la página. Un código de PoB2 trae los objetos en inglés: en
   * español se guardan con la base y los modificadores traducidos. Ausente =
   * español, como en el resto de la API.
   */
  lang: z.enum(["es", "en"]).optional(),
});
export const ImportBuildResponseSchema = z.object({
  warnings: z.array(z.string()),
  detectedFormat: z.enum(["ggg-build-planner-v1", "pob-code", "unknown"]),
  /** Presente cuando un `.build` se importa deliberadamente como objetivo. */
  plan: BuildTargetPlanSchema.optional(),
  /**
   * Resolución de los ids del plan contra el registro oficial de GGG.
   * Va en PARALELO al plan: el `.build` crudo nunca se modifica.
   */
  resolution: PlanResolutionSchema.optional(),
  /** Presente para importaciones parciales de personaje (PoB o `.build`). */
  profile: CharacterProfileSchema.optional(),
});
export type ImportBuildRequest = z.infer<typeof ImportBuildRequestSchema>;
export type ImportBuildResponse = z.infer<typeof ImportBuildResponseSchema>;

// POST /api/import/item-text
export const ImportItemTextRequestSchema = z.object({
  text: z
    .string()
    .min(1)
    .max(
      MAX_ITEM_TEXT_CHARACTERS,
      "El texto del objeto supera el máximo admitido de 100.000 caracteres.",
    ),
  patch: z.string().min(1),
});
export const ImportItemTextResponseSchema = z.object({
  item: ItemSchema,
  warnings: z.array(z.string()),
});
export type ImportItemTextRequest = z.infer<typeof ImportItemTextRequestSchema>;
export type ImportItemTextResponse = z.infer<typeof ImportItemTextResponseSchema>;

// GET /api/crafting/knowledge?itemClass=&baseType=&patch=
export const CraftingKnowledgeResponseSchema = z.object({
  requestedPatch: z.string(),
  /** `null` significa que la evidencia observada no declaraba parche. */
  evidencePatch: z.string().nullable(),
  coverage: PatchFeatureCoverageSchema,
  asOf: z.string(),
  completeness: z.enum([
    "verified-complete",
    "verified-partial",
    "observed-only",
    "unavailable",
  ]),
  actions: z.array(ObservedCraftingActionSchema),
  modPool: z.object({
    status: z.enum(["available-complete", "available-partial", "unavailable"]),
    snapshotId: z.string().nullable(),
    probabilityBasis: z.enum(["sufficient", "insufficient"]),
    reasons: z.array(z.string()),
    limitations: z.array(z.string()),
  }),
});
export type CraftingKnowledgeResponse = z.infer<typeof CraftingKnowledgeResponseSchema>;

// POST /api/character — guarda/actualiza el perfil (correcciones manuales)
export const SaveCharacterRequestSchema = z.object({
  profile: CharacterProfileSchema,
});
export const SaveCharacterResponseSchema = z.object({
  profile: CharacterProfileSchema,
});
export type SaveCharacterRequest = z.infer<typeof SaveCharacterRequestSchema>;

// GET /api/character/demo
export const DemoCharacterResponseSchema = z.object({
  profile: CharacterProfileSchema,
});
export type DemoCharacterResponse = z.infer<typeof DemoCharacterResponseSchema>;

// GET /api/character/:id
export const GetCharacterResponseSchema = z.object({
  profile: CharacterProfileSchema,
});
export type GetCharacterResponse = z.infer<typeof GetCharacterResponseSchema>;

// GET /api/visitor/character/recent — recuperación privada cuando el navegador
// conserva su cookie anónima pero perdió el pequeño id de localStorage.
export const RecentCharacterResponseSchema = z.object({
  profile: CharacterProfileSchema.nullable(),
});
export type RecentCharacterResponse = z.infer<
  typeof RecentCharacterResponseSchema
>;

export const SAVED_CHARACTERS_PAGE_SIZE = 10;
export const MAX_SAVED_CHARACTERS_PAGE_SIZE = 25;
export const SavedCharactersQuerySchema = z.object({
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_SAVED_CHARACTERS_PAGE_SIZE)
    .default(SAVED_CHARACTERS_PAGE_SIZE),
});
export const SavedCharacterSummarySchema = z.object({
  id: z.string().min(1).max(200),
  name: z.string().max(120),
  characterClass: z.string().max(80),
  ascendancy: z.string().max(120).nullable(),
  level: z.number().int().min(1).max(100).nullable(),
  league: z.string().max(120),
  patch: z.string().max(40),
  updatedAt: z.string(),
});
export const SavedCharactersResponseSchema = z.object({
  characters: z.array(SavedCharacterSummarySchema).max(MAX_SAVED_CHARACTERS_PAGE_SIZE),
  offset: z.number().int().nonnegative(),
  limit: z.number().int().positive().max(MAX_SAVED_CHARACTERS_PAGE_SIZE),
  total: z.number().int().nonnegative(),
});
export type SavedCharactersQuery = z.infer<typeof SavedCharactersQuerySchema>;
export type SavedCharacterSummary = z.infer<typeof SavedCharacterSummarySchema>;
export type SavedCharactersResponse = z.infer<typeof SavedCharactersResponseSchema>;

// DELETE /api/visitor/data — borrado irreversible de todo lo ligado a la sesión anónima.
export const DELETE_VISITOR_DATA_CONFIRMATION = "BORRAR MIS DATOS" as const;
export const DeleteVisitorDataRequestSchema = z.object({
  confirmation: z.literal(DELETE_VISITOR_DATA_CONFIRMATION),
});
export const DeleteVisitorDataResponseSchema = z.object({
  deleted: z.literal(true),
  deletedCharacters: z.number().int().nonnegative(),
});
export type DeleteVisitorDataRequest = z.infer<
  typeof DeleteVisitorDataRequestSchema
>;
export type DeleteVisitorDataResponse = z.infer<
  typeof DeleteVisitorDataResponseSchema
>;

// GET /api/market/prices?league=...&names=a,b,c&patch=...
export const MarketPricesResponseSchema = z.object({
  quotes: z.array(PriceQuoteSchema),
  league: z.string(),
  updatedAt: z.string(),
  fromCache: z.boolean(),
  degraded: z.boolean(), // true si se usaron fixtures o caché antigua por fallo del servicio
  /** Moneda primaria de cotización de la liga (p. ej. "divine"). */
  primaryCurrency: CurrencyKind.nullable(),
  /**
   * Tasas de conversión contra la moneda primaria, con origen y estado de
   * verificación. null = sin conversión verificable: no se puede afirmar que
   * algo entra en presupuesto. Jamás se usan tasas de fixture o caché antigua
   * para afirmar que una compra entra o no en el presupuesto.
   */
  rates: z
    .object({
      values: z.record(z.string(), z.number()),
      origin: z.enum(["live", "cache-fresh", "cache-stale", "fixture"]),
      verified: z.boolean(),
      fetchedAt: z.string(),
    })
    .nullable(),
});
export type MarketPricesResponse = z.infer<typeof MarketPricesResponseSchema>;
export type MarketRates = NonNullable<MarketPricesResponse["rates"]>;

// POST /api/recommendations
export const RecommendationsRequestSchema = z.object({
  profile: CharacterProfileSchema,
  target: BuildTargetSchema.optional(),
  /** null = el jugador todavía no ha declarado ningún límite. */
  budget: BudgetSchema.nullable(),
  goal: GoalSchema,
  league: z.string(),
  patch: z.string(),
  /** Revisión que vio la UI; el servidor carga el diario autoritativo. */
  journalRevision: z.string().min(1).max(4000).nullable().optional(),
  /** Idioma de las frases. No cambia ninguna decisión. */
  lang: z.enum(["es", "en"]).optional(),
});
export const RecommendationsResponseSchema = z.object({
  recommendations: z.array(RecommendationSchema).max(3),
  generatedAt: z.string(),
  engineVersion: z.string(),
  /** Huella de los inputs usados; el frontend invalida recomendaciones si cambia. */
  inputFingerprint: z.string(),
  memoryImpact: RecommendationMemoryImpactSchema,
});
export type RecommendationsRequest = z.infer<typeof RecommendationsRequestSchema>;
export type RecommendationsResponse = z.infer<typeof RecommendationsResponseSchema>;

// Character Journal — memoria persistente del mentor
export const CreateJournalEntryRequestSchema = z.object({
  kind: JournalEntryKind,
  title: z.string().trim().min(1).max(MAX_JOURNAL_TITLE_LENGTH),
  summary: z.string().trim().min(1).max(4000),
  nextAction: z.string().trim().min(1).max(2000).nullable().default(null),
  relatedItemIds: z.array(z.string().min(1).max(200)).max(100).default([]),
  sources: z.array(SourceEvidenceSchema).max(50).default([]),
  context: JournalContextSchema,
  recommendationSnapshot: RecommendationSchema.nullable().default(null),
  makePrimary: z.boolean().default(false),
  journalRevision: z.string().min(1).max(4000).nullable().optional(),
  idempotencyKey: z.string().trim().min(1).max(MAX_IDEMPOTENCY_KEY_LENGTH).optional(),
}).refine((value) => !value.makePrimary || value.nextAction !== null, {
  message: "Una entrada principal necesita una próxima acción.",
  path: ["nextAction"],
});
export type CreateJournalEntryRequest = z.infer<typeof CreateJournalEntryRequestSchema>;

export const UpdateJournalEntryRequestSchema = z
  .object({
    status: JournalEntryStatus.optional(),
    title: z.string().trim().min(1).max(MAX_JOURNAL_TITLE_LENGTH).optional(),
    summary: z.string().trim().min(1).max(4000).optional(),
    nextAction: z.string().trim().min(1).max(2000).nullable().optional(),
    result: z.string().trim().min(1).max(4000).nullable().optional(),
    makePrimary: z.boolean().optional(),
    journalRevision: z.string().min(1).max(4000).nullable().optional(),
    idempotencyKey: z.string().trim().min(1).max(MAX_IDEMPOTENCY_KEY_LENGTH).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Incluye al menos un cambio.",
  });
export type UpdateJournalEntryRequest = z.infer<typeof UpdateJournalEntryRequestSchema>;

export const JournalResponseSchema = CharacterJournalSchema.extend({
  session: DecisionSessionSchema.nullable().default(null),
  /** Sesiones aparcadas: se pueden reanudar, pero no ocupan el banco. */
  pausedSessions: z
    .array(DecisionSessionSchema)
    .max(MAX_SESSIONS_PER_CHARACTER)
    .default([]),
  sessionEvents: z.array(DecisionSessionEventSchema).max(MAX_SESSION_EVENTS).default([]),
});
export const JournalEntryResponseSchema = z.object({
  journal: JournalResponseSchema,
  entry: JournalEntrySchema,
});
export type JournalResponse = z.infer<typeof JournalResponseSchema>;
export type JournalEntryResponse = z.infer<typeof JournalEntryResponseSchema>;

export const CreateBuildMemoryEntryRequestSchema = z.object({
  kind: BuildMemoryKind,
  label: z.string().trim().min(1).max(200),
  reason: z.string().trim().min(1).max(1000),
  relatedItemIds: z.array(z.string().min(1).max(200)).max(20).default([]),
  reconsiderWhen: z.string().trim().min(1).max(1000).nullable().default(null),
  journalRevision: z.string().min(1).max(4000),
});
export type CreateBuildMemoryEntryRequest = z.infer<
  typeof CreateBuildMemoryEntryRequestSchema
>;

export const UpdateBuildMemoryEntryRequestSchema = z
  .object({
    kind: BuildMemoryKind.optional(),
    label: z.string().trim().min(1).max(200).optional(),
    reason: z.string().trim().min(1).max(1000).optional(),
    relatedItemIds: z.array(z.string().min(1).max(200)).max(20).optional(),
    reconsiderWhen: z
      .string()
      .trim()
      .min(1)
      .max(1000)
      .nullable()
      .optional(),
    active: z.boolean().optional(),
    journalRevision: z.string().min(1).max(4000),
  })
  .refine(
    (value) => Object.keys(value).some((key) => key !== "journalRevision"),
    { message: "Incluye al menos un cambio." },
  );
export type UpdateBuildMemoryEntryRequest = z.infer<
  typeof UpdateBuildMemoryEntryRequestSchema
>;

export const BuildMemoryEntryResponseSchema = z.object({
  journal: JournalResponseSchema,
  entry: BuildMemoryEntrySchema,
});
export type BuildMemoryEntryResponse = z.infer<
  typeof BuildMemoryEntryResponseSchema
>;

const RevisionGuardSchema = z.object({
  journalRevision: z.string().min(1).max(4000),
  idempotencyKey: z.string().trim().min(1).max(MAX_IDEMPOTENCY_KEY_LENGTH),
});

export const StartDecisionSessionRequestSchema = RevisionGuardSchema.extend({
  kind: DecisionSessionKind,
  objective: z.string().trim().min(1).max(500),
  hypothesis: z.string().trim().min(1).max(2000),
  expectedResult: z.string().trim().min(1).max(2000),
  observationMethod: z.string().trim().min(1).max(1000),
  unknowns: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(400),
        blockingIrreversible: z.boolean().default(true),
      }),
    )
    .max(15)
    .default([]),
  constraints: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(200),
        relatedItemIds: z.array(z.string().min(1).max(200)).max(20).default([]),
      }),
    )
    .max(20)
    .default([]),
  soonReplacedItemIds: z.array(z.string().min(1).max(200)).max(20).default([]),
  protectedResources: z.array(z.string().trim().min(1).max(200)).max(10).default([]),
  craftingExperiment: CraftingExperimentSchema.nullable().optional(),
  recommendation: RecommendationSchema.nullable().default(null),
  profile: CharacterProfileSchema,
  budget: BudgetSchema.nullable(),
  // Objetivo real del jugador, del enum del dominio. Antes era un string libre
  // que además el servidor descartaba: el cliente enviaba un dato que se perdía.
  goal: GoalKind,
});
export type StartDecisionSessionRequest = z.infer<typeof StartDecisionSessionRequestSchema>;

export const AddSessionConstraintRequestSchema = RevisionGuardSchema.extend({
  label: z.string().trim().min(1).max(200),
  relatedItemIds: z.array(z.string().min(1).max(200)).max(20).default([]),
  profile: CharacterProfileSchema,
});
export type AddSessionConstraintRequest = z.infer<typeof AddSessionConstraintRequestSchema>;

/**
 * Retirar CONSCIENTEMENTE una protección. El texto del conflicto invita a
 * hacerlo, así que tiene que existir la acción correspondiente: sin ella el
 * jugador queda en un callejón sin salida.
 */
export const ReleaseSessionConstraintRequestSchema = RevisionGuardSchema.extend({
  constraintId: z.string().trim().min(1).max(80),
  profile: CharacterProfileSchema,
});
export type ReleaseSessionConstraintRequest = z.infer<
  typeof ReleaseSessionConstraintRequestSchema
>;

export const AddSessionEvidenceRequestSchema = RevisionGuardSchema.extend({
  kind: SessionEvidenceKind,
  text: z.string().trim().min(1).max(2000),
  resolvesUnknownLabel: z.string().trim().min(1).max(400).nullable().default(null),
  profile: CharacterProfileSchema,
});
export type AddSessionEvidenceRequest = z.infer<typeof AddSessionEvidenceRequestSchema>;

export const RecordSessionResultRequestSchema = RevisionGuardSchema.extend({
  result: z.string().trim().min(1).max(4000),
  subjective: z.boolean().default(false),
  outcome: DecisionOutcome.nullable().default(null),
  unexpectedValuable: z.string().trim().min(1).max(400).nullable().default(null),
  conclusion: DecisionConclusionKind.optional(),
  reopenWhen: z.string().trim().min(1).max(1000).nullable().default(null),
  profile: CharacterProfileSchema,
});
export type RecordSessionResultRequest = z.infer<typeof RecordSessionResultRequestSchema>;

export const PauseSessionRequestSchema = RevisionGuardSchema.extend({
  reason: z.string().trim().min(1).max(2000),
  profile: CharacterProfileSchema,
});
export type PauseSessionRequest = z.infer<typeof PauseSessionRequestSchema>;

export const AbandonSessionRequestSchema = RevisionGuardSchema.extend({
  reason: z.string().trim().min(1).max(2000),
  profile: CharacterProfileSchema,
});
export type AbandonSessionRequest = z.infer<typeof AbandonSessionRequestSchema>;

export const ReopenSessionRequestSchema = RevisionGuardSchema.extend({
  sessionId: z.string().trim().min(1),
  note: z.string().trim().min(1).max(2000),
  profile: CharacterProfileSchema,
});
export type ReopenSessionRequest = z.infer<typeof ReopenSessionRequestSchema>;

export const ReconcileSessionRequestSchema = RevisionGuardSchema.extend({
  profile: CharacterProfileSchema,
});
export type ReconcileSessionRequest = z.infer<typeof ReconcileSessionRequestSchema>;

// POST /api/export/build — archivo `.build` oficial (GGG Build Planner v1)
export const ExportBuildRequestSchema = z.object({
  profile: CharacterProfileSchema,
  target: BuildTargetSchema.optional(),
  appliedRecommendations: z.array(z.string()).optional(),
});
export const ExportBuildResponseSchema = z.object({
  /** Nombre del archivo descargable; termina en ".build". */
  fileName: z.string().endsWith(".build"),
  /** Contenido JSON del archivo (un único objeto Build del esquema oficial). */
  content: z.string(),
  /** Informe honesto: qué se exportó y qué no puede almacenar el formato oficial. */
  report: ExportReportSchema,
});
export type ExportBuildRequest = z.infer<typeof ExportBuildRequestSchema>;
export type ExportBuildResponse = z.infer<typeof ExportBuildResponseSchema>;

// Errores de API
export const ApiErrorSchema = z.object({
  error: z.string(),
  detail: z.string().optional(),
  requestId: z.string().regex(/^ec_[a-f0-9]{16}$/).optional(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
