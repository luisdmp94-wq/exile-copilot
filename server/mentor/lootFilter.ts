/**
 * «¿Qué es un filtro de botín?», «¿cómo pongo un filtro?», «no veo lo que cae»
 * (8-12-2026). El Mentor contestaba «no lo sé».
 *
 * La web no hace filtros ni recomienda uno por build: explica qué es, dónde se
 * elige en el juego y dónde se consigue. Cada dato tiene su fuente:
 *  - cómo lo llama el juego («Filtro de objetos», «Mostrar carpeta»,
 *    «Recargar») y su consejo: tabla `ClientStrings` de los archivos del
 *    juego, versión 0.5.5.10;
 *  - la carpeta, el menú y que el archivo no se pone al día solo: el LÉEME
 *    del filtro de NeverSink para PoE2;
 *  - seguirlo con la cuenta y la consola: poe2filter.com y FilterBlade.
 * Leídas el 8-12-2026. Repasar el menú con la 1.0 puesta (paso «3 bis-3» de
 * docs/DIA-DE-LA-1.0.md).
 *
 * Ni IA ni memoria.
 */
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { shownDate } from "./leagueOneZero.js";

/** Textos del propio juego (tabla `ClientStrings`), en los dos idiomas. */
export const GAME_FILTER_TEXTS = {
  patch: "0.5.5.10",
  option: { es: "Filtro de objetos", en: "Item Filter" },
  showFolder: { es: "Mostrar carpeta", en: "Show Folder" },
  reload: { es: "Recargar", en: "Reload" },
  outOfDate: { es: "Tu filtro de objetos ha caducado", en: "Your Item Filter is out of date" },
  tip: {
    es: "A niveles altos es posible que te encuentres con que la caída de objetos te llena la pantalla.",
    en: "At high levels you may find that item drops fill up your screen.",
  },
  what: {
    es: "Los filtros de objetos limitarán qué objetos se mostrarán y cuándo.",
    en: "Item filters will limit which items are displayed and when.",
  },
} as const;

/** El LÉEME del filtro de NeverSink para PoE2 y dos webs de filtros, leídos el 8-12-2026. Frases copiadas tal cual. */
export const LOOT_FILTER_SOURCES = {
  readAt: "2026-12-08",
  neversink: {
    source: "https://github.com/NeverSinkDev/NeverSink-PoE2litefilter",
    whatItIs: "It highlights valuable items, and enhances gameplay comfort and experience. This is _NOT_ a hack/mod.",
    folder: "%userprofile%\\Documents\\My Games\\Path of Exile 2",
    menu: "INGAME: Escape -> Options -> Game -> Filters -> Select the filter from the dropdown box.",
    noAutoUpdate: "The filters from this GitHub project do NOT auto-update. At least redownload the latest version once a league - better once a month",
    follow: "It's just a click, fast and auto-updates. Just restart the game and select the subscribed filter in the options menu.",
    beginners: "semi-strict is recommended for beginners",
  },
  poe2filter: {
    source: "https://poe2filter.com",
    sync: "Log in to pathofexile.com, and **Sync** the filter directly to the game.",
    console: "This is the only option for Console and GeForce Now players.",
  },
  filterblade: { source: "https://www.filterblade.xyz" },
} as const;

const FILTER =
  /\bfiltros? de (?:botin|objetos|loot|items|drops?)\b|\bloot ?filters?\b|\bitem ?filters?\b|\bfilterblade\b|\bneversink\b|\bfiltros? (?:del? )?(?:suelo|neversink)\b/;
/** «Filtro» a secas solo vale si la frase habla de lo que cae o de ponerlo; nunca los filtros del Mercado. */
const BARE_FILTER = /\bfiltros?\b|\bfilters?\b/;
const DROPS = /\bbotin\b|\bloot\b|\bsuelo\b|\bground\b|\bcaen?\b|\bdrops?\b|\bdescarg\w+|\bdownload\w*|\binstal\w+/;
const NOT_LOOT = /\bmercado\b|\bmarket\b|\btrade\b|\bcomerci\w+|\bbusqueda\b|\bsearch\b|\btextura\w*|\bchat\b/;
/** «No veo lo que cae», «hay demasiadas cosas en el suelo», «se me llena la pantalla de objetos». */
const ON_THE_GROUND = /\bsuelo\b|\bground\b|\blo que cae\b|\bcaen\b|\bdrops\b/;
const ON_SCREEN = /\bpantalla\b|\bscreen\b/;
const ITEMS = /\bobjetos?\b|\bbotin\b|\bloot\b|\bitems?\b/;
const THINGS = /\bobjetos?\b|\bcosas\b|\bbotin\b|\bloot\b|\bitems?\b|\bnombres\b|\blo que cae\b|\bdrops\b/;
const CLUTTER_COMPLAINT = /\bdemasiad\w+|\bmuch[oa]s\b|\bllen[ao]\w*|\bno veo\b|\bno se ve\b|\btapan?\b|\bocultar\b|\besconder\b|\btoo many\b|\bclutter\w*|\bcan t see\b|\bhide\b/;

export function isLootFilterQuestion(q: string): boolean {
  if (NOT_LOOT.test(q)) return false;
  if (FILTER.test(q)) return true;
  if (BARE_FILTER.test(q) && DROPS.test(q)) return true;
  if (!CLUTTER_COMPLAINT.test(q)) return false;
  // En el suelo vale «cosas»; en la pantalla tiene que decir objetos o botín (si no, habla de efectos y enemigos).
  return (ON_THE_GROUND.test(q) && THINGS.test(q)) || (ON_SCREEN.test(q) && ITEMS.test(q));
}

const bare = (url: string) => url.replace(/^https?:\/\/(?:www\.)?/, "");
const quoted = (text: string, lang: AdviceLang) => (lang === "en" ? `“${text}”` : `«${text}»`);

/** `q`: la pregunta ya normalizada, con un espacio a cada lado. */
export function answerLootFilter(q: string, ctx: { lang: AdviceLang }): string | null {
  if (!isLootFilterQuestion(q)) return null;
  const { lang } = ctx;
  const game = GAME_FILTER_TEXTS;
  const { neversink, poe2filter, filterblade, readAt } = LOOT_FILTER_SOURCES;
  if (lang === "en") {
    return foldedMentorAnswer(
      [
        `A loot filter hides the items that are not worth picking up and highlights the good ones. In the game's words: ${quoted(game.what.en, lang)}`,
        "• It's not a cheat: the game has the option. You pick it in Options → Game → “Item Filter”.",
        `• Early on you don't need one. The game says so: ${quoted(game.tip.en, lang)}`,
        "• A well-known one is NeverSink's. Easiest way: follow it with your pathofexile.com account, restart the game and pick it from the list.",
      ].join("\n"),
      [
        `• With a file (PC): download the “.filter” file and put it in your Documents folder, inside “My Games\\Path of Exile 2”. In that options screen, “${game.showFolder.en}” opens the folder and “${game.reload.en}” reads it again.`,
        "• Without a file: follow or sync the filter with your account. On console it is the only way.",
        "• A downloaded file does not update itself: NeverSink asks you to download it again at least once a league. A followed one updates on its own.",
        `• If the game says “${game.outOfDate.en}”, get the new version.`,
        `• To make your own: ${bare(filterblade.source)} and ${bare(poe2filter.source)}. NeverSink recommends the “semi-strict” level for beginners.`,
        "• I don't make filters and I can't tell which one suits your build: I only tell you where they are.",
        `• Word for word: ${[neversink.whatItIs, neversink.folder, neversink.menu, neversink.noAutoUpdate, neversink.follow, neversink.beginners, poe2filter.sync, poe2filter.console].map((text) => quoted(text, lang)).join(" ")}`,
        `Source: the option names and the quote, from the game's own text (game files, version ${game.patch}); the folder, the menu and the updates, from the README of NeverSink's filter (${bare(neversink.source)}); syncing and console, from ${bare(poe2filter.source)}. Read on ${shownDate(readAt, lang)}. No AI.`,
      ].join("\n"),
      lang,
    );
  }
  return foldedMentorAnswer(
    [
      `Un filtro de botín esconde los objetos que no merece la pena coger y resalta los buenos. Con las palabras del juego: ${quoted(game.what.es, lang)}`,
      `• No es un truco: el juego trae la opción. Se elige en Opciones → Juego → «${game.option.es}».`,
      `• Al empezar no hace falta. Lo dice el juego: ${quoted(game.tip.es, lang)}`,
      "• Uno muy conocido es el de NeverSink. Lo más cómodo: seguirlo con tu cuenta de pathofexile.com, reiniciar el juego y elegirlo en la lista.",
    ].join("\n"),
    [
      `• Con archivo (PC): bajas el archivo «.filter» y lo dejas en tu carpeta Documentos, dentro de «My Games\\Path of Exile 2». En esa pantalla de opciones, «${game.showFolder.es}» abre la carpeta y «${game.reload.es}» lo vuelve a leer.`,
      "• Sin archivo: sigues o sincronizas el filtro con tu cuenta. En consola es la única manera.",
      "• El archivo bajado no se pone al día solo: NeverSink pide bajarlo otra vez al menos una vez por liga. El que sigues con la cuenta se actualiza solo.",
      `• Si el juego dice «${game.outOfDate.es}», baja la versión nueva.`,
      `• Para hacer uno a tu gusto: ${bare(filterblade.source)} y ${bare(poe2filter.source)}. NeverSink recomienda el nivel «semi-strict» para empezar.`,
      "• Yo no hago filtros ni sé cuál le va mejor a tu build: solo te digo dónde están.",
      `• Tal cual, en inglés: ${[neversink.whatItIs, neversink.folder, neversink.menu, neversink.noAutoUpdate, neversink.follow, neversink.beginners, poe2filter.sync, poe2filter.console].map((text) => quoted(text, lang)).join(" ")}`,
      `Fuente: el nombre de las opciones y la cita, del texto del propio juego (archivos del juego, versión ${game.patch}); la carpeta, el menú y las actualizaciones, del LÉEME del filtro de NeverSink (${bare(neversink.source)}); seguirlo con la cuenta y la consola, de ${bare(poe2filter.source)}. Leídas el ${shownDate(readAt, lang)}. Sin IA.`,
    ].join("\n"),
    lang,
  );
}
