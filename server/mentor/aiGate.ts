import { createHash } from "node:crypto";
import { BoundedRateBucketStore } from "../security.js";
import type { MentorDecisionSelector } from "./mentorAi.js";

/**
 * La puerta delante de la IA del Mentor. El cupo gratis es de todos los
 * visitantes a la vez, así que se cuida de dos maneras, sin tocar las reglas:
 *
 * 1. **Tope por persona.** Cada visitante tiene un número de preguntas con IA
 *    cada 24 horas. Pasado el tope, sus preguntas las contestan las reglas,
 *    igual que con la IA apagada. Se cuenta por sesión y también por IP (con
 *    más margen, porque una IP puede ser una casa entera): un bot que tira la
 *    cookie en cada petición no se salta el tope.
 * 2. **Respuestas repetidas.** Si a la IA le llega exactamente lo mismo que ya
 *    contestó (misma pregunta, mismos datos, misma charla), se devuelve lo que
 *    dijo. Pasa sobre todo con quien no tiene personaje y hace la primera
 *    pregunta de una charla. Lo guardado no gasta cupo ni cuenta para el tope.
 *
 * Todo vive en la memoria del proceso: no se guarda nada en la base de datos y
 * un reinicio lo deja a cero.
 */

export interface MentorAiGateOptions {
  /** Preguntas con IA por persona cada 24 horas. 0 = sin tope. */
  dailyPerVisitor: number;
  /** Cuánto se guarda una respuesta de la IA. 0 = no se guarda. */
  cacheTtlMs: number;
  /** Cuántas respuestas guardadas caben; al llenarse sale la más antigua. */
  cacheCapacity?: number;
  /** Reloj inyectable para las pruebas. */
  now?: () => number;
}

export interface MentorAiGatePerson {
  session: string;
  ip: string;
}

export interface MentorAiGateTicket {
  /** El selector para esta petición; `null` si la persona ya gastó su tope. */
  selector: MentorDecisionSelector | null;
  /** `true` si el `null` es por el tope (y no porque no haya IA). */
  capped: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Una IP puede ser varias personas (una casa, un piso compartido). */
const IP_FACTOR = 3;
const DEFAULT_CACHE_CAPACITY = 500;

interface CachedDecision {
  storedAt: number;
  value: unknown;
}

/**
 * La pregunta, sin mayúsculas, tildes ni signos: «¿Qué es el espíritu?» y
 * «que es el espiritu» son la misma para la respuesta guardada.
 */
function foldQuestion(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function cacheKey(model: string, method: string, lang: string, input: unknown): string {
  const body = JSON.stringify([model, method, lang, input], (key, value: unknown) =>
    (key === "pregunta" || key === "question") && typeof value === "string" ? foldQuestion(value) : value,
  );
  return createHash("sha256").update(body).digest("hex");
}

export class MentorAiGate {
  private readonly inner: MentorDecisionSelector;
  private readonly dailyPerVisitor: number;
  private readonly cacheTtlMs: number;
  private readonly cacheCapacity: number;
  private readonly now: () => number;
  private readonly counters = new BoundedRateBucketStore();
  private readonly cache = new Map<string, CachedDecision>();

  constructor(inner: MentorDecisionSelector, options: MentorAiGateOptions) {
    this.inner = inner;
    this.dailyPerVisitor = Math.max(0, Math.floor(options.dailyPerVisitor));
    this.cacheTtlMs = Math.max(0, options.cacheTtlMs);
    this.cacheCapacity = Math.max(1, options.cacheCapacity ?? DEFAULT_CACHE_CAPACITY);
    this.now = options.now ?? Date.now;
  }

  /** Cuántas respuestas hay guardadas ahora mismo. */
  get cachedAnswers(): number {
    return this.cache.size;
  }

  forRequest(person: MentorAiGatePerson): MentorAiGateTicket {
    const limit = this.dailyPerVisitor;
    if (limit === 0 && this.cacheTtlMs === 0) return { selector: this.inner, capped: false };

    const sessionKey = `sesion:${person.session}`;
    const ipKey = `ip:${person.ip}`;
    if (limit > 0) {
      const now = this.now();
      if (
        this.counters.count(sessionKey, now, DAY_MS) >= limit ||
        this.counters.count(ipKey, now, DAY_MS) >= limit * IP_FACTOR
      ) {
        return { selector: null, capped: true };
      }
    }

    // Una pregunta puede llamar dos veces a la IA (entender y redactar): para
    // el tope cuenta una, y solo si de verdad se llama al proveedor.
    let charged = false;
    const charge = () => {
      if (charged || limit === 0) return;
      charged = true;
      const now = this.now();
      this.counters.consume(sessionKey, now, DAY_MS);
      this.counters.consume(ipKey, now, DAY_MS);
    };

    const call = async <T>(method: string, lang: string, input: unknown, run: () => Promise<T>): Promise<T> => {
      if (this.cacheTtlMs === 0) {
        charge();
        return run();
      }
      const key = cacheKey(this.inner.name, method, lang, input);
      const stored = this.read(key);
      if (stored !== undefined) return structuredClone(stored) as T;
      charge();
      // Solo se guarda lo que la IA contestó bien: un fallo se vuelve a intentar.
      const value = await run();
      this.store(key, value);
      return value;
    };

    const inner = this.inner;
    const route = inner.route?.bind(inner);
    const write = inner.write?.bind(inner);
    const selector: MentorDecisionSelector = {
      name: inner.name,
      select: (context, safetyIdentifier, lang) =>
        call("select", lang ?? "es", context, () => inner.select(context, safetyIdentifier, lang)),
      // El Mentor mira si existen `route` y `write` para decidir cómo contesta:
      // solo se ofrecen si el selector de dentro los tiene.
      ...(route !== undefined
        ? {
            route: (input, safetyIdentifier) => call("route", "", input, () => route(input, safetyIdentifier)),
          }
        : {}),
      ...(write !== undefined
        ? {
            write: (input, safetyIdentifier, lang) =>
              call("write", lang ?? "es", input, () => write(input, safetyIdentifier, lang)),
          }
        : {}),
    };
    return { selector, capped: false };
  }

  private read(key: string): unknown {
    const entry = this.cache.get(key);
    if (entry === undefined) return undefined;
    if (this.now() - entry.storedAt >= this.cacheTtlMs) {
      this.cache.delete(key);
      return undefined;
    }
    return entry.value;
  }

  private store(key: string, value: unknown): void {
    this.cache.delete(key);
    if (this.cache.size >= this.cacheCapacity) {
      const oldest = this.cache.keys().next().value as string | undefined;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { storedAt: this.now(), value: structuredClone(value) });
  }
}

/** La puerta con lo que diga la configuración; `null` si no hay IA que cuidar. */
export function createMentorAiGate(
  selector: MentorDecisionSelector | null,
  config: { mentorAiDailyPerVisitor: number; mentorAiCacheHours: number },
): MentorAiGate | null {
  if (selector === null) return null;
  return new MentorAiGate(selector, {
    dailyPerVisitor: config.mentorAiDailyPerVisitor,
    cacheTtlMs: config.mentorAiCacheHours * 60 * 60 * 1000,
  });
}
