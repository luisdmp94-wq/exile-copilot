import { PREVIEW_NOTE } from "../advice/gemPreview.js";
import type { GemKnowledge } from "./gemQuestion.js";
import { PATCH_NOTES_1_0 } from "./officialOneZero.js";

/**
 * Gemas del avance de la 1.0 en una respuesta del Mentor (8-12-2026).
 *
 * Mientras los archivos del juego no traigan la 1.0, las gemas del Duelista y
 * de la Sombra salen de poe2db y solo en inglés (`server/advice/gemPreview.ts`).
 * Si una respuesta nombra alguna, se dice al final, junto a la línea de «de
 * dónde sale»: nunca delante de la respuesta.
 */
const RULES_NOTE = {
  es: "Sale de los datos del juego y de reglas fijas, sin IA.",
  en: "This comes from the game's data and fixed rules, no AI.",
} as const;

/** Una respuesta que cita las notas oficiales del parche (`oneZeroChanges.ts`) ya dice de dónde sale, y no es del avance. */
const OFFICIAL_NOTES = PATCH_NOTES_1_0.source.replace("https://", "");

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Los nombres de las gemas del avance, tal como se escriben: son nombres propios en inglés. */
export function previewGemNames(gems: GemKnowledge | null): string[] {
  if (!gems) return [];
  return [...gems.data.skills, ...gems.data.supports].filter((gem) => gem.preview === true).map((gem) => gem.name);
}

/**
 * ¿Nombra el texto una gema del avance? Con sus mayúsculas y como palabra
 * entera. En inglés, un nombre de una sola palabra («Detonate», «Gouge»,
 * «Shroud») es también una palabra corriente de los textos del juego
 * («Detonate Dead», «…to Detonate…»): ahí solo cuenta cuando encabeza una
 * línea de lista («• Engage (…», «Engage:») o va entre comillas.
 */
export function namesPreviewGem(text: string, names: readonly string[], lang: "es" | "en"): boolean {
  return names.some((name) => {
    const word = escaped(name);
    if (lang === "en" && !name.includes(" ")) {
      return new RegExp(`(?:^|\\n)\\s*(?:[•*-]\\s*)?${word}\\s*[(:]|["“«]${word}["”»]`, "u").test(text);
    }
    return new RegExp(`(?<![\\p{L}\\p{N}])${word}(?![\\p{L}\\p{N}])`, "u").test(text);
  });
}

export function withPreviewNotice(answer: string, gems: GemKnowledge | null, lang: "es" | "en"): string {
  const names = previewGemNames(gems);
  // Una respuesta que ya cita su página de poe2db (lo nuevo de la 1.0, `oneZeroPreview.ts`) ya dice de dónde sale.
  if (names.length === 0 || answer.includes(PREVIEW_NOTE[lang]) || answer.includes("poe2db.tw/") || answer.includes(OFFICIAL_NOTES) || !namesPreviewGem(answer, names, lang)) return answer;
  return answer.includes(RULES_NOTE[lang])
    ? answer.replace(RULES_NOTE[lang], `${RULES_NOTE[lang]} ${PREVIEW_NOTE[lang]}`)
    : `${answer}\n\n${PREVIEW_NOTE[lang]}`;
}
