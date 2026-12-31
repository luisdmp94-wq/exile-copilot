import type { RouteMode } from "./progress";

export type CraftShortcutKey = "Alt+V" | "Control+Alt+D" | "Alt+C" | "ninguna";
/** Alt+V es del inspector de crafteo; la A no la usa PoE2 de serie. */
export type GearShortcutKey = "Alt+A" | "Alt+S" | "ninguna";
export type CraftLangSetting = "auto" | "es" | "en";

/** Cómo quiere ver el jugador la ventanita. Se cambia desde el icono de la bandeja. */
export interface Settings {
  route: RouteMode;
  size: "pequena" | "normal" | "grande";
  /** Compacta: solo el paso actual, sin «Luego» ni recompensa. */
  compact: boolean;
  opacity: "clara" | "normal" | "opaca";
  /** Solo se ve con PoE2 delante; al cambiar de ventana se esconde. */
  onlyWithGame: boolean;
  /** Minimizada: una sola línea con la zona, para que no tape el juego. */
  minimized: boolean;
  /** Solo en la versión instalada: mirar si hay versión nueva e instalarla al cerrar. */
  autoUpdate: boolean;
  /** Al morir dos veces en la misma zona, se despliega un rato y enseña cómo pelea el jefe y qué mirar. */
  deathHelp: boolean;
  /** Al llegar a un acto: cuánto baja la resistencia. Se apaga desde el propio aviso («no avisar más»). */
  resistNotice: boolean;
  /** En la campaña: la línea fija con las resistencias que pide tu acto; se despliega con las de todos. */
  resistLine: boolean;
  /** Al llegar a un acto: lo que te dejaste para siempre en el anterior. */
  leftNotice: boolean;
  /** La línea fija «Pendiente»: lo que quedó sin coger atrás, mientras sigues en la campaña. */
  pendingLine: boolean;
  /** Al entrar a un mapa: la ficha de su jefe (quién es, con qué pega y cómo vas contra eso). */
  bossCard: boolean;
  /** En el final del juego: hasta tres cosas que el Mentor de la web aconseja al personaje pegado. */
  mentorTodo: boolean;
  /** Al subir de nivel: una línea con la pasiva siguiente, del consejero del árbol de la web. */
  levelLine: boolean;
  /** En la guarida, con los mapas empezados: tu siguiente paso y las misiones del atlas. */
  atlasGuide: boolean;
  /** En la ficha del jefe, sin personaje pegado: la línea que dice cómo traerlo de la web. */
  linkHint: boolean;
  /** Inspector flotante de crafteo (Alt+V sobre un objeto para ver grados, huecos y probabilidades por moneda). */
  craftInspector: boolean;
  /** Atajo del inspector de crafteo con PoE2 delante. */
  craftKey: CraftShortcutKey;
  /** Medir la pieza que hay bajo el cursor con Path of Building, con PoE2 delante. */
  gearKey: GearShortcutKey;
  /** Idioma del inspector de crafteo: según el texto copiado («auto»), español o inglés. */
  craftLang: CraftLangSetting;
}

export const DEFAULT_SETTINGS: Settings = {
  route: "completa",
  size: "normal",
  compact: false,
  opacity: "normal",
  onlyWithGame: true,
  minimized: false,
  autoUpdate: true,
  deathHelp: true,
  resistNotice: true,
  resistLine: true,
  leftNotice: true,
  pendingLine: true,
  bossCard: true,
  mentorTodo: true,
  levelLine: true,
  atlasGuide: true,
  linkHint: true,
  craftInspector: true,
  craftKey: "Alt+V",
  gearKey: "Alt+A",
  craftLang: "auto",
};

export const SIZE_SCALE: Record<Settings["size"], number> = { pequena: 0.9, normal: 1, grande: 1.15 };

export function sanitizeSettings(value: unknown): Settings {
  const raw = (value ?? {}) as Partial<Record<keyof Settings, unknown>>;
  const pick = <T extends string>(candidate: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(candidate as T) ? (candidate as T) : fallback;
  return {
    route: pick(raw.route, ["completa", "rapida"] as const, DEFAULT_SETTINGS.route),
    size: pick(raw.size, ["pequena", "normal", "grande"] as const, DEFAULT_SETTINGS.size),
    compact: raw.compact === true,
    opacity: pick(raw.opacity, ["clara", "normal", "opaca"] as const, DEFAULT_SETTINGS.opacity),
    onlyWithGame: raw.onlyWithGame !== false,
    minimized: raw.minimized === true,
    autoUpdate: raw.autoUpdate !== false,
    deathHelp: raw.deathHelp !== false,
    resistNotice: raw.resistNotice !== false,
    resistLine: raw.resistLine !== false,
    leftNotice: raw.leftNotice !== false,
    pendingLine: raw.pendingLine !== false,
    bossCard: raw.bossCard !== false,
    mentorTodo: raw.mentorTodo !== false,
    levelLine: raw.levelLine !== false,
    atlasGuide: raw.atlasGuide !== false,
    linkHint: raw.linkHint !== false,
    craftInspector: raw.craftInspector !== false,
    craftKey: pick(raw.craftKey, ["Alt+V", "Control+Alt+D", "Alt+C", "ninguna"] as const, DEFAULT_SETTINGS.craftKey),
    gearKey: pick(raw.gearKey, ["Alt+A", "Alt+S", "ninguna"] as const, DEFAULT_SETTINGS.gearKey),
    craftLang: pick(raw.craftLang, ["auto", "es", "en"] as const, DEFAULT_SETTINGS.craftLang),
  };
}
