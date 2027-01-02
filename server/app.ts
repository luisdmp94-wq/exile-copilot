import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { itemToSpanish, withSpanishRareNames, type ItemTranslations } from "../shared/itemTranslation.js";
import { pobContentDigests, type PobBuildData } from "../shared/pobBuild.js";
import type { OverlayBuild } from "../shared/overlayBuild.js";
import { BuildSnapshotRequestSchema, analyzeBuildSnapshot } from "../shared/buildSnapshot.js";
import { ZodError } from "zod";
import {
  ExportBuildRequestSchema,
  CreateJournalEntryRequestSchema,
  ImportBuildRequestSchema,
  ImportItemTextRequestSchema,
  DeleteVisitorDataRequestSchema,
  DeleteVisitorDataResponseSchema,
  RecentCharacterResponseSchema,
  SavedCharactersQuerySchema,
  SavedCharactersResponseSchema,
  RecommendationsRequestSchema,
  SaveCharacterRequestSchema,
  UpdateJournalEntryRequestSchema,
  StartDecisionSessionRequestSchema,
  AddSessionConstraintRequestSchema,
  ReleaseSessionConstraintRequestSchema,
  AddSessionEvidenceRequestSchema,
  RecordSessionResultRequestSchema,
  PauseSessionRequestSchema,
  AbandonSessionRequestSchema,
  ReopenSessionRequestSchema,
  ReconcileSessionRequestSchema,
  CreateBuildMemoryEntryRequestSchema,
  UpdateBuildMemoryEntryRequestSchema,
  MAX_STORED_CHARACTER_BYTES,
  type ApiError,
  CraftingKnowledgeResponseSchema,
} from "../shared/api.js";
import {
  CharacterProfileSchema,
  BuildMemoryEntrySchema,
  JournalEntrySchema,
  PatchVersionSchema,
  countsForAdvice,
  readCharacterLevel,
  tidyWeaponSets,
  type JournalEntry,
  type BuildMemoryEntry,
  type CharacterProfile,
  type PatchVersion,
} from "../shared/domain.js";
import { buildRecommendationMemory } from "../shared/journalMemory.js";
import { assessCharacterReadiness } from "../shared/characterReadiness.js";
import { loadConfig, type ServerConfig } from "./config.js";
import {
  createDatabase,
  probeDatabasePersistence,
  withTransaction,
} from "./db/database.js";
import {
  getCharacter,
  getMostRecentCharacterForOwner,
  listCharactersForOwner,
  countCharactersForOwner,
  claimCharacterOwner,
  deleteMentorThread,
  getMatchingMentorThread,
  getJournalEntry,
  getBuildMemoryEntry,
  getJournalPrimaryEntryId,
  listCompletedRecommendationJournalEntries,
  listBuildMemoryEntries,
  saveCharacter,
  saveJournalEntry,
  saveBuildMemoryEntry,
  setJournalPrimaryEntryId,
  saveMentorThread,
  deleteVisitorData,
  getOverlaySync,
  overlaySyncToken,
} from "./db/repositories.js";
import {
  addSessionConstraint,
  releaseSessionConstraint,
  addSessionEvidence,
  assertRevision,
  pauseSession,
  abandonSession,
  readJournalBundle,
  recordSessionResult,
  reconcileSession,
  reopenSession,
  startDecisionSession,
} from "./decision/sessionService.js";
import { sessionIsOpen } from "../shared/decisionSession.js";
import { importBuild } from "./importers/buildImporter.js";
import { parseItemText } from "./importers/itemTextParser.js";
import { repairStoredItemImports } from "./importers/storedItemMigration.js";
import { repairStoredSkillOrder, withDamageSkillsFirst } from "./importers/mainSkillOrder.js";
import { PoeNinjaClient, PriceService } from "./services/poeninja.js";
import { generateRecommendations } from "./engine/engine.js";
import { getExplainer, type ExplainerProvider } from "./explainers/index.js";
import { exportGggBuild } from "./exporters/gggBuildExporter.js";
import {
  MentorQueryRequestSchema,
  type MentorQueryRequest,
} from "../shared/mentorQuery.js";
import {
  DeleteMentorThreadResponseSchema,
  MAX_MENTOR_THREAD_PAYLOAD_BYTES,
  MentorStoredThreadSchema,
  RestoreMentorThreadRequestSchema,
  RestoreMentorThreadResponseSchema,
  SaveMentorThreadRequestSchema,
  SaveMentorThreadResponseSchema,
} from "../shared/mentorThreadPersistence.js";
import { answerMentorQuery } from "./mentor/mentorService.js";
import { loadGuideKnowledge } from "./mentor/guideKnowledge.js";
import { skillChoices } from "./mentor/skillChoiceQuestions.js";
import {
  adviseSupportGem,
  adviseSupportPlan,
  createSupportPlanExplainer,
  loadGemData,
  type SupportPlanExplainer,
} from "./advice/supportGemAdvisor.js";
import { loadEnglishGemLocale, localizeSkill } from "./advice/gemLocale.js";
import { advisePassiveTree, loadPassiveTree, type TreeKnowledge } from "./advice/passiveTreeAdvisor.js";
import { PassiveTreeAdviceRequestSchema } from "../shared/passiveTreeRequest.js";
import { SupportAdviceRequestSchema } from "../shared/supportGemAdvice.js";
import { SupportPlanRequestSchema } from "../shared/supportGemPlan.js";
import {
  createMentorDecisionSelector,
  type MentorDecisionSelector,
} from "./mentor/mentorAi.js";
import { createMentorAiGate } from "./mentor/aiGate.js";
import { ApiHttpError } from "./errors.js";
import {
  anonymousSession,
  anonymousSessionId,
  expireAnonymousSession,
  fixedWindowRateLimit,
  privateSessionResponse,
  publicRequestId,
  requestIdentity,
  securityHeaders,
} from "./security.js";
import { registrySupportsPatch, resolvePlan } from "./registry/passiveRegistry.js";
import {
  CraftingKnowledgeManifestSchema,
  loadCraftingKnowledge,
  listObservedActions,
  queryModCandidates,
} from "./crafting/knowledgeRegistry.js";
import { OBSERVED_CRAFTING_ACTIONS } from "../shared/craftingActions.js";
import {
  PatchCompatibilityRegistrySchema,
  allowsPatchFeature,
  allowsPatchGuidance,
  compatibilityForPatch,
  gatePatchCompatibilityByEvidence,
  patchFeatureCoverage,
  type PatchFeatureId,
} from "../shared/patchCompatibility.js";
import { auditRuntimeReadiness } from "./runtimeReadiness.js";
import { readStats, recordAct, recordArea, recordUse, recordVisit } from "./analytics.js";
import { listFeedback, recordFeedback } from "./feedback.js";
import { listUnanswered, recordUnanswered, unansweredReason } from "./mentorUnanswered.js";
import { FeedbackReportSchema } from "../shared/feedback.js";
import { ScreenshotReadRequestSchema } from "../shared/screenshotRead.js";
import { createScreenshotReader, type ScreenshotReader } from "./advice/screenshotReader.js";
import { createVentanitaStatus, ventanitaNotPublished, type VentanitaStatusReader } from "./ventanita.js";
import { buildOverlayBuild, loadPobBuildData } from "./overlay/overlayBuild.js";
import { buildOverlayLink, overlaySyncIdentity } from "./overlay/overlayLink.js";
import { encodeOverlayLink, isOverlaySyncToken } from "../shared/overlayLink.js";
import { OverlayFromPobRequestSchema, OverlayLinkResponseSchema, OverlayPairRequestSchema } from "../shared/ventanita.js";
import { createOverlayPairings } from "./overlay/pairing.js";
import {
  ActBeaconSchema,
  AreaBeaconSchema,
  UseBeaconSchema,
  VISIT_OWNER_HEADER,
  VISIT_SOURCE_HEADER,
  VisitBeaconSchema,
  looksLikeBot,
  sourceFromHeader,
  type UsageEvent,
} from "../shared/visitStats.js";
import { loadReleaseEvidenceCatalog } from "./releaseEvidenceCatalog.js";
import { loadGameIcons } from "./gameIcons.js";
import { FeaturedBuildCatalogSchema } from "../shared/featuredBuilds.js";
import {
  logMentorAiDailyCap,
  logMentorProviderFallback,
  logUnexpectedApiError,
} from "./operationalLog.js";

/**
 * Crea la app Express de la API. Las rutas se definen SIN prefijo: el caller
 * las monta donde corresponda (`/api` en server/index.ts).
 *
 * Nota: los imports de `shared/` son relativos con extensión `.js` (estilo ESM),
 * compatibles con tsc (moduleResolution bundler), vitest y tsx.
 */

export interface CreateApiAppOptions {
  /** ":memory:" para tests. */
  dbPath?: string;
  /** Overrides de configuración (p. ej. { poeNinjaOffline: true } en tests). */
  config?: Partial<ServerConfig>;
  /** Fetch inyectable para tests del cliente poe.ninja. */
  fetchImpl?: ConstructorParameters<typeof PoeNinjaClient>[0]["fetchImpl"];
  /** Explainer inyectable para comprobar carreras sin usar servicios externos. */
  explainer?: ExplainerProvider;
  /** Selector IA inyectable; `null` fuerza reglas incluso si la flag está activa. */
  mentorSelector?: MentorDecisionSelector | null;
  /** Redactor de los motivos del reparto inyectable; `null` deja los de las reglas. */
  supportPlanExplainer?: SupportPlanExplainer | null;
  /** Lector de capturas inyectable; `null` lo apaga (como sin IA configurada). */
  screenshotReader?: ScreenshotReader | null;
  /** «¿Hay ventanita publicada?» inyectable; en las pruebas no se mira fuera. */
  ventanitaStatus?: VentanitaStatusReader;
}

function fixtureUrl(rel: string): URL {
  return new URL(`./fixtures/${rel}`, import.meta.url);
}

/** Parches versionados en server/data/patches.json (fuente y fecha, sin "actual" hardcodeado). */
function loadPatches(): PatchVersion[] {
  const raw = readFileSync(fileURLToPath(new URL("./data/patches.json", import.meta.url)), "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((p) => PatchVersionSchema.parse(p));
}

const API_CLOSE_LOCAL = "exileCopilotCloseDatabase";

/**
 * Libera la conexión SQLite asociada a una app. Devuelve `true` solo en el
 * primer cierre para que señales repetidas y HMR puedan llamarlo con seguridad.
 */
export function closeApiApp(app: Express): boolean {
  const close = app.locals[API_CLOSE_LOCAL];
  return typeof close === "function" ? Boolean(close()) : false;
}

/** Cobertura real por parche; una versión ausente se resuelve siempre en modo revisión. */
function loadPatchCompatibility() {
  const raw = readFileSync(
    fileURLToPath(new URL("./data/patchCompatibility.json", import.meta.url)),
    "utf8",
  );
  return PatchCompatibilityRegistrySchema.parse(JSON.parse(raw) as unknown);
}

function loadCraftingKnowledgeRegistry() {
  const manifest = CraftingKnowledgeManifestSchema.parse(
    JSON.parse(
      readFileSync(
        fileURLToPath(new URL("./data/crafting/manifest.json", import.meta.url)),
        "utf8",
      ),
    ) as unknown,
  );
  const raw = manifest.files.map((file) =>
    JSON.parse(
      readFileSync(
        fileURLToPath(new URL(`./data/crafting/${file}`, import.meta.url)),
        "utf8",
      ),
    ) as unknown,
  );
  return loadCraftingKnowledge(raw);
}

/** Selección editorial propia. Nunca carga endpoints internos de terceros. */
function loadFeaturedBuildCatalog() {
  const raw = readFileSync(
    fileURLToPath(new URL("./data/featuredBuilds.json", import.meta.url)),
    "utf8",
  );
  return FeaturedBuildCatalogSchema.parse(JSON.parse(raw) as unknown);
}

function readJournal(
  db: ReturnType<typeof createDatabase>,
  characterId: string,
) {
  const row = getCharacter(db, characterId);
  const profile = row
    ? CharacterProfileSchema.parse(JSON.parse(row.payload))
    : null;
  return readJournalBundle(db, characterId, profile).journal;
}

/** Contexto acotado del motor: una primaria por id + diez completadas indexadas. */
function readRecommendationMemory(
  db: ReturnType<typeof createDatabase>,
  characterId: string,
  includeStored = true,
) {
  if (!includeStored) {
    return buildRecommendationMemory(
      {
        characterId,
        primaryEntryId: null,
        primaryEntry: null,
        entries: [],
        buildMemory: [],
      },
      null,
    );
  }
  const storedPrimaryId = getJournalPrimaryEntryId(db, characterId);
  const primaryRow = storedPrimaryId ? getJournalEntry(db, storedPrimaryId) : null;
  const parsedPrimary =
    primaryRow?.character_id === characterId
      ? JournalEntrySchema.parse(JSON.parse(primaryRow.payload))
      : null;
  const primaryEntry =
    parsedPrimary?.status === "active" || parsedPrimary?.status === "waiting_result"
      ? parsedPrimary
      : null;
  const completedEntries = listCompletedRecommendationJournalEntries(
    db,
    characterId,
    10,
  ).map((row) => JournalEntrySchema.parse(JSON.parse(row.payload)));
  const session = readJournalBundle(db, characterId).journal.session;
  const buildMemory = listBuildMemoryEntries(db, characterId).map((row) =>
    BuildMemoryEntrySchema.parse(JSON.parse(row.payload)),
  );
  return buildRecommendationMemory(
    {
      characterId,
      primaryEntryId: primaryEntry?.id ?? null,
      primaryEntry,
      entries: completedEntries,
      buildMemory,
    },
    session,
  );
}

function assertKnownBuildMemoryItems(
  profile: CharacterProfile,
  relatedItemIds: string[],
): void {
  const knownItemIds = new Set(profile.items.map((item) => item.id));
  const unknownItemId = relatedItemIds.find((id) => !knownItemIds.has(id));
  if (unknownItemId) {
    throw new ApiHttpError(
      400,
      "objeto-de-memoria-desconocido",
      `El objeto «${unknownItemId}» no pertenece al personaje guardado.`,
    );
  }
}

const CRAFTING_WORDS_RE =
  /\b(?:essence|essences|esencia|esencias|alloy|alloys|aleacion|aleaciones|transmutation|transmutacion|augmentation|aumento|regal|regio|exalted|exaltado)\b/;

const plainLower = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

/**
 * Nombres de gema que llevan una palabra de crafteo (\u00abDrenar esencia\u00bb,
 * \u00abEssence Drain\u00bb, \u00abTransmutaci\u00f3n explosiva\u00bb). Preguntar por esas gemas no es
 * preguntar por Essences: caso real de Luis en la web (24-11-2026), \u00abque gemas
 * pondrias en drenar esencia?\u00bb recibi\u00f3 \u00abel \u00e1rea Essences no est\u00e1 revisada\u00bb.
 */
export function gemNamesWithCraftingWords(names: readonly string[]): string[] {
  return [...new Set(names.map(plainLower).filter((name) => CRAFTING_WORDS_RE.test(name)))].sort(
    (a, b) => b.length - a.length,
  );
}

export function mentorRequestedPatchFeature(
  question: string,
  contextEnvelope: MentorQueryRequest["contextEnvelope"],
  gemNames: readonly string[] = [],
): PatchFeatureId | null {
  let normalizedQuestion = plainLower(question);
  // El nombre de una gema no cuenta como palabra de crafteo.
  for (const name of gemNames) normalizedQuestion = normalizedQuestion.split(name).join(" ");

  // La pregunta explícita manda sobre el estado de pantalla: así un cliente
  // antiguo tampoco puede preguntar por una Essence desde el modo básico.
  if (/\b(?:essence|essences|esencia|esencias|alloy|alloys|aleacion|aleaciones)\b/.test(normalizedQuestion)) {
    // (los nombres de gema ya se han quitado arriba)
    return "advanced-crafting";
  }

  const craftingState =
    contextEnvelope?.activeArea === "crafting"
      ? contextEnvelope.craftingState
      : null;
  if (craftingState?.mode === "advanced") return "advanced-crafting";

  if (
    /\b(?:transmutation|transmutacion|augmentation|aumento|regal|regio|exalted|exaltado)\b/.test(normalizedQuestion) ||
    craftingState?.mode === "coach"
  ) {
    return "basic-crafting";
  }

  return null;
}

export function createApiApp(options: CreateApiAppOptions = {}): Express {
  const config: ServerConfig = { ...loadConfig(), ...(options.config ?? {}) };
  const databasePath = options.dbPath ?? config.databasePath;
  const db = createDatabase(databasePath);
  const ninjaClient = new PoeNinjaClient({ db, config, ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}) });
  const priceService = new PriceService(ninjaClient);
  const explainer = options.explainer ?? getExplainer(config);
  const mentorSelector =
    options.mentorSelector !== undefined
      ? options.mentorSelector
      : createMentorDecisionSelector(config);
  // Cuida el cupo gratis: tope de preguntas con IA por persona y respuestas
  // repetidas guardadas. Con los dos a cero (local y pruebas) no hace nada.
  const mentorAiGate = createMentorAiGate(mentorSelector, config);
  const screenshotReader =
    options.screenshotReader !== undefined ? options.screenshotReader : createScreenshotReader(config);
  const supportPlanExplainer =
    options.supportPlanExplainer !== undefined
      ? options.supportPlanExplainer
      : createSupportPlanExplainer(config);
  const gemData = loadGemData();
  const gemLocale = loadEnglishGemLocale();
  const guideKnowledge = loadGuideKnowledge();
  // Un solo objeto para todas las consultas: el vocabulario del Mentor se calcula una vez.
  const mentorGems = { data: gemData, locale: gemLocale };
  const treeKnowledge: TreeKnowledge = { tree: loadPassiveTree(), gems: gemData, locale: gemLocale };
  // Lo que se arregla solo al abrir un personaje guardado: las piezas leídas
  // con un importador viejo y el orden de las habilidades de un código de PoB2.
  const repairStoredProfile = (stored: CharacterProfile): { profile: CharacterProfile; changed: boolean } => {
    const items = repairStoredItemImports(stored);
    const order = repairStoredSkillOrder(mentorGems, items.profile);
    // La segunda arma que «Conservar ambas» dejaba escondida pasa al juego 2.
    const tidy = tidyWeaponSets(order.profile.items);
    // Los objetos raros de un código de PoB2 importado antes del 8-12-2026
    // se quedaron con el nombre en inglés junto a la base en español.
    const named = withSpanishRareNames(tidy, itemTables().translations);
    const sets = named !== order.profile.items;
    return {
      profile: sets ? { ...order.profile, items: named } : order.profile,
      changed: items.repairedItemIds.length > 0 || order.changed || sets,
    };
  };
  // Tablas (de los archivos del juego) para enseñar en español los objetos de un código de PoB2.
  // Pesan: se leen la primera vez que alguien importa uno, no al arrancar.
  let itemTablesCache: { translations: ItemTranslations; gems: Record<string, string> } | null = null;
  const itemTables = () => {
    if (itemTablesCache === null) {
      const translations = JSON.parse(
        readFileSync(fileURLToPath(new URL("./data/pob/item-translations.json", import.meta.url)), "utf8"),
      ) as ItemTranslations;
      const gems: Record<string, string> = {};
      for (const skill of gemData.skills) {
        const english = gemLocale.entries.get(skill.slug)?.name;
        if (english) gems[english.toLowerCase()] = skill.name;
      }
      itemTablesCache = { translations, gems };
    }
    return itemTablesCache;
  };
  // La build entera para el overlay (medir piezas con PoB2). Los datos se leen la primera vez que se pide.
  let pobBuildDataCache: PobBuildData | null = null;
  const overlayBuildFor = (profile: CharacterProfile): { build?: OverlayBuild } => {
    pobBuildDataCache ??= loadPobBuildData(treeKnowledge.tree, itemTables().translations);
    const build = buildOverlayBuild(profile, mentorGems, pobBuildDataCache);
    return build === null ? {} : { build };
  };
  const craftingWordGems = gemNamesWithCraftingWords(
    [...gemData.skills, ...gemData.supports].flatMap((gem) => [gem.name, gemLocale.entries.get(gem.slug)?.name ?? ""]),
  );
  const patches = loadPatches();
  const releaseEvidenceCatalog = loadReleaseEvidenceCatalog();
  const patchCompatibility = gatePatchCompatibilityByEvidence(
    loadPatchCompatibility(),
    releaseEvidenceCatalog,
  );
  const craftingKnowledge = loadCraftingKnowledgeRegistry();
  const featuredBuildCatalog = loadFeaturedBuildCatalog();

  const assertPatchMatchesProfile = (requestPatch: string, profilePatch: string) => {
    if (requestPatch !== profilePatch) {
      throw new ApiHttpError(
        400,
        "parche-no-coincide",
        `La petición usa ${requestPatch}, pero el personaje pertenece a ${profilePatch}.`,
      );
    }
  };

  const assertGuidancePatch = (requestPatch: string, profilePatch: string) => {
    assertPatchMatchesProfile(requestPatch, profilePatch);
    const coverage = compatibilityForPatch(patchCompatibility, profilePatch);
    if (!allowsPatchGuidance(coverage)) {
      throw new ApiHttpError(
        422,
        "parche-sin-revisar",
        `${coverage.summary} Las recomendaciones quedan detenidas hasta completar la revisión.`,
      );
    }
  };

  const assertCraftingExperimentPatch = (
    profilePatch: string,
    actionId: "transmutation" | "augmentation" | "regal" | "exalted" | "essence" | "alloy",
  ) => {
    const coverage = compatibilityForPatch(patchCompatibility, profilePatch);
    if (!allowsPatchGuidance(coverage)) {
      throw new ApiHttpError(
        422,
        "parche-sin-revisar",
        `${coverage.summary} La sesión de crafting no puede iniciarse todavía.`,
      );
    }
    const featureId = actionId === "essence" || actionId === "alloy"
      ? "advanced-crafting"
      : "basic-crafting";
    if (!allowsPatchFeature(coverage, featureId)) {
      const feature = patchFeatureCoverage(coverage, featureId);
      throw new ApiHttpError(
        422,
        "area-parche-sin-revisar",
        `${feature.label} no está autorizado para ${profilePatch}. ${feature.note}`,
      );
    }
  };

  const importDefaults = { league: config.defaultLeague, patch: config.defaultPatch };

  const app = express();
  app.disable("x-powered-by");
  let databaseClosed = false;
  app.locals[API_CLOSE_LOCAL] = () => {
    if (databaseClosed) return false;
    db.close();
    databaseClosed = true;
    return true;
  };
  app.set("trust proxy", config.trustProxy);
  app.use(requestIdentity());
  app.use(securityHeaders(config));
  const isOperationalProbe = (path: string) => path === "/health" || path === "/ready";
  const sessionMiddleware = anonymousSession(config);
  const privateResponseMiddleware = privateSessionResponse();
  app.use((req, res, next) => {
    // Liveness y readiness pertenecen al orquestador, no a un visitante. Deben
    // conservar identidad de petición y cabeceras de seguridad, pero nunca
    // crear una cookie ni hacer depender la señal de la lógica de sesión.
    if (isOperationalProbe(req.path)) {
      // Un 200 o 503 antiguo de readiness es más peligroso que no tener señal:
      // podría mantener tráfico sobre una instancia degradada. Prohibimos su
      // almacenamiento tanto en navegador como en proxies intermedios.
      res.setHeader("Cache-Control", "no-store, max-age=0");
      res.setHeader("Pragma", "no-cache");
      next();
      return;
    }
    // La configuración de arranque demuestra que existe un proxy HTTPS, pero
    // no que esta petición haya pasado realmente por él. En modo público una
    // conexión directa por HTTP haría que el navegador descartase la cookie
    // Secure y dejaría al jugador sin sesión; se corta antes de crearla o de
    // consumir sus límites. Express solo honra X-Forwarded-Proto desde el
    // proxy acotado por TRUST_PROXY.
    if (config.publicDeployment && !req.secure) {
      res.setHeader("Cache-Control", "no-store, max-age=0");
      res.setHeader("Pragma", "no-cache");
      res.status(426).json({
        error: "https-requerido",
        detail: "La versión pública de Exile Copilot solo acepta conexiones HTTPS.",
        requestId: publicRequestId(res.locals as Record<string, unknown>),
      });
      return;
    }
    sessionMiddleware(req, res, () => privateResponseMiddleware(req, res, next));
  });
  const apiLimiter = fixedWindowRateLimit(config, {
    scope: "api",
    limit: config.apiRateLimitPerMinute,
  });
  const guidanceLimiter = fixedWindowRateLimit(config, {
    scope: "guidance",
    limit: config.guidanceRateLimitPerMinute,
  });
  const mentorLimiter = fixedWindowRateLimit(config, {
    scope: "mentor",
    limit: config.mentorRateLimitPerMinute,
  });
  const writeLimiter = fixedWindowRateLimit(config, {
    scope: "write",
    limit: config.writeRateLimitPerMinute,
  });
  app.use((req, res, next) => {
    if (isOperationalProbe(req.path)) {
      next();
      return;
    }
    apiLimiter(req, res, next);
  });
  app.use((req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      next();
      return;
    }
    writeLimiter(req, res, next);
  });
  // El límite por IP corre ANTES de leer y parsear el cuerpo: una ráfaga de
  // cargas grandes no debe consumir CPU repetidamente antes de ser rechazada.
  app.use(express.json({ limit: config.requestBodyLimitBytes }));

  // Contador anónimo de uso: cuando una herramienta responde bien, suma uno
  // a su cifra del día. No se guarda quién ni qué; ver shared/visitStats.ts.
  const USAGE_ROUTES: Record<string, UsageEvent> = {
    "POST /advice/support-gem": "gema",
    "POST /advice/support-plan": "reparto-gemas",
    "POST /import/item-text": "pieza-leida",
    "POST /mentor/query": "mentor",
    "POST /character": "personaje-guardado",
    "POST /quick-review/screenshot": "captura-leida",
    "POST /import/build": "codigo-pob",
    "POST /recommendations": "recomendaciones",
  };
  app.use((req, res, next) => {
    const event = USAGE_ROUTES[`${req.method} ${req.path}`];
    // El navegador del dueño pide no contar: son sus pruebas, no jugadores.
    if (event && req.get(VISIT_OWNER_HEADER) !== "1") {
      const source = sourceFromHeader(req.get(VISIT_SOURCE_HEADER));
      res.on("finish", () => {
        if (res.statusCode >= 400 || databaseClosed) return;
        try {
          recordUse(db, event, new Date(), source);
        } catch {
          // El contador nunca debe romper una respuesta ya enviada.
        }
      });
    }
    next();
  });

  const characterForVisitor = (
    characterId: string,
    res: Response,
    options: { allowMissing?: boolean } = {},
  ) => {
    const ownerId = anonymousSessionId(res.locals as Record<string, unknown>);
    const row = getCharacter(db, characterId);
    if (row === null) {
      if (options.allowMissing) return null;
      throw new ApiHttpError(404, "personaje-no-encontrado", "No existe ese personaje.");
    }
    // Migración local recuperable: los expedientes anteriores a la separación
    // por visitante solo se pueden reclamar fuera de producción.
    if (row.owner_id === null && config.nodeEnv !== "production") {
      claimCharacterOwner(db, characterId, ownerId);
      row.owner_id = ownerId;
    }
    if (row.owner_id !== ownerId) {
      // Mismo mensaje que un id inexistente: no revela ids de otros usuarios.
      throw new ApiHttpError(404, "personaje-no-encontrado", "No existe ese personaje.");
    }
    return row;
  };

  // GET /health — patch como objeto {content, hotfix, asOf, source}
  app.get("/health", (_req, res) => {
    const current = patches.find((p) => p.id === config.defaultPatch);
    const compatibility = compatibilityForPatch(
      patchCompatibility,
      config.defaultPatch,
    );
    const latestEvidenceDate = [current?.asOf, compatibility.reviewedAt]
      .filter((value): value is string =>
        typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value),
      )
      .reduce((latest, candidate) => (candidate > latest ? candidate : latest), "");
    const mentorAiConfigured =
      config.mentorAiEnabled && config.mentorAiApiKey !== null;
    // El parche publicado más nuevo: el que juega la gente ahora mismo.
    const live = patches
      .filter((p) => p.status === "released" && typeof p.releaseDate === "string")
      .sort((a, b) => String(b.releaseDate).localeCompare(String(a.releaseDate)))[0];
    res.json({
      ok: true,
      livePatch: live ? { id: live.id, label: live.content ?? live.id, releaseDate: live.releaseDate ?? null } : null,
      patch: {
        id: current?.id ?? config.defaultPatch,
        content: current?.content ?? current?.id ?? config.defaultPatch,
        hotfix: current?.hotfix ?? null,
        asOf: current?.asOf ?? "desconocida",
        source: current?.source ?? "desconocida",
        ...(current?.sourceEn ? { sourceEn: current.sourceEn } : {}),
      },
      services: {
        mentor: mentorAiConfigured
          ? { mode: "ai-assisted", provider: config.mentorAiProvider }
          : { mode: "rules-only", provider: null },
      },
      compatibility,
      // Fecha de la evidencia usada, no la hora en que alguien pidió /health.
      dataUpdatedAt: latestEvidenceDate
        ? `${latestEvidenceDate}T00:00:00.000Z`
        : "desconocida",
    });
  });

  // GET /ready — señal estricta para el proxy/orquestador. No sustituye a
  // /health: una instancia puede seguir viva y, aun así, no admitir tráfico.
  app.get("/ready", (_req, res) => {
    const databaseOperational =
      !databaseClosed && probeDatabasePersistence(db);
    const compatibility = compatibilityForPatch(
      patchCompatibility,
      config.defaultPatch,
    );
    const checks = auditRuntimeReadiness({
      config,
      databasePath,
      databaseOperational,
      patchKnown: patches.some(
        (patch) => patch.id === config.defaultPatch && patch.status !== "announced",
      ),
      patchGuidanceAllowed: allowsPatchGuidance(compatibility),
    });
    const ready = checks.every((check) => check.status === "pass");
    res.status(ready ? 200 : 503).json({
      ok: ready,
      status: ready ? "ready" : "not-ready",
      mode: config.publicDeployment ? "public" : "local",
      patchId: config.defaultPatch,
      checks,
    });
  });

  // POST /visit/area — esta visita abrió un área (guías, plan…), sin datos de la persona.
  app.post("/visit/area", (req, res, next) => {
    try {
      const beacon = AreaBeaconSchema.parse(req.body);
      if (!looksLikeBot(req.get("user-agent"))) recordArea(db, beacon);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // POST /visit/act — esta visita abrió la guía de un acto, sin datos de la persona.
  app.post("/visit/act", (req, res, next) => {
    try {
      const beacon = ActBeaconSchema.parse(req.body);
      if (!looksLikeBot(req.get("user-agent"))) recordAct(db, beacon);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // POST /visit/use — un uso que pasa solo en el navegador (PoB2), sin datos de la persona.
  app.post("/visit/use", (req, res, next) => {
    try {
      const beacon = UseBeaconSchema.parse(req.body);
      if (!looksLikeBot(req.get("user-agent"))) recordUse(db, beacon.event, new Date(), beacon.source);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // POST /visit — una visita a la web, sin datos de la persona.
  app.post("/visit", (req, res, next) => {
    try {
      const visit = VisitBeaconSchema.parse(req.body);
      // Un robot que se identifica como tal no es una visita.
      if (!looksLikeBot(req.get("user-agent"))) recordVisit(db, visit);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  /** Solo el dueño, con su clave: estadísticas y avisos de problemas. */
  const requireOwnerToken = (req: express.Request): void => {
    if (!config.statsToken) {
      throw new ApiHttpError(404, "no-encontrado", "No existe esa ruta.");
    }
    const given = /^Bearer\s+(.+)$/i.exec(req.get("authorization") ?? "")?.[1]?.trim() ?? "";
    const digest = (value: string) => createHash("sha256").update(value).digest();
    if (!given || !timingSafeEqual(digest(given), digest(config.statsToken))) {
      throw new ApiHttpError(401, "clave-incorrecta", "Esa clave no abre las estadísticas.");
    }
  };

  // GET /stats — las cifras de los últimos 30 días, solo con la clave del dueño.
  app.get("/stats", (req, res, next) => {
    try {
      requireOwnerToken(req);
      res.json({ days: readStats(db, 30) });
    } catch (err) {
      next(err);
    }
  });

  // POST /feedback — «Avisar de un problema»: solo lo que el jugador decide enviar.
  app.post("/feedback", (req, res, next) => {
    try {
      const report = FeedbackReportSchema.parse(req.body);
      if (!looksLikeBot(req.get("user-agent"))) recordFeedback(db, report);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  // GET /feedback — los últimos avisos, solo con la clave del dueño.
  app.get("/feedback", (req, res, next) => {
    try {
      requireOwnerToken(req);
      res.json({ reports: listFeedback(db, 50) });
    } catch (err) {
      next(err);
    }
  });

  // GET /mentor/unanswered — preguntas que el Mentor no supo contestar, solo con la clave del dueño.
  app.get("/mentor/unanswered", (req, res, next) => {
    try {
      requireOwnerToken(req);
      res.json({ questions: listUnanswered(db, 200) });
    } catch (err) {
      next(err);
    }
  });

  // GET /ventanita — ¿hay una versión de la ventanita publicada para descargar?
  // La web lo pregunta antes de enseñar el botón. No depende del visitante.
  const ventanitaStatus =
    options.ventanitaStatus ?? (config.nodeEnv === "test" ? ventanitaNotPublished : createVentanitaStatus());
  app.get("/ventanita", async (_req, res, next) => {
    try {
      res.json(await ventanitaStatus());
    } catch (error) {
      next(error);
    }
  });

  // GET /meta — ligas reales desde poe.ninja (endpoint documentado /economy/leagues),
  // con fallback degradado a fixture si no hay red. Parches desde datos versionados.
  app.get("/meta", async (_req, res, next) => {
    try {
      const { leagues, degraded } = await ninjaClient.getLeagues();
      const leagueIds = leagues.map((l) => l.id);
      if (!leagueIds.includes("Standard")) leagueIds.push("Standard");
      res.json({
        leagues: leagueIds,
        leaguesLive: !degraded,
        patches,
        compatibility: patchCompatibility,
        goals: ["damage", "survival", "mapping", "bossing", "balanced"],
        currencies: ["chaos", "exalted", "divine", "gold"],
        archetypes: [{ id: "mercenary-crossbow", label: "Mercenario con ballesta (Gemling)" }],
      });
    } catch (err) {
      next(err);
    }
  });

  // POST /import/build — detecta .build oficial (GGG Build Planner v1) o código PoB
  app.post("/import/build", (req, res, next) => {
    try {
      const { content, patch, intent, lang } = ImportBuildRequestSchema.parse(req.body);
      const result = importBuild(content, importDefaults, intent);
      // La habilidad que hace el daño va la primera: toda la web toma la
      // primera como «la principal», y PoB2 a veces trae delante la del arma.
      if (result.detectedFormat === "pob-code" && result.profile !== undefined) {
        result.profile = withDamageSkillsFirst(mentorGems, result.profile);
      }
      // PoB2 siempre exporta en inglés. Con la web en español, la base, el
      // nombre del único y los modificadores se guardan en español, como los
      // objetos pegados desde el juego. `rawText` sigue en inglés para PoB2.
      if (lang !== "en" && result.profile !== undefined) {
        const tables = itemTables();
        result.profile.items = result.profile.items.map((item) => itemToSpanish(item, tables.translations, tables.gems));
        // La huella del equipo se tomó con las bases en inglés. Sin rehacerla,
        // todo personaje importado en español parecía «cambiado en la web» y
        // PoB2 recibía los objetos rehechos en vez de los del código.
        if (result.profile.pobImport?.itemsDigest) {
          result.profile.pobImport = { ...result.profile.pobImport, itemsDigest: pobContentDigests(result.profile).items };
        }
      }
      // Un plan oficial viaja con la resolución de sus ids contra el registro
      // de GGG. La resolución es PARALELA: el `.build` crudo no se toca.
      if (result.plan !== undefined) {
        const patchRecord = compatibilityForPatch(patchCompatibility, patch);
        const passiveCoverage = patchFeatureCoverage(patchRecord, "passive-tree");
        if (
          allowsPatchFeature(patchRecord, "passive-tree") &&
          registrySupportsPatch(patch, passiveCoverage.evidenceIds)
        ) {
          res.json({
            ...result,
            resolution: resolvePlan(result.plan.build, patch, passiveCoverage.evidenceIds),
          });
          return;
        }
        res.json({
          ...result,
          warnings: [
            ...result.warnings,
            `El plan se importó sin resolver nombres de pasivas: el árbol disponible no está verificado para el parche ${patch}. Los ids originales se conservan intactos.`,
          ],
        });
        return;
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // POST /import/item-text
  app.post("/import/item-text", (req, res, next) => {
    try {
      // El texto copiado con Ctrl+C se lee igual en cualquier parche; el
      // parche solo se valida en el esquema, no cierra la importación.
      const { text } = ImportItemTextRequestSchema.parse(req.body);
      const parsed = parseItemText(text);
      if (!parsed.recognized) {
        throw new ApiHttpError(
          400,
          "texto-de-objeto-no-reconocido",
          "No parece un objeto copiado desde PoE2. Coloca el cursor sobre la pieza dentro del juego, pulsa Ctrl+Alt+C y pega aquí el texto completo.",
        );
      }
      res.json({ item: parsed.item, warnings: parsed.warnings });
    } catch (err) {
      next(err);
    }
  });

  // POST /passive-tree/advice — «¿por dónde sigo en el árbol?»: los próximos
  // notables del personaje, con las reglas y el árbol oficial. Lo pide la
  // tarjeta del árbol al abrirse: no gasta IA ni cuenta como uso.
  app.post("/passive-tree/advice", guidanceLimiter, (req, res, next) => {
    try {
      const body = PassiveTreeAdviceRequestSchema.parse(req.body);
      // Quien empieza de cero ve el camino de su clase sin decir antes su habilidad.
      res.json(advisePassiveTree(treeKnowledge, body, { classStarters: true }));
    } catch (err) {
      next(err);
    }
  });

  // POST /advice/build-snapshot — foto completa de la build con catálogo real
  // de gemas y árbol oficial del servidor (coincide 100 % con el Mentor).
  app.post("/advice/build-snapshot", guidanceLimiter, (req, res, next) => {
    try {
      const body = BuildSnapshotRequestSchema.parse(req.body);
      const lang = body.lang ?? "es";
      res.json(
        analyzeBuildSnapshot({
          profile: body.profile,
          gems: gemData,
          tree: treeKnowledge.tree,
          pobSnapshot: body.pobSnapshot ?? null,
          lang,
          enLocale: gemLocale.entries,
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // GET /gems/skills — nombres de habilidades del cliente (en español, o en
  // inglés con ?lang=en), para que el jugador elija sobre cuál pregunta.
  app.get("/gems/skills", (req, res) => {
    const lang = req.query.lang === "en" ? "en" : "es";
    res.json({
      skills: gemData.skills.map((skill) => ({ name: localizeSkill(skill, lang, gemLocale).name, tags: skill.tags })),
      fetchedAt: gemData.fetchedAt,
    });
  });

  // GET /game-icons — la ruta del icono de cada moneda, runa, esencia… en el
  // servidor de imágenes de GGG. La web no guarda ni sirve ninguna imagen.
  app.get("/game-icons", (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json(loadGameIcons());
  });

  // GET /gems/skill-choices — todo lo que se puede tallar, con el arma de cada
  // habilidad, para «Monta tu build». Solo datos del juego: ni IA ni personaje.
  app.get("/gems/skill-choices", (req, res) => {
    const lang = req.query.lang === "en" ? "en" : "es";
    res.json({ skills: skillChoices(gemData, gemLocale, lang), source: gemData.source, fetchedAt: gemData.fetchedAt });
  });

  // POST /advice/support-gem — «¿qué asistencia le pongo a esta habilidad?».
  // Las reglas filtran y eligen con los datos del juego; la IA, si está
  // activa, solo redacta el porqué.
  // POST /quick-review/screenshot — la IA lee una captura del juego y devuelve
  // solo números y nombres. No se guarda la imagen.
  app.post("/quick-review/screenshot", mentorLimiter, async (req, res, next) => {
    try {
      const { image } = ScreenshotReadRequestSchema.parse(req.body);
      if (!screenshotReader) {
        throw new ApiHttpError(
          503,
          "lectura-no-disponible",
          "La lectura de capturas no está disponible ahora mismo. Rellena los datos a mano.",
        );
      }
      try {
        res.json(await screenshotReader(image));
      } catch {
        throw new ApiHttpError(
          502,
          "captura-no-leida",
          "No he podido leer la captura. Prueba con la hoja del personaje (tecla C) o la ventana de habilidades, o rellena a mano.",
        );
      }
    } catch (err) {
      next(err);
    }
  });

  app.post("/advice/support-gem", mentorLimiter, async (req, res, next) => {
    try {
      const body = SupportAdviceRequestSchema.parse(req.body);
      res.json(await adviseSupportGem(gemData, body, supportPlanExplainer, gemLocale));
    } catch (err) {
      next(err);
    }
  });

  // POST /advice/support-gem/preview — lo mismo, solo con las reglas. Lo pide
  // la web por su cuenta al abrir un personaje («gemas para tu habilidad»): no
  // es algo que haya hecho el jugador, así que ni gasta IA ni cuenta como uso.
  app.post("/advice/support-gem/preview", guidanceLimiter, async (req, res, next) => {
    try {
      const body = SupportAdviceRequestSchema.parse(req.body);
      try {
        res.json(await adviseSupportGem(gemData, body, null, gemLocale));
      } catch (err) {
        // Una habilidad que la web no conoce no es un error aquí: nadie la ha
        // pedido, así que se responde «nada que enseñar» y la tarjeta no sale.
        if (!(err instanceof ApiHttpError) || err.message !== "habilidad-desconocida") throw err;
        res.json({
          skill: { name: body.skill, tags: [] },
          sockets: null,
          recommended: null,
          alternatives: [],
          mode: "rules",
          fallbackReason: null,
          source: gemData.source,
          patch: gemData.patch,
          fetchedAt: gemData.fetchedAt,
        });
      }
    } catch (err) {
      next(err);
    }
  });

  // POST /advice/support-plan — «tengo N gemas de asistencia: ¿cuáles cojo y
  // dónde las pongo?». El reparto y los topes por atributo son de las reglas;
  // la IA, si está activa, solo redacta el motivo de cada pareja.
  app.post("/advice/support-plan", mentorLimiter, async (req, res, next) => {
    try {
      const body = SupportPlanRequestSchema.parse(req.body);
      res.json(await adviseSupportPlan(gemData, body, supportPlanExplainer, gemLocale));
    } catch (err) {
      next(err);
    }
  });

  // GET /crafting/knowledge — acciones observadas + disponibilidad real del
  // pool. Nunca expone candidatos ni pesos si el registro no es exhaustivo.
  app.get("/crafting/knowledge", (req, res, next) => {
    try {
      const itemClass =
        typeof req.query.itemClass === "string" && req.query.itemClass.trim().length > 0
          ? req.query.itemClass.trim()
          : "Desconocida";
      const baseType =
        typeof req.query.baseType === "string" && req.query.baseType.trim().length > 0
          ? req.query.baseType.trim()
          : undefined;
      const patch =
        typeof req.query.patch === "string" && req.query.patch.trim().length > 0
          ? req.query.patch.trim()
          : null;
      if (patch === null) {
        throw new ApiHttpError(
          400,
          "parche-requerido",
          "Indica el parche para consultar conocimiento de Crafting.",
        );
      }
      const patchRecord = compatibilityForPatch(patchCompatibility, patch);
      const featureCoverage = patchFeatureCoverage(patchRecord, "basic-crafting");
      if (!allowsPatchFeature(patchRecord, "basic-crafting")) {
        throw new ApiHttpError(
          422,
          "parche-sin-revisar",
          `${patchRecord.summary} El conocimiento de Crafting permanece cerrado.`,
        );
      }
      const authorizedEvidence = new Set(featureCoverage.evidenceIds);
      const authorizedKnowledge = {
        snapshots: craftingKnowledge.snapshots.filter((snapshot) =>
          authorizedEvidence.has(snapshot.snapshotId),
        ),
      };
      const pool = queryModCandidates(authorizedKnowledge, {
        itemClass,
        ...(baseType ? { baseType } : {}),
        patch,
      });
      const observedIds = new Set(listObservedActions(authorizedKnowledge).map((action) => action.id));
      const actions = OBSERVED_CRAFTING_ACTIONS.filter((action) => observedIds.has(action.id));
      const observedSnapshot = authorizedKnowledge.snapshots.find(
        (snapshot) => snapshot.observedActions.length > 0,
      );

      res.json(
        CraftingKnowledgeResponseSchema.parse({
          requestedPatch: patch,
          evidencePatch: observedSnapshot?.patch ?? null,
          coverage: featureCoverage,
          asOf: observedSnapshot?.asOf ?? "desconocida",
          completeness: observedSnapshot?.completeness ?? "unavailable",
          actions,
          modPool: {
            status: pool.status,
            snapshotId: pool.snapshotId,
            probabilityBasis: pool.probabilityBasis,
            reasons: "reasons" in pool ? pool.reasons : [],
            limitations: pool.limitations,
          },
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // POST /character — persiste el perfil normalizado
  app.post("/character", (req, res, next) => {
    try {
      const input = SaveCharacterRequestSchema.parse(req.body);
      const repaired = repairStoredItemImports(input.profile).profile;
      // Una pestaña vieja aún puede mandar dos armas en el mismo hueco.
      const tidy = tidyWeaponSets(repaired.items);
      const profile = tidy === repaired.items ? repaired : { ...repaired, items: tidy };
      const serialized = JSON.stringify(profile);
      if (Buffer.byteLength(serialized, "utf8") > MAX_STORED_CHARACTER_BYTES) {
        throw new ApiHttpError(
          413,
          "expediente-demasiado-grande",
          "El personaje supera el máximo de 512 KiB. Reduce notas o elementos importados antes de guardarlo.",
        );
      }
      characterForVisitor(profile.id, res, { allowMissing: true });
      const saved = saveCharacter(
        db,
        profile.id,
        serialized,
        anonymousSessionId(res.locals as Record<string, unknown>),
      );
      if (!saved) {
        throw new ApiHttpError(
          409,
          "id-personaje-no-disponible",
          "No se pudo guardar ese identificador de personaje. Crea uno nuevo y vuelve a intentarlo.",
        );
      }
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  });

  // GET /character/demo — snapshot interno de demostración precargado
  app.get("/character/demo", (req, res, next) => {
    try {
      const raw = readFileSync(fileURLToPath(fixtureUrl("demoSnapshot.json")), "utf8");
      const stored = CharacterProfileSchema.parse(JSON.parse(raw));
      // El ejemplo está guardado en inglés. Con la web en español (`?lang=es`)
      // sus piezas salen como las de un código de PoB2 importado: la base, el
      // único y los modificadores con el texto del juego en español (8-12-2026).
      const tables = req.query.lang === "es" ? itemTables() : null;
      const fixture =
        tables === null
          ? stored
          : { ...stored, items: stored.items.map((item) => itemToSpanish(item, tables.translations, tables.gems)) };
      // La demo no puede reutilizar un id global: si un visitante la guarda,
      // el siguiente recibiría el id de un personaje que pertenece a otra
      // sesión y el Mentor respondería «No existe ese personaje». Cada carga
      // empieza como un borrador aislado que el jugador puede guardar después.
      const profile = CharacterProfileSchema.parse({
        ...fixture,
        id: `demo-${randomUUID()}`,
      });
      res.json({ profile });
    } catch (err) {
      next(err);
    }
  });

  // GET /character/:id — recupera un perfil guardado
  app.get("/character/:id", (req, res, next) => {
    try {
      const row = characterForVisitor(req.params.id, res)!;
      const storedProfile = CharacterProfileSchema.parse(JSON.parse(row.payload));
      const migration = repairStoredProfile(storedProfile);
      if (migration.changed) {
        saveCharacter(
          db,
          migration.profile.id,
          JSON.stringify(migration.profile),
          anonymousSessionId(res.locals as Record<string, unknown>),
        );
      }
      res.json({ profile: migration.profile });
    } catch (err) {
      next(err);
    }
  });

  // GET /character/:id/overlay-link — el «código para el overlay» de un personaje.
  // Solo para su dueño (la misma cookie que lo guarda). Sale de reglas, sin IA: no
  // gasta cupo. El overlay no llama aquí: el jugador copia el código y lo pega allí.
  app.get("/character/:id/overlay-link", (req, res, next) => {
    try {
      const row = characterForVisitor(req.params.id, res)!;
      const profile = repairStoredProfile(CharacterProfileSchema.parse(JSON.parse(row.payload))).profile;
      // La clave con la que el overlay pedirá después este personaje al día (5-12-2026).
      const identity = overlaySyncIdentity(profile);
      const sync = overlaySyncToken(db, anonymousSessionId(res.locals as Record<string, unknown>), identity.name, identity.className);
      const link = buildOverlayLink(profile, { gems: mentorGems, tree: treeKnowledge }, new Date(row.updated_at), sync);
      res.json(
        OverlayLinkResponseSchema.parse({
          code: encodeOverlayLink(link),
          name: link.name,
          level: link.level,
          todo: link.todo.length,
          passives: link.passives.length,
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // GET /overlay/sync/:token — el overlay pide el personaje al día. La clave sale
  // en el código que copia el dueño (ruta de arriba) y apunta a «el último
  // personaje de ese visitante con este nombre y clase»: cada importación crea un
  // personaje nuevo. Devuelve el mismo resumen, sin IA, y nada más.
  // (5-12-2026, Luis: «he actualizado el personaje en la web pero no se actualiza el overlay».)
  const overlayAnswerFor = (token: unknown, withBuild: boolean) => {
    const target = isOverlaySyncToken(token) ? getOverlaySync(db, token) : null;
    if (target === null) throw new ApiHttpError(404, "clave-overlay-desconocida", "Esa clave del overlay no existe.");
    let found: { profile: CharacterProfile; updatedAt: string } | null = null;
    for (const row of listCharactersForOwner(db, target.owner_id, { offset: 0, limit: 200 })) {
      const parsed = CharacterProfileSchema.safeParse(JSON.parse(row.payload));
      if (!parsed.success) continue;
      const identity = overlaySyncIdentity(parsed.data);
      if (identity.name === target.name && identity.className === target.class_name) {
        found = { profile: repairStoredProfile(parsed.data).profile, updatedAt: row.updated_at };
        break;
      }
    }
    if (found === null) throw new ApiHttpError(404, "personaje-overlay-borrado", "Ese personaje ya no está en la web.");
    const link = buildOverlayLink(found.profile, { gems: mentorGems, tree: treeKnowledge }, new Date(found.updatedAt), target.token);
    return OverlayLinkResponseSchema.parse({
      code: encodeOverlayLink(link),
      name: link.name,
      level: link.level,
      todo: link.todo.length,
      passives: link.passives.length,
      ...(withBuild ? overlayBuildFor(found.profile) : {}),
    });
  };
  app.get("/overlay/sync/:token", guidanceLimiter, (req, res, next) => {
    try {
      const answer = overlayAnswerFor(req.params.token, req.query.build === "1");
      res.setHeader("Cache-Control", "no-store");
      res.json(answer);
    } catch (err) {
      next(err);
    }
  });

  // POST /overlay/pair — «Llevar al overlay»: el overlay abrió la web con una clave de
  // un solo uso y el dueño del personaje dice cuál se lleva. GET /overlay/pair/:key —
  // el overlay pregunta cada pocos segundos hasta que se ha elegido.
  const overlayPairings = createOverlayPairings();
  app.post("/overlay/pair", (req, res, next) => {
    try {
      const { key, characterId } = OverlayPairRequestSchema.parse(req.body);
      const row = characterForVisitor(characterId, res)!;
      const profile = repairStoredProfile(CharacterProfileSchema.parse(JSON.parse(row.payload))).profile;
      const identity = overlaySyncIdentity(profile);
      const ownerId = anonymousSessionId(res.locals as Record<string, unknown>);
      const token = overlaySyncToken(db, ownerId, identity.name, identity.className);
      if (!overlayPairings.claim(key, ownerId, token)) {
        throw new ApiHttpError(409, "clave-overlay-usada", "Esa petición del overlay ya la ha usado otra persona. Vuelve a pulsar el botón en el overlay.");
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });
  app.get("/overlay/pair/:key", (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const token = isOverlaySyncToken(req.params.key) ? overlayPairings.tokenFor(req.params.key) : null;
      // Esperar no es un error: el jugador aún está mirando la web.
      res.json(token === null ? { waiting: true } : overlayAnswerFor(token, req.query.build === "1"));
    } catch (err) {
      next(err);
    }
  });

  // POST /overlay/from-pob — el «código para el overlay» directamente de un código de
  // Path of Building. Lo pide el overlay cuando el jugador pega ahí su código de PoB2
  // (4-12-2026, Luis: «como no está actualizado en la página no está actualizado en el
  // overlay»). Mismas reglas que el camino de la web, sin IA, y sin guardar nada.
  app.post("/overlay/from-pob", guidanceLimiter, (req, res, next) => {
    try {
      const { content, name, build } = OverlayFromPobRequestSchema.parse(req.body);
      const result = importBuild(content, importDefaults, "character");
      if (result.detectedFormat !== "pob-code" || result.profile === undefined) {
        throw new ApiHttpError(422, "codigo-pob-no-leido", "Eso no es un código de Path of Building 2 que se pueda leer.");
      }
      let profile = withDamageSkillsFirst(mentorGems, result.profile);
      // Para medir piezas vale el código tal cual, sin pasar por el español.
      const measured = profile;
      // En español, como queda al importarlo en la web: los consejos nombran las piezas así.
      const tables = itemTables();
      profile = { ...profile, items: profile.items.map((item) => itemToSpanish(item, tables.translations, tables.gems)) };
      if (name !== undefined) profile = { ...profile, name };
      const link = buildOverlayLink(profile, { gems: mentorGems, tree: treeKnowledge });
      res.json(
        OverlayLinkResponseSchema.parse({
          code: encodeOverlayLink(link),
          name: link.name,
          level: link.level,
          todo: link.todo.length,
          passives: link.passives.length,
          ...(build === true ? overlayBuildFor(measured) : {}),
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // Recuperación privada y acotada: si localStorage se pierde pero la cookie
  // HttpOnly sigue viva, el navegador puede redescubrir su último expediente.
  // No acepta ids ni devuelve listados de otros visitantes.
  app.get("/visitor/character/recent", (_req, res, next) => {
    try {
      const ownerId = anonymousSessionId(res.locals as Record<string, unknown>);
      const row = getMostRecentCharacterForOwner(db, ownerId);
      if (row === null) {
        res.json(RecentCharacterResponseSchema.parse({ profile: null }));
        return;
      }
      const storedProfile = CharacterProfileSchema.parse(JSON.parse(row.payload));
      const migration = repairStoredProfile(storedProfile);
      if (migration.changed) {
        saveCharacter(db, migration.profile.id, JSON.stringify(migration.profile), ownerId);
      }
      res.json(RecentCharacterResponseSchema.parse({ profile: migration.profile }));
    } catch (err) {
      next(err);
    }
  });

  // Índice privado y paginado de expedientes. Solo expone los datos necesarios
  // para elegir uno; equipo, notas, fuentes, diario y Mentor no salen aquí.
  app.get("/visitor/characters", (req, res, next) => {
    try {
      const { offset, limit } = SavedCharactersQuerySchema.parse(req.query);
      const ownerId = anonymousSessionId(res.locals as Record<string, unknown>);
      const rows = listCharactersForOwner(db, ownerId, { offset, limit });
      const characters = rows.map((row) => {
        const profile = CharacterProfileSchema.parse(JSON.parse(row.payload));
        const level = readCharacterLevel(profile);
        return {
          id: profile.id,
          name: profile.name.trim().slice(0, 120) || "Personaje sin nombre",
          characterClass: profile.characterClass.trim().slice(0, 80) || "Desconocida",
          ascendancy: profile.ascendancy?.trim().slice(0, 120) || null,
          level: level.known ? level.level : null,
          league: profile.league.trim().slice(0, 120) || "Desconocida",
          patch: profile.patch.trim().slice(0, 40) || "Desconocido",
          updatedAt: row.updated_at,
        };
      });
      res.json(
        SavedCharactersResponseSchema.parse({
          characters,
          offset,
          limit,
          total: countCharactersForOwner(db, ownerId),
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // Borrado irreversible del visitante completo. No recibe ids de personaje:
  // la cookie HttpOnly decide el alcance y la transacción elimina solo sus filas.
  app.delete("/visitor/data", (req, res, next) => {
    try {
      DeleteVisitorDataRequestSchema.parse(req.body);
      const deleted = deleteVisitorData(
        db,
        anonymousSessionId(res.locals as Record<string, unknown>),
      );
      expireAnonymousSession(res, config);
      res.json(
        DeleteVisitorDataResponseSchema.parse({
          deleted: true,
          deletedCharacters: deleted.characters,
        }),
      );
    } catch (err) {
      next(err);
    }
  });

  // Todo el diario queda ligado a la sesión anónima propietaria del personaje.
  app.use("/journal/:characterId", (req, res, next) => {
    try {
      const row = characterForVisitor(req.params.characterId, res, { allowMissing: true });
      // Las suites históricas prueban el contrato del diario con ids efímeros.
      // La frontera pública se prueba aparte ejecutando la app en producción.
      if (row === null && config.nodeEnv !== "test") {
        throw new ApiHttpError(404, "personaje-no-encontrado", "No existe ese personaje.");
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  // GET /journal/:characterId — memoria persistente y única próxima acción.
  app.get("/journal/:characterId", (req, res, next) => {
    try {
      res.json(readJournal(db, req.params.characterId));
    } catch (err) {
      next(err);
    }
  });

  // Memoria estable de la identidad de la build. No implica que el juego haya
  // ejecutado nada: son reglas declaradas por el jugador y conservadas aparte
  // de una sesión concreta.
  app.post("/journal/:characterId/build-memory", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = CreateBuildMemoryEntryRequestSchema.parse(req.body);
      const profileRow = getCharacter(db, characterId);
      if (!profileRow) {
        throw new ApiHttpError(
          409,
          "personaje-no-guardado",
          "Guarda el personaje antes de definir la identidad de su build.",
        );
      }
      const profile = CharacterProfileSchema.parse(JSON.parse(profileRow.payload));
      assertKnownBuildMemoryItems(profile, input.relatedItemIds);
      const now = new Date().toISOString();
      const entry: BuildMemoryEntry = BuildMemoryEntrySchema.parse({
        id: randomUUID(),
        characterId,
        kind: input.kind,
        label: input.label,
        reason: input.reason,
        relatedItemIds: input.relatedItemIds,
        reconsiderWhen: input.kind === "discarded" ? input.reconsiderWhen : null,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
      const journal = withTransaction(db, () => {
        assertRevision(db, characterId, input.journalRevision);
        saveBuildMemoryEntry(db, {
          id: entry.id,
          characterId,
          kind: entry.kind,
          payload: JSON.stringify(entry),
          active: entry.active,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        });
        return readJournal(db, characterId);
      });
      res.status(201).json({ journal, entry });
    } catch (err) {
      next(err);
    }
  });

  app.patch("/journal/:characterId/build-memory/:entryId", (req, res, next) => {
    try {
      const { characterId, entryId } = req.params;
      const input = UpdateBuildMemoryEntryRequestSchema.parse(req.body);
      const row = getBuildMemoryEntry(db, entryId);
      if (!row || row.character_id !== characterId) {
        throw new ApiHttpError(
          404,
          "memoria-build-no-encontrada",
          "No existe esa regla de build para este personaje.",
        );
      }
      const previous = BuildMemoryEntrySchema.parse(JSON.parse(row.payload));
      if (input.relatedItemIds !== undefined) {
        const profileRow = getCharacter(db, characterId);
        if (!profileRow) {
          throw new ApiHttpError(
            409,
            "personaje-no-guardado",
            "Guarda el personaje antes de cambiar los objetos de una regla.",
          );
        }
        assertKnownBuildMemoryItems(
          CharacterProfileSchema.parse(JSON.parse(profileRow.payload)),
          input.relatedItemIds,
        );
      }
      const nextKind = input.kind ?? previous.kind;
      const entry: BuildMemoryEntry = BuildMemoryEntrySchema.parse({
        ...previous,
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
        ...(input.label !== undefined ? { label: input.label } : {}),
        ...(input.reason !== undefined ? { reason: input.reason } : {}),
        ...(input.relatedItemIds !== undefined
          ? { relatedItemIds: input.relatedItemIds }
          : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        reconsiderWhen:
          nextKind === "discarded"
            ? input.reconsiderWhen !== undefined
              ? input.reconsiderWhen
              : previous.reconsiderWhen
            : null,
        updatedAt: new Date().toISOString(),
      });
      const journal = withTransaction(db, () => {
        assertRevision(db, characterId, input.journalRevision);
        saveBuildMemoryEntry(db, {
          id: entry.id,
          characterId,
          kind: entry.kind,
          payload: JSON.stringify(entry),
          active: entry.active,
          createdAt: entry.createdAt,
          updatedAt: entry.updatedAt,
        });
        return readJournal(db, characterId);
      });
      res.json({ journal, entry });
    } catch (err) {
      next(err);
    }
  });

  // POST /journal/:characterId/entries — registra una decisión, experimento,
  // craft, hito o nota. Registrar no significa que el jugador ya lo ejecutó.
  app.post("/journal/:characterId/entries", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = CreateJournalEntryRequestSchema.parse(req.body);
      const now = new Date().toISOString();
      const entry: JournalEntry = JournalEntrySchema.parse({
        id: randomUUID(),
        characterId,
        kind: input.kind,
        status: "active",
        title: input.title,
        summary: input.summary,
        nextAction: input.nextAction,
        result: null,
        relatedItemIds: input.relatedItemIds,
        sources: input.sources,
        context: input.context,
        recommendationSnapshot: input.recommendationSnapshot,
        createdAt: now,
        updatedAt: now,
        resolvedAt: null,
      });
      const journal = withTransaction(db, () => {
        if (input.journalRevision) {
          assertRevision(db, characterId, input.journalRevision);
        }
        if (input.makePrimary) {
          const openSession = readJournalBundle(db, characterId).journal.session;
          if (openSession && sessionIsOpen(openSession.status)) {
            throw new ApiHttpError(
              400,
              "sesion-ya-activa",
              "Ya hay una decisión en curso. Registra el resultado o páusala antes de guardar otro paso.",
            );
          }
        }
        saveJournalEntry(db, {
          id: entry.id,
          characterId,
          payload: JSON.stringify(entry),
          status: entry.status,
          recommendationId: entry.recommendationSnapshot?.id ?? null,
          recommendationActionKind:
            entry.recommendationSnapshot?.actionKind ?? null,
          createdAt: now,
          updatedAt: now,
        });
        if (input.makePrimary) setJournalPrimaryEntryId(db, characterId, entry.id);
        return readJournal(db, characterId);
      });
      res.status(201).json({ journal, entry });
    } catch (err) {
      next(err);
    }
  });

  // PATCH /journal/:characterId/entries/:entryId — actualiza el estado cuando
  // el jugador informa del resultado. No existe DELETE en este hito: la memoria
  // se completa o cancela, no desaparece silenciosamente.
  app.patch("/journal/:characterId/entries/:entryId", (req, res, next) => {
    try {
      const { characterId, entryId } = req.params;
      const input = UpdateJournalEntryRequestSchema.parse(req.body);
      const row = getJournalEntry(db, entryId);
      if (!row || row.character_id !== characterId) {
        throw new ApiHttpError(
          404,
          "entrada-diario-no-encontrada",
          `No existe la entrada "${entryId}" para este personaje.`,
        );
      }
      const previous = JournalEntrySchema.parse(JSON.parse(row.payload));
      const now = new Date().toISOString();
      const status = input.status ?? previous.status;
      const resolved = status === "completed" || status === "cancelled";
      const entry = JournalEntrySchema.parse({
        ...previous,
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.summary !== undefined ? { summary: input.summary } : {}),
        ...(input.nextAction !== undefined ? { nextAction: input.nextAction } : {}),
        ...(input.result !== undefined ? { result: input.result } : {}),
        status,
        updatedAt: now,
        resolvedAt: resolved ? previous.resolvedAt ?? now : null,
      });
      if (entry.status === "waiting_result" && entry.nextAction === null) {
        throw new ApiHttpError(
          400,
          "proxima-accion-requerida",
          "No se puede esperar el resultado de una entrada sin acción concreta.",
        );
      }
      if (entry.status === "completed" && entry.result === null) {
        throw new ApiHttpError(
          400,
          "resultado-requerido",
          "Una entrada solo se completa cuando el jugador informa del resultado.",
        );
      }
      if (input.makePrimary === true && (entry.nextAction === null || resolved)) {
        throw new ApiHttpError(
          400,
          "proxima-accion-requerida",
          "La próxima acción principal debe estar activa y contener una acción concreta.",
        );
      }
      const journal = withTransaction(db, () => {
        if (input.journalRevision) {
          assertRevision(db, characterId, input.journalRevision);
        }
        saveJournalEntry(db, {
          id: entry.id,
          characterId,
          payload: JSON.stringify(entry),
          status: entry.status,
          recommendationId: entry.recommendationSnapshot?.id ?? null,
          recommendationActionKind:
            entry.recommendationSnapshot?.actionKind ?? null,
          createdAt: entry.createdAt,
          updatedAt: now,
        });

        const currentPrimary = getJournalPrimaryEntryId(db, characterId);
        if (resolved && currentPrimary === entry.id) {
          setJournalPrimaryEntryId(db, characterId, null);
        } else if (input.makePrimary === true) {
          setJournalPrimaryEntryId(db, characterId, entry.id);
        } else if (input.makePrimary === false && currentPrimary === entry.id) {
          setJournalPrimaryEntryId(db, characterId, null);
        }
        return readJournal(db, characterId);
      });
      res.json({ journal, entry });
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = StartDecisionSessionRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      if (input.craftingExperiment) {
        assertCraftingExperimentPatch(input.profile.patch, input.craftingExperiment.actionId);
      }
      const readiness = assessCharacterReadiness(input.profile);
      if (input.recommendation !== null && !readiness.ready) {
        throw new ApiHttpError(
          422,
          "personaje-incompleto",
          `Completa tu personaje antes de iniciar una decisión recomendada: ${readiness.issues
            .map((issue) => issue.label.toLocaleLowerCase("es"))
            .join(", ")}.`,
        );
      }
      const journal = startDecisionSession(db, characterId, {
        journalRevision: input.journalRevision,
        idempotencyKey: input.idempotencyKey,
        kind: input.kind,
        objective: input.objective,
        hypothesis: input.hypothesis,
        expectedResult: input.expectedResult,
        observationMethod: input.observationMethod,
        unknowns: input.unknowns,
        constraints: input.constraints,
        soonReplacedItemIds: input.soonReplacedItemIds,
        protectedResources: input.protectedResources,
        craftingExperiment: input.craftingExperiment,
        recommendation: input.recommendation,
        profile: input.profile,
        budget: input.budget,
        goal: input.goal,
      }, assertCraftingExperimentPatch);
      res.status(201).json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/constraints", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = AddSessionConstraintRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = addSessionConstraint(db, characterId, input);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/constraints/release", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = ReleaseSessionConstraintRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = releaseSessionConstraint(db, characterId, input);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/evidence", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = AddSessionEvidenceRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = addSessionEvidence(db, characterId, input);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/result", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = RecordSessionResultRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = recordSessionResult(db, characterId, {
        ...input,
        conclusion: input.conclusion,
      });
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/pause", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = PauseSessionRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = pauseSession(db, characterId, input);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/abandon", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = AbandonSessionRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = abandonSession(db, characterId, input);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/reopen", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = ReopenSessionRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = reopenSession(db, characterId, input, assertCraftingExperimentPatch);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  app.post("/journal/:characterId/session/reconcile", (req, res, next) => {
    try {
      const characterId = req.params.characterId;
      const input = ReconcileSessionRequestSchema.parse(req.body);
      if (input.profile.id !== characterId) {
        throw new ApiHttpError(400, "personaje-no-coincide", "El personaje de la sesión no coincide con la ruta.");
      }
      const journal = reconcileSession(db, characterId, input, assertCraftingExperimentPatch);
      res.json(journal.journal);
    } catch (err) {
      next(err);
    }
  });

  // GET /featured-builds?league=&patch= — selección editorial, no una ladder.
  app.get("/featured-builds", (req, res, next) => {
    try {
      const league = typeof req.query.league === "string" ? req.query.league.trim() : "";
      const patch = typeof req.query.patch === "string" ? req.query.patch.trim() : "";
      if (!league || !patch) {
        throw new ApiHttpError(
          400,
          "liga-y-parche-requeridos",
          "Indica la liga y el parche para consultar las builds destacadas.",
        );
      }

      const sameLeague = featuredBuildCatalog.entries.filter(
        (entry) => entry.league === league && entry.status !== "retired",
      );
      const builds = sameLeague.filter(
        (entry) => entry.patch === patch && entry.status === "verified",
      );
      const pendingReview = sameLeague.filter(
        (entry) => entry.patch !== patch || entry.status === "needs-review",
      ).length;

      res.json({
        league,
        patch,
        slots: featuredBuildCatalog.slots,
        selectionAsOf: featuredBuildCatalog.selectionAsOf,
        methodology: featuredBuildCatalog.methodology,
        ...(featuredBuildCatalog.methodologyEn !== undefined
          ? { methodologyEn: featuredBuildCatalog.methodologyEn }
          : {}),
        builds,
        pendingReview,
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /market/prices?league=&names=a,b,c&patch= — incluye primaryCurrency y rates
  app.get("/market/prices", async (req, res, next) => {
    try {
      const patch =
        typeof req.query.patch === "string" && req.query.patch.trim().length > 0
          ? req.query.patch.trim()
          : null;
      if (patch === null) {
        throw new ApiHttpError(
          400,
          "parche-requerido",
          "Indica el parche para consultar precios de mercado.",
        );
      }
      const patchRecord = compatibilityForPatch(patchCompatibility, patch);
      const marketCoverage = patchFeatureCoverage(patchRecord, "market");
      // La cobertura ya llega filtrada por su evidencia (área, parche y huella):
      // cada parche autoriza su propia captura de poe.ninja, no un id fijo.
      if (
        !allowsPatchFeature(patchRecord, "market") ||
        marketCoverage.evidenceIds.length === 0
      ) {
        throw new ApiHttpError(
          422,
          "parche-sin-revisar",
          `${patchRecord.summary} La consulta de mercado permanece cerrada.`,
        );
      }
      const league = typeof req.query.league === "string" && req.query.league.length > 0
        ? req.query.league
        : config.defaultLeague;
      const namesParam = typeof req.query.names === "string" ? req.query.names : "";
      const names = namesParam.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
      if (names.length === 0) {
        throw new ApiHttpError(400, "parametro-names-requerido", "Pasa ?names=a,b,c con al menos un nombre.");
      }
      res.json(await priceService.getQuotes(names, league));
    } catch (err) {
      next(err);
    }
  });

  // POST /recommendations — incluye inputFingerprint; target opcional influye en las reglas
  app.post("/recommendations", guidanceLimiter, async (req, res, next) => {
    try {
      const body = RecommendationsRequestSchema.parse(req.body);
      // Las reglas (resistencias, vida, atributos, huecos) no dependen del
      // parche: se responden para cualquiera, incluido el que esté en curso.
      assertPatchMatchesProfile(body.patch, body.profile.patch);
      const readiness = assessCharacterReadiness(body.profile);
      if (!readiness.ready) {
        throw new ApiHttpError(
          422,
          "personaje-incompleto",
          `Completa tu personaje antes de generar recomendaciones: ${readiness.issues
            .map((issue) => issue.label.toLocaleLowerCase("es"))
            .join(", ")}.`,
        );
      }
      const storedCharacter = characterForVisitor(body.profile.id, res, { allowMissing: true });
      const includeStoredMemory = storedCharacter !== null || config.nodeEnv === "test";
      const memory = readRecommendationMemory(db, body.profile.id, includeStoredMemory);
      if (
        body.journalRevision !== undefined &&
        body.journalRevision !== null &&
        body.journalRevision !== memory.revision
      ) {
        throw new ApiHttpError(
          409,
          "memoria-diario-obsoleta",
          "La memoria del personaje cambió. Recárgala antes de generar otra decisión.",
        );
      }
      const result = await generateRecommendations(
        body.profile,
        {
          budget: body.budget,
          goal: body.goal,
          league: body.league,
          patch: body.patch,
          memory,
          ...(body.target !== undefined ? { target: body.target } : {}),
          ...(body.lang !== undefined ? { lang: body.lang } : {}),
        },
        { priceService },
      );

      // El motor no depende del explainer: enriquecemos `reason` aquí.
      const recommendations = await Promise.all(
        result.recommendations.map(async (rec) => ({
          ...rec,
          reason: await explainer.explain(rec, {
            budgetText:
              body.budget === null
                ? body.lang === "en"
                  ? "no budget set"
                  : "sin presupuesto declarado"
                : `${body.budget.amount} ${body.budget.currency}`,
            goalKind: body.goal.kind,
            ...(body.lang !== undefined ? { lang: body.lang } : {}),
          }),
        })),
      );
      // Segunda lectura tras cualquier espera asíncrona (precios/explainer):
      // una acción creada en otra pestaña invalida esta respuesta antes de que
      // pueda presentar tareas paralelas.
      if (
        readRecommendationMemory(db, body.profile.id, includeStoredMemory).revision !==
        memory.revision
      ) {
        throw new ApiHttpError(
          409,
          "memoria-diario-obsoleta",
          "La memoria del personaje cambió mientras se calculaba la decisión. Recárgala y vuelve a intentarlo.",
        );
      }
      res.json({ ...result, recommendations });
    } catch (err) {
      next(err);
    }
  });

  // POST /mentor/query — conversación fundamentada (reglas + redacción IA opcional).
  // Mismas protecciones que /recommendations: el servidor carga la memoria
  // autoritativa del diario, rechaza una revisión obsoleta con 409 y vuelve a
  // comprobarla tras cualquier espera asíncrona (carrera entre pestañas).
  app.post("/mentor/query", mentorLimiter, async (req, res, next) => {
    try {
      const body = MentorQueryRequestSchema.parse(req.body);
      assertGuidancePatch(body.patch, body.profile.patch);
      const patchRecord = compatibilityForPatch(patchCompatibility, body.patch);
      const requestedFeatureId = mentorRequestedPatchFeature(
        body.question,
        body.contextEnvelope,
        craftingWordGems,
      );
      const blockedFeature =
        requestedFeatureId !== null &&
        !allowsPatchFeature(patchRecord, requestedFeatureId)
          ? patchFeatureCoverage(patchRecord, requestedFeatureId)
          : null;
      const storedCharacter = characterForVisitor(body.profile.id, res, { allowMissing: true });
      const includeStoredMemory = storedCharacter !== null || config.nodeEnv === "test";
      const memory = readRecommendationMemory(db, body.profile.id, includeStoredMemory);
      if (
        body.journalRevision !== undefined &&
        body.journalRevision !== null &&
        body.journalRevision !== memory.revision
      ) {
        throw new ApiHttpError(
          409,
          "memoria-diario-obsoleta",
          "La memoria del personaje cambió. Recárgala antes de volver a preguntar al mentor.",
        );
      }

      // Quien ya gastó sus preguntas con IA de hoy sigue teniendo respuesta:
      // la de las reglas, como con la IA apagada.
      const aiTicket = mentorAiGate?.forRequest({
        session: anonymousSessionId(res.locals as Record<string, unknown>),
        ip: req.ip ?? req.socket.remoteAddress ?? "unknown",
      }) ?? { selector: null, capped: false };
      if (aiTicket.capped) {
        logMentorAiDailyCap({
          requestId: publicRequestId(res.locals as Record<string, unknown>),
          limit: config.mentorAiDailyPerVisitor,
        });
      }

      const answer = await answerMentorQuery(
        {
          question: body.question,
          ...(body.intentHint !== undefined ? { intentHint: body.intentHint } : {}),
          // El Mentor aconseja sobre lo que el jugador lleva puesto. La pieza
          // que solo está mirando se conserva únicamente si pregunta por ella.
          profile: {
            ...body.profile,
            items: body.profile.items.filter(
              (item) =>
                countsForAdvice(item) || item.id === body.contextEnvelope?.selectedItem?.id,
            ),
          },
          budget: body.budget,
          goal: body.goal,
          league: body.league,
          patch: body.patch,
          memory,
          safetyIdentifierSeed: anonymousSessionId(
            res.locals as Record<string, unknown>,
          ),
          ...(body.target !== undefined ? { target: body.target } : {}),
          ...(body.contextEnvelope !== undefined ? { contextEnvelope: body.contextEnvelope } : {}),
          ...(body.conversation !== undefined ? { conversation: body.conversation } : {}),
          ...(body.lang !== undefined ? { lang: body.lang } : {}),
          ...(body.gameOnly ? { gameOnly: true } : {}),
          ...(body.gear !== undefined ? { gear: body.gear, gearRulesOnly: !config.mentorGearAiEnabled } : {}),
          ...(blockedFeature !== null
            ? {
                patchFeatureBlock: {
                  featureId: blockedFeature.id,
                  label: blockedFeature.label,
                  patch: body.patch,
                  note: blockedFeature.note,
                },
              }
            : {}),
        },
        { priceService, selector: aiTicket.selector, gems: mentorGems, tree: treeKnowledge, guides: guideKnowledge },
      );

      // Segunda lectura tras la espera asíncrona: si otra pestaña creó o cerró
      // una acción mientras respondíamos, esta respuesta ya no es válida.
      if (
        readRecommendationMemory(db, body.profile.id, includeStoredMemory).revision !==
        memory.revision
      ) {
        throw new ApiHttpError(
          409,
          "memoria-diario-obsoleta",
          "La memoria del personaje cambió mientras se preparaba la respuesta. Recárgala y vuelve a preguntar.",
        );
      }

      if (answer.responseMode === "rules_fallback") {
        logMentorProviderFallback({
          requestId: publicRequestId(res.locals as Record<string, unknown>),
          provider: config.mentorAiProvider,
          reason: answer.fallbackReason,
        });
      }

      // Lo que el Mentor no supo contestar se apunta para saber qué regla falta:
      // solo la pregunta escrita y el motivo. Un botón de la web no es una pregunta.
      const unanswered =
        body.intentHint === undefined
          ? unansweredReason(answer, body.question, blockedFeature !== null)
          : null;
      if (unanswered !== null && !databaseClosed && !looksLikeBot(req.get("user-agent"))) {
        try {
          recordUnanswered(db, { question: body.question, reason: unanswered, lang: body.lang ?? "es" });
        } catch {
          // Apuntar la pregunta nunca debe romper la respuesta.
        }
      }

      res.json({ answer });
    } catch (err) {
      next(err);
    }
  });

  // Memoria conversacional breve del Mentor. El perfil y el diario continúan
  // siendo la única autoridad: esta fila solo permite recuperar hasta ocho
  // turnos de texto para la misma sesión anónima, personaje e inputs.
  app.post("/mentor/thread/:characterId/restore", (req, res, next) => {
    try {
      characterForVisitor(req.params.characterId, res);
      const body = RestoreMentorThreadRequestSchema.parse(req.body);
      const ownerId = anonymousSessionId(res.locals as Record<string, unknown>);
      const row = getMatchingMentorThread(
        db,
        req.params.characterId,
        ownerId,
        body.threadInputsKey,
      );
      if (row === null) {
        res.json(RestoreMentorThreadResponseSchema.parse({ thread: null }));
        return;
      }
      let storedPayload: unknown;
      try {
        storedPayload = JSON.parse(row.payload);
      } catch {
        deleteMentorThread(db, req.params.characterId, ownerId);
        res.json(RestoreMentorThreadResponseSchema.parse({ thread: null }));
        return;
      }
      const thread = MentorStoredThreadSchema.safeParse(storedPayload);
      if (!thread.success) {
        deleteMentorThread(db, req.params.characterId, ownerId);
        res.json(RestoreMentorThreadResponseSchema.parse({ thread: null }));
        return;
      }
      res.json(RestoreMentorThreadResponseSchema.parse({ thread: thread.data }));
    } catch (err) {
      next(err);
    }
  });

  app.put("/mentor/thread/:characterId", (req, res, next) => {
    try {
      characterForVisitor(req.params.characterId, res);
      const body = SaveMentorThreadRequestSchema.parse(req.body);
      const thread = MentorStoredThreadSchema.parse({
        version: "mentor-v4",
        turns: body.turns,
        updatedAt: new Date().toISOString(),
      });
      const payload = JSON.stringify(thread);
      if (Buffer.byteLength(payload, "utf8") > MAX_MENTOR_THREAD_PAYLOAD_BYTES) {
        throw new ApiHttpError(
          413,
          "hilo-mentor-demasiado-grande",
          "La conversación del Mentor supera el tamaño seguro permitido.",
        );
      }
      const saved = saveMentorThread(db, {
        characterId: req.params.characterId,
        ownerId: anonymousSessionId(res.locals as Record<string, unknown>),
        threadInputsKey: body.threadInputsKey,
        payload,
        updatedAt: thread.updatedAt,
      });
      if (!saved) {
        throw new ApiHttpError(404, "personaje-no-encontrado", "No existe ese personaje.");
      }
      res.json(SaveMentorThreadResponseSchema.parse({ thread }));
    } catch (err) {
      next(err);
    }
  });

  app.delete("/mentor/thread/:characterId", (req, res, next) => {
    try {
      characterForVisitor(req.params.characterId, res);
      const deleted = deleteMentorThread(
        db,
        req.params.characterId,
        anonymousSessionId(res.locals as Record<string, unknown>),
      );
      res.json(DeleteMentorThreadResponseSchema.parse({ deleted }));
    } catch (err) {
      next(err);
    }
  });

  // POST /export/build — archivo .build oficial (GGG Build Planner v1) como JSON:
  // { fileName (".build"), content (string JSON), report (ExportReport) }
  app.post("/export/build", (req, res, next) => {
    try {
      const { profile, target, appliedRecommendations } = ExportBuildRequestSchema.parse(req.body);
      res.json(exportGggBuild(profile, target, appliedRecommendations ?? []));
    } catch (err) {
      next(err);
    }
  });

  // 404 para rutas no definidas
  app.use((_req, res) => {
    const body: ApiError = {
      error: "ruta-no-encontrada",
      detail: "La ruta solicitada no existe en la API.",
      requestId: publicRequestId(res.locals as Record<string, unknown>),
    };
    res.status(404).json(body);
  });

  // Manejador central de errores → ApiError JSON
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const requestId = publicRequestId(res.locals as Record<string, unknown>);
    if (err instanceof ApiHttpError) {
      const body: ApiError = { error: err.message, requestId };
      if (err.detail !== undefined) body.detail = err.detail;
      res.status(err.statusCode).json(body);
      return;
    }
    if (
      err instanceof Error &&
      "type" in err &&
      typeof err.type === "string" &&
      (err.type === "entity.too.large" || err.type === "entity.parse.failed")
    ) {
      const tooLarge = err.type === "entity.too.large";
      const body: ApiError = {
        error: tooLarge ? "carga-demasiado-grande" : "json-no-valido",
        detail: tooLarge
          ? "La carga supera el tamaño máximo admitido. Reduce el archivo o el texto e inténtalo de nuevo."
          : "La petición no contiene JSON válido. Vuelve a copiar el contenido completo e inténtalo de nuevo.",
        requestId,
      };
      res.status(tooLarge ? 413 : 400).json(body);
      return;
    }
    if (err instanceof ZodError) {
      const body: ApiError = {
        error: "validacion-fallida",
        detail: err.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`).join("; "),
        requestId,
      };
      res.status(400).json(body);
      return;
    }
    logUnexpectedApiError({ requestId, error: err });
    const body: ApiError = {
      error: "error-interno",
      detail:
        config.nodeEnv === "production"
          ? "Ocurrió un error interno. Inténtalo de nuevo más tarde."
          : err instanceof Error
            ? err.message
            : String(err),
      requestId,
    };
    res.status(500).json(body);
  });

  return app;
}
