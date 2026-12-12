/**
 * Lo nuevo de la 1.0 que ya se puede contar (8-12-2026).
 *
 * «¿Qué ascendencias tiene el Duelista?», «¿qué hace el Caballero?», «¿qué es
 * el sigilo?», «¿qué son las posturas?», «¿qué cambia en el Mercenario?»,
 * «¿puedo deshacer una gema de asistencia?», «¿qué hace Scarlet Hide?»,
 * «¿qué únicos nuevos hay?», «¿qué hace Abyssus?», «¿a qué hora sale?»,
 * «¿qué pasa con mis personajes?», «¿qué hay en el acto 5?».
 *
 * De dónde sale cada cosa, y así se dice en el detalle plegado:
 *  - De Grinding Gear Games (`officialOneZero.ts`): las cuatro ascendencias, el
 *    sigilo, las trampas, las posturas y los cambios de clases, con su texto en
 *    español; y la hora, el tamaño y qué pasa con los personajes, de sus
 *    preguntas frecuentes.
 *  - Del avance de poe2db (lo que GGG ha enseñado, en inglés): las seis
 *    monedas nuevas y los 17 únicos (`server/data/uniquesPreview.json`,
 *    `npm run data:unicos:avance`).
 *  - De la wiki de poe2db (la escribe la comunidad; NO es de GGG): los nodos
 *    del Caballero, lo poco de las otras tres ascendencias, deshacer gemas y
 *    los nombres de zonas y jefes de los actos 5 y 6. Siempre con el aviso.
 *
 * Reglas:
 *  - Los nombres del juego que aún no existen en español se dejan en inglés.
 *  - Las cuatro ascendencias nuevas se siguen contestando aquí aunque el árbol
 *    ya las traiga (12-12-2026): la regla de siempre solo da sus nombres en
 *    inglés y no sabe «¿qué hace el Caballero?»; aquí va el texto de GGG.
 *  - El sigilo, las trampas, las posturas y los actos van al final de las
 *    reglas del primer día (`answerOneZeroMechanics`): cuando el juego traiga
 *    su propia definición, gana la del juego.
 *
 * Ni IA ni memoria. El día de la 1.0 (docs/DIA-DE-LA-1.0.md, «4 bis») se
 * repasa con las notas oficiales y se borra lo que la wiki dijera mal.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import type { CharacterProfile } from "../../shared/domain.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { exportClassName } from "../../shared/passiveTree.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { loadGemPreview } from "../advice/gemPreview.js";
import { loadEnglishGemLocale } from "../advice/gemLocale.js";
import { loadGemData } from "../advice/supportGemAdvisor.js";
import { ascendancyChangeDetail, ascendancySourceLine } from "./ascendancyOneZero.js";
import { GUIDE_REWARDS, isAscendancyQuestion } from "./basicsQuestions.js";
import { shownDate } from "./leagueOneZero.js";
import { FULL_RELEASE_FAQ, FULL_RELEASE_TEXTS, PATCH_NOTES_1_0 } from "./officialOneZero.js";
import { ANNOUNCED_1_0, FULL_RELEASE_PAGE, HOODED_ONE_QUEST } from "./officialSources.js";

export interface OneZeroPreviewContext {
  lang: AdviceLang;
  profile?: CharacterProfile | null;
  /** Solo para las pruebas: qué día es hoy. */
  now?: Date;
}

// ---------------------------------------------------------------------------
// Lo que no es de GGG: la wiki y el avance de poe2db
// ---------------------------------------------------------------------------

/** Apartados «Community Wiki» de poe2db, leídos el 8-12-2026. Los escribe la comunidad. */
export const POE2DB_WIKI = {
  fetchedAt: "2026-12-08",
  /** No es de Grinding Gear Games. */
  official: false,
  knight: {
    source: "https://poe2db.tw/us/Knight",
    standards: ["Maraketh", "Karui", "Vaal", "Ezomyte", "Kalguuran"],
    squire: "Summon Squire",
    chariot: "Liberator's Chariot",
    notables: ["Bannerlord", "Esteemed Mentor", "Glorious Entrance", "Oathsworn", "Honourbound", "Righteous Bastion"],
  },
  masterAtArms: {
    source: "https://poe2db.tw/us/Master-at-Arms",
    warning: "not official, could be fake.",
    lines: ["Grants third weapon slot", "Weapon Quality grants an additional effect"],
  },
  assassin: {
    source: "https://poe2db.tw/us/Assassin",
    warning: "not official, could be fake.",
    names: ["Killstreak", "Reaper's Touch"],
  },
  infiltrator: {
    source: "https://poe2db.tw/us/Infiltrator",
    names: ["Dart Traps", "Scapegoat"],
  },
  gemReshaping: {
    source: "https://poe2db.tw/us/Gem_Reshaping",
    name: "Gem Reshaping",
    quotes: ["Spend Gold Coins to revert a cut Support Gem back to its uncut state.", "Should be available after rescue The Hooded One."],
  },
  act5: {
    source: "https://poe2db.tw/us/Act_5",
    areas: ["Gardens", "Den of Pleasure", "Pantheon of the Forsaken Gods"],
    bosses: [
      "Ursea, The Matron",
      "Phanos, Last Disciple of Auria",
      "Lumerius",
      "Essie and Paulius",
      "The High Priest",
      "Orianna, The Countess",
      "The Preacher",
    ],
  },
  act6: {
    source: "https://poe2db.tw/us/Act_6",
    areas: ["The Path of Exile", "The Belly of the Beast", "The Nexus of the Beast", "The Twilight Empire"],
  },
} as const;

/**
 * Las seis monedas nuevas, de la página de avance de poe2db
 * (`/us/Conquerors_of_Wraeclast_items`, leída el 8-12-2026): lo que GGG ha
 * enseñado, en inglés. Frases copiadas tal cual.
 */
export const NEW_CURRENCIES = {
  source: "https://poe2db.tw/us/Conquerors_of_Wraeclast_items",
  fetchedAt: "2026-12-08",
  forgemark: {
    mark: "Forgemark",
    quote: "Applies a Forgemark in place of a modifier of your choice",
    limit: "Maximum Item Level: 64",
    items: [
      { name: "Scarlet Hide", on: "on a Rare Armour or Belt", es: "armadura o cinturón", en: "armour or belt" },
      { name: "Crimson Iron", on: "on a Rare Weapon or Quiver", es: "arma o carcaj", en: "weapon or quiver" },
      { name: "Vermilion Gold", on: "on a Rare Amulet or Ring", es: "amuleto o anillo", en: "amulet or ring" },
    ],
  },
  bloodmark: {
    mark: "Bloodmark",
    quote: "Applies a Bloodmark in place of a suffix modifier of your choice",
    limit: "Minimum Modifier Level: 65",
    items: [
      { name: "Bloodvial of Komaki", on: "on a Rare Weapon or Quiver", es: "arma o carcaj", en: "weapon or quiver" },
      { name: "Bloodvial of Eldra", on: "on a Rare Armour or Belt", es: "armadura o cinturón", en: "armour or belt" },
      { name: "Bloodvial of Rithva", on: "on a Rare Amulet or Ring", es: "amuleto o anillo", en: "amulet or ring" },
    ],
  },
} as const;

/**
 * Únicos que cambian. Los nombres, como los escriben las notas oficiales del
 * parche (8-12-2026); dos que traía la página de avance y las notas no nombran
 * («The Fallen Formation», «Redblade Banner») se han quitado.
 */
export const CHANGED_UNIQUES = [
  "Ezomyte Peak",
  "Blue Flame Bracers",
  "Beetlebite",
  "Thunderstep",
  "Deathblow",
  "Alpha's Howl",
  "Everlasting Gaze",
  "Keelhaul",
  "Xoph's Blood",
  "Radiant Grief",
  "Apron of Emiran",
  "Edyrn's Tusks",
] as const;

const PreviewUniqueSchema = z.object({
  slug: z.string(),
  name: z.string(),
  base: z.string(),
  itemClass: z.string(),
  requires: z.string().nullable(),
  grants: z.array(z.string()),
  properties: z.array(z.string()),
  implicits: z.array(z.string()),
  mods: z.array(z.string()),
});
const UniquePreviewSchema = z.object({
  source: z.string(),
  sourceUrl: z.string(),
  patch: z.string(),
  fetchedAt: z.string(),
  uniques: z.array(PreviewUniqueSchema),
});
export type UniquePreviewData = z.infer<typeof UniquePreviewSchema>;
type PreviewUnique = z.infer<typeof PreviewUniqueSchema>;

const UNIQUES_PATH = fileURLToPath(new URL("../data/uniquesPreview.json", import.meta.url));
let cachedUniques: UniquePreviewData | null | undefined;

/** Los únicos del avance, o null si el archivo ya se borró. */
export function loadUniquePreview(): UniquePreviewData | null {
  if (cachedUniques !== undefined) return cachedUniques;
  cachedUniques = existsSync(UNIQUES_PATH) ? UniquePreviewSchema.parse(JSON.parse(readFileSync(UNIQUES_PATH, "utf8")) as unknown) : null;
  return cachedUniques;
}

// ---------------------------------------------------------------------------
// Piezas comunes
// ---------------------------------------------------------------------------

const bare = (url: string) => url.replace(/^https?:\/\/(?:www\.)?/, "");
const quoted = (text: string, lang: AdviceLang) => (lang === "en" ? `“${text}”` : `«${text}»`);
const listed = (names: readonly string[], lang: AdviceLang) => {
  if (names.length <= 1) return names.join("");
  const last = names[names.length - 1]!;
  const and = lang === "en" ? "and" : /^(?:i|hi)/i.test(last) ? "e" : "y";
  return `${names.slice(0, -1).join(", ")} ${and} ${last}`;
};
const isOut = (ctx: OneZeroPreviewContext) => (ctx.now ?? new Date()).toISOString() >= FULL_RELEASE_FAQ.launchAt;

const officialSource = (lang: AdviceLang) =>
  lang === "en"
    ? `Grinding Gear Games' full release page (${bare(FULL_RELEASE_TEXTS.source.en)}, read on ${shownDate(FULL_RELEASE_TEXTS.readAt, lang)})`
    : `la página del lanzamiento de Grinding Gear Games (${bare(FULL_RELEASE_TEXTS.source.es)}, leída el ${shownDate(FULL_RELEASE_TEXTS.readAt, lang)})`;
/**
 * Únicos de la página de avance que las notas oficiales no dan por nuevos sino
 * por rehechos con otro nombre: nombre nuevo → nombre de antes.
 * («Reworked Unique item: Infernoclasp.» · `PATCH_NOTES_1_0.quotes.moltenTenet`).
 */
const RENAMED_IN_NOTES: Record<string, string> = { "Molten Tenet": "Infernoclasp" };

/**
 * Los cinturones que se enseñaron antes del parche traían «(1-3) Charm Slots»;
 * las notas oficiales lo dejan en 1-2 (`PATCH_NOTES_1_0.quotes.beltCharms`).
 */
const withOfficialBeltCharms = (implicit: string): string => implicit.replace("(1-3) Charm Slots", "(1-2) Charm Slots");

const patchNotesSource = (lang: AdviceLang) =>
  lang === "en"
    ? `Grinding Gear Games' 1.0.0 patch notes (${bare(PATCH_NOTES_1_0.source)}, read on ${shownDate(PATCH_NOTES_1_0.readAt, lang)})`
    : `las notas del parche 1.0.0 de Grinding Gear Games (${bare(PATCH_NOTES_1_0.source)}, leídas el ${shownDate(PATCH_NOTES_1_0.readAt, lang)})`;
const wikiSource = (url: string, lang: AdviceLang) =>
  lang === "en"
    ? `poe2db's community wiki (${bare(url)}, read on ${shownDate(POE2DB_WIKI.fetchedAt, lang)}): players write it, it is not GGG's and it may be wrong`
    : `la wiki de poe2db (${bare(url)}, leída el ${shownDate(POE2DB_WIKI.fetchedAt, lang)}): la escriben jugadores, no es de GGG y puede estar mal`;
// Leído ya con la 1.0 fuera (12-12-2026): es la lista de poe2db, no un avance.
const previewSource = (url: string, fetchedAt: string, lang: AdviceLang) =>
  fetchedAt >= FULL_RELEASE_FAQ.launchAt
    ? lang === "en"
      ? `poe2db's list of 1.0 uniques (${bare(url)}, read on ${shownDate(fetchedAt, lang)}), in English`
      : `la lista de únicos de la 1.0 de poe2db (${bare(url)}, leída el ${shownDate(fetchedAt, lang)}), en inglés`
    : lang === "en"
      ? `poe2db's 1.0 preview (${bare(url)}, read on ${shownDate(fetchedAt, lang)}): what Grinding Gear Games has shown before the patch. The numbers may change on launch day`
      : `el avance de la 1.0 de poe2db (${bare(url)}, leído el ${shownDate(fetchedAt, lang)}): lo que Grinding Gear Games ha enseñado antes del parche. Las cifras pueden cambiar el día del lanzamiento`;
const sourceLine = (parts: string[], lang: AdviceLang) =>
  lang === "en" ? `Source: ${parts.join("; ")}. No AI.` : `Fuente: ${parts.join("; ").replace(/\bde el\b/g, "del")}. Sin IA.`;

const answer = (main: string[], detail: string[], lang: AdviceLang) =>
  foldedMentorAnswer(main.filter(Boolean).join("\n"), detail.filter(Boolean).join("\n"), lang);

// ---------------------------------------------------------------------------
// Las cuatro ascendencias nuevas
// ---------------------------------------------------------------------------

type NewClass = "Duelist" | "Shadow";
type NewAscendancy = keyof typeof FULL_RELEASE_TEXTS.ascendancies;

const CLASS_OF: Record<NewAscendancy, NewClass> = {
  Knight: "Duelist",
  "Master-at-Arms": "Duelist",
  Assassin: "Shadow",
  Infiltrator: "Shadow",
};
const CLASS_RE: Record<NewClass, RegExp> = { Duelist: /\bduelistas?\b|\bduelists?\b/, Shadow: /\bsombras?\b|\bshadows?\b/ };
const ASCENDANCY_RE: Record<NewAscendancy, RegExp> = {
  Knight: /\bcaballero\b|\bknight\b/,
  "Master-at-Arms": /\bmaestro de armas\b|\bmaster (?:at|of) arms\b/,
  Assassin: /\basesino\b|\bassassin\b/,
  Infiltrator: /\binfiltrado\b|\binfiltrator\b/,
};
/** «¿Qué hace…?», «¿cómo es…?», «¿X o Y?»: pregunta por la ascendencia, no por un monstruo que se llame igual. */
const ASKS_ABOUT =
  /\bque (?:hace|es|da|tiene|trae|ofrece)\b|\bcomo (?:es|funciona|va|juega)\b|\bde que va\b|\bpara que sirve\b|\bwhat (?:does|is|s)\b|\bhow does\b|\btell me about\b|\bhablame\b|\bcuentame\b|\bnodos?\b|\bnodes?\b|\bmerece\b|\bworth\b|\bmejor\b|\bbetter\b|\bbest\b|\bo\b|\bor\b|\bvs\b/;
const ABOUT_A_FIGHT = /\bmat(?:o|ar|a)\b|\bkill\b|\bjefes?\b|\bboss(?:es)?\b|\bvencer?\b|\bderrot\w*\b|\bbeat\b/;
const ASKS_CHANGE = /\b(?:cambi\w+|change|switch|swap|respec\w*|reset\w*|resete\w*|reinici\w*)\b/;

const classShown = (name: NewClass, lang: AdviceLang) =>
  ANNOUNCED_1_0.classes.find((entry) => entry.en === name)![lang === "en" ? "en" : "es"];
const ascendancyShown = (name: NewAscendancy, lang: AdviceLang) =>
  [...FULL_RELEASE_PAGE.ascendancies.duelist, ...FULL_RELEASE_PAGE.ascendancies.shadow].find((entry) => entry.en === name)![
    lang === "en" ? "en" : "es"
  ];
const ascendanciesOfNew = (name: NewClass) =>
  (Object.keys(CLASS_OF) as NewAscendancy[]).filter((ascendancy) => CLASS_OF[ascendancy] === name);

/** Lo que la wiki de poe2db dice de cada una, con su aviso. */
function wikiSays(name: NewAscendancy, lang: AdviceLang): { line: string; source: string } {
  const en = lang === "en";
  if (name === "Knight") {
    const { standards, squire, chariot, source } = POE2DB_WIKI.knight;
    return {
      source,
      line: en
        ? `poe2db's community wiki (not confirmed by GGG) lists: a squire you can equip and who uses melee skills (“${squire}”), war banners (you pick one: ${standards.slice(0, -1).join(", ")} or ${standards[standards.length - 1]}) and a chariot charge (“${chariot}”).`
        : `La wiki de poe2db (sin confirmar por GGG) le pone: un escudero al que equipas y que usa habilidades cuerpo a cuerpo («${squire}»), estandartes de guerra (eliges uno: ${standards.slice(0, -1).join(", ")} o ${standards[standards.length - 1]}) y una carga en carro («${chariot}»).`,
    };
  }
  if (name === "Master-at-Arms") {
    return {
      source: POE2DB_WIKI.masterAtArms.source,
      line: en
        ? "poe2db's community wiki notes just two things, and warns they are not official and could be fake: a third weapon set, and an extra effect from weapon quality."
        : "La wiki de poe2db solo apunta dos cosas, y avisa de que no son oficiales y pueden ser falsas: un tercer juego de armas y un efecto extra por la calidad del arma.",
    };
  }
  const entry = name === "Assassin" ? POE2DB_WIKI.assassin : POE2DB_WIKI.infiltrator;
  const names = listed(
    entry.names.map((skill) => quoted(skill, lang)),
    lang,
  );
  const warned = "warning" in entry;
  return {
    source: entry.source,
    line: en
      ? `poe2db's community wiki gives just two names${warned ? ", and warns they are not official and could be fake" : ""}: ${names}.`
      : `La wiki de poe2db solo da dos nombres${warned ? ", y avisa de que no son oficiales y pueden ser falsos" : ""}: ${names}.`,
  };
}

function howToAscend(lang: AdviceLang): string {
  const trial = GUIDE_REWARDS.ascendancy;
  return lang === "en"
    ? `• You get it like any other: in the ${trial.trialEn} (act 2). The ${trial.chaosEn} (act 3) gives ascendancy points 3 and 4.`
    : `• Se consigue como las demás: en la ${trial.trialEs} (acto 2). La ${trial.chaosEs} (acto 3) da los puntos de ascendencia 3 y 4.`;
}

function answerNewAscendancies(q: string, ctx: OneZeroPreviewContext): string | null {
  const named = (Object.keys(ASCENDANCY_RE) as NewAscendancy[]).filter((name) => ASCENDANCY_RE[name].test(q));
  const asksAscendancy = isAscendancyQuestion(q.trim());
  const ownClass = exportClassName(ctx.profile?.characterClass ?? null);
  const askedClass = (Object.keys(CLASS_RE) as NewClass[]).find((name) => CLASS_RE[name].test(q)) ?? null;
  const ofClass: NewClass | null =
    askedClass ?? (named[0] ? CLASS_OF[named[0]] : ownClass === "Duelist" || ownClass === "Shadow" ? ownClass : null);
  if (ofClass === null) return null;
  const byName = named.length > 0 && (asksAscendancy || ASKS_ABOUT.test(q)) && !ABOUT_A_FIGHT.test(q);
  const byClass = asksAscendancy && !ASKS_CHANGE.test(q);
  if (!byName && !byClass) return null;

  const { lang } = ctx;
  const en = lang === "en";
  const pair = ascendanciesOfNew(ofClass);
  const said = en ? "In Grinding Gear Games' words:" : "Con palabras de Grinding Gear Games:";

  // Una sola: «¿qué hace el Caballero?».
  if (named.length === 1) {
    const name = named[0]!;
    const other = pair.find((entry) => entry !== name)!;
    const wiki = wikiSays(name, lang);
    return answer(
      [
        en
          ? `${ascendancyShown(name, lang)} is one of the ${classShown(ofClass, lang)}'s two new ascendancies (the other is ${ascendancyShown(other, lang)}). ${said}`
          : `${ascendancyShown(name, lang)} es una de las dos ascendencias nuevas de ${classShown(ofClass, lang)} (la otra es ${ascendancyShown(other, lang)}). ${said}`,
        quoted(FULL_RELEASE_TEXTS.ascendancies[name][lang === "en" ? "en" : "es"], lang),
        `• ${wiki.line}`,
        en ? "• Its nodes, with names and numbers, I don't have yet." : "• Sus nodos, con nombre y cifras, aún no los tengo.",
      ],
      [
        howToAscend(lang),
        sourceLine([`${en ? "the quote, from" : "la cita, de"} ${officialSource(lang)}`, wikiSource(wiki.source, lang)], lang),
      ],
      lang,
    );
  }

  // Las dos de la clase: «¿qué ascendencias tiene el Duelista?», «¿Asesino o Infiltrado?».
  const wikis = pair.map((name) => ({ name, ...wikiSays(name, lang) }));
  return answer(
    [
      en
        ? `The ${classShown(ofClass, lang)} chooses between ${listed(
            pair.map((name) => ascendancyShown(name, lang)),
            lang,
          )}. ${said}`
        : `${classShown(ofClass, lang)} elige entre ${listed(
            pair.map((name) => ascendancyShown(name, lang)),
            lang,
          )}. ${said}`,
      ...pair.map(
        (name) => `• ${ascendancyShown(name, lang)}: ${quoted(FULL_RELEASE_TEXTS.ascendancies[name][lang === "en" ? "en" : "es"], lang)}`,
      ),
      en
        ? "• Which one is best I can't decide: I don't have their nodes to compare them yet."
        : "• Cuál es la mejor no lo decido yo: aún no tengo sus nodos para compararlas.",
    ],
    [
      ...wikis.map((wiki) => `• ${ascendancyShown(wiki.name, lang)}: ${wiki.line.charAt(0).toLowerCase()}${wiki.line.slice(1)}`),
      howToAscend(lang),
      sourceLine(
        [`${en ? "the quotes, from" : "las citas, de"} ${officialSource(lang)}`, ...wikis.map((wiki) => wikiSource(wiki.source, lang))],
        lang,
      ),
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// Clases que cambian
// ---------------------------------------------------------------------------

type Reworked = keyof typeof FULL_RELEASE_TEXTS.reworks;
const REWORKED: ReadonlyArray<{ id: Reworked; re: RegExp; es: string; theEs: string; en: string; shortEs: string; shortEn: string }> = [
  {
    id: "Mercenary",
    re: /\bmercenari[oa]s?\b|\bmercenar(?:y|ies)\b/,
    es: "Mercenario",
    theEs: "El Mercenario",
    en: "Mercenary",
    shortEs: "recargas la munición en segundo plano mientras usas otra.",
    shortEn: "you reload ammunition in the background while using another type.",
  },
  {
    id: "Infernalist",
    re: /\binfernalistas?\b|\binfernalists?\b/,
    es: "Infernalista",
    theEs: "La Infernalista",
    en: "Infernalist",
    shortEs: "un esbirro demoníaco que lanza los hechizos que le des, hasta tres sabuesos y tratos con los Señores de los demonios.",
    shortEn: "a demonic minion that casts the spells you give it, up to three hounds and deals with the Demon Lords.",
  },
  {
    id: "Blood Mage",
    re: /\bmag[ao]s? de sangre\b|\bblood mages?\b/,
    es: "Maga de sangre",
    theEs: "La Maga de sangre",
    en: "Blood Mage",
    shortEs: "la sangre corrupta se rehace (los afectados reciben el doble de daño) y hay habilidades y maldiciones nuevas.",
    shortEn: "Corrupted Blood is reworked (affected enemies take double damage) and there are new skills and curses.",
  },
  {
    id: "Acolyte of Chayula",
    re: /\bacolit[oa]s? de chayula\b|\bacolytes? of chayula\b|\bchayula\b/,
    es: "Acólito de Chayula",
    theEs: "El Acólito de Chayula",
    en: "Acolyte of Chayula",
    shortEs: "un compañero que usa habilidades de bastón, y pasar tu alma a tu clon.",
    shortEn: "a companion that uses quarterstaff skills, and moving your soul into your clone.",
  },
];
/** Pregunta por lo que cambia, no por cómo jugarla ni por «mi» personaje. */
const ASKS_REWORK =
  /\bcambi(?:a|an|o|os|ado|ara|aran)\b|\brework\w*|\bredisen\w*|\brehech\w*|\brehac\w*|\bmejoras\b|\bbuff\w*|\bnerf\w*|\b1 0\b|\bparche\b|\blanzamiento\b|\bchang(?:e|es|ed|ing)\b|\bimprove\w*|\bpatch\b|\blaunch\b|\bwhat s new\b/;
const ABOUT_MINE = /\b(?:mi|mis|my)\b|\bpara (?:tener|hacer|subir|mas|que)\b/;
const ALL_REWORKS =
  /\b(?:clases?|ascendencias?) (?:que )?(?:cambian|cambiadas|rehechas|mejoradas|existentes|antiguas|viejas)\b|\b(?:cambios|mejoras) (?:de|en|a) (?:las )?(?:clases|ascendencias)\b|\bclass (?:changes|reworks|improvements)\b|\breworked (?:classes|ascendanc\w+)\b|\bexisting classes\b|\b(?:que|which|what) (?:clases|classes) (?:cambian|se rehacen|change|are reworked|got reworked)\b/;

function answerClassReworks(q: string, ctx: OneZeroPreviewContext): string | null {
  const { lang } = ctx;
  const en = lang === "en";
  const which = REWORKED.filter((entry) => entry.re.test(q));
  const one = which.length === 1 && ASKS_REWORK.test(q) && !ABOUT_MINE.test(q) ? which[0]! : null;
  if (one === null && !ALL_REWORKS.test(q)) return null;
  const said = en ? "In Grinding Gear Games' words:" : "Con palabras de Grinding Gear Games:";
  const source = sourceLine([officialSource(lang)], lang);
  if (one) {
    const gemPreview = loadGemPreview();
    const others = REWORKED.filter((entry) => entry !== one).map((entry) => (en ? entry.en : entry.es));
    // Nodo a nodo, de las notas del parche (8-12-2026). El Mercenario es una clase: se pregunta por su ascendencia.
    const nodes = ascendancyChangeDetail(one.id, lang);
    // Gemas nuevas de la Infernalista que el avance ya trae, si sigue ahí.
    const preview =
      one.id === "Infernalist"
        ? (gemPreview?.skills ?? []).filter((gem) => /Covenant of|Demon Magus|Infernal Hound|Pyromantic Pact/.test(gem.name))
        : [];
    return answer(
      [
        en ? `The ${one.en} changes in 1.0. ${said}` : `${one.theEs} cambia en la 1.0. ${said}`,
        quoted(FULL_RELEASE_TEXTS.reworks[one.id][en ? "en" : "es"], lang),
        en
          ? `• It is one of the four examples GGG gives; the others are ${listed(others, lang)}.`
          : `• Es uno de los cuatro ejemplos que da GGG; los otros son ${listed(others, lang)}.`,
        nodes.length > 0
          ? en
            ? "• Node by node, below: it is in the patch notes."
            : "• Nodo a nodo, abajo: lo traen las notas del parche."
          : en
            ? "• Its ascendancies change too. Ask me about yours: “What changes for the Tactician?”."
            : "• Sus ascendencias también cambian. Pregúntame por la tuya: «¿Qué cambia en el Estratega?».",
      ],
      [
        preview.length > 0
          ? en
            ? `• New gems of hers already in the preview: ${listed(
                preview.map((gem) => gem.name),
                lang,
              )}.`
            : `• Gemas nuevas suyas que ya salen en el avance, en inglés: ${listed(
                preview.map((gem) => gem.name),
                lang,
              )}.`
          : "",
        preview.length > 0 && gemPreview
          ? sourceLine(
              [
                officialSource(lang),
                `${en ? "the gems, from" : "las gemas, de"} ${previewSource(gemPreview.sourceUrl, gemPreview.fetchedAt, lang)}`,
              ],
              lang,
            )
          : source,
        ...nodes,
        nodes.length > 0 ? ascendancySourceLine(lang) : "",
      ],
      lang,
    );
  }
  return answer(
    [
      en ? "GGG gives four examples of classes that change in 1.0:" : "GGG da cuatro ejemplos de clases que cambian en la 1.0:",
      ...REWORKED.map((entry) => (en ? `• ${entry.en}: ${entry.shortEn}` : `• ${entry.es}: ${entry.shortEs}`)),
    ],
    [
      en ? "• Ask me about one: “What changes for the Mercenary?”." : "• Pregúntame por una: «¿Qué cambia en el Mercenario?».",
      en
        ? "• They are examples: GGG says more classes changed, without naming them."
        : "• Son ejemplos: GGG dice que cambian más, sin nombrarlas.",
      en
        ? "• The patch notes change 19 ascendancies, node by node. Ask me about yours: “What changes for the Pathfinder?”."
        : "• Las notas del parche traen cambios en 19 ascendencias, nodo a nodo. Pregúntame por la tuya: «¿Qué cambia en la Rastreadora?».",
      source,
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// Deshacer una gema de asistencia
// ---------------------------------------------------------------------------

const UNDO = "deshacer|deshago|destallar|revertir|revierto|retallar|des ?tallar|undo|revert\\w*|reshap\\w*|uncut again";
const GEM_WORD = "gemas?|gems?|asistencias?|supports?|apoyos?";
const RESHAPING = new RegExp(
  [
    "\\bgem reshaping\\b",
    `\\b(?:${UNDO})\\b.*\\b(?:${GEM_WORD})\\b`,
    `\\b(?:${GEM_WORD})\\b.*\\b(?:${UNDO})\\b`,
    `\\b(?:${GEM_WORD})\\b.*\\b(?:volver|vuelv[ae]|devolver|devuelv[ao]|pasar|back) (?:a |la |to )*(?:estar )?(?:sin tallar|uncut)\\b`,
    // «¿Puedo volver a tener la gema de asistencia sin tallar?»
    `\\b(?:volver|vuelv[ae]) a\\b.*\\b(?:${GEM_WORD})\\b.*\\b(?:sin tallar|uncut)\\b`,
    // «Tallé mal una gema de asistencia», «I cut the wrong support gem»: las tres cosas, en cualquier orden.
    `^(?=.*\\b(?:tall\\w+|cut)\\b)(?=.*\\b(?:${GEM_WORD})\\b)(?=.*\\b(?:equivoc\\w+|tall\\w+ (?:mal|sin querer|por error)|mal tallad[ao]s?|by mistake|wrong)\\b)`,
  ].join("|"),
);

export function answerGemReshaping(q: string, ctx: OneZeroPreviewContext): string | null {
  if (!RESHAPING.test(q)) return null;
  const { lang } = ctx;
  const en = lang === "en";
  const out = isOut(ctx);
  const { name, source } = POE2DB_WIKI.gemReshaping;
  const hooded = HOODED_ONE_QUEST[en ? "en" : "es"];
  return answer(
    en
      ? [
          out
            ? `Since 1.0, yes: ${hooded.npc} reshapes a cut gem back into an uncut one, for gold.`
            : `With 1.0, yes: ${hooded.npc} reshapes a cut gem back into an uncut one, for gold. In 0.5.5 you can't.`,
          "• It works for skill gems and for support gems.",
          "• You get an uncut gem of the same type and level.",
          "• A gem that can't be cut from an uncut gem can't be reshaped.",
          `• You meet ${hooded.npc} in act ${HOODED_ONE_QUEST.act}, quest “${hooded.quest}”.`,
        ]
      : [
          out
            ? `Desde la 1.0, sí: ${hooded.npc} convierte una gema ya tallada en una gema sin tallar, a cambio de oro.`
            : `Con la 1.0, sí: ${hooded.npc} convierte una gema ya tallada en una gema sin tallar, a cambio de oro. En la 0.5.5 no se puede.`,
          "• Vale para gemas de habilidad y para gemas de asistencia.",
          "• Te devuelve una gema sin tallar del mismo tipo y nivel.",
          "• Una gema que no se talla a partir de una gema sin tallar no se puede deshacer.",
          `• ${hooded.npc.replace(/^el /, "Al ")} lo conoces en el acto ${HOODED_ONE_QUEST.act}, misión «${hooded.quest}».`,
        ],
    [
      en
        ? `• What GGG's patch notes say, word for word: ${quoted(PATCH_NOTES_1_0.quotes.reshape, lang)}`
        : `• Lo que dicen las notas del parche de GGG, tal cual: ${quoted(PATCH_NOTES_1_0.quotes.reshape, lang)}`,
      en ? "• How much gold it costs, they don't say." : "• Cuánto oro cuesta, no lo dicen.",
      en
        ? `• poe2db's community wiki calls it “${name}” (${bare(source)}); the patch notes give it no name.`
        : `• La wiki de poe2db lo llama «${name}» (${bare(source)}); las notas del parche no le ponen nombre.`,
      sourceLine([patchNotesSource(lang)], lang),
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// Las seis monedas nuevas
// ---------------------------------------------------------------------------

const ALL_CURRENCIES = [...NEW_CURRENCIES.forgemark.items, ...NEW_CURRENCIES.bloodmark.items];
const CURRENCY_NAMES = /\bscarlet hide\b|\bcrimson iron\b|\bvermilion gold\b|\bbloodvials?\b|\bkomaki\b|\beldra\b|\brithva\b/;
const MARKS = /\bforgemarks?\b|\bbloodmarks?\b|\bmarcas? de (?:la )?forja\b|\bmarcas? de sangre\b/;
const NEW_CURRENCY =
  /\b(?:monedas?|orbes?|materiales?) nuev[oa]s?\b|\bnuev[oa]s? (?:monedas?|orbes?|materiales?)\b|\bnew (?:currenc\w+|orbs?|crafting materials?)\b|\bmaterial(?:es)? de (?:los )?castillos?\b/;

function answerNewCurrencies(q: string, ctx: OneZeroPreviewContext): string | null {
  if (!CURRENCY_NAMES.test(q) && !MARKS.test(q) && !NEW_CURRENCY.test(q)) return null;
  const { lang } = ctx;
  const en = lang === "en";
  const { forgemark, bloodmark, source, fetchedAt } = NEW_CURRENCIES;
  const one =
    ALL_CURRENCIES.find((item) => new RegExp(`\\b${normalizeQuestion(item.name.replace(/^Bloodvial of /, ""))}\\b`).test(q)) ?? null;
  const family = one ? (forgemark.items.some((item) => item === one) ? forgemark : bloodmark) : null;
  const names = (items: ReadonlyArray<{ name: string }>) =>
    listed(
      items.map((item) => quoted(item.name, lang)),
      lang,
    );
  const forgeLine = en
    ? `• ${names(forgemark.items)}: each puts a “${forgemark.mark}” in place of a modifier you choose, on a rare item. Maximum item level: 64.`
    : `• ${names(forgemark.items)}: ponen una «${forgemark.mark}» en lugar de un modificador que tú eliges, en un objeto raro. Nivel de objeto máximo: 64.`;
  const bloodLine = en
    ? `• ${names(bloodmark.items)}: each puts a “${bloodmark.mark}” in place of a suffix you choose, on a rare item. Minimum modifier level: 65.`
    : `• ${names(bloodmark.items)}: ponen una «${bloodmark.mark}» en lugar de un sufijo que tú eliges, en un objeto raro. Nivel mínimo del modificador: 65.`;
  const unknown = en
    ? `• What a ${forgemark.mark} or a ${bloodmark.mark} gives, the page doesn't say.`
    : `• Qué da una ${forgemark.mark} o una ${bloodmark.mark}, la página no lo dice.`;
  const pieces = en
    ? `• Which piece each one goes on: ${ALL_CURRENCIES.map((item) => `${item.name}, ${item.en}`).join("; ")}.`
    : `• En qué pieza va cada una: ${ALL_CURRENCIES.map((item) => `${item.name}, ${item.es}`).join("; ")}.`;
  const castles = en
    ? "• GGG says castles hold a new material that swaps modifiers you don't want for random ones that stay locked on the item. It fits these currencies, but nothing I have read ties them together."
    : "• GGG dice que en los castillos sale un material nuevo que cambia modificadores que no quieres por otros al azar, que quedan fijos. Encaja con estas monedas, pero nada de lo que he leído lo une.";
  const spanish = en ? "" : "• Los nombres van en inglés: en español aún no los tengo.";
  const sources = sourceLine(
    [previewSource(source, fetchedAt, lang), `${en ? "the castles, from" : "lo de los castillos, de"} ${officialSource(lang)}`],
    lang,
  );
  if (one && family) {
    const marks = family === forgemark ? "modifier" : "suffix modifier";
    return answer(
      [
        en
          ? `“${one.name}” is a new 1.0 currency: it puts a “${family.mark}” in place of a ${marks} you choose, on a rare ${one.en}.`
          : `«${one.name}» es una moneda nueva de la 1.0: pone una «${family.mark}» en lugar de un ${family === forgemark ? "modificador" : "sufijo"} que tú eliges, en un objeto raro: ${one.es}.`,
        family === forgemark
          ? en
            ? "• The item can be level 64 at most."
            : "• El objeto puede ser de nivel 64 como mucho."
          : en
            ? "• Minimum modifier level: 65."
            : "• Nivel mínimo del modificador: 65.",
        unknown,
        en ? "• It stacks up to 20." : "• Se apila hasta 20.",
      ],
      [
        en
          ? `• Word for word: ${quoted(`${family.quote} ${one.on}`, lang)}`
          : `• Tal cual, en inglés: ${quoted(`${family.quote} ${one.on}`, lang)}`,
        en ? "• There are six new currencies in all:" : "• Son seis monedas nuevas en total:",
        forgeLine,
        bloodLine,
        castles,
        sources,
      ],
      lang,
    );
  }
  return answer(
    [
      en ? "1.0 shows six new currencies so far, in two families:" : "De la 1.0 se han enseñado seis monedas nuevas, en dos familias:",
      forgeLine,
      bloodLine,
      unknown,
    ],
    [pieces, castles, spanish, sources],
    lang,
  );
}

// ---------------------------------------------------------------------------
// Los únicos nuevos
// ---------------------------------------------------------------------------

const ITEM_CLASS_ES: Record<string, string> = {
  Helmet: "casco",
  "Body Armour": "armadura",
  Boots: "botas",
  Gloves: "guantes",
  Belt: "cinturón",
  "One Hand Sword": "espada a una mano",
  "Two Hand Sword": "espada a dos manos",
  Quarterstaff: "bastón",
  Staff: "báculo",
  Wand: "varita",
  Sceptre: "cetro",
  Spear: "lanza",
  Bow: "arco",
  Dagger: "daga",
  Amulet: "amuleto",
  Buckler: "broquel",
};
/** Desde la 1.0 poe2db da la clase en plural («Helmets», «Quarterstaves»): se enseña en singular. */
const PLURAL_CLASS: Record<string, string> = { Quarterstaves: "Quarterstaff", Staves: "Staff", Gloves: "Gloves", Boots: "Boots" };
const singularClass = (itemClass: string) => PLURAL_CLASS[itemClass] ?? itemClass.replace(/s$/, "");
const itemClassShown = (unique: PreviewUnique, lang: AdviceLang) => {
  const one = singularClass(unique.itemClass);
  return lang === "en" ? one.toLowerCase() : (ITEM_CLASS_ES[one] ?? ITEM_CLASS_ES[unique.itemClass] ?? one);
};
const requiresShown = (requires: string, lang: AdviceLang) =>
  lang === "en"
    ? requires
    : requires
        .replace(/\bLevel (\d+)/, "nivel $1")
        .replace(/(\d+) Str\b/, "$1 de fuerza")
        .replace(/(\d+) Dex\b/, "$1 de destreza")
        .replace(/(\d+) Int\b/, "$1 de inteligencia");
const NEW_UNIQUES =
  /\bunicos? nuev[oa]s?\b|\bnuev[oa]s? (?:objetos? )?unicos?\b|\bobjetos? unicos? nuev[oa]s?\b|\bnew uniques?\b|\bnew unique items?\b|\bunicos? de la 1 0\b|\b1 0 uniques?\b|\bunicos? (?:rehechos|redisenados|cambiados|que cambian)\b|\b(?:reworked|changed) uniques?\b/;

function answerNewUniques(q: string, ctx: OneZeroPreviewContext): string | null {
  const data = loadUniquePreview();
  if (data === null) return null;
  const { lang } = ctx;
  const en = lang === "en";
  const one = data.uniques.find((unique) => new RegExp(`\\b${normalizeQuestion(unique.name)}\\b`).test(q)) ?? null;
  const source = previewSource(data.sourceUrl, data.fetchedAt, lang);
  if (one) {
    const kind = itemClassShown(one, lang);
    const needs = one.requires ? (en ? ` Requires: ${one.requires}.` : ` Pide: ${requiresShown(one.requires, lang)}.`) : "";
    const formerly = RENAMED_IN_NOTES[one.name] ?? null;
    return answer(
      [
        formerly
          ? en
            ? `${one.name} is the unique “${formerly}”, reworked and renamed in 1.0; it can be obtained again: ${kind}, “${one.base}” base.${needs} What it gives:`
            : `${one.name} es el único «${formerly}», rehecho y con nombre nuevo en la 1.0; vuelve a poder conseguirse: ${kind}, base «${one.base}».${needs} Lo que da, aún en inglés:`
          : en
            ? `${one.name} is a new 1.0 unique: ${kind}, “${one.base}” base.${needs} What it gives:`
            : `${one.name} es un único nuevo de la 1.0: ${kind}, base «${one.base}».${needs} Lo que da, aún en inglés:`,
        ...one.grants.map((skill) => (en ? `• Grants the skill “${skill}”.` : `• Da la habilidad «${skill}».`)),
        ...one.mods.map((mod) => `• ${mod}`),
      ],
      [
        one.implicits.length > 0 ? `• ${en ? "From the base" : "De la base"}: ${one.implicits.map(withOfficialBeltCharms).join("; ")}.` : "",
        one.properties.length > 0 ? `• ${en ? "The one listed has" : "El de la lista tiene"}: ${one.properties.join("; ")}.` : "",
        en
          ? "• The numbers in brackets are the range: yours rolls somewhere in it."
          : "• Las cifras entre paréntesis son el margen: el tuyo sale con una de ellas.",
        sourceLine([source], lang),
      ],
      lang,
    );
  }
  if (!NEW_UNIQUES.test(q)) return null;
  const isSword = (unique: PreviewUnique) => /Sword/.test(unique.itemClass);
  const isArmour = (unique: PreviewUnique) => /Helmet|Body Armour|Boots|Gloves|Belt|Amulet|Ring|Buckler|Shield|Focus/.test(unique.itemClass);
  const withKind = (uniques: PreviewUnique[]) => uniques.map((unique) => `${unique.name} (${itemClassShown(unique, lang)})`).join(", ");
  const swords = data.uniques.filter(isSword);
  const armour = data.uniques.filter(isArmour);
  const weapons = data.uniques.filter((unique) => !isSword(unique) && !isArmour(unique));
  const example = armour[0] ?? data.uniques[0]!;
  return answer(
    [
      en
        ? `1.0 brings over 40 new unique items and reworks more than 70. poe2db lists ${data.uniques.length} so far:`
        : `La 1.0 trae más de 40 objetos únicos nuevos y rehace más de 70. poe2db lista ${data.uniques.length} por ahora:`,
      swords.length > 0 ? `• ${en ? "Swords" : "Espadas"}: ${swords.map((unique) => unique.name).join(", ")}.` : "",
      weapons.length > 0 ? `• ${en ? "Other weapons" : "Otras armas"}: ${withKind(weapons)}.` : "",
      armour.length > 0 ? `• ${en ? "Armour and jewellery" : "Armadura, escudos y joyas"}: ${withKind(armour)}.` : "",
      en ? `• Ask me about one: “What does ${example.name} do?”.` : `• Pregúntame por uno: «¿Qué hace ${example.name}?».`,
    ],
    [
      en
        ? `• Some of the reworked ones, as GGG's patch notes name them: ${CHANGED_UNIQUES.join(", ")}.`
        : `• Algunos de los rehechos, como los nombran las notas del parche de GGG: ${CHANGED_UNIQUES.join(", ")}.`,
      sourceLine([`${en ? "the counts, from" : "las cuentas, de"} ${officialSource(lang)}`, source], lang),
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// El lanzamiento: hora, descarga, personajes
// ---------------------------------------------------------------------------

const clock = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("es-ES", { timeZone, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

/** «La 1.0 sale el 11 de diciembre a las 20:00, hora peninsular española (19:00 UTC).» */
export function launchTimeLine(lang: AdviceLang, now?: Date): string {
  const out = (now ?? new Date()).toISOString() >= FULL_RELEASE_FAQ.launchAt;
  const utc = clock(FULL_RELEASE_FAQ.launchAt, "UTC");
  return lang === "en"
    ? `1.0 ${out ? "came" : "comes"} out on December 11 at ${utc} UTC (${clock(FULL_RELEASE_FAQ.launchAt, "America/Los_Angeles")} Pacific time).`
    : `La 1.0 ${out ? "salió" : "sale"} el 11 de diciembre a las ${clock(FULL_RELEASE_FAQ.launchAt, "Europe/Madrid")}, hora peninsular española (${utc} UTC).`;
}

type LaunchTopic = "time" | "download" | "characters" | "extras";
const LAUNCH_CONTEXT =
  /\b1 0\b|\bjuego\b|\bparche\b|\blanzamiento\b|\bservidor\w*|\bliga\b|\bgame\b|\bpatch\b|\bservers?\b|\bleague\b|\bpoe ?2?\b|\bpath of exile\b|\brealms?\b|\breinos?\b/;
const LAUNCH_VERB =
  /\bsale\b|\bsalen\b|\babren?\b|\blanzan?\b|\bempieza\b|\bestrena\w*|\blaunch\w*|\breleas\w*|\bcomes? out\b|\bgo(?:es)? live\b|\bopens?\b|\bstarts?\b/;
const LAUNCH: Record<LaunchTopic, RegExp> = {
  time: /\ba que hora\b|\bwhat time\b|\bcuando\b|\bwhen\b/,
  download:
    /\bpredescarg\w*|\bpre ?download\w*|\bpreload\w*|\bdescargar (?:antes|ya)\b|\bcuanto (?:ocupa|pesa)\b|\bcuantos? (?:gb|gigas)\b|\bhow (?:big|large)\b|\b(?:tamano|peso) del juego\b|\bsize of the game\b|\bgame size\b|\bdownload size\b/,
  characters:
    /\bwipe\w*|\b(?:borran?|borraran?|pierdo|pierden|perder|conserv\w+|mantien\w+|mantengo|pasa(?:ra)? con|ocurre con|happens? (?:to|with)|keep|lose)\b.*\b(?:personajes?|pjs?|characters?|chars?)\b|\b(?:personajes?|pjs?|characters?)\b.*\b(?:acceso anticipado|early access|se borran|se pierden|wiped?)\b/,
  extras: /\bsteam deck\b|\blogros\b|\bachievements?\b/,
};

function answerLaunch(q: string, ctx: OneZeroPreviewContext): string | null {
  const topic: LaunchTopic | null = LAUNCH.characters.test(q)
    ? "characters"
    : LAUNCH.download.test(q)
      ? "download"
      : LAUNCH.extras.test(q)
        ? "extras"
        : LAUNCH.time.test(q) && LAUNCH_VERB.test(q) && LAUNCH_CONTEXT.test(q)
          ? "time"
          : null;
  if (topic === null) return null;
  const { lang } = ctx;
  const en = lang === "en";
  const out = isOut(ctx);
  const down = clock(FULL_RELEASE_FAQ.realmsDownAt, en ? "UTC" : "Europe/Madrid");
  const lines = en
    ? {
        time: launchTimeLine(lang, ctx.now),
        down: out ? "" : `The servers close 12 hours earlier, at ${down} UTC: that gap is for downloading the patch.`,
        size: "The whole game takes around 150 GB.",
        fresh:
          "New to the game: the standalone PC client can be downloaded once the servers close; on Steam and consoles, when the game launches.",
        free: "It becomes free to play.",
        characters: "Your Early Access characters are not deleted: they move to the permanent Early Access leagues.",
        interlude: "If you were in an Interlude, you end up in Kingsmarch at the end of act 4.",
        endgame: "If you were already in the endgame, you keep the Atlas and can run acts 5 and 6 from the start if you wish.",
        recommend: "GGG recommends a new character for 1.0: the balance changes will likely affect your old builds.",
        achievements: "It will have 25 achievements, on Steam too.",
        deck: "It runs on Steam Deck: GGG says it is “fully supported”.",
      }
    : {
        time: launchTimeLine(lang, ctx.now),
        down: out ? "" : `Los servidores se cierran 12 horas antes, a las ${down}: ese rato es para bajar el parche.`,
        size: "El juego entero ocupa unos 150 GB.",
        fresh:
          "Si eres nuevo: el cliente propio de PC se puede bajar desde que cierran los servidores; en Steam y consolas, cuando sale el juego.",
        free: "Pasa a ser gratis.",
        characters: "Tus personajes del acceso anticipado no se borran: pasan a las ligas permanentes de acceso anticipado.",
        interlude: "Si estabas en un interludio, apareces en Kingsmarch al final del acto 4.",
        endgame: "Si ya estabas en el final del juego, conservas el atlas y puedes hacer los actos 5 y 6 desde el principio si quieres.",
        recommend: "GGG recomienda un personaje nuevo para la 1.0: los cambios de equilibrio pueden afectar a tus builds de antes.",
        achievements: "Tendrá 25 logros, también en Steam.",
        deck: "Funciona en Steam Deck: GGG dice que está «fully supported».",
      };
  type Line = keyof typeof lines;
  const ORDER: Record<LaunchTopic, Line[]> = {
    time: ["time", "down", "size", "free"],
    download: ["size", "down", "fresh", "time"],
    characters: ["characters", "interlude", "endgame", "recommend"],
    extras: /\bsteam deck\b/.test(q) ? ["deck", "size", "achievements", "time"] : ["achievements", "deck", "time", "free"],
  };
  const main = ORDER[topic].map((key) => lines[key]).filter(Boolean);
  const rest = (Object.keys(lines) as Line[]).filter((key) => !ORDER[topic].includes(key) && lines[key]);
  const faqAt = shownDate(FULL_RELEASE_FAQ.postedAt, lang);
  return answer(
    [main[0]!, ...main.slice(1).map((line) => `• ${line}`)],
    [
      ...rest.map((key) => `• ${lines[key]}`),
      en
        ? `Source: Grinding Gear Games' 1.0 FAQ (${faqAt}, ${bare(FULL_RELEASE_FAQ.source)}). No AI.`
        : `Fuente: las preguntas frecuentes de la 1.0 de Grinding Gear Games (${faqAt}, ${bare(FULL_RELEASE_FAQ.source)}; solo están en inglés). Sin IA.`,
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// Todo lo de arriba, por orden
// ---------------------------------------------------------------------------

/** Lo nuevo de la 1.0 con nombre propio. Va antes que el resumen de novedades. */
export function answerOneZeroPreview(q: string, ctx: OneZeroPreviewContext): string | null {
  return (
    answerNewUniques(q, ctx) ??
    answerNewCurrencies(q, ctx) ??
    answerGemReshaping(q, ctx) ??
    answerNewAscendancies(q, ctx) ??
    answerClassReworks(q, ctx) ??
    answerLaunch(q, ctx)
  );
}

// ---------------------------------------------------------------------------
// Sigilo, trampas, posturas y los actos 5 y 6: al final de las reglas
// ---------------------------------------------------------------------------

const STEALTH = /\bsigilo\b|\bstealth\b/;
const STANCES = /\bposturas?\b|\bstances?\b/;
const TRAPS = /\btrampas?\b|\btraps?\b/;
const HOW_OR_WHAT =
  /\bcomo (?:funcionan?|van?|se usan?|uso|se juegan?)\b|\bque (?:es|son)\b|\bpara que sirven?\b|\bhow do(?:es)?\b|\bwhat (?:is|are)\b|\bexplica\w*|\bexplain\b/;
const LISTS_SKILLS = /\bhabilidad(?:es)?\b|\bskills?\b|\bgemas?\b|\bgems?\b|\basistencias?\b|\bsupports?\b/;
const ACTS_5_6 = /\bactos? (?:5|6|cinco|seis)\b|\bacts? (?:5|6|five|six)\b|\bactos? nuevos\b|\bnew acts\b|\boriath\b/;

/**
 * Una gema de la 1.0 tal como la trae el juego (desde el 12-12-2026): nombre
 * en español con el inglés entre paréntesis, y su texto en el idioma pedido.
 * Sin las gemas de la 1.0 en la web, nada: se sigue con el avance de poe2db.
 */
interface GameGemShown {
  name: string;
  /** Ya entre comillas: «Ocultación» («Shroud») o “Shroud”. */
  label: string;
  description: string;
  grade: number | null;
}
let gameGems: { es: ReturnType<typeof loadGemData>; en: ReturnType<typeof loadEnglishGemLocale> } | null = null;
function gameGemsOneZero() {
  gameGems ??= { es: loadGemData(), en: loadEnglishGemLocale() };
  return /^1[.]/.test(gameGems.es.patch ?? "") ? gameGems : null;
}
function shownGameSkills(lang: AdviceLang, keep: (english: { name: string; description: string }, spanish: { tags: string[]; grade: number | null }) => boolean): GameGemShown[] {
  const gems = gameGemsOneZero();
  if (!gems) return [];
  return gems.es.skills.flatMap((gem) => {
    const english = gems.en.entries.get(gem.slug);
    if (!english || !keep(english, gem)) return [];
    const name = lang === "en" ? english.name : gem.name;
    const label = lang === "en" ? `“${english.name}”` : gem.name === english.name ? `«${gem.name}»` : `«${gem.name}» («${english.name}»)`;
    return [{ name, label, description: lang === "en" ? english.description : gem.description, grade: gem.grade }];
  });
}
/** El nombre entre comillas, con el inglés si la gema es del juego. */
const gemLabel = (gem: { name: string; label?: string }, lang: AdviceLang) => gem.label ?? (lang === "en" ? `“${gem.name}”` : `«${gem.name}»`);
const gameGemSource = (lang: AdviceLang) => {
  const patch = gameGemsOneZero()?.es.patch ?? "";
  return lang === "en" ? `the gems, from the game files (${patch})` : `las gemas, de los archivos del juego (${patch})`;
};

function answerStealth(ctx: OneZeroPreviewContext, trapsFirst: boolean): string {
  const { lang } = ctx;
  const en = lang === "en";
  const key = en ? "en" : "es";
  const { stealth, traps } = FULL_RELEASE_TEXTS;
  // Con las gemas de la 1.0, del juego; si no, del avance de poe2db (en inglés).
  const fromGame = gameGemsOneZero() !== null;
  const preview = fromGame ? null : loadGemPreview();
  const shroud = fromGame
    ? (shownGameSkills(lang, (english) => english.name === "Shroud")[0] ?? null)
    : (preview?.skills.find((gem) => gem.name === "Shroud") ?? null);
  const trapSkills = fromGame
    ? shownGameSkills(lang, (_english, spanish) => spanish.tags.includes("Trampa")).map((gem) => gem.name)
    : (preview?.skills ?? []).filter((gem) => gem.cutGroups.includes("Trampa")).map((gem) => gem.name);
  const said = en ? "In Grinding Gear Games' words:" : "Con palabras de Grinding Gear Games:";
  const enter = shroud
    ? en
      ? `• You enter it with dagger skills such as ${gemLabel(shroud, lang)}, one of the Shadow's first.`
      : `• Se entra con habilidades de daga como ${gemLabel(shroud, lang)}, de las primeras del Sombra.`
    : "";
  const main = trapsFirst
    ? [
        en ? `Traps are the Shadow's second weapon. ${said}` : `Las trampas son la segunda arma del Sombra. ${said}`,
        quoted(traps.how[key], lang),
        `• ${quoted(traps.combos[key], lang)}`,
        en ? `• Stealth: ${quoted(stealth.what[key], lang)}` : `• El sigilo: ${quoted(stealth.what[key], lang)}`,
      ]
    : [
        en ? `Stealth is the Shadow's new mechanic. ${said}` : `El sigilo es la mecánica nueva del Sombra. ${said}`,
        quoted(stealth.what[key], lang),
        `• ${quoted(stealth.daggers[key], lang)}`,
        enter,
        en ? `• Traps: ${quoted(traps.how[key], lang)}` : `• Las trampas: ${quoted(traps.how[key], lang)}`,
      ];
  return answer(
    main,
    [
      trapsFirst ? enter : `• ${quoted(traps.combos[key], lang)}`,
      shroud
        ? fromGame
          ? en
            ? `• ${gemLabel(shroud, lang)}, in the game: ${quoted(shroud.description, lang)}`
            : `• ${gemLabel(shroud, lang)}, en el juego: ${quoted(shroud.description, lang)}`
          : en
            ? `• “${shroud.name}”, as shown: ${quoted(shroud.description, lang)}`
            : `• «${shroud.name}», como se ha enseñado (en inglés): ${quoted(shroud.description, lang)}`
        : "",
      trapSkills.length > 0
        ? fromGame
          ? en
            ? `• Trap skills: ${trapSkills.join(", ")}.`
            : `• Habilidades de trampa: ${trapSkills.join(", ")}.`
          : en
            ? `• Trap skills shown so far: ${trapSkills.join(", ")}.`
            : `• Habilidades de trampa enseñadas hasta ahora, en inglés: ${trapSkills.join(", ")}.`
        : "",
      sourceLine(
        [
          `${en ? "the quotes, from" : "las citas, de"} ${officialSource(lang)}`,
          ...(fromGame ? [gameGemSource(lang)] : preview ? [previewSource(preview.sourceUrl, preview.fetchedAt, lang)] : []),
        ],
        lang,
      ),
    ],
    lang,
  );
}

function answerStances(ctx: OneZeroPreviewContext): string {
  const { lang } = ctx;
  const en = lang === "en";
  const key = en ? "en" : "es";
  const { stances } = FULL_RELEASE_TEXTS;
  const fromGame = gameGemsOneZero() !== null;
  const preview = fromGame ? null : loadGemPreview();
  const holds = (gem: { description: string }) => /Ready Stance/.test(gem.description) && /hold|held/i.test(gem.description);
  const holders: Array<{ name: string; label?: string; description: string }> = fromGame
    ? shownGameSkills(lang, (english, spanish) => holds(english) && spanish.grade === 1)
    : (preview?.skills ?? []).filter((gem) => holds(gem) && gem.grade === 1);
  return answer(
    [
      en
        ? "Stances are the Duelist's new mechanic. In Grinding Gear Games' words:"
        : "Las posturas son la mecánica nueva del Duelista. Con palabras de Grinding Gear Games:",
      quoted(stances.ready[key], lang),
      `• ${quoted(stances.sand[key], lang)}`,
      `• ${quoted(stances.blood[key], lang)}`,
    ],
    [
      holders.length > 0
        ? en
          ? `• You enter Ready Stance by holding down a sword skill: ${listed(
              holders.map((gem) => gemLabel(gem, lang)),
              lang,
            )}, among the Duelist's first.`
          : `• En la Postura preparada se entra manteniendo pulsada una habilidad de espada: ${listed(
              holders.map((gem) => gemLabel(gem, lang)),
              lang,
            )}, de las primeras del Duelista${fromGame ? "" : " (aún en inglés)"}.`
        : "",
      ...holders.map((gem) =>
        en
          ? `• ${gemLabel(gem, lang)}, ${fromGame ? "in the game" : "as shown"}: ${quoted(gem.description, lang)}`
          : `• ${gemLabel(gem, lang)}, ${fromGame ? "en el juego" : "como se ha enseñado"}: ${quoted(gem.description, lang)}`,
      ),
      sourceLine(
        [
          `${en ? "the quotes, from" : "las citas, de"} ${officialSource(lang)}`,
          ...(fromGame ? [gameGemSource(lang)] : preview ? [previewSource(preview.sourceUrl, preview.fetchedAt, lang)] : []),
        ],
        lang,
      ),
    ],
    lang,
  );
}

function answerNewActs(q: string, ctx: OneZeroPreviewContext): string {
  const { lang } = ctx;
  const en = lang === "en";
  const out = isOut(ctx);
  // «¿Cómo mato al jefe del acto 5?», «¿hay guía del acto 6?»: lo primero, que guía de esos actos no hay.
  const wantsGuide = ABOUT_A_FIGHT.test(q) || /\bcomo\b|\bhow\b|\bguia\b|\bguide\b|\bpaso a paso\b|\bwalkthrough\b/.test(q);
  const { act5, act6 } = POE2DB_WIKI;
  const faqAt = shownDate(FULL_RELEASE_FAQ.postedAt, lang);
  const lead = en
    ? `Acts 5 and 6 ${out ? "came" : "come"} with 1.0 and finish the campaign: you return to Oriath.`
    : `Los actos 5 y 6 ${out ? "llegaron" : "llegan"} con la 1.0 y cierran la campaña: vuelves a Oriath.`;
  const facts = en
    ? [
        "• Between the two: 24 areas, 18 new bosses and over 20 new encounters with special rare monsters.",
        "• Areas GGG names: the slums, the estates, the Temple District and the Grand Arena.",
        "• The Interludes are gone: from act 4 you go on to act 5.",
      ]
    : [
        "• Entre los dos: 24 zonas, 18 jefes nuevos y más de 20 encuentros nuevos con monstruos raros especiales.",
        "• Zonas que nombra GGG: las barriadas, las haciendas, el Distrito del templo y la Gran arena.",
        "• Los interludios desaparecen: del acto 4 pasas al 5.",
      ];
  const gap = en ? "A step-by-step guide for acts 5 and 6 I don't have yet." : "Guía paso a paso de los actos 5 y 6 aún no tengo.";
  return answer(
    wantsGuide ? [`${gap} ${en ? "What is known:" : "Lo que se sabe:"}`, `• ${lead}`, ...facts] : [lead, ...facts, `• ${gap}`],
    [
      en
        ? `• Names poe2db's community wiki lists, not confirmed. Act 5 areas: ${act5.areas.join(", ")}. Act 5 bosses: ${act5.bosses.join("; ")}. Act 6 areas: ${act6.areas.join(", ")}.`
        : `• Nombres que lista la wiki de poe2db, en inglés y sin confirmar. Zonas del acto 5: ${act5.areas.join(", ")}. Jefes del acto 5: ${act5.bosses.join("; ")}. Zonas del acto 6: ${act6.areas.join(", ")}.`,
      en
        ? "• If you had finished the Early Access campaign: you keep the Atlas, and you can run acts 5 and 6 from the start if you wish."
        : "• Si ya habías acabado la campaña del acceso anticipado: conservas el atlas, y puedes hacer los actos 5 y 6 desde el principio si quieres.",
      sourceLine(
        [
          officialSource(lang),
          en
            ? `its 1.0 FAQ (${faqAt}, ${bare(FULL_RELEASE_FAQ.source)})`
            : `sus preguntas frecuentes de la 1.0 (${faqAt}, ${bare(FULL_RELEASE_FAQ.source)})`,
          wikiSource(act5.source, lang),
        ],
        lang,
      ),
    ],
    lang,
  );
}

/**
 * Sigilo, trampas, posturas y los actos 5 y 6. Va la última de las reglas del
 * primer día: una regla más concreta, o la definición del propio juego cuando
 * la traiga, gana.
 */
export function answerOneZeroMechanics(q: string, ctx: OneZeroPreviewContext): string | null {
  if (STEALTH.test(q)) return answerStealth(ctx, false);
  if (STANCES.test(q) && (HOW_OR_WHAT.test(q) || /\bduelist/.test(q) || /\b(?:preparada|arena|sangre|ready|sand|blood)\b/.test(q)))
    return answerStances(ctx);
  if (TRAPS.test(q) && HOW_OR_WHAT.test(q) && !LISTS_SKILLS.test(q)) return answerStealth(ctx, true);
  if (ACTS_5_6.test(q)) return answerNewActs(q, ctx);
  return null;
}
