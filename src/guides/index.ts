import type { ActGuide } from "./guide";
import { ACT_ONE_GUIDE } from "./actOne";
import { ACT_TWO_GUIDE } from "./actTwo";
import { ACT_THREE_GUIDE } from "./actThree";
import { ACT_FOUR_GUIDE } from "./actFour";
import { ACT_FIVE_GUIDE } from "./actFive";
import { ACT_SIX_GUIDE } from "./actSix";
import { ACT_ONE_GUIDE_EN } from "./actOneEn";
import { ACT_TWO_GUIDE_EN } from "./actTwoEn";
import { ACT_THREE_GUIDE_EN } from "./actThreeEn";
import { ACT_FOUR_GUIDE_EN } from "./actFourEn";
import { ACT_FIVE_GUIDE_EN } from "./actFiveEn";
import { ACT_SIX_GUIDE_EN } from "./actSixEn";
import { conquerorsBlocks, conquerorsSource } from "./conquerors";

import { pageTitleForAct, type GuideLang } from "./routes";

export { DEFAULT_GUIDE_SLUG, guidePath, guideSlugFromPath, type GuideLang } from "./routes";

/**
 * Al final de cada guía, plegadas, las misiones de Varric y los puntos con
 * tropas de la liga de la 1.0 (13-12-2026). Salen de los archivos del juego
 * (`conquerors.ts`), no se escriben a mano en cada acto.
 */
function withConquerors(guide: ActGuide, lang: GuideLang): ActGuide {
  const blocks = conquerorsBlocks(guide.act, lang);
  if (blocks.length === 0) return guide;
  return { ...guide, blocks: [...guide.blocks, ...blocks], sources: [...guide.sources, conquerorsSource(lang)] };
}

/** Guías publicadas, en orden de campaña. */
export const GUIDES: ActGuide[] = [ACT_ONE_GUIDE, ACT_TWO_GUIDE, ACT_THREE_GUIDE, ACT_FOUR_GUIDE, ACT_FIVE_GUIDE, ACT_SIX_GUIDE].map(
  (guide) => withConquerors(guide, "es"),
);
/** Las mismas guías en inglés: mismas direcciones (/guias/acto-1), mismos datos. */
export const GUIDES_EN: ActGuide[] = [ACT_ONE_GUIDE_EN, ACT_TWO_GUIDE_EN, ACT_THREE_GUIDE_EN, ACT_FOUR_GUIDE_EN, ACT_FIVE_GUIDE_EN, ACT_SIX_GUIDE_EN].map(
  (guide) => withConquerors(guide, "en"),
);

export function guidesFor(lang: GuideLang): ActGuide[] {
  return lang === "en" ? GUIDES_EN : GUIDES;
}

/** Actos que aún no tienen guía; se anuncian como «pronto». */
export const UPCOMING_GUIDES: string[] = [];
export const UPCOMING_GUIDES_EN: string[] = [];

export function findGuide(slug: string, lang: GuideLang = "es"): ActGuide {
  const guides = guidesFor(lang);
  return guides.find((guide) => guide.slug === slug) ?? guides[0];
}

/** Título de la pestaña del navegador: es lo que sale en Google. */
export function guidePageTitle(guide: ActGuide, lang: GuideLang = "es"): string {
  return pageTitleForAct(guide.actLabel, lang);
}
