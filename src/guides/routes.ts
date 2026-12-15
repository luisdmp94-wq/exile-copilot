/**
 * Direcciones y nombre corto de cada guía publicada, sin su texto.
 *
 * La portada solo necesita saber qué guías existen y cómo se titulan; el texto
 * completo (`actOne.ts` y compañía) pesa mucho y se descarga con el área de
 * guías. Una prueba comprueba que esta lista y las guías reales coinciden.
 */
export type GuideLang = "es" | "en";

export const GUIDE_ROUTES = [
  { slug: "acto-1", actLabel: { es: "acto 1", en: "act 1" } },
  { slug: "acto-2", actLabel: { es: "acto 2", en: "act 2" } },
  { slug: "acto-3", actLabel: { es: "acto 3", en: "act 3" } },
  { slug: "acto-4", actLabel: { es: "acto 4", en: "act 4" } },
  { slug: "acto-5", actLabel: { es: "acto 5", en: "act 5" } },
  { slug: "acto-6", actLabel: { es: "acto 6", en: "act 6" } },
] as const;

export const DEFAULT_GUIDE_SLUG: string = GUIDE_ROUTES[0].slug;

/** `/guias/acto-2` o `/guias?acto=2` → «acto-2»; null si no es una guía conocida. */
export function guideSlugFromPath(pathname: string, search = ""): string | null {
  const match = /^\/guias\/([^/]+)\/?$/.exec(pathname);
  if (match) {
    return GUIDE_ROUTES.some((guide) => guide.slug === match[1]) ? match[1] : null;
  }
  if (/^\/guias\/?$/.test(pathname) && search) {
    const asked = new URLSearchParams(search).get("acto")?.trim();
    if (asked) {
      const slug = asked.startsWith("acto-") ? asked : `acto-${asked}`;
      if (GUIDE_ROUTES.some((guide) => guide.slug === slug)) return slug;
    }
  }
  return null;
}

export function guidePath(slug: string): string {
  return `/guias/${slug}`;
}

/**
 * Enlaces que abren directamente una herramienta: `?open=gems` lleva al
 * consejero de gemas, `?open=compare` al comparador de piezas, `?open=build`
 * a «Monta tu build», `?open=ventanita` a la descarga del overlay y
 * `?open=personaje-overlay` al botón que copia tu personaje para el overlay (es
 * el enlace que abre el propio overlay). Sirven
 * para compartir («prueba esto») sin que la persona tenga que encontrar la pestaña.
 */
export type DirectTool = "gems" | "compare" | "build" | "overlay" | "overlay-character";

const DIRECT_TOOLS: Record<string, DirectTool> = {
  ventanita: "overlay",
  overlay: "overlay",
  "personaje-overlay": "overlay-character",
  "overlay-personaje": "overlay-character",
  build: "build",
  monta: "build",
  habilidades: "build",
  gems: "gems",
  gemas: "gems",
  compare: "compare",
  comparar: "compare",
  items: "compare",
  piezas: "compare",
};

/** `?open=gems` → «gems»; null si no pide ninguna o pide algo que no existe. */
export function directToolFromSearch(search: string): DirectTool | null {
  const params = new URLSearchParams(search);
  const wanted = (params.get("open") ?? params.get("abrir") ?? "").trim().toLowerCase();
  return DIRECT_TOOLS[wanted] ?? null;
}

/** El elemento de la página al que hay que bajar para cada herramienta. */
export const DIRECT_TOOL_TEST_ID: Record<DirectTool, string> = {
  gems: "asistencia",
  compare: "comparar",
  build: "monta-build",
  overlay: "ventanita",
  "overlay-character": "ventanita-personaje",
};

/** En qué parte de Guías vive cada una: la ventanita va con la guía del acto; las demás, en «Gemas y piezas». */
export const DIRECT_TOOL_VIEW: Record<DirectTool, "guia" | "herramientas"> = {
  gems: "herramientas",
  compare: "herramientas",
  build: "herramientas",
  overlay: "guia",
  "overlay-character": "guia",
};

/** Título de la pestaña del navegador a partir del nombre corto del acto. */
export function pageTitleForAct(actLabel: string, lang: GuideLang = "es"): string {
  const act = actLabel.replace(/^./, (c) => c.toUpperCase());
  return lang === "en"
    ? `PoE2 ${act}: survival guide · Exile Copilot`
    : `${act} de PoE2: guía de supervivencia · Exile Copilot`;
}

/** Lo mismo, a partir de la dirección de la guía; una desconocida usa la primera. */
export function guidePageTitleFor(slug: string, lang: GuideLang = "es"): string {
  const route = GUIDE_ROUTES.find((guide) => guide.slug === slug) ?? GUIDE_ROUTES[0];
  return pageTitleForAct(route.actLabel[lang], lang);
}
