/**
 * Tipos y búsqueda pura (ES / EN) para ungir amuletos con 3 emociones líquidas.
 *
 * Sin IA, sin DOM y sin dependencias de Node: compartido entre el script de datos,
 * las pruebas unitarias y el overlay de escritorio.
 */

export interface InstilEmotionInfo {
  /** Clave corta de PoB2/árbol (`Ire`, `Paranoia`, `Isolation`…). */
  id: string;
  /** Nombre oficial en inglés (`Diluted Liquid Ire`, `Liquid Paranoia`…) — coincide con poe.ninja. */
  en: string;
  /** Nombre oficial en español (`Ira líquida diluida`, `Paranoia líquida`…). */
  es: string;
  /** Orden de rareza / nivel (1 = más común, 13 = más rara). */
  rank: number;
}

export interface InstilRecipeEntry {
  skillId: number;
  en: string;
  es: string;
  statsEn: string[];
  statsEs: string[];
  /** Orden exacto obligatorio de las 3 emociones líquidas. */
  emotions: [string, string, string];
}

export interface InstilRecipesCatalog {
  version: string;
  treeVersion: string;
  /** En PoE2 1.0.1 el orden de las 3 emociones sí cambia el notable resultante (0 colisiones ordenadas, 727 desordenadas). */
  orderMatters: boolean;
  emotions: InstilEmotionInfo[];
  recipes: InstilRecipeEntry[];
}

export interface InstilPriceQuote {
  value: number;
  currency: string;
}

export interface InstilEmotionResolved {
  id: string;
  name: string;
  marketName: string;
  quote: InstilPriceQuote | null;
}

export interface InstilTotalPrice {
  value: number;
  currency: string;
}

export interface InstilSearchResult {
  skillId: number;
  name: string;
  altName: string;
  stats: string[];
  emotions: [InstilEmotionResolved, InstilEmotionResolved, InstilEmotionResolved];
  totals: InstilTotalPrice[];
  /** `true` solo cuando las 3 emociones tienen precio conocido en poe.ninja. */
  allPriced: boolean;
}

export interface InstilReverseResult {
  exact: InstilSearchResult | null;
  /** Otras recetas que usan exactamente las mismas 3 emociones pero en otro orden. */
  otherOrders: InstilSearchResult[];
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function roundPrice(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveRecipe(
  entry: InstilRecipeEntry,
  emotionMap: Map<string, InstilEmotionInfo>,
  lang: "es" | "en",
  quotes: Record<string, InstilPriceQuote>,
): InstilSearchResult {
  const resolveOne = (id: string): InstilEmotionResolved => {
    const info = emotionMap.get(id);
    const marketName = info?.en ?? id;
    const name = info ? (lang === "en" ? info.en : info.es) : id;
    const quote = quotes[marketName] ?? null;
    return { id, name, marketName, quote };
  };
  const resolved: [InstilEmotionResolved, InstilEmotionResolved, InstilEmotionResolved] = [
    resolveOne(entry.emotions[0]),
    resolveOne(entry.emotions[1]),
    resolveOne(entry.emotions[2]),
  ];
  const sums = new Map<string, number>();
  let allPriced = true;
  for (const emo of resolved) {
    if (!emo.quote) {
      allPriced = false;
      continue;
    }
    sums.set(emo.quote.currency, (sums.get(emo.quote.currency) ?? 0) + emo.quote.value);
  }
  const totals: InstilTotalPrice[] = [...sums.entries()].map(([currency, value]) => ({
    currency,
    value: roundPrice(value),
  }));
  return {
    skillId: entry.skillId,
    name: lang === "en" ? entry.en : entry.es,
    altName: lang === "en" ? entry.es : entry.en,
    stats: lang === "en" ? entry.statsEn : entry.statsEs,
    emotions: resolved,
    totals,
    allPriced,
  };
}

export function allEmotionMarketNames(catalog: InstilRecipesCatalog | null): string[] {
  if (!catalog) return [];
  return catalog.emotions.map((e) => e.en);
}

/**
 * Busca notables ungibles por nombre (en español o en inglés) o por efecto.
 * Sin texto de búsqueda devuelve los primeros `limit` en orden alfabético del idioma activo.
 */
export function searchInstilNotables(
  catalog: InstilRecipesCatalog | null,
  query: string,
  lang: "es" | "en",
  quotes: Record<string, InstilPriceQuote>,
  limit = 16,
): InstilSearchResult[] {
  if (!catalog) return [];
  const emotionMap = new Map(catalog.emotions.map((e) => [e.id, e]));
  const normQuery = normalizeText(query);
  const tokens = normQuery ? normQuery.split(" ").filter(Boolean) : [];

  const scored: Array<{ score: number; entry: InstilRecipeEntry }> = [];
  for (const entry of catalog.recipes) {
    if (tokens.length === 0) {
      scored.push({ score: 0, entry });
      continue;
    }
    const nameEs = normalizeText(entry.es);
    const nameEn = normalizeText(entry.en);
    const statsAll = normalizeText([...entry.statsEs, ...entry.statsEn].join(" "));
    const full = `${nameEs} ${nameEn} ${statsAll}`;
    if (!tokens.every((tok) => full.includes(tok))) continue;

    let score = 1;
    const primaryName = lang === "en" ? nameEn : nameEs;
    if (primaryName === normQuery || nameEn === normQuery || nameEs === normQuery) score = 100;
    else if (primaryName.startsWith(normQuery)) score = 60;
    else if (primaryName.includes(normQuery)) score = 40;
    else if (tokens.every((tok) => nameEs.includes(tok) || nameEn.includes(tok))) score = 25;
    else score = 10;
    scored.push({ score, entry });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const na = lang === "en" ? a.entry.en : a.entry.es;
    const nb = lang === "en" ? b.entry.en : b.entry.es;
    return na.localeCompare(nb, lang);
  });

  return scored.slice(0, limit).map(({ entry }) => resolveRecipe(entry, emotionMap, lang, quotes));
}

/**
 * Consulta inversa: dadas 3 emociones líquidas en un orden concreto, devuelve el notable
 * exacto y también otras recetas que comparten esas mismas 3 emociones en otro orden.
 */
export function lookupInstilByEmotions(
  catalog: InstilRecipesCatalog | null,
  emotionIds: [string, string, string],
  lang: "es" | "en",
  quotes: Record<string, InstilPriceQuote>,
): InstilReverseResult {
  if (!catalog || emotionIds.some((id) => !id)) {
    return { exact: null, otherOrders: [] };
  }
  const emotionMap = new Map(catalog.emotions.map((e) => [e.id, e]));
  const orderedKey = emotionIds.join("|");
  const sortedKey = [...emotionIds].sort().join("|");

  let exact: InstilSearchResult | null = null;
  const otherOrders: InstilSearchResult[] = [];
  for (const entry of catalog.recipes) {
    const eOrd = entry.emotions.join("|");
    if (eOrd === orderedKey) {
      exact = resolveRecipe(entry, emotionMap, lang, quotes);
      continue;
    }
    const eSort = [...entry.emotions].sort().join("|");
    if (eSort === sortedKey) {
      otherOrders.push(resolveRecipe(entry, emotionMap, lang, quotes));
    }
  }
  return { exact, otherOrders };
}
