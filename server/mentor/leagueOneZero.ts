/**
 * La liga de la 1.0, «Conquerors of Wraeclast» (7-12-2026).
 *
 * «¿Qué es la liga nueva?», «¿quién es Varek?», «¿qué hago con los
 * suministros?». Lo esencial en cuatro líneas y el detalle plegado.
 *
 * De Grinding Gear Games (`officialSources.ts`): el nombre de la liga (anuncio
 * de la ExileCon, `ANNOUNCED_1_0`) y, desde el 7-12 por la noche, casi todo lo
 * demás: Varek y sus mercenarios, los puntos de la campaña, la fortaleza, las
 * facciones, los castillos y los comandantes (`FULL_RELEASE_PAGE`, la página
 * del lanzamiento en la web oficial).
 *
 * OJO, SIGUE EN BORRADOR HASTA EL 11-12 lo que solo dicen las notas del parche
 * 1.0.0 de poe2db, que son una traducción de las notas chinas y no las de GGG:
 * los alijos de suministros y las versiones Hardcore y Solo Self-Found. Esas
 * notas llaman «Warrick» a Varek: el Mentor dice Varek y entiende los dos. El
 * día de la 1.0 (docs/DIA-DE-LA-1.0.md, paso «4 bis») se contrasta con las
 * notas oficiales y se pone el nombre que el juego dé a los suministros.
 *
 * Ni IA ni memoria: cada frase de la respuesta sale de una de las citas. Lo
 * que ninguna fuente dice (dónde está Varek, qué da por cada alijo) se dice
 * que no se sabe.
 */
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { FULL_RELEASE_FAQ } from "./officialOneZero.js";
import { ANNOUNCED_1_0, FULL_RELEASE_PAGE } from "./officialSources.js";

/**
 * Notas del parche 1.0.0 en poe2db (traducción, no oficial), apartado
 * «Conquerors of Wraeclast League». Frases copiadas tal cual. De aquí ya solo
 * se usan `supplies` y `versions`: lo demás lo dice la página oficial.
 */
export const LEAGUE_NOTES_TRANSLATED = {
  source: "https://poe2db.tw/us/Version_1.0.0",
  fetchedAt: "2026-12-07",
  /** No son las notas de GGG: traducción de las chinas. */
  official: false,
  quotes: {
    supplies:
      "Small caches of supplies are hidden throughout the areas of the Campaign. Defeat the monsters guarding them and bring the supplies back to Warrick to plan your next move.",
    versions: "1.0.0 will launch Standard, Hardcore and Solo Self-Found versions of the Conquerors of Wraeclast challenge league.",
  },
} as const;

const LEAGUE = [
  "\\bvarek\\b|\\bwarrick\\b|\\bvarric\\b",
  "\\bconquerors? of wraeclast\\b|\\bconquistadores de wraeclast\\b",
  "\\bsuministros?\\b|\\bsupplies\\b|\\bsupply cache",
  "\\b(?:liga|temporada) nueva\\b|\\bnueva (?:liga|temporada)\\b|\\bnew (?:challenge )?league\\b",
  "\\b(?:liga|temporada) de (?:la )?(?:1 0|version 1|lanzamiento)\\b|\\b1 0 league\\b|\\blaunch league\\b",
  // «¿Cómo funciona la liga?», «¿cómo entro en la liga?», «¿tengo que jugar la liga?» (8-12-2026).
  "\\bcomo (?:funciona|va|se juega|entro en|me uno a|juego|se entra en) (?:a |en )?la (?:liga|temporada)\\b|\\bde que va la (?:liga|temporada)\\b",
  "\\b(?:tengo|hay) que jugar (?:en )?la (?:liga|temporada)\\b|\\bmerece la pena la (?:liga|temporada)\\b",
  "\\bhow does the league work\\b|\\bhow do i (?:join|play|enter) the (?:new )?league\\b|\\bdo i (?:need|have) to play (?:in )?the (?:new )?league\\b",
].join("|");
const LEAGUE_RE = new RegExp(LEAGUE);
/**
 * «Warrick» es como lo llaman las notas traducidas, y «Varric» las notas
 * oficiales del parche (8-12-2026); la web oficial del lanzamiento dice
 * «Varek» en inglés y en español. Quien haya leído unas u otras preguntará así.
 */
const VAREK_RE = /\bvarek\b|\bwarrick\b|\bvarric\b/;
const SUPPLIES_RE = /\bsuministros?\b|\bsupplies\b|\bsupply cache/;
/** «¿Cómo entro en la liga?», «¿tengo que jugarla?»: lo primero, cómo se entra. */
const JOIN_RE =
  /\bcomo (?:entro|me uno|juego|se entra)\b|\b(?:tengo|hay) que jugar\b|\bmerece la pena\b|\bhow do i (?:join|play|enter)\b|\bdo i (?:need|have) to play\b/;

/** Pregunta por la liga de la 1.0, por Varek o por los suministros (pregunta ya normalizada). */
export function isLeagueOneZeroQuestion(q: string): boolean {
  return LEAGUE_RE.test(q);
}

export const shownDate = (iso: string, lang: AdviceLang) => {
  const [year, month, day] = iso.split("-").map(Number);
  return lang === "en" ? iso : `${day}-${month}-${year}`;
};

export function answerLeagueOneZero(q: string, ctx: { lang: AdviceLang; now?: Date }): string | null {
  if (!isLeagueOneZeroQuestion(q)) return null;
  const en = ctx.lang === "en";
  // Desde la hora exacta que da GGG en sus preguntas frecuentes (8-12-2026), no desde la medianoche del día 11.
  const out = (ctx.now ?? new Date()).toISOString() >= FULL_RELEASE_FAQ.launchAt;
  const name = ANNOUNCED_1_0.league;
  const varek = FULL_RELEASE_PAGE.leagueCharacter;
  const focus = SUPPLIES_RE.test(q) ? "supplies" : VAREK_RE.test(q) ? "varek" : JOIN_RE.test(q) ? "join" : "league";

  const when = en
    ? out
      ? "it came out with 1.0, on December 11"
      : "it comes out with 1.0, on December 11 (Pacific time)"
    : out
      ? "salió con la 1.0, el 11 de diciembre"
      : "sale con la 1.0, el 11 de diciembre (hora del Pacífico)";

  const lines = en
    ? {
        league: `The new league is called “${name}”; ${when}.`,
        varek: `${varek} leads a band of mercenaries. You join him, recruit troops and capture castles.`,
        supplies: `Supplies are small caches hidden around the campaign areas. Kill the monsters guarding them and take the supplies back to ${varek}.`,
        gap: `Where ${varek} stands and what he gives you for the supplies, I don't know yet: nothing I have read says.`,
        join: `To play the new league, create a character and pick the league banner with the “${name}” logo. You don't have to, but GGG recommends it.`,
      }
    : {
        league: `La liga nueva se llama «${name}»; ${when}.`,
        varek: `${varek} manda un grupo de mercenarios. Te unes a él, reclutas tropas y tomas castillos.`,
        supplies: `Los suministros («supplies») son alijos pequeños escondidos por las zonas de la campaña. Mata a los monstruos que los guardan y llévaselos a ${varek}.`,
        gap: `Dónde está ${varek} y qué te da por los suministros, aún no lo sé: nada de lo que he leído lo dice.`,
        join: `Para jugar la liga nueva, crea un personaje y elige el estandarte con el logo de «${name}». No es obligatoria, pero GGG la recomienda.`,
      };
  const order =
    focus === "join"
      ? [lines.join, lines.league, lines.varek, lines.supplies]
      : focus === "supplies"
      ? [lines.supplies, lines.varek, lines.league, lines.gap]
      : focus === "varek"
        ? [lines.varek, lines.supplies, lines.league, lines.gap]
        : [lines.league, lines.varek, lines.supplies, lines.gap];
  const main = [order[0], ...order.slice(1).map((line) => `• ${line}`)].join("\n");

  const announcedAt = shownDate(ANNOUNCED_1_0.postedAt, ctx.lang);
  const readAt = shownDate(LEAGUE_NOTES_TRANSLATED.fetchedAt, ctx.lang);
  const pageAt = shownDate(FULL_RELEASE_PAGE.readAt, ctx.lang);
  const thread = ANNOUNCED_1_0.source.replace(/^https?:\/\/(?:www\.)?/, "");
  const notes = LEAGUE_NOTES_TRANSLATED.source.replace(/^https?:\/\//, "");
  const page = FULL_RELEASE_PAGE.source.replace(/^https?:\/\//, "");
  const detail = en
    ? [
        "• In the campaign: over 70 new spots where you recruit troops and take on missions.",
        `• After the campaign: you set up a stronghold with ${varek} and pick one of three factions. Each has its own troops.`,
        "• Castles: capture them and open their treasury rooms. They hold gold, items and a new material that swaps modifiers you don't want for random ones that stay locked on the item.",
        "• Commanders: give one troops and Waystones and their army runs maps for you.",
        "• Everyone together: once you finish the endgame storyline, you fight alongside your faction over more than 100 castles.",
        "• It comes in Standard, Hardcore and Solo Self-Found versions. If you die in Hardcore, the character carries on in the Standard league.",
        `• GGG's patch notes spell the name “Varric”; its release page says “${varek}”. It is the same character.`,
        "• To play it: create a character and pick the league banner with the “Conquerors of Wraeclast” logo. GGG recommends it: it has mechanics the base game lacks, and challenges with cosmetic rewards.",
        `Source: Grinding Gear Games' full release page (${page}, read on ${pageAt}) and its ExileCon announcement (${announcedAt}, ${thread}). The supplies and the league versions, only from the translated 1.0.0 patch notes on poe2db (${notes}, read on ${readAt}): they are not GGG's own notes, and they call ${varek} “Warrick”. How to join, from GGG's 1.0 FAQ (${FULL_RELEASE_FAQ.source.replace(/^https?:\/\//, "")}). No AI.`,
      ]
    : [
        "• En la campaña: más de 70 sitios nuevos donde reclutar tropas y hacer misiones.",
        `• Al acabar la campaña: montas una fortaleza con ${varek} y eliges una de tres facciones. Cada una tiene sus tropas.`,
        "• Los castillos: los tomas y abres sus salas del tesoro. Dan oro, objetos y un material nuevo que cambia modificadores que no quieres por otros al azar, que quedan fijos en el objeto.",
        "• Los comandantes: les das tropas y mapas («Waystones») y su ejército los hace por ti.",
        "• Entre todos: al acabar la historia del final del juego, peleas con tu facción por más de 100 castillos.",
        "• Hay versión normal, Hardcore y Solo Self-Found. Si mueres en Hardcore, el personaje sigue en la liga normal.",
        `• Las notas del parche de GGG escriben el nombre «Varric»; su página del lanzamiento dice «${varek}». Es el mismo personaje.`,
        "• Para jugarla: crea un personaje y elige el estandarte con el logo de «Conquerors of Wraeclast». GGG la recomienda: tiene mecánicas que el juego base no tiene, y desafíos con premios de aspecto.",
        "• «Suministros» es traducción mía: el nombre del juego llega el día 11.",
        `Fuente: la página del lanzamiento de Grinding Gear Games (${page}, leída el ${pageAt}) y su anuncio de la ExileCon (${announcedAt}, ${thread}). Los suministros y las versiones de la liga, solo de las notas del parche 1.0.0 traducidas que publica poe2db (${notes}, leídas el ${readAt}): no son las notas de GGG, y llaman «Warrick» a ${varek}. Cómo se entra, de las preguntas frecuentes de la 1.0 de GGG (${FULL_RELEASE_FAQ.source.replace(/^https?:\/\//, "")}). Sin IA.`,
      ];
  return foldedMentorAnswer(main, detail.join("\n"), ctx.lang);
}
