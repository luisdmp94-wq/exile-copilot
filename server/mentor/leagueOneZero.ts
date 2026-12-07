/**
 * La liga de la 1.0, «Conquerors of Wraeclast» (7-12-2026).
 *
 * «¿Qué es la liga nueva?», «¿quién es Warrick?», «¿qué hago con los
 * suministros?». Lo esencial en cuatro líneas y el detalle plegado.
 *
 * OJO, BORRADOR HASTA EL 11-12: Grinding Gear Games solo ha escrito el nombre
 * de la liga (anuncio de la ExileCon, `ANNOUNCED_1_0`). Todo lo demás sale de
 * las notas del parche 1.0.0 que publica poe2db, que son una traducción de las
 * notas chinas, no las de GGG: por eso no están en `officialSources.ts`. Los
 * nombres pueden cambiar (el 7-12 por la mañana decían «Stalker»; ese mismo
 * día poe2db lo corrigió a «Infiltrator», el nombre que anunció GGG; las
 * frases de la liga no cambiaron). El día de la 1.0 (docs/DIA-DE-LA-1.0.md, paso «4 bis») se
 * contrasta con las notas oficiales, se ponen los nombres del juego en español
 * y la fuente pasa a ser el hilo del foro.
 *
 * Ni IA ni memoria: cada frase de la respuesta sale de una de las citas de
 * abajo. Lo que las notas no dicen (dónde está Warrick, qué da por cada
 * alijo) se dice que no se sabe.
 */
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { ANNOUNCED_1_0 } from "./officialSources.js";

/** Notas del parche 1.0.0 en poe2db (traducción, no oficial), apartado «Conquerors of Wraeclast League». Frases copiadas tal cual. */
export const LEAGUE_NOTES_TRANSLATED = {
  source: "https://poe2db.tw/us/Version_1.0.0",
  fetchedAt: "2026-12-07",
  /** No son las notas de GGG: traducción de las chinas. */
  official: false,
  quotes: {
    warrick: "In the Conquerors of Wraeclast challenge league, join Warrick and his mercenary army to conquer Wraeclast!",
    troops:
      "Recruit battle-hardened soldiers to grow your ranks and take on the enemy forces. Each unit type has its own strengths and weaknesses, so choose your deployments carefully.",
    supplies:
      "Small caches of supplies are hidden throughout the areas of the Campaign. Defeat the monsters guarding them and bring the supplies back to Warrick to plan your next move.",
    campaign: "As you progress through the Campaign, you'll discover over 70 new points of interest where you can recruit troops and take on unique missions.",
    factions:
      "Once you reach the Endgame, work with Warrick to establish strongholds for your growing army. You can join any one of three factions. Each faction's fortresses have their own distinct style, as well as unique troops available for recruitment.",
    castles:
      "Capture castles and search their vaults. Alongside piles of gold and useful items, you'll often find a new crafting material used to reforge equipment. Reforging replaces modifiers you don't want with random Fractured modifiers. These modifiers remain locked on the item even if you craft on it further.",
    commanders: "Assign troops and Waystones to a commander and they'll send their army to sweep through maps and bring back rewards.",
    server:
      "In addition, all players who have completed the Endgame storyline can take part in a new server-wide activity. Work together with other players in your faction to conquer Wraeclast! There are over 100 castles to attack over the course of the league.",
    versions: "1.0.0 will launch Standard, Hardcore and Solo Self-Found versions of the Conquerors of Wraeclast challenge league.",
  },
} as const;

const LEAGUE = [
  "\\bwarrick\\b",
  "\\bconquerors? of wraeclast\\b|\\bconquistadores de wraeclast\\b",
  "\\bsuministros?\\b|\\bsupplies\\b|\\bsupply cache",
  "\\b(?:liga|temporada) nueva\\b|\\bnueva (?:liga|temporada)\\b|\\bnew (?:challenge )?league\\b",
  "\\b(?:liga|temporada) de (?:la )?(?:1 0|version 1|lanzamiento)\\b|\\b1 0 league\\b|\\blaunch league\\b",
].join("|");
const LEAGUE_RE = new RegExp(LEAGUE);
const WARRICK_RE = /\bwarrick\b/;
const SUPPLIES_RE = /\bsuministros?\b|\bsupplies\b|\bsupply cache/;

/** Pregunta por la liga de la 1.0, por Warrick o por los suministros (pregunta ya normalizada). */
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
  const out = (ctx.now ?? new Date()).toISOString().slice(0, 10) >= ANNOUNCED_1_0.releaseDate;
  const name = ANNOUNCED_1_0.league;
  const focus = SUPPLIES_RE.test(q) ? "supplies" : WARRICK_RE.test(q) ? "warrick" : "league";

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
        warrick: "Warrick leads an army of mercenaries. You join him, recruit troops and capture castles.",
        supplies:
          "Supplies are small caches hidden around the campaign areas. Kill the monsters guarding them and take the supplies back to Warrick.",
        gap: "Where Warrick stands and what he gives you for the supplies, I don't know yet: the patch notes I have don't say.",
      }
    : {
        league: `La liga nueva se llama «${name}»; ${when}.`,
        warrick: "Warrick manda un ejército de mercenarios. Te unes a él, reclutas tropas y tomas castillos.",
        supplies:
          "Los suministros («supplies») son alijos pequeños escondidos por las zonas de la campaña. Mata a los monstruos que los guardan y llévaselos a Warrick.",
        gap: "Dónde está Warrick y qué te da por los suministros, aún no lo sé: las notas del parche que tengo no lo dicen.",
      };
  const order =
    focus === "supplies"
      ? [lines.supplies, lines.warrick, lines.league, lines.gap]
      : focus === "warrick"
        ? [lines.warrick, lines.supplies, lines.league, lines.gap]
        : [lines.league, lines.warrick, lines.supplies, lines.gap];
  const main = [order[0], ...order.slice(1).map((line) => `• ${line}`)].join("\n");

  const announcedAt = shownDate(ANNOUNCED_1_0.postedAt, ctx.lang);
  const readAt = shownDate(LEAGUE_NOTES_TRANSLATED.fetchedAt, ctx.lang);
  const thread = ANNOUNCED_1_0.source.replace(/^https?:\/\/(?:www\.)?/, "");
  const notes = LEAGUE_NOTES_TRANSLATED.source.replace(/^https?:\/\//, "");
  const detail = en
    ? [
        "• In the campaign: over 70 new spots where you recruit troops and take on missions.",
        "• After the campaign: you set up strongholds with Warrick and pick one of three factions. Each has its own troops.",
        "• Castles: capture them and open their vaults. They hold gold, items and a new material that swaps modifiers you don't want for random ones that stay locked on the item.",
        "• Commanders: give one troops and Waystones and their army runs maps for you.",
        "• Everyone together: once you finish the endgame storyline, you fight alongside your faction over more than 100 castles.",
        "• It comes in Standard, Hardcore and Solo Self-Found versions.",
        `Source: the league's name, from Grinding Gear Games' ExileCon announcement (${announcedAt}, ${thread}). The rest, from the translated 1.0.0 patch notes on poe2db (${notes}, read on ${readAt}): they are not GGG's own notes, and a name may change, “Warrick” included. No AI.`,
      ]
    : [
        "• En la campaña: más de 70 sitios nuevos donde reclutar tropas y hacer misiones.",
        "• Al acabar la campaña: montas fortalezas con Warrick y eliges una de tres facciones. Cada una tiene sus tropas.",
        "• Los castillos: los tomas y abres sus cámaras. Dan oro, objetos y un material nuevo que cambia modificadores que no quieres por otros al azar, que quedan fijos en el objeto.",
        "• Los comandantes: les das tropas y mapas («Waystones») y su ejército los hace por ti.",
        "• Entre todos: al acabar la historia del final del juego, peleas con tu facción por más de 100 castillos.",
        "• Hay versión normal, Hardcore y Solo Self-Found.",
        "• Los nombres en español aún no los tengo: llegan con el juego el día 11.",
        `Fuente: el nombre de la liga, del anuncio de Grinding Gear Games en la ExileCon (${announcedAt}, ${thread}). Lo demás, de las notas del parche 1.0.0 traducidas que publica poe2db (${notes}, leídas el ${readAt}): no son las notas de GGG y algún nombre puede cambiar, también «Warrick». Sin IA.`,
      ];
  return foldedMentorAnswer(main, detail.join("\n"), ctx.lang);
}
