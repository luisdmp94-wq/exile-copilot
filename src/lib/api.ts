import type { z } from "zod";
import type { CharacterProfile } from "@shared/domain.js";
import {
  PassiveTreeAdviceResponseSchema,
  type PassiveTreeAdviceRequest,
  type PassiveTreeAdviceResponse,
} from "@shared/passiveTreeRequest.js";
import {
  BuildSnapshotResponseSchema,
  type BuildSnapshot,
  type BuildSnapshotRequest,
} from "@shared/buildSnapshot.js";
import { SkillChoiceListResponseSchema, type SkillChoiceListResponse } from "@shared/skillChoice.js";
import { GameIconsResponseSchema, type GameIconsResponse } from "@shared/gameIcons.js";
import {
  GemSkillListResponseSchema,
  SupportAdviceResponseSchema,
  type GemSkillListResponse,
  type SupportAdviceRequest,
  type SupportAdviceResponse,
} from "@shared/supportGemAdvice.js";
import {
  SupportPlanResponseSchema,
  type SupportPlanRequest,
  type SupportPlanResponse,
} from "@shared/supportGemPlan.js";
import {
  MentorQueryResponseSchema,
  type MentorQueryRequest,
  type MentorQueryResponse,
} from "@shared/mentorQuery.js";
import {
  DeleteMentorThreadResponseSchema,
  RestoreMentorThreadResponseSchema,
  SaveMentorThreadResponseSchema,
  type DeleteMentorThreadResponse,
  type RestoreMentorThreadRequest,
  type RestoreMentorThreadResponse,
  type SaveMentorThreadRequest,
  type SaveMentorThreadResponse,
} from "@shared/mentorThreadPersistence.js";
import {
  ApiErrorSchema,
  DemoCharacterResponseSchema,
  DeleteVisitorDataResponseSchema,
  ExportBuildResponseSchema,
  GetCharacterResponseSchema,
  HealthResponseSchema,
  ImportBuildResponseSchema,
  ImportItemTextResponseSchema,
  JournalEntryResponseSchema,
  BuildMemoryEntryResponseSchema,
  CraftingKnowledgeResponseSchema,
  FeaturedBuildsResponseSchema,
  JournalResponseSchema,
  MarketPricesResponseSchema,
  MetaResponseSchema,
  RecommendationsResponseSchema,
  RecentCharacterResponseSchema,
  SavedCharactersResponseSchema,
  SaveCharacterResponseSchema,
  type DemoCharacterResponse,
  type DeleteVisitorDataRequest,
  type DeleteVisitorDataResponse,
  type ExportBuildRequest,
  type ExportBuildResponse,
  type GetCharacterResponse,
  type HealthResponse,
  type ImportBuildRequest,
  type ImportBuildResponse,
  type ImportItemTextRequest,
  type ImportItemTextResponse,
  type CreateJournalEntryRequest,
  type AbandonSessionRequest,
  type JournalEntryResponse,
  type BuildMemoryEntryResponse,
  type CraftingKnowledgeResponse,
  type FeaturedBuildsResponse,
  type CreateBuildMemoryEntryRequest,
  type UpdateBuildMemoryEntryRequest,
  type JournalResponse,
  type MarketPricesResponse,
  type MetaResponse,
  type RecommendationsRequest,
  type RecommendationsResponse,
  type RecentCharacterResponse,
  type SavedCharactersResponse,
  type UpdateJournalEntryRequest,
  type StartDecisionSessionRequest,
  type AddSessionConstraintRequest,
  type ReleaseSessionConstraintRequest,
  type AddSessionEvidenceRequest,
  type RecordSessionResultRequest,
  type PauseSessionRequest,
  type ReopenSessionRequest,
  type ReconcileSessionRequest,
} from "@shared/api.js";
import { pageLang } from "../i18n/lang";
import { VISIT_OWNER_HEADER, VISIT_SOURCE_HEADER } from "@shared/visitStats.js";
import { isOwnerBrowser, visitSource } from "./visitBeacon";
import { ScreenshotReadResponseSchema, type ScreenshotReadResponse } from "@shared/screenshotRead.js";
import { OverlayLinkResponseSchema, OverlayPairResponseSchema, VentanitaStatusSchema, type OverlayLinkResponse, type VentanitaStatus } from "@shared/ventanita.js";

type SaveCharacterResponse = z.infer<typeof SaveCharacterResponseSchema>;

export const MENTOR_REQUEST_TIMEOUT_MS = 35_000;
/** Lo que espera la portada antes de rendirse y enseñar el aviso con «Reintentar». */
export const STARTUP_REQUEST_TIMEOUT_MS = 10_000;
const STARTUP = { timeoutMs: STARTUP_REQUEST_TIMEOUT_MS };

function slowMessage(): string {
  return pageLang() === "en"
    ? "The server took too long to answer. Please try again."
    : "El servidor tardó demasiado en responder. Inténtalo de nuevo.";
}

/** El servidor contestó con un fallo que no explica: sin código técnico a la vista. */
function serverErrorMessage(): string {
  return pageLang() === "en"
    ? "The server didn't answer properly. Please try again in a moment."
    : "El servidor no ha respondido bien. Inténtalo de nuevo en un momento.";
}

function offlineMessage(): string {
  return pageLang() === "en"
    ? "We couldn't reach Exile Copilot. Check your connection and try again in a moment."
    : "No hemos podido conectar con Exile Copilot. Revisa tu conexión y vuelve a intentarlo en un momento.";
}

type RequestOptions = {
  timeoutMs?: number;
  timeoutMessage?: string;
};

/**
 * Cliente fetch tipado de la API de Exile Copilot.
 * Valida cada respuesta JSON con los esquemas zod compartidos.
 */

export class ApiRequestError extends Error {
  readonly status: number | null;
  readonly detail: string | undefined;
  readonly requestId: string | undefined;

  constructor(
    message: string,
    status: number | null = null,
    detail?: string,
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.detail = detail;
    this.requestId = requestId;
  }
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiRequestError) {
    const message = err.detail ? `${err.message}: ${err.detail}` : err.message;
    return err.status !== null && err.status >= 500 && err.requestId
      ? `${message} · ${pageLang() === "en" ? "Reference" : "Referencia"} ${err.requestId}`
      : message;
  }
  if (err instanceof Error) return err.message;
  return pageLang() === "en" ? "Unknown error" : "Error desconocido";
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiRequestError(
      "El servidor devolvió una respuesta no JSON",
      res.status,
      undefined,
      res.headers.get("x-request-id") ?? undefined,
    );
  }
}

/** Dice de dónde llegó esta visita, para sumar el uso en su origen. Sin datos de la persona. */
function withVisitSource(init?: RequestInit): RequestInit | undefined {
  const source = visitSource();
  const owner = isOwnerBrowser();
  if (source === "directo" && !owner) return init;
  const headers = new Headers(init?.headers);
  if (source !== "directo") headers.set(VISIT_SOURCE_HEADER, source);
  // El dueño probando su propia web: que su uso no se sume a las cifras.
  if (owner) headers.set(VISIT_OWNER_HEADER, "1");
  return { ...init, headers };
}

async function request<S extends z.ZodTypeAny>(
  path: string,
  schema: S,
  init?: RequestInit,
  options: RequestOptions = {},
): Promise<z.infer<S>> {
  const timeoutController =
    options.timeoutMs !== undefined ? new AbortController() : null;
  const sourceSignal = init?.signal;
  let timedOut = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let deadline: Promise<never> | null = null;
  const forwardAbort = (): void => timeoutController?.abort();

  if (timeoutController !== null) {
    if (sourceSignal?.aborted) {
      timeoutController.abort();
    } else {
      sourceSignal?.addEventListener("abort", forwardAbort, { once: true });
    }
    deadline = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => {
        timedOut = true;
        timeoutController.abort();
        reject(
          new ApiRequestError(options.timeoutMessage ?? slowMessage()),
        );
      }, options.timeoutMs);
    });
  }

  try {
    const fetchResponse = fetch(path, {
      ...withVisitSource(init),
      signal: timeoutController?.signal ?? sourceSignal,
    });
    const res = await (deadline === null
      ? fetchResponse
      : Promise.race([fetchResponse, deadline]));
    const responseBody = parseJsonSafe(res);
    const body = await (deadline === null
      ? responseBody
      : Promise.race([responseBody, deadline]));

    if (!res.ok) {
      const apiError = ApiErrorSchema.safeParse(body);
      if (apiError.success) {
        throw new ApiRequestError(
          apiError.data.error,
          res.status,
          apiError.data.detail,
          apiError.data.requestId ?? res.headers.get("x-request-id") ?? undefined,
        );
      }
      throw new ApiRequestError(
        serverErrorMessage(),
        res.status,
        undefined,
        res.headers.get("x-request-id") ?? undefined,
      );
    }

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".") || "(raíz)"}: ${issue.message}`)
        .join("; ");
      // El detalle es para quien arregla la web, no para el jugador.
      console.warn(`Respuesta inesperada del servidor en ${path} — ${issues}`);
      throw new ApiRequestError(
        serverErrorMessage(),
        res.status,
        undefined,
        res.headers.get("x-request-id") ?? undefined,
      );
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiRequestError) throw error;
    if (timedOut) {
      throw new ApiRequestError(options.timeoutMessage ?? slowMessage());
    }
    throw new ApiRequestError(offlineMessage());
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
    sourceSignal?.removeEventListener("abort", forwardAbort);
  }
}

/**
 * Idioma de la página (lo fija LangProvider en <html lang>). El Mentor lo usa
 * para redactar en inglés; en español no se envía nada.
 */
function pageLangField(): { lang?: "en" } {
  return pageLang() === "en" ? { lang: "en" } : {};
}

function jsonInit(
  payload: unknown,
  method: "POST" | "PUT" | "PATCH" | "DELETE" = "POST",
): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
}

export const api = {
  health: (): Promise<HealthResponse> =>
    request("/api/health", HealthResponseSchema, undefined, STARTUP),

  meta: (): Promise<MetaResponse> => request("/api/meta", MetaResponseSchema, undefined, STARTUP),

  /** ¿Hay una versión de la ventanita publicada para descargar? */
  ventanitaStatus: (): Promise<VentanitaStatus> => request("/api/ventanita", VentanitaStatusSchema, undefined, STARTUP),

  /** El «código para el overlay» de un personaje guardado: se copia aquí y se pega en el overlay. */
  overlayLink: (characterId: string): Promise<OverlayLinkResponse> =>
    request(`/api/character/${encodeURIComponent(characterId)}/overlay-link`, OverlayLinkResponseSchema),

  /** El overlay abrió la web con esta clave y espera un personaje: se le da este. */
  overlayPair: (key: string, characterId: string): Promise<{ ok: boolean }> =>
    request("/api/overlay/pair", OverlayPairResponseSchema, jsonInit({ key, characterId })),

  importBuild: (payload: ImportBuildRequest): Promise<ImportBuildResponse> =>
    request("/api/import/build", ImportBuildResponseSchema, jsonInit({ ...payload, ...pageLangField() })),

  readScreenshot: (image: string): Promise<ScreenshotReadResponse> =>
    request("/api/quick-review/screenshot", ScreenshotReadResponseSchema, jsonInit({ image })),

  importItemText: (payload: ImportItemTextRequest): Promise<ImportItemTextResponse> =>
    request("/api/import/item-text", ImportItemTextResponseSchema, jsonInit(payload)),

  gemSkills: (lang: "es" | "en" = "es"): Promise<GemSkillListResponse> =>
    request(lang === "en" ? "/api/gems/skills?lang=en" : "/api/gems/skills", GemSkillListResponseSchema),

  /** La ruta del icono de cada moneda, runa, esencia… en el servidor de imágenes de GGG. */
  gameIcons: (): Promise<GameIconsResponse> => request("/api/game-icons", GameIconsResponseSchema),

  /** Todo lo que se puede tallar, con su arma: la lista de «Monta tu build». */
  skillChoices: (lang: "es" | "en" = "es"): Promise<SkillChoiceListResponse> =>
    request(lang === "en" ? "/api/gems/skill-choices?lang=en" : "/api/gems/skill-choices", SkillChoiceListResponseSchema),

  supportGemAdvice: (payload: SupportAdviceRequest): Promise<SupportAdviceResponse> =>
    request("/api/advice/support-gem", SupportAdviceResponseSchema, jsonInit(payload)),

  /** Lo mismo con solo las reglas, sin IA: para lo que la web enseña sin que se lo pidan. */
  supportGemPreview: (payload: SupportAdviceRequest): Promise<SupportAdviceResponse> =>
    request("/api/advice/support-gem/preview", SupportAdviceResponseSchema, jsonInit(payload)),

  /** «¿Por dónde sigo en el árbol?»: solo reglas, no cuenta como uso. */
  passiveTreeAdvice: (payload: PassiveTreeAdviceRequest): Promise<PassiveTreeAdviceResponse> =>
    request("/api/passive-tree/advice", PassiveTreeAdviceResponseSchema, jsonInit(payload)),

  /** Foto completa de la build con gemas y árbol del servidor (igual que el Mentor). */
  buildSnapshot: (payload: BuildSnapshotRequest): Promise<BuildSnapshot> =>
    request("/api/advice/build-snapshot", BuildSnapshotResponseSchema, jsonInit(payload)),

  supportGemPlan: (payload: SupportPlanRequest): Promise<SupportPlanResponse> =>
    request("/api/advice/support-plan", SupportPlanResponseSchema, jsonInit(payload)),

  saveCharacter: (profile: CharacterProfile): Promise<SaveCharacterResponse> =>
    request("/api/character", SaveCharacterResponseSchema, jsonInit({ profile })),

  /** El ejemplo. En español, sus piezas llegan con el texto del juego en español. */
  demoCharacter: (lang: "es" | "en" = "es"): Promise<DemoCharacterResponse> =>
    request(`/api/character/demo?lang=${lang}`, DemoCharacterResponseSchema),

  getCharacter: (id: string): Promise<GetCharacterResponse> =>
    request(`/api/character/${encodeURIComponent(id)}`, GetCharacterResponseSchema, undefined, STARTUP),

  recentCharacter: (): Promise<RecentCharacterResponse> =>
    request("/api/visitor/character/recent", RecentCharacterResponseSchema, undefined, STARTUP),

  savedCharacters: (offset = 0, limit = 10): Promise<SavedCharactersResponse> =>
    request(
      `/api/visitor/characters?offset=${encodeURIComponent(String(offset))}&limit=${encodeURIComponent(String(limit))}`,
      SavedCharactersResponseSchema,
    ),

  deleteVisitorData: (
    payload: DeleteVisitorDataRequest,
  ): Promise<DeleteVisitorDataResponse> =>
    request(
      "/api/visitor/data",
      DeleteVisitorDataResponseSchema,
      jsonInit(payload, "DELETE"),
    ),

  journal: (characterId: string): Promise<JournalResponse> =>
    request(`/api/journal/${encodeURIComponent(characterId)}`, JournalResponseSchema),

  createJournalEntry: (
    characterId: string,
    payload: CreateJournalEntryRequest,
  ): Promise<JournalEntryResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/entries`,
      JournalEntryResponseSchema,
      jsonInit(payload),
    ),

  updateJournalEntry: (
    characterId: string,
    entryId: string,
    payload: UpdateJournalEntryRequest,
  ): Promise<JournalEntryResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/entries/${encodeURIComponent(entryId)}`,
      JournalEntryResponseSchema,
      jsonInit(payload, "PATCH"),
    ),

  createBuildMemoryEntry: (
    characterId: string,
    payload: CreateBuildMemoryEntryRequest,
  ): Promise<BuildMemoryEntryResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/build-memory`,
      BuildMemoryEntryResponseSchema,
      jsonInit(payload),
    ),

  updateBuildMemoryEntry: (
    characterId: string,
    entryId: string,
    payload: UpdateBuildMemoryEntryRequest,
  ): Promise<BuildMemoryEntryResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/build-memory/${encodeURIComponent(entryId)}`,
      BuildMemoryEntryResponseSchema,
      jsonInit(payload, "PATCH"),
    ),

  startDecisionSession: (
    characterId: string,
    payload: StartDecisionSessionRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  addSessionConstraint: (
    characterId: string,
    payload: AddSessionConstraintRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/constraints`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  releaseSessionConstraint: (
    characterId: string,
    payload: ReleaseSessionConstraintRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/constraints/release`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  addSessionEvidence: (
    characterId: string,
    payload: AddSessionEvidenceRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/evidence`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  recordSessionResult: (
    characterId: string,
    payload: RecordSessionResultRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/result`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  pauseSession: (
    characterId: string,
    payload: PauseSessionRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/pause`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  abandonSession: (
    characterId: string,
    payload: AbandonSessionRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/abandon`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  reopenSession: (
    characterId: string,
    payload: ReopenSessionRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/reopen`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  reconcileSession: (
    characterId: string,
    payload: ReconcileSessionRequest,
  ): Promise<JournalResponse> =>
    request(
      `/api/journal/${encodeURIComponent(characterId)}/session/reconcile`,
      JournalResponseSchema,
      jsonInit(payload),
    ),

  marketPrices: (
    league: string,
    names: string[],
    patch: string,
  ): Promise<MarketPricesResponse> => {
    const params = new URLSearchParams({ league, names: names.join(","), patch });
    return request(`/api/market/prices?${params.toString()}`, MarketPricesResponseSchema);
  },

  featuredBuilds: (league: string, patch: string): Promise<FeaturedBuildsResponse> => {
    const params = new URLSearchParams({ league, patch });
    return request(
      `/api/featured-builds?${params.toString()}`,
      FeaturedBuildsResponseSchema,
    );
  },

  craftingKnowledge: (input: {
    itemClass?: string;
    baseType?: string;
    patch: string;
  }): Promise<CraftingKnowledgeResponse> => {
    const params = new URLSearchParams();
    if (input.itemClass) params.set("itemClass", input.itemClass);
    if (input.baseType) params.set("baseType", input.baseType);
    params.set("patch", input.patch);
    const query = params.toString();
    return request(
      `/api/crafting/knowledge${query ? `?${query}` : ""}`,
      CraftingKnowledgeResponseSchema,
    );
  },

  /** Conversación determinista con el mentor (Hito 6A). */
  mentorQuery: (payload: MentorQueryRequest): Promise<MentorQueryResponse> =>
    request("/api/mentor/query", MentorQueryResponseSchema, jsonInit({ ...payload, ...pageLangField() }), {
      timeoutMs: MENTOR_REQUEST_TIMEOUT_MS,
      timeoutMessage:
        "El Mentor tardó demasiado en responder. No se aplicó ningún cambio; inténtalo de nuevo.",
    }),

  restoreMentorThread: (
    characterId: string,
    payload: RestoreMentorThreadRequest,
  ): Promise<RestoreMentorThreadResponse> =>
    request(
      `/api/mentor/thread/${encodeURIComponent(characterId)}/restore`,
      RestoreMentorThreadResponseSchema,
      jsonInit(payload),
    ),

  saveMentorThread: (
    characterId: string,
    payload: SaveMentorThreadRequest,
  ): Promise<SaveMentorThreadResponse> =>
    request(
      `/api/mentor/thread/${encodeURIComponent(characterId)}`,
      SaveMentorThreadResponseSchema,
      jsonInit(payload, "PUT"),
    ),

  deleteMentorThread: (characterId: string): Promise<DeleteMentorThreadResponse> =>
    request(
      `/api/mentor/thread/${encodeURIComponent(characterId)}`,
      DeleteMentorThreadResponseSchema,
      jsonInit({}, "DELETE"),
    ),

  recommendations: (payload: RecommendationsRequest): Promise<RecommendationsResponse> =>
    request("/api/recommendations", RecommendationsResponseSchema, jsonInit({ ...payload, ...pageLangField() })),

  /**
   * Exporta la build al formato oficial GGG Build Planner v1.
   * La respuesta es JSON: { fileName, content, report }.
   * El archivo descargable se construye en el cliente con un Blob a partir de `content`.
   */
  exportBuild: (
    payload: ExportBuildRequest,
  ): Promise<ExportBuildResponse> =>
    request("/api/export/build", ExportBuildResponseSchema, jsonInit(payload)),
};
