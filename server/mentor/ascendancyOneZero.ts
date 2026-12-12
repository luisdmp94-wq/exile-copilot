/**
 * «¿Qué cambia en mi clase con la 1.0?» (8-12-2026).
 *
 * Antes contestaba el resumen entero de la 1.0, o «no lo sé» si se nombraba
 * una ascendencia («¿qué cambia en el liche?»). Las notas oficiales traen el
 * apartado «Ascendancy Changes»: 19 ascendencias, nodo a nodo.
 *
 * - Las frases de las notas están tal cual en
 *   `server/data/oneZeroAscendancyNotes.json` (las corta
 *   `.tmp/dia-1.0/ascendencias-notas.mjs` de la copia de las notas).
 * - El resumen en español está escrito a mano aquí, una línea por cambio. El
 *   nombre de cada nodo es el del juego en español (tabla `PassiveSkills`,
 *   versión 0.5.5.10). Los nodos y habilidades nuevos, con su nombre en español
 *   de los archivos del juego 1.0.0.2.4 (`PassiveSkills` y las gemas), desde el
 *   12-12-2026. Siguen en inglés lo que el juego no nombra en esas tablas
 *   («First Sting», «Keeper of the Flame», «Fist of Stone»…).
 * - Solo salta si la pregunta habla de un cambio y nombra una ascendencia,
 *   una clase o «mi clase». «¿Qué ascendencia elijo?» y «¿cómo cambio de
 *   ascendencia?» no son de aquí.
 * - Mercenario, Infernalista, Maga de sangre y Acólito de Chayula con nombre
 *   propio los sigue contestando `answerClassReworks` (con la descripción de
 *   GGG en español), que añade estas líneas en su detalle.
 *
 * Ni IA ni memoria.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { CharacterProfile } from "../../shared/domain.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { exportClassName } from "../../shared/passiveTree.js";
import { ASCENDANCY_FROM_SPANISH } from "../../shared/pobBuild.js";
import { normalizeGemText, type AdviceLang, type GemData } from "../../shared/supportGemAdvice.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import type { GemLocale } from "../advice/gemLocale.js";
import { CLASS_NAMES, ascendancyInSpanish } from "./basicsQuestions.js";
import { shownDate } from "./leagueOneZero.js";

export interface AscendancyChangesContext {
  lang: AdviceLang;
  profile?: CharacterProfile | null;
  /** Para decirle al Legionario gemita cuáles de SUS habilidades cambian. */
  gems?: { data: GemData; locale: GemLocale } | null;
}

interface AscendancyNotes {
  source: string;
  readAt: string;
  general: string[];
  sections: Record<string, string[]>;
}

let cachedNotes: AscendancyNotes | null = null;
export function loadAscendancyNotes(): AscendancyNotes {
  if (cachedNotes === null) {
    const raw = readFileSync(fileURLToPath(new URL("../data/oneZeroAscendancyNotes.json", import.meta.url)), "utf8");
    cachedNotes = JSON.parse(raw) as AscendancyNotes;
  }
  return cachedNotes;
}

/** De las notas, apartado «Passive Skill Tree Changes». */
const TREE_REFUND =
  "Due to the sheer amount of Passive Skill Tree additions, removals and alterations, existing characters have been granted a free Passive Tree refund.";

interface AscendancyEntry {
  /** Como la llama el árbol oficial y el personaje guardado. */
  name: string;
  /** Su clase, con el nombre del árbol oficial. */
  owner: string;
  /** Sobre la pregunta normalizada: minúsculas, sin tildes ni signos. */
  re: RegExp;
  /** En una línea, para la lista de una clase entera. */
  short: string;
  /** Un cambio por línea, lo más importante primero. Vacío: las notas no la nombran. */
  es: string[];
}

export const ASCENDANCY_CHANGES_1_0: readonly AscendancyEntry[] = [
  {
    name: "Warbringer",
    owner: "Warrior",
    re: /\badalid(?:es)? de guerra\b|\bwarbringers?\b/,
    short: "bloquea mejor y sus espíritus ancestrales ganan efectos.",
    es: [
      "«Amuleto de tortuga»: recibes el 15 % del daño de los golpes bloqueados (antes 20 %).",
      "«Muro de madera»: tu tótem más cercano se lleva el 30 % del daño de los golpes (antes 20 %).",
      "«Acudir a la llamada»: los cuatro espíritus ancestrales ganan un efecto más cada uno.",
      "Los nodos pequeños de probabilidad de bloqueo dan 8 % (antes 6 %).",
    ],
  },
  {
    name: "Smith of Kitava",
    owner: "Warrior",
    re: /\bherrer[oa]s? de kitava\b|\bsmiths? of kitava\b/,
    short: "sus armas manifestadas pegan un 50 % más.",
    es: [
      "«Arma viviente»: las armas que manifiestas hacen un 50 % más de daño.",
      "«Calor de la forja»: su hechizo de fuego al golpear da de 20 a 400 % de daño aumentado a las habilidades engarzadas (niveles 1 a 20).",
    ],
  },
  {
    name: "Titan",
    owner: "Warrior",
    re: /\btitan(?:es)?\b|\btitans?\b/,
    short: "más réplicas con los golpes de tierra.",
    es: ["«Rompesuelos»: 35 % de probabilidad de una réplica más («Aftershock») con tus golpes de tierra («Slam»). Antes, 25 %."],
  },
  {
    name: "Oracle",
    owner: "Druid",
    re: /\boraculos?\b|\boracles?\b/,
    short: "tótems más baratos y el veneno de «First Sting» cambia.",
    es: [
      "«Armonía interior»: además, las habilidades que usan tus tótems tienen un 50 % más de eficiencia de coste.",
      "«Resultado forzado»: los críticos inevitables pierden un 50 % de bonificación de daño crítico por cada crítico fallado (antes 30 %).",
      "«First Sting», de «El camino oculto»: 50 % de probabilidad de envenenar a quien no tiene veneno (antes 30 %), pero solo 30 % más de magnitud (antes 80 %).",
    ],
  },
  {
    name: "Tactician",
    owner: "Mercenary",
    re: /\bestrategas?\b|\btacticians?\b/,
    short: "sus habilidades guardan el doble de Gloria.",
    es: [
      "«Quien pague mejor»: tus habilidades guardan hasta el doble de su Gloria máxima.",
      "Ya no da estandartes sin límite: ahora eso lo tiene todo el mundo.",
    ],
  },
  {
    name: "Witchhunter",
    owner: "Mercenary",
    re: /\bcazador(?:a|es|as)? de brujas\b|\bwitch ?hunters?\b/,
    short: "su barrera elemental aguanta mucho menos.",
    es: [
      "«Rituales obsesivos»: la «Barrera mágica» aguanta daño elemental igual al 30 % de tu armadura y evasión, con un tope de 5.000 (antes 32.000).",
    ],
  },
  {
    name: "Gemling Legionnaire",
    owner: "Mercenary",
    re: /\blegionari[oa]s? gemitas?\b|\bgemling(?: legionnaires?)?\b/,
    short: "cambia el efecto extra de calidad de muchas habilidades.",
    es: ["«Taumaturgia avanzada»: cambia el efecto extra de calidad de muchas habilidades. La lista entera está en las notas."],
  },
  {
    name: "Deadeye",
    owner: "Ranger",
    re: /\btirador(?:a|as|es)?\b|\bdeadeyes?\b/,
    short: "nada que se note: solo se corrige un texto.",
    es: ["«Vientos confluyentes»: solo cambia el texto. Funciona igual que antes."],
  },
  {
    name: "Pathfinder",
    owner: "Ranger",
    re: /\brastreador(?:a|as|es)?\b|\bpathfinders?\b/,
    short: "se mueve mejor al atacar y sus brebajes pegan más.",
    es: [
      "«Asalto a la carrera»: 40 % menos de penalización de velocidad al usar habilidades en movimiento (antes 30 %).",
      "«Prácticas sostenibles»: el 60 % de tu evasión también reduce el daño elemental (antes 50 %).",
      "Los brebajes («Concoction») suben: más daño de ataque añadido y algo más de crítico. El explosivo, además, más daño de fuego y más radio.",
    ],
  },
  {
    name: "Spirit Walker",
    owner: "Huntress",
    re: /\bcaminantes? espiritual(?:es)?\b|\bspirit ?walkers?\b/,
    short: "bestias domables retocadas y «Profusión primitiva» cambia.",
    es: [
      "«Profusión primitiva»: da 20-25 % de velocidad de proyectil (antes 30-68 %) y, nuevo, 5-8 % del daño como frío extra.",
      "«El orden natural»: cinco bestias únicas domables cambian su daño, y hay dos nuevas: «The Vermin Lord» y «Siro, the Tortured Beast».",
      "«Guía de la Mórrigan» y «Equilibrio de Catha» se cambian el nombre entre sí: pasan a ser «Guía de Catha» y «Equilibrio de Mórrigan».",
    ],
  },
  {
    name: "Ritualist",
    owner: "Huntress",
    re: /\britualistas?\b|\britualists?\b/,
    short: "«Forúnculo sangriento» se rehace.",
    es: [
      "«Fuerza vital corrupta»: su habilidad «Forúnculo sangriento» se rehace. Hace daño físico según la sangre corrupta del enemigo y, cuando este muere, pasa sangre corrupta a los de alrededor.",
    ],
  },
  {
    name: "Blood Mage",
    owner: "Witch",
    re: /\bmag[ao]s? de sangre\b|\bblood mages?\b/,
    short: "dos nodos rehechos, uno nuevo y uno que desaparece.",
    es: [
      "«Púas sangrientas» se rehace: da «Desangrar», zarcillos de sangre en cono que hacen daño físico y ponen sangre corrupta.",
      "«Mareas sanguinas» se rehace: pide «Drenaje de vitalidad» y da «Depósito de sangre», que guarda sangre de la vida que robas y la suelta como daño a tu alrededor.",
      "Nodo nuevo, «Dominio de la sangre»: da «Dominar», una maldición en área. Los monstruos que mueren pasan a tu control un rato.",
      "«Estaca sangrienta» desaparece.",
    ],
  },
  {
    name: "Infernalist",
    owner: "Witch",
    re: /\binfernalistas?\b|\binfernalists?\b/,
    short: "muy cambiada: nodos nuevos, tres que desaparecen y más sabuesos.",
    es: [
      "«Pacto piromántico» se rehace: tus hechizos no canalizados cuestan más maná y hacen daño de fuego extra según tu maná. Además da 5 % del daño como fuego extra.",
      "«Cancerbero leal»: el sabueso ya no cuenta como compañero y gana una orden: carga contra un objetivo y explota con fuego.",
      "Nodos nuevos: «Manada leal» (2 sabuesos más), «Vasallo de K'Tash» (invoca un magus demonio, «Invocar magus demonio», que lanza los hechizos que le engarces) y «Cónclave infernal» (eliges uno de tres pactos).",
      "«Mirada de Beidat», «Mano de Beidat» y «Voluntad de Beidat» reservan el 33 % de la vida máxima cada una (antes 25 %).",
      "«Carne alterada»: el 15 % del daño físico lo recibes como fuego (antes, el 20 % como caos).",
      "Desaparecen «Portadora de la llama», «Inmolación sonriente» y «Cuerpo hirviente».",
    ],
  },
  {
    name: "Abyssal Lich",
    owner: "Witch",
    re: /\bliches? abisal(?:es)?\b|\babyssal lich(?:es)?\b/,
    short: "las almas umbrías dan otras bonificaciones.",
    es: ["«Pozo de la umbra»: las almas umbrías de ocho esqueletos dan una bonificación distinta. La lista, abajo, tal cual."],
  },
  {
    name: "Lich",
    owner: "Witch",
    re: /\bliches?\b|\blich(?:es)?\b/,
    short: "nada que se note: solo se aclara un texto.",
    es: ["«El precio del poder»: solo se aclara el texto. Funciona igual que antes."],
  },
  {
    name: "Disciple of Varashta",
    owner: "Sorceress",
    re: /\bdiscipul[oa]s? de varashta\b|\bdisciples? of varashta\b|\bvarashta\b/,
    short: "«Maldición de Kelari» ya no empeora con la duración.",
    es: [
      "«Maldición de Kelari»: los escarabajos ya no salen más despacio si llevas más duración de habilidad. Ahora salen más a menudo con velocidad de recuperación de enfriamiento.",
      "«Trampa de Ruzhan» y su habilidad pasan a llamarse «Gambito de Ruzhan».",
    ],
  },
  {
    name: "Acolyte of Chayula",
    owner: "Monk",
    re: /\bacolit[oa]s? de chayula\b|\bacolytes? of chayula\b|\bchayula\b/,
    short: "gana un compañero y tres nodos nuevos.",
    es: [
      "Nodo nuevo, «La orden de los protectores»: te da un compañero, un «Keeper of the Flame», que usa los ataques de bastón que le engarces.",
      "Nodo nuevo, «Enseñanzas compartidas»: da «Camino del Soñador». Ocupas el sitio de tu compañero y el cuerpo que dejas explota.",
      // Añadido por GGG a las notas el 8-12 («Updates for 8th December»).
      "Nodo nuevo, «Heraldo del Soñador»: da la reserva «Heraldo de Chayula». Tus golpes de ataque aplican «Decay», y el enemigo que muere con «Decay» estalla en daño de caos. Da también «Dreamer's Wrath», que provoca ese estallido en enemigos vivos.",
      "«Desmoronamiento» pide «Soñar despierto» y pasa a dar a elegir entre 4 opciones. Una es lo que daba antes.",
      "«Regalo de Chayula»: además, el 20 % del daño físico lo recibes como caos.",
      "«Tormento interno» desaparece.",
    ],
  },
  {
    name: "Martial Artist",
    owner: "Monk",
    re: /\bartistas? marcial(?:es)?\b|\bmartial artists?\b/,
    short: "los guantes «Fist of Stone» bajan.",
    es: [
      "«Camino del puño de roca»: los guantes «Fist of Stone» bajan. Crítico base, hasta +2 % (antes +3 %); área de los ataques, hasta 22 % (antes 32 %); inicio de la recarga de escudo de energía, hasta 33 % más rápido (antes 55 %).",
      "Los modificadores de esos guantes que iban «por nivel» pasan a ir cada 2 niveles.",
      "«Técnica de la palma hueca»: mientras usas «Forma hueca» no ganas cargas de poder.",
    ],
  },
  {
    name: "Invoker",
    owner: "Monk",
    re: /\binvocador(?:a|es|as)?\b|\binvokers?\b/,
    short: "más daño de frío y de rayo extra.",
    es: [
      "«Soy la ventisca...» y «Soy el trueno...»: 15 % del daño como frío y como rayo extra (antes 10 %).",
      "«...y me enfureceré»: «Avatar desatado» da 50 % más de daño elemental (antes 40 %), y todo tu daño cuenta para electrocutar, quemar, enfriar y congelar. Ya no da más probabilidad de estados elementales.",
      "«...y protégeme de todo mal»: 25 % menos de evasión (antes 35 %).",
      "«...y espárcelos en el viento»: «Expresión elemental» pasa a ser un ataque.",
    ],
  },
  // Las notas no las nombran.
  { name: "Shaman", owner: "Druid", re: /\bchaman(?:es)?\b|\bshamans?\b/, short: "", es: [] },
  { name: "Amazon", owner: "Huntress", re: /\bamazonas?\b|\bamazons?\b/, short: "", es: [] },
  { name: "Stormweaver", owner: "Sorceress", re: /\btejetormentas\b|\bstormweavers?\b/, short: "", es: [] },
  { name: "Chronomancer", owner: "Sorceress", re: /\bcronomantes?\b|\bchronomancers?\b/, short: "", es: [] },
];

/** Sus líneas no llevan ningún nombre en inglés: no hace falta avisar. */
const ALL_IN_SPANISH = new Set(["Warbringer", "Smith of Kitava", "Tactician", "Gemling Legionnaire", "Deadeye", "Lich", "Abyssal Lich"]);
const englishNamesNote = (entry: AscendancyEntry, lang: AdviceLang) =>
  lang === "en" || ALL_IN_SPANISH.has(entry.name) ? "" : "• Los nombres en inglés son de nodos y habilidades nuevos: aún no tengo su nombre en español.";

/** Las que `answerClassReworks` ya contesta con la descripción de GGG cuando se las nombra. */
const TOLD_BY_GGG = new Set(["Infernalist", "Blood Mage", "Acolyte of Chayula"]);

const CLASS_RE: ReadonlyArray<{ owner: string; re: RegExp }> = [
  { owner: "Warrior", re: /\bguerrer[oa]s?\b|\bwarriors?\b/ },
  { owner: "Ranger", re: /\bexplorador(?:a|as|es)?\b|\brangers?\b/ },
  { owner: "Huntress", re: /\bcazadoras?\b|\bhuntress(?:es)?\b/ },
  { owner: "Monk", re: /\bmonjes?\b|\bmonks?\b/ },
  { owner: "Sorceress", re: /\bhechiceras?\b|\bsorceress(?:es)?\b/ },
  { owner: "Witch", re: /\bbrujas?\b|\bwitch(?:es)?\b/ },
  { owner: "Druid", re: /\bdruidas?\b|\bdruids?\b/ },
];

// ---------------------------------------------------------------------------
// ¿La pregunta es de aquí?
// ---------------------------------------------------------------------------

const PATCH = /\b1 0\b|\bparche\b|\bpatch\b|\blanzamiento\b|\bfull release\b/;
const CHANGED =
  /\bcambian?\b|\bcambiado\b|\bcambiaron\b|\bcambios\b|\b(?:algun|que|un|el) cambio\b|\bchanges?\b|\bchanged\b|\brehech\w+|\breworked?\b|\bnerf\w*|\bbuff\w*|\bque (?:les? )?(?:ha )?pas(?:a|o|ado) con\b|\bwhat happened\b|\b(?:han|has|ha) tocado\b|\bmejorad\w+|\bempeorad\w+|\bafecta\w*|\baffects?\b/;
const NEWS = /\bnovedades\b|\bnuev[oa]s?\b|\bwhat s new\b|\bnew\b|\bque trae\b/;
/** Cambiar de pieza o de ascendencia, elegir, comparar: no es un cambio del juego. */
const NOT_A_PATCH_CHANGE =
  /\bcuando\b|\bwhen\b|\bse cambian?\b|\bcomo (?:se )?cambi\w+|\bhow (?:do|to|can)\b|\bpor (?:un|una|otro|otra)\b|\bfor an?\b|\bsi (?:pongo|uso|llevo|cambio|juego|me)\b|\bif i\b|\bentre\b|\bbetween\b|\bdiferenc\w+|\bdifferen\w+|\bvs\b|\bversus\b|\bmejor\b|\bbest\b|\bbetter\b|\belij\w+|\beleg\w+|\bchoose\b|\bpick\b/;
const MINE =
  /\bmi (?:clase|ascendencia|personaje|pj|build)\b|\ba mi\b|\bme (?:afecta\w*|cambia\w*|toca\w*)\b|\bmy (?:class|ascendancy|character|build)\b|\baffects? me\b|\bfor me\b/;
/** «¿Qué mejoras ha recibido la Cazadora para la 1.0?» (9-12-2026): solo junto a la 1.0, que «mejoras» a secas es otra cosa. */
const IMPROVED = /\bmejoras?\b|\bmejoran\b|\brecibid[oa]s?\b|\bimprovements?\b|\bimproved\b|\breceived\b/;
const asksChange = (q: string) =>
  !NOT_A_PATCH_CHANGE.test(q) && (CHANGED.test(q) || (PATCH.test(q) && (NEWS.test(q) || IMPROVED.test(q))));

// ---------------------------------------------------------------------------
// Piezas del texto
// ---------------------------------------------------------------------------

const bare = (url: string) => url.replace(/^https?:\/\/(?:www\.)?/, "");
const quoted = (text: string, lang: AdviceLang) => (lang === "en" ? `“${text}”` : `«${text}»`);
const shown = (name: string, lang: AdviceLang) => (lang === "en" ? (name === "Witchhunter" ? "Witch Hunter" : name) : ascendancyInSpanish(name));
const classShown = (owner: string, lang: AdviceLang) => {
  const found = CLASS_NAMES.find((entry) => entry.exportName === owner);
  return found ? (lang === "en" ? found.en : found.es) : owner;
};
const MAX_QUOTES = 12;

export function ascendancySourceLine(lang: AdviceLang): string {
  return sourceLine(lang);
}

function sourceLine(lang: AdviceLang): string {
  const notes = loadAscendancyNotes();
  return lang === "en"
    ? `Source: Grinding Gear Games' 1.0.0 patch notes, “Ascendancy Changes” (${bare(notes.source)}, read on ${shownDate(notes.readAt, lang)}). No AI.`
    : `Fuente: las notas del parche 1.0.0 de Grinding Gear Games, apartado «Ascendancy Changes» (${bare(notes.source)}, leídas el ${shownDate(notes.readAt, lang)}; solo están en inglés). Los nombres de nodo en español son los del juego. Sin IA.`;
}

function wordForWord(lines: readonly string[], lang: AdviceLang): string {
  if (lines.length === 0) return "";
  const kept = lines.slice(0, MAX_QUOTES);
  const more = lines.length - kept.length;
  const tail = more > 0 ? (lang === "en" ? ` (and ${more} more lines in the notes)` : ` (y ${more} líneas más en las notas)`) : "";
  return `• ${lang === "en" ? "Word for word" : "Tal cual, en inglés"}: ${kept.map((line) => quoted(line, lang)).join(" ")}${tail}`;
}

/** Lo que vale para todas: los nodos de varias opciones y la devolución del árbol. */
function commonLines(lang: AdviceLang): string[] {
  return lang === "en"
    ? [
        "• Ascendancy nodes with several choices now show as a list. If you had one, you must pick again.",
        "• For everyone: the passive tree was reworked and existing characters get a free refund.",
        "• This is the ascendancy only. Skill by skill, I don't have the changes yet.",
      ]
    : [
        "• Los nodos de ascendencia con varias opciones pasan a verse como una lista. Si ya tenías uno, hay que elegir otra vez.",
        "• Para todos: el árbol de pasivas se ha rehecho y a los personajes que ya había les devuelven los puntos gratis.",
        "• Aquí va solo la ascendencia. Los cambios habilidad por habilidad aún no los tengo.",
      ];
}
/** Las frases de las notas de lo que vale para todas. */
const commonQuotes = (): string[] => [...loadAscendancyNotes().general, TREE_REFUND];

/** Las habilidades del personaje que salen en la lista del Legionario gemita, con su frase. */
function gemlingLinesFor(ctx: AscendancyChangesContext): string[] {
  const { gems, profile } = ctx;
  if (!gems || !profile) return [];
  const lines = loadAscendancyNotes().sections["Gemling Legionnaire"] ?? [];
  const found: string[] = [];
  for (const setup of profile.skills ?? []) {
    const typed = setup.mainSkill || setup.label || "";
    if (!typed) continue;
    const slug =
      gems.data.skills.find((skill) => normalizeGemText(skill.name) === normalizeGemText(typed))?.slug ?? gems.locale.slugByName.get(normalizeGemText(typed));
    const english = slug ? gems.locale.entries.get(slug)?.name : typed;
    if (!english) continue;
    for (const line of lines) {
      if (line.toLowerCase().startsWith(`${english.toLowerCase()}:`) && !found.includes(line)) found.push(line);
    }
  }
  return found;
}

// ---------------------------------------------------------------------------
// Las respuestas
// ---------------------------------------------------------------------------

function entryByName(name: string | null | undefined): AscendancyEntry | null {
  const typed = (name ?? "").trim();
  if (!typed) return null;
  const key = normalizeGemText(typed);
  const english = ASCENDANCY_FROM_SPANISH[key] ?? typed;
  const flat = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");
  return ASCENDANCY_CHANGES_1_0.find((entry) => flat(entry.name) === flat(english)) ?? null;
}

/**
 * Las líneas de una ascendencia para el detalle de otra respuesta
 * (`answerClassReworks`): los cambios nodo a nodo y las frases de las notas.
 */
export function ascendancyChangeDetail(name: string, lang: AdviceLang): string[] {
  const entry = entryByName(name);
  const lines = entry ? (loadAscendancyNotes().sections[entry.name] ?? []) : [];
  if (!entry || lines.length === 0) return [];
  return lang === "en"
    ? [`• Node by node, from the patch notes: ${lines.slice(0, MAX_QUOTES).map((line) => quoted(line, lang)).join(" ")}`]
    : ["Nodo a nodo, según las notas del parche:", ...entry.es.map((line) => `• ${line}`), englishNamesNote(entry, lang), wordForWord(lines, lang)].filter(Boolean);
}

function answerOne(entry: AscendancyEntry, ctx: AscendancyChangesContext, mine: boolean): string {
  const { lang } = ctx;
  const en = lang === "en";
  const name = shown(entry.name, lang);
  const lines = loadAscendancyNotes().sections[entry.name] ?? [];
  if (lines.length === 0) {
    const main = en
      ? [
          `${mine ? `You play ${name}. ` : ""}The 1.0 patch notes list no changes to the ${name} ascendancy.`,
          "• What does change for everyone: the passive tree was reworked, and existing characters get a free refund.",
        ]
      : [
          `${mine ? `Llevas ${name}. ` : ""}Las notas del parche 1.0 no traen cambios en la ascendencia ${name}.`,
          "• Sí cambia lo de todos: el árbol de pasivas se ha rehecho y a los personajes que ya había les devuelven los puntos gratis.",
        ];
    const common = commonLines(lang).filter((line) => !/^• (?:Para todos|For everyone)/.test(line));
    return foldedMentorAnswer(main.join("\n"), [...common, wordForWord(commonQuotes(), lang), sourceLine(lang)].join("\n"), lang);
  }
  const bullets = en ? lines : entry.es;
  const first = bullets.slice(0, en ? 3 : 4);
  const rest = bullets.slice(first.length);
  const lead = en
    ? mine
      ? `You play ${name}. With 1.0 this changes in your ascendancy:`
      : `What changes in the ${name} ascendancy with 1.0:`
    : mine
      ? `Llevas ${name}. Con la 1.0 cambia esto en tu ascendencia:`
      : `Lo que cambia en la ascendencia ${name} con la 1.0:`;
  const more = rest.length > 0 ? (en ? `• And ${rest.length} more below.` : `• Y ${rest.length === 1 ? "un cambio más" : `${rest.length} cambios más`}, abajo.`) : "";
  const own = entry.name === "Gemling Legionnaire" ? gemlingLinesFor(ctx) : [];
  const detail = [
    ...rest.map((line) => `• ${line}`),
    own.length > 0
      ? en
        ? `• Of the skills you carry: ${own.map((line) => quoted(line, lang)).join(" ")}`
        : `• De las habilidades que llevas, tal cual en inglés: ${own.map((line) => quoted(line, lang)).join(" ")}`
      : "",
    englishNamesNote(entry, lang),
    ...commonLines(lang),
    wordForWord(en ? commonQuotes() : [...lines, ...commonQuotes()], lang),
    sourceLine(lang),
  ];
  return foldedMentorAnswer([lead, ...first.map((line) => `• ${line}`), more].filter(Boolean).join("\n"), detail.filter(Boolean).join("\n"), lang);
}

function answerClass(owner: string, ctx: AscendancyChangesContext, lead: { es: string; en: string }): string {
  const { lang } = ctx;
  const en = lang === "en";
  const notes = loadAscendancyNotes();
  const entries = ASCENDANCY_CHANGES_1_0.filter((entry) => entry.owner === owner);
  const bullets = entries.map((entry) => {
    const lines = notes.sections[entry.name] ?? [];
    if (lines.length === 0) return en ? `• ${shown(entry.name, lang)}: no changes in the notes.` : `• ${shown(entry.name, lang)}: sin cambios en las notas.`;
    return en
      ? `• ${shown(entry.name, lang)}: ${lines.length} ${lines.length === 1 ? "line" : "lines"} in the notes.`
      : `• ${shown(entry.name, lang)}: ${entry.short}`;
  });
  const example = shown(entries.find((entry) => (notes.sections[entry.name] ?? []).length > 0)?.name ?? entries[0]!.name, lang);
  const detail = [
    en ? `• Ask me about one: “What changes for the ${example}?”.` : `• Pregúntame por una: «¿Qué cambia en la ascendencia ${example}?».`,
    ...commonLines(lang),
    wordForWord(commonQuotes(), lang),
    sourceLine(lang),
  ];
  return foldedMentorAnswer([en ? lead.en : lead.es, ...bullets].join("\n"), detail.filter(Boolean).join("\n"), lang);
}

/**
 * «¿Qué cambia en la Rastreadora?», «¿qué le cambian a la bruja en la 1.0?»,
 * «¿qué cambia para mi clase?». `q`: la pregunta ya normalizada, con un
 * espacio a cada lado. Devuelve null si no es de aquí.
 */
export function answerAscendancyChanges(q: string, ctx: AscendancyChangesContext): string | null {
  if (!asksChange(q)) return null;
  const { lang } = ctx;
  const en = lang === "en";

  // Con nombre: una ascendencia. «Liche abisal» antes que «liche» (va antes en la lista).
  let rest = q;
  const named: AscendancyEntry[] = [];
  for (const entry of ASCENDANCY_CHANGES_1_0) {
    if (!entry.re.test(rest)) continue;
    named.push(entry);
    rest = rest.replace(new RegExp(entry.re.source, "g"), " ");
  }
  if (named.length === 1) {
    const one = named[0]!;
    // Estas tres, con nombre propio, las cuenta `answerClassReworks` con la descripción de GGG.
    if (TOLD_BY_GGG.has(one.name) && !MINE.test(q)) return null;
    return answerOne(one, ctx, false);
  }
  if (named.length > 1) return null;

  // Con nombre: una clase entera. El Mercenario lo cuenta `answerClassReworks`.
  const classes = CLASS_RE.filter((entry) => entry.re.test(rest));
  if (classes.length === 1) {
    const owner = classes[0]!.owner;
    const name = classShown(owner, lang);
    return answerClass(owner, ctx, {
      es: `Lo que cambia en las ascendencias de ${name} con la 1.0:`,
      en: `What changes in the ${name} ascendancies with 1.0:`,
    });
  }
  if (classes.length > 1) return null;

  // «Mi clase», «mi personaje», «a mí»: con lo que lleva.
  if (!MINE.test(q)) return null;
  const profile = ctx.profile && !isVisitorProfile(ctx.profile) ? ctx.profile : null;
  const mine = entryByName(profile?.ascendancy);
  if (mine) return answerOne(mine, ctx, true);
  const owner = profile ? exportClassName(profile.characterClass) : null;
  if (owner && ASCENDANCY_CHANGES_1_0.some((entry) => entry.owner === owner)) {
    const name = classShown(owner, lang);
    return answerClass(owner, ctx, {
      es: `Llevas ${name}, aún sin ascendencia. Lo que cambia en las suyas con la 1.0:`,
      en: `You play ${name}, with no ascendancy yet. What changes in its ascendancies with 1.0:`,
    });
  }
  if (owner === "Duelist" || owner === "Shadow") {
    return foldedMentorAnswer(
      en
        ? `${classShown(owner, lang)} is new in 1.0: there is nothing from before to change.\n• Ask me “What does 1.0 bring?” for the rest.`
        : `${classShown(owner, lang)} es una clase nueva de la 1.0: no hay nada de antes que cambie.\n• Pregúntame «¿Qué trae la 1.0?» para lo demás.`,
      sourceLine(lang),
      lang,
    );
  }
  const changed = ASCENDANCY_CHANGES_1_0.filter((entry) => (loadAscendancyNotes().sections[entry.name] ?? []).length > 0).length;
  return foldedMentorAnswer(
    en
      ? `I don't know which class you play. Tell me and I'll answer: “What changes for the Pathfinder?”.\n• The 1.0 patch notes change ${changed} ascendancies.`
      : `No sé qué clase llevas. Dímela y te lo cuento: «¿Qué cambia en la Rastreadora?».\n• Las notas del parche 1.0 traen cambios en ${changed} ascendencias.`,
    [...commonLines(lang), wordForWord(commonQuotes(), lang), sourceLine(lang)].join("\n"),
    lang,
  );
}
