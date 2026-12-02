/**
 * Objetos de misión de los interludios que el juego no deja destruir y que no
 * dicen para qué son (2-12-2026: Luis, con la Barya de Rangeen y un Vial de
 * Agua sagrada en el inventario, creyó que era una misión obligatoria).
 *
 * Fuente: poe2db, «Interlude: The Stolen Barya» y la ficha de cada objeto,
 * leídas el 2-12-2026. Los nombres de las zonas, como los tiene el overlay
 * (cliente del juego en español).
 *
 * Caduca con la 1.0: GGG dijo que los interludios eran temporales y la prensa
 * dice que se van el 11-12. Con datos de la 1.0 deja de contestar (paso
 * «3 ter» de docs/DIA-DE-LA-1.0.md).
 */

export const QUEST_ITEMS_SOURCE = {
  url: "poe2db.tw/us/Interlude_The_Stolen_Barya",
  fetchedAt: "2-12-2026",
} as const;

type Lang = "es" | "en";

const BARYAS = /\bbaryas? de (?:yoon|rangeen)\b|\b(?:yoon|rangeen)s? barya\b|\b(?:yoon|rangeen)\b/;
const VIAL = /\bagua sagrada\b|\bsacred water\b/;

/** «¿Para qué sirve la Barya de Rangeen?», «tengo un vial de agua sagrada y no lo puedo tirar». */
export function answerQuestItemQuestion(normalizedQuestion: string, lang: Lang, patch: string): string | null {
  if (!/^0\./.test(patch.trim())) return null;
  const q = ` ${normalizedQuestion} `;
  const barya = BARYAS.test(q);
  const vial = VIAL.test(q);
  if (!barya && !vial) return null;
  const en = lang === "en";
  const lines: string[] = [];
  lines.push(
    en
      ? "They're optional rewards from Interlude 2 (“The Stolen Barya”), not a required quest. The game won't let you destroy them; they go away when you use them."
      : "Son premios opcionales del interludio 2 («La Barya robada»), no una misión obligatoria. El juego no deja destruirlos; desaparecen al usarlos.",
  );
  if (barya) {
    lines.push(
      en
        ? "• Yoon's Barya and Rangeen's Barya: in the Sel Khari Sanctuary, put them in the two opposing altars and pick 2 of these 3 rewards: a rare ring, a rare amulet or a rare jewel."
        : "• Barya de Yoon y Barya de Rangeen: en el Santuario de Sel Khari, ponlas en los dos altares enfrentados y elige 2 de estos 3 premios: anillo raro, amuleto raro o joya rara.",
    );
  }
  if (vial) {
    lines.push(
      en
        ? "• Vial of Sacred Water: in the Qimah Reservoir there are two Sacred Wells. Each vial fills one and gives a guaranteed Exalted Orb and Orb of Alchemy. The vials drop from monsters in that area."
        : "• Vial de Agua sagrada: en el Reservorio de Qimah hay dos Pozos sagrados. Cada vial llena uno y da seguro un orbe exaltado y un orbe de alquimia. Los viales los sueltan los monstruos de esa zona.",
    );
  }
  lines.push(
    en
      ? "If you've already gone past, you can go back by waypoint."
      : "Si ya pasaste de largo, puedes volver por el punto de ruta.",
  );
  lines.push(
    en
      ? `Source: poe2db's page for the interlude (${QUEST_ITEMS_SOURCE.url}, read on ${QUEST_ITEMS_SOURCE.fetchedAt}). No AI.`
      : `Fuente: la página del interludio en poe2db (${QUEST_ITEMS_SOURCE.url}, leída el ${QUEST_ITEMS_SOURCE.fetchedAt}). Sin IA.`,
  );
  return lines.join("\n\n").replace(/\n\n• /g, "\n• ");
}
