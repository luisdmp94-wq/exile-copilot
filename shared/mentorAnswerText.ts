/**
 * Lo esencial arriba y el detalle plegado (4-12-2026).
 *
 * Las respuestas de equipo y de maná del Mentor tienen mucho que decir (qué
 * pedir, cómo buscarlo en el mercado, de dónde sale). Luis se abruma con los
 * muros de texto: arriba van cuatro líneas y lo demás se pliega.
 *
 * La respuesta sigue siendo un solo texto plano. El detalle va detrás de una
 * línea que lo anuncia («— Más detalle —»): la web parte por ahí y lo enseña
 * plegado; quien no sepa partir (una pestaña con la web de ayer, la IA que lee
 * la charla) ve un texto normal con un rótulo en medio.
 */
export const MENTOR_DETAIL_MARK = { es: "— Más detalle —", en: "— More detail —" } as const;

const MARK_LINE = new RegExp(`\\n+(?:${MENTOR_DETAIL_MARK.es}|${MENTOR_DETAIL_MARK.en})\\n+`);

/** Une lo esencial y el detalle en un solo texto. Sin detalle, solo lo esencial. */
export function foldedMentorAnswer(main: string, detail: string, lang: "es" | "en"): string {
  const rest = detail.trim();
  return rest.length === 0 ? main.trim() : `${main.trim()}\n\n${MENTOR_DETAIL_MARK[lang]}\n${rest}`;
}

/** Lo esencial y, si lo trae, el detalle. Un texto sin la línea que lo anuncia es todo esencial. */
export function splitMentorAnswer(text: string): { main: string; detail: string | null } {
  const match = MARK_LINE.exec(text);
  if (!match) return { main: text, detail: null };
  const detail = text.slice(match.index + match[0].length).trim();
  return { main: text.slice(0, match.index).trim(), detail: detail.length > 0 ? detail : null };
}
