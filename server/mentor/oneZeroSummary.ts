/**
 * «¿Qué trae la 1.0?» (7-12-2026): lo esencial en cuatro líneas y el detalle plegado.
 *
 * Sustituye a la respuesta de «anunciado», que solo valía con los datos de la
 * web en 0.x y contaba el anuncio y poco más. Esta vale antes y después del
 * 11-12, también con los datos ya en 1.x.
 *
 * OJO, BORRADOR HASTA EL 11-12, como `leagueOneZero.ts`: de Grinding Gear
 * Games son la fecha, que pasa a ser gratis, los actos 5 y 6, las dos clases
 * y el nombre de la liga (`ANNOUNCED_1_0`), lo del Duelista (`DUELIST_PRESS`)
 * y, desde el 7-12 por la noche, las cuatro ascendencias en español, las 24
 * zonas y los 18 jefes (`FULL_RELEASE_PAGE`, la web oficial del lanzamiento).
 * Todo lo demás sale de las notas del parche 1.0.0 que publica poe2db, que son
 * una traducción de las notas chinas: por eso no están en `officialSources.ts`
 * y el detalle plegado lo dice. El día de la 1.0 (docs/DIA-DE-LA-1.0.md, paso
 * «4 bis») se contrasta con las notas oficiales y se ponen los nombres del
 * juego en español.
 *
 * Ni IA ni memoria: cada dato de la respuesta está en una de las citas.
 */
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { LEAGUE_NOTES_TRANSLATED, shownDate } from "./leagueOneZero.js";
import { FULL_RELEASE_FAQ, PATCH_NOTES_1_0 } from "./officialOneZero.js";
import { ANNOUNCED_1_0, DUELIST_PRESS, FULL_RELEASE_PAGE } from "./officialSources.js";
import { launchTimeLine } from "./oneZeroPreview.js";

/**
 * Notas del parche 1.0.0 en poe2db (traducción, no oficial). Frases copiadas
 * tal cual; «6 was 3» es como poe2db escribe el valor nuevo y el viejo.
 */
export const ONE_ZERO_NOTES_TRANSLATED = {
  source: LEAGUE_NOTES_TRANSLATED.source,
  fetchedAt: LEAGUE_NOTES_TRANSLATED.fetchedAt,
  /** No son las notas de GGG: traducción de las chinas. */
  official: false,
  quotes: {
    acts: "The full release adds Acts 5 and 6, bringing the story of Path of Exile 2 to its conclusion. Return to a catastrophe-ravaged Oriath, carve your way through, and put an end to the threat of the Twilight Order and the Beast once and for all!",
    areas: "Acts 5 and 6 contain over 24 different areas to explore, each with its own unique discoveries.",
    bosses: "Face 18 new Unique Bosses and take on over 20 new Elite Rare Monster encounters.",
    duelistAscendancies: "Added two new Ascendancy Classes for the Duelist: the Knight and the Master-at-Arms.",
    shadowAscendancies: "Added two new Ascendancy Classes for the Shadow: the Assassin and the Infiltrator.",
    swords: "Added over 40 new Sword Base Types.",
    daggers: "Added over 20 new Dagger Base Types.",
    traps: "Added over 20 new Trap Base Types.",
    interludes:
      "As the Interludes have been removed, the following quests have been retired: Recruit the Ezomytes, Recruit the Maraketh, Recruit the Vaal, Clearing the Way, Howling Winds and The Siege of Oriath.",
    charms: "The maximum number of Charm Slots is now 6 was 3.",
    // La traducción decía 3 segundos; las notas oficiales, 4 (`PATCH_NOTES_1_0.quotes.poisonDuration`).
    poisonDuration: PATCH_NOTES_1_0.quotes.poisonDuration,
    poisonChance: "The Passive Skill Tree, Corrupted base type modifiers and Jewels no longer grant chance to Poison.",
    maps: "The following Maps can now be failed. If you die in them, you will not be able to attempt them again: The Jade Isles, Sacred Reservoir, Derelict Mansion, Sealed Vault, The Patriarch Halls and The Matriarch Halls.",
    earlyAccess:
      "With the full release, character creation will be closed in the Early Access realm. You will still be able to access all characters created and items obtained during Early Access.",
  },
} as const;

const CLASSES_RE = /\bclases?\b|\bclass(?:es)?\b|\bascendenc|\bascendanc/;
const ACTS_RE = /\bactos?\b|\bacts?\b|\bcampana\b|\bcampaign\b/;

/** El resumen de la 1.0. Empieza por lo que se pregunta: las clases, los actos o todo. */
export function answerOneZeroSummary(q: string, ctx: { lang: AdviceLang; patch: string; now?: Date }): string {
  const en = ctx.lang === "en";
  // Desde la hora exacta que da GGG en sus preguntas frecuentes (8-12-2026), no desde la medianoche del día 11.
  const out = (ctx.now ?? new Date()).toISOString() >= FULL_RELEASE_FAQ.launchAt;
  const league = ANNOUNCED_1_0.league;
  const [shadow, duelist] = ANNOUNCED_1_0.classes;
  const focus = CLASSES_RE.test(q) ? "classes" : ACTS_RE.test(q) ? "acts" : "all";

  const lines = en
    ? {
        date: `${launchTimeLine("en", ctx.now)} The game ${out ? "became" : "becomes"} free to play.`,
        acts: "Acts 5 and 6: the campaign is complete. The Interludes are gone.",
        classes: `Two new classes: ${shadow.en} and ${duelist.en}, with two ascendancies each.`,
        league: `New league: “${league}”. Ask me “What is the new league?”.`,
      }
    : {
        date: `${launchTimeLine("es", ctx.now)} El juego ${out ? "pasó" : "pasa"} a ser gratis.`,
        acts: "Actos 5 y 6: la campaña queda completa. Los interludios desaparecen.",
        classes: `Dos clases nuevas: ${shadow.es} y ${duelist.es} («${shadow.en}» y «${duelist.en}»), con dos ascendencias cada una.`,
        league: `Liga nueva: «${league}». Pregúntame «¿Qué es la liga nueva?».`,
      };
  const order =
    focus === "classes"
      ? [lines.classes, lines.acts, lines.league, lines.date]
      : focus === "acts"
        ? [lines.acts, lines.classes, lines.league, lines.date]
        : [lines.date, lines.acts, lines.classes, lines.league];
  const main = [order[0], ...order.slice(1).map((line) => `• ${line}`)].join("\n");

  // Con los datos de la web aún en 0.x, de lo nuevo no se puede aconsejar: se dice.
  const oldData = /^0\./.test(ctx.patch.trim());
  const announcedAt = shownDate(ANNOUNCED_1_0.postedAt, ctx.lang);
  const pressAt = shownDate(DUELIST_PRESS.postedAt, ctx.lang);
  const readAt = shownDate(ONE_ZERO_NOTES_TRANSLATED.fetchedAt, ctx.lang);
  const thread = ANNOUNCED_1_0.source.replace(/^https?:\/\/(?:www\.)?/, "");
  const notes = ONE_ZERO_NOTES_TRANSLATED.source.replace(/^https?:\/\//, "");
  // Las ascendencias, con el nombre que les da GGG en su web en cada idioma.
  const page = FULL_RELEASE_PAGE.source.replace(/^https?:\/\//, "");
  const pageAt = shownDate(FULL_RELEASE_PAGE.readAt, ctx.lang);
  const [knight, master] = FULL_RELEASE_PAGE.ascendancies.duelist;
  const [assassin, infiltrator] = FULL_RELEASE_PAGE.ascendancies.shadow;
  const detail = en
    ? [
        "• Acts 5 and 6: you return to Oriath. 24 areas and 18 new unique bosses.",
        `• Ascendancies: Duelist, ${knight.en} and ${master.en}; Shadow, ${assassin.en} and ${infiltrator.en}.`,
        "• The Duelist fights in melee with a sword, and handles sword and shield.",
        "• New weapons: swords, daggers and traps.",
        "• Passive tree: reworked, with hundreds of new stats. Jewel sockets now sit inside the clusters.",
        "• Unique items: over 40 new and more than 70 reworked. Ask me “Which new uniques are there?”.",
        "• Support gems: massively rebalanced. Existing classes change too: ask me “What changes for my class?”.",
        "• Charms: up to 6 slots, it was 3.",
        "• Poison: lasts 4 seconds, it was 2. The passive tree and jewels no longer give chance to poison.",
        "• Characters you already had get a free passive tree refund: the tree changed too much.",
        "• Experience in the campaign was adjusted so you fall behind the monsters' level less often.",
        "• Six maps can be failed: if you die inside, you can't try them again.",
        "• More changes I can tell you about: shields, flasks, crit on the tree, bleeding and ignite, companions, skills with a new name, macOS, gem levels on staves and wands.",
        "• Your Early Access characters stay, with their items. No new characters can be made in that realm.",
        oldData
          ? `• Of the new classes I already have the skills shown so far and what GGG says of their ascendancies. My tree and item data is still from patch ${ctx.patch}.`
          : "",
        `Source: the date, free to play, Acts 5 and 6, the two classes and the league's name, from Grinding Gear Games' ExileCon announcement (${announcedAt}, ${thread}); the Duelist, from its press release (${pressAt}); the ascendancies, the areas and the bosses, from its full release page (${page}, read on ${pageAt}); the hour, from its 1.0 FAQ (${FULL_RELEASE_FAQ.source.replace(/^https?:\/\//, "")}). The rest, from the translated 1.0.0 patch notes on poe2db (${notes}, read on ${readAt}), checked on ${shownDate(PATCH_NOTES_1_0.readAt, ctx.lang)} against GGG's official patch notes (${PATCH_NOTES_1_0.source.replace(/^https?:\/\//, "")}). No AI.`,
      ]
    : [
        "• Actos 5 y 6: vuelves a Oriath. 24 zonas y 18 jefes únicos nuevos.",
        `• Ascendencias: Duelista, ${knight.es} y ${master.es}; Sombra, ${assassin.es} e ${infiltrator.es}.`,
        "• El Duelista pelea cuerpo a cuerpo con espada, y maneja espada y escudo.",
        "• Armas nuevas: espadas, dagas y trampas.",
        "• Árbol de pasivas: rehecho, con cientos de estadísticas nuevas. Los engarces de joya pasan a estar dentro de los grupos.",
        "• Objetos únicos: más de 40 nuevos y más de 70 rehechos. Pregúntame «¿Qué únicos nuevos hay?».",
        "• Gemas de asistencia: reequilibradas a fondo. También cambian clases que ya había: pregúntame «¿Qué cambia en mi clase?».",
        "• Viales: hasta 6 huecos, antes 3.",
        "• Veneno: dura 4 segundos, antes 2. El árbol y las joyas ya no dan probabilidad de envenenar.",
        "• Los personajes que ya tenías reciben gratis la devolución del árbol de pasivas: ha cambiado demasiado.",
        "• La experiencia de la campaña se ha ajustado para que te quedes menos veces por debajo del nivel de los monstruos.",
        "• Seis mapas se pueden fallar: si mueres dentro, no puedes repetirlos.",
        "• Más cambios que te puedo contar: escudos, frascos, crítico en el árbol, sangrado y quemadura, compañeros, habilidades con nombre nuevo, macOS, niveles de gema en báculos y varitas.",
        "• Tus personajes del acceso anticipado se conservan, con sus objetos. En ese reino ya no se crean personajes nuevos.",
        oldData
          ? `• De las clases nuevas ya tengo las habilidades que se han enseñado y lo que GGG cuenta de sus ascendencias. Mis datos del árbol y de objetos aún son del parche ${ctx.patch}.`
          : "",
        `Fuente: la fecha, que pasa a ser gratis, los actos 5 y 6, las dos clases y el nombre de la liga, del anuncio de Grinding Gear Games en la ExileCon (${announcedAt}, ${thread}); lo del Duelista, de su nota de prensa (${pressAt}); las ascendencias, las zonas y los jefes, de su página del lanzamiento (${page}, leída el ${pageAt}); la hora, de sus preguntas frecuentes de la 1.0 (${FULL_RELEASE_FAQ.source.replace(/^https?:\/\//, "")}). Lo demás, de las notas del parche 1.0.0 traducidas que publica poe2db (${notes}, leídas el ${readAt}), contrastado el ${shownDate(PATCH_NOTES_1_0.readAt, ctx.lang)} con las notas oficiales de GGG (${PATCH_NOTES_1_0.source.replace(/^https?:\/\//, "")}). Sin IA.`,
      ];
  return foldedMentorAnswer(main, detail.filter(Boolean).join("\n"), ctx.lang);
}
