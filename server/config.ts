/**
 * Configuración del backend leída de variables de entorno.
 * Los valores por defecto replican `.env.example` (documentado allí).
 */

import "./env.js";

export interface ServerConfig {
  port: number;
  /** Interfaz de escucha. Local por defecto para no exponer un arranque accidental. */
  host: string;
  nodeEnv: string;
  /** Activa la validación estricta antes de aceptar tráfico de usuarios reales. */
  publicDeployment: boolean;
  poeNinjaUserAgent: string;
  poeNinjaCacheTtlSeconds: number;
  /** Plazo absoluto de cada consulta externa antes de degradar a caché/fixture. */
  poeNinjaTimeoutMs: number;
  poeNinjaOffline: boolean;
  defaultLeague: string;
  defaultPatch: string;
  databasePath: string;
  /** Proxy HTTPS autorizado. `true` solo se conserva para detectar configuración legacy insegura. */
  trustProxy: boolean | string;
  secureCookies: boolean;
  apiRateLimitPerMinute: number;
  writeRateLimitPerMinute: number;
  guidanceRateLimitPerMinute: number;
  mentorRateLimitPerMinute: number;
  /** Límite del JSON completo; deja margen al envoltorio de un `.build` de 2 MiB. */
  requestBodyLimitBytes: number;
  gggOauthEnabled: boolean;
  explainerLlmEnabled: boolean;
  /** Mentor v4: conversación IA fundamentada y memoria segura de sesión. */
  mentorAiEnabled: boolean;
  /**
   * Mentor de equipo (tarea 18): que la IA redacte las respuestas sobre una
   * comparación de piezas. Apagado hasta medirlo con IA; sin esto contestan
   * las reglas, que son las que comparan.
   */
  mentorGearAiEnabled: boolean;
  /** Proveedor de inferencia. Groq permite probar el mentor sin facturación. */
  mentorAiProvider: "groq" | "openai";
  /** Solo se lee en el servidor y nunca se expone a la interfaz. */
  mentorAiApiKey: string | null;
  mentorAiModel: string;
  /**
   * Modelos de reserva, por orden. Groq cuenta el cupo gratis por modelo: si
   * el principal contesta 429 (sin cupo), la misma petición va al siguiente.
   */
  mentorAiFallbackModels: string[];
  /** Modelo que lee imágenes (capturas del juego). Groq cambia sus modelos: se puede fijar por entorno. */
  mentorAiVisionModel: string;
  mentorAiReasoningEffort: "none" | "low" | "medium" | "high";
  mentorAiTimeoutMs: number;
  mentorAiMaxOutputTokens: number;
  /**
   * Preguntas con IA por persona cada 24 horas; pasado el tope contestan las
   * reglas. 0 = sin tope. Ver `server/mentor/aiGate.ts`.
   */
  mentorAiDailyPerVisitor: number;
  /** Horas que se guarda una respuesta de la IA para no pedirla dos veces. 0 = no se guarda. */
  mentorAiCacheHours: number;
  /**
   * Clave para leer el contador de visitas (`GET /api/stats`). Sin ella, o si
   * es corta, el contador sigue sumando pero nadie puede leerlo por la web.
   */
  statsToken: string | null;
}

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function trustedProxy(value: string | undefined): boolean | string {
  if (value === undefined) return false;
  const normalized = value.trim();
  const lower = normalized.toLowerCase();
  if (["1", "true", "yes", "on"].includes(lower)) return true;
  if (["0", "false", "no", "off", ""].includes(lower)) return false;
  return normalized;
}

function statsToken(value: string | undefined): string | null {
  const token = value?.trim() ?? "";
  return token.length >= 24 ? token : null;
}

function int(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function boundedInt(
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  return Math.min(maximum, Math.max(minimum, int(value, fallback)));
}

function reasoningEffort(
  value: string | undefined,
): ServerConfig["mentorAiReasoningEffort"] {
  return value === "none" || value === "low" || value === "medium" || value === "high"
    ? value
    : "low";
}

/**
 * Modelos de reserva: los de MENTOR_AI_FALLBACK_MODELS (separados por comas;
 * vacío = ninguno). Sin la variable, con Groq, los otros dos modelos de texto
 * de la cuenta gratis: cada uno tiene sus 200.000 tokens al día (tabla de
 * límites de Groq, 25-11-2026) y los dos aceptan la misma salida estructurada.
 * El segundo es también el que lee las capturas: solo se toca al final.
 */
function fallbackModels(
  value: string | undefined,
  provider: ServerConfig["mentorAiProvider"],
  primary: string,
): string[] {
  const listed =
    value !== undefined
      ? value.split(",").map((model) => model.trim()).filter((model) => model.length > 0)
      : provider === "groq"
        ? ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"]
        : [];
  return [...new Set(listed)].filter((model) => model !== primary).slice(0, 3);
}

function mentorAiProvider(value: string | undefined): ServerConfig["mentorAiProvider"] {
  return value?.trim().toLowerCase() === "openai" ? "openai" : "groq";
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const provider = mentorAiProvider(env.MENTOR_AI_PROVIDER);
  return {
    port: int(env.PORT, 7177),
    host: env.HOST?.trim() || "127.0.0.1",
    nodeEnv: env.NODE_ENV ?? "development",
    publicDeployment: bool(env.PUBLIC_DEPLOYMENT, false),
    poeNinjaUserAgent:
      env.POE_NINJA_USER_AGENT ?? "exile-copilot/0.1.0 (contacto: local-dev)",
    // Cero fuerza revalidación (útil en pruebas). En producción, una errata no
    // puede convertir una cotización antigua en «fresca» durante días o años.
    poeNinjaCacheTtlSeconds: boundedInt(
      env.POE_NINJA_CACHE_TTL_SECONDS,
      900,
      0,
      3_600,
    ),
    poeNinjaTimeoutMs: boundedInt(env.POE_NINJA_TIMEOUT_MS, 8_000, 1_000, 30_000),
    poeNinjaOffline: bool(env.POE_NINJA_OFFLINE, false),
    defaultLeague: env.DEFAULT_LEAGUE ?? "Runes of Aldur",
    defaultPatch: env.DEFAULT_PATCH ?? "0.5.5",
    databasePath: env.DATABASE_PATH ?? "./data/exile-copilot.db",
    trustProxy: trustedProxy(env.TRUST_PROXY),
    secureCookies: bool(env.SECURE_COOKIES, (env.NODE_ENV ?? "development") === "production"),
    apiRateLimitPerMinute: boundedInt(env.API_RATE_LIMIT_PER_MINUTE, 300, 30, 10_000),
    writeRateLimitPerMinute: boundedInt(env.WRITE_RATE_LIMIT_PER_MINUTE, 60, 5, 2_000),
    guidanceRateLimitPerMinute: boundedInt(
      env.GUIDANCE_RATE_LIMIT_PER_MINUTE,
      30,
      5,
      1_000,
    ),
    mentorRateLimitPerMinute: boundedInt(env.MENTOR_RATE_LIMIT_PER_MINUTE, 15, 1, 300),
    requestBodyLimitBytes: boundedInt(
      env.REQUEST_BODY_LIMIT_BYTES,
      4 * 1024 * 1024,
      256 * 1024,
      16 * 1024 * 1024,
    ),
    gggOauthEnabled: bool(env.GGG_OAUTH_ENABLED, false),
    explainerLlmEnabled: bool(env.EXPLAINER_LLM_ENABLED, false),
    mentorAiEnabled: bool(env.MENTOR_AI_ENABLED, false),
    mentorGearAiEnabled: bool(env.MENTOR_GEAR_AI_ENABLED, false),
    mentorAiProvider: provider,
    mentorAiApiKey:
      (provider === "groq" ? env.GROQ_API_KEY : env.OPENAI_API_KEY)?.trim() || null,
    mentorAiModel:
      env.MENTOR_AI_MODEL?.trim() ||
      (provider === "groq" ? "openai/gpt-oss-120b" : "gpt-5.4-mini"),
    mentorAiFallbackModels: fallbackModels(
      env.MENTOR_AI_FALLBACK_MODELS,
      provider,
      env.MENTOR_AI_MODEL?.trim() || (provider === "groq" ? "openai/gpt-oss-120b" : "gpt-5.4-mini"),
    ),
    mentorAiVisionModel:
      env.MENTOR_AI_VISION_MODEL?.trim() ||
      (provider === "groq" ? "qwen/qwen3.8-27b" : "gpt-5.4-mini"),
    mentorAiReasoningEffort: reasoningEffort(env.MENTOR_AI_REASONING_EFFORT),
    mentorAiTimeoutMs: boundedInt(env.MENTOR_AI_TIMEOUT_MS, 12_000, 1_000, 30_000),
    mentorAiMaxOutputTokens: boundedInt(env.MENTOR_AI_MAX_OUTPUT_TOKENS, 256, 128, 1_024),
    // El cupo gratis solo hay que cuidarlo en la web publicada. En local y en
    // las pruebas, sin tope ni guardado: probar la misma pregunta veinte veces
    // tiene que llamar veinte veces a la IA.
    mentorAiDailyPerVisitor: boundedInt(
      env.MENTOR_AI_DAILY_PER_VISITOR,
      env.NODE_ENV === "production" ? 10 : 0,
      0,
      1_000,
    ),
    mentorAiCacheHours: boundedInt(
      env.MENTOR_AI_CACHE_HOURS,
      env.NODE_ENV === "production" ? 24 : 0,
      0,
      168,
    ),
    statsToken: statsToken(env.STATS_TOKEN),
  };
}

/** Configuración singleton para el servidor standalone. */
export const config = loadConfig();
