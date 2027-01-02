/**
 * El «código para el overlay»: lo justo de un personaje de la web para que el
 * overlay de PoE2 sepa si va bien contra un jefe, qué tiene pendiente y qué
 * pasiva coger al subir de nivel.
 *
 * Viaja por el portapapeles: la web lo genera (para el dueño del personaje),
 * el jugador lo copia y el overlay lo lee al pulsar «Pegar mi personaje».
 *
 * Desde el 5-12-2026 el código que sale de la web lleva además `sync`, una
 * clave al azar con la que el overlay pide a la web el último personaje con ese
 * nombre y clase (`GET /api/overlay/sync/<clave>`). Luis: «he actualizado el
 * personaje en la web pero no se actualiza el overlay». La clave solo deja leer
 * este resumen y, desde el 31-12-2026, la build de ese personaje para medir piezas
 * (`shared/overlayBuild.ts`); no da acceso a nada más de la web.
 *
 * Es un texto corto: «EC1.» y el resumen en base64url. No lleva
 * el equipo ni el árbol, solo números y frases ya hechas por las reglas de la
 * web (sin IA). Este archivo lo usan los dos lados: no importa nada de fuera.
 */

export const OVERLAY_LINK_PREFIX = "EC1.";

export type OverlayTodoKind = "resistencia" | "vida" | "equipo" | "runa" | "arbol";

export interface OverlayTodo {
  /** Estable mientras el consejo sea el mismo: con él se recuerda «hecha» y «no avisar más». */
  id: string;
  kind: OverlayTodoKind;
  /** Una línea, ya escrita: «Guantes: vida y unos 10 % de resistencia». */
  text: string;
}

export interface OverlayPassive {
  name: string;
  /** Puntos que cuesta llegar desde el árbol de hoy. */
  points: number;
}

export interface OverlayLink {
  v: 1;
  /** El nombre del personaje en la web. */
  name: string;
  /** Su nivel cuando se generó; null si la web no lo sabe. */
  level: number | null;
  /** El día en que se generó (AAAA-MM-DD). */
  day: string;
  /** Resistencias tal como quedan en mapas; null: la web no la sabe. */
  res: { fire: number | null; cold: number | null; lightning: number | null; chaos: number | null };
  life: number | null;
  /** La vida orientativa para su nivel según la regla de la web; null si no se puede calcular. */
  lifeTarget: number | null;
  /** Lo que el Mentor aconseja, de más a menos urgente. */
  todo: OverlayTodo[];
  /** Los próximos notables del consejero del árbol, en el orden en que cogerlos. */
  passives: OverlayPassive[];
  /** La clave para pedir a la web la versión al día; solo en los códigos que salen de la web. */
  sync?: string;
}

/** El nombre que pone la web a un código de Path of Building, que no trae el del personaje. Al jugador no le dice nada. */
export const UNNAMED_IMPORT = "Personaje importado desde PoB";

const SYNC_TOKEN = /^[a-f0-9]{32}$/;

const MAX_TODO = 8;
const MAX_PASSIVES = 6;
const MAX_TEXT = 140;
const KINDS: readonly OverlayTodoKind[] = ["resistencia", "vida", "equipo", "runa", "arbol"];

function toBase64Url(text: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string {
  const binary = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
}

const clean = (value: unknown, max = MAX_TEXT): string | null => {
  if (typeof value !== "string") return null;
  // Sin saltos de línea ni caracteres de control: en el overlay cada cosa es una línea.
  const text = Array.from(value, (char) => (char < " " || char === "\u007f" ? " " : char))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, max) : null;
};

const whole = (value: unknown, min: number, max: number): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max ? Math.round(value) : null;

/** Deja el resumen dentro de sus límites. Null si no tiene forma de resumen. */
export function sanitizeOverlayLink(value: unknown): OverlayLink | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (raw.v !== 1) return null;
  const name = clean(raw.name, 60);
  const day = typeof raw.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.day) ? raw.day : null;
  if (name === null || day === null) return null;
  const res = (typeof raw.res === "object" && raw.res !== null ? raw.res : {}) as Record<string, unknown>;
  const todo = (Array.isArray(raw.todo) ? raw.todo : []).flatMap((entry): OverlayTodo[] => {
    const item = (typeof entry === "object" && entry !== null ? entry : {}) as Record<string, unknown>;
    const id = clean(item.id, 80);
    const text = clean(item.text);
    const kind = KINDS.find((known) => known === item.kind);
    return id !== null && text !== null && kind ? [{ id, kind, text }] : [];
  });
  const passives = (Array.isArray(raw.passives) ? raw.passives : []).flatMap((entry): OverlayPassive[] => {
    const item = (typeof entry === "object" && entry !== null ? entry : {}) as Record<string, unknown>;
    const passive = clean(item.name, 80);
    const points = whole(item.points, 1, 60);
    return passive !== null && points !== null ? [{ name: passive, points }] : [];
  });
  return {
    v: 1,
    name,
    level: whole(raw.level, 1, 100),
    day,
    res: {
      fire: whole(res.fire, -200, 100),
      cold: whole(res.cold, -200, 100),
      lightning: whole(res.lightning, -200, 100),
      chaos: whole(res.chaos, -200, 100),
    },
    life: whole(raw.life, 1, 1_000_000),
    lifeTarget: whole(raw.lifeTarget, 1, 1_000_000),
    // Sin repetir id: dos pendientes iguales se marcarían a la vez.
    todo: todo.filter((item, at) => todo.findIndex((other) => other.id === item.id) === at).slice(0, MAX_TODO),
    passives: passives.slice(0, MAX_PASSIVES),
    ...(typeof raw.sync === "string" && SYNC_TOKEN.test(raw.sync) ? { sync: raw.sync } : {}),
  };
}

/** ¿Es una clave de `sync` con buena forma? (La comprueban la ruta de la web y el overlay.) */
export const isOverlaySyncToken = (value: unknown): value is string => typeof value === "string" && SYNC_TOKEN.test(value);

/**
 * «Traer mi personaje» (2-1-2027): el overlay abre la web con una clave de un
 * solo uso detrás de la almohadilla, que el navegador no manda a ningún sitio.
 */
export const overlayPairHash = (key: string): string => `#clave=${key}`;

/** La clave de la dirección, si trae una con buena forma. */
export function overlayPairKey(hash: string): string | null {
  const key = new URLSearchParams(hash.replace(/^#/, "")).get("clave");
  return isOverlaySyncToken(key) ? key : null;
}

export function encodeOverlayLink(link: OverlayLink): string {
  return `${OVERLAY_LINK_PREFIX}${toBase64Url(JSON.stringify(link))}`;
}

/**
 * Lee un código de un texto cualquiera (lo que haya en el portapapeles). Null
 * si no hay ninguno o no se entiende: el overlay no enseña nada inventado.
 */
export function decodeOverlayLink(text: string): OverlayLink | null {
  // Un portapapeles con un libro dentro no es un código: no se busca en textos enormes.
  if (typeof text !== "string" || text.length > 20_000) return null;
  const match = /EC1\.([A-Za-z0-9_-]{20,})/.exec(text);
  if (!match) return null;
  try {
    return sanitizeOverlayLink(JSON.parse(fromBase64Url(match[1]!)));
  } catch {
    return null;
  }
}
