/**
 * Lo que cambia con la 1.0 y le importa al novato (8-12-2026).
 *
 * «¿Qué cambia con los escudos?», «¿han cambiado los frascos?», «¿sigue
 * habiendo crítico en el árbol?», «¿cuánto dura la quemadura?», «¿cuánto tarda
 * en revivir mi compañero?», «¿qué ha pasado con Esquirlas galvánicas?»,
 * «¿sale en Mac?», «¿puedo ver los nombres de los objetos en inglés?»,
 * «¿cuántos niveles de gema da un báculo?», «¿han cambiado las varitas?».
 *
 * Todo sale de las notas oficiales del parche («Content Update 1.0.0»,
 * `PATCH_NOTES_1_0`): cada dato de la respuesta está en una frase copiada tal
 * cual, que va en el detalle plegado. Lo que las notas no dicen, se dice que
 * no lo dicen. Ni IA ni memoria.
 *
 * Reglas para no quedarse con preguntas ajenas:
 *  - Un tema solo salta si la pregunta habla de un CAMBIO (la 1.0, el parche,
 *    «han cambiado», «qué pasa con»…) o de algo que solo existe por el cambio
 *    («Targe», «Projected Mirage», «macOS»). «¿Qué frasco me pongo?» y
 *    «¿cambio el escudo por un foco?» no son de aquí.
 *  - Va antes que el consejero de gemas y la regla del árbol
 *    (`mentorService.ts`): «crítico en el árbol» y «habilidades que cambian de
 *    nombre» se las quedaban ellos.
 *
 * Los nombres nuevos van en inglés hasta que los archivos del juego traigan
 * la 1.0 (`npm run data:gems`); entonces se repasa este archivo (paso «3
 * bis-3» de docs/DIA-DE-LA-1.0.md).
 */
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { normalizeGemText, type AdviceLang, type GemData } from "../../shared/supportGemAdvice.js";
import { isPreviewTree } from "../../shared/passiveTree.js";
import { loadEnglishGemLocale, type GemLocale } from "../advice/gemLocale.js";
import { loadPassiveTree } from "../advice/passiveTreeAdvisor.js";
import { loadGemData } from "../advice/supportGemAdvisor.js";
import { shownDate } from "./leagueOneZero.js";
import { FULL_RELEASE_FAQ, PATCH_NOTES_1_0 } from "./officialOneZero.js";

export interface OneZeroChangesContext {
  lang: AdviceLang;
  /** El parche de los datos de la web («0.5.5»). */
  patch?: string;
  /** Solo para las pruebas: la versión del árbol de la web («0.5.5», «1.0.0 preview»). Sin ella, la del árbol cargado. */
  treeVersion?: string;
  /** Las gemas ya cargadas, para dar el nombre en español de la que cambia. Sin ellas, se cargan. */
  gems?: { data: GemData; locale: GemLocale } | null;
  /** Solo para las pruebas: qué día es hoy. */
  now?: Date;
}

const NOTES = PATCH_NOTES_1_0.quotes;

/**
 * Las tres habilidades que cambian de nombre. `es`: como se llamaban en
 * español antes de la 1.0 (lo que el jugador recuerda). El nombre nuevo en
 * español sale de las gemas de la web (`spanishGemName`) en cuanto son de la 1.0.
 */
export const RENAMED_SKILLS_1_0 = [
  {
    from: "Galvanic Shards",
    to: "Shockburst Shards",
    es: "Esquirlas galvánicas",
    quote: NOTES.galvanicShards,
    tier: [5, 9],
  },
  {
    from: "Shockburst Rounds",
    to: "Galvanic Rounds",
    es: "Saetas de estallido eléctrico",
    quote: NOTES.shockburstRounds,
    tier: [11, 5],
  },
  {
    from: "Mirage Archer",
    to: "Projected Mirage",
    es: "Arquero ilusorio",
    quote: NOTES.mirageArcher,
    tier: null,
  },
] as const;

/**
 * Asistencias que cambian de nombre, del apartado «Support Gem Changes» de las
 * notas («X: Has been renamed to Y»). «Rapid Attacks III» no está: las notas
 * la dan también por retirada y así se queda (`shared/retiredSupports.ts`).
 * El tercer nombre es el español de antes de la 1.0, leído de las gemas 0.5.5.10
 * el 12-12-2026: con las gemas de la 1.0 los nombres de antes ya no están en los datos.
 */
export const RENAMED_SUPPORTS_1_0: ReadonlyArray<readonly [from: string, to: string, spanishBefore: string]> = [
  ["Accelerated Growth II", "Malignant Growth", "Crecimiento acelerado II"],
  ["Ambush", "Find Weakness", "Emboscada"],
  ["Ammo Conservation III", "Measured Ammo Conservation", "Conservación de munición III"],
  ["Bidding III", "Master's Will", "Comando III"],
  ["Blind I", "Surprise Attack", "Cegar I"],
  ["Blind II", "Blinding Potency", "Cegar II"],
  ["Brutality III", "Pure Brutality", "Brutalidad III"],
  ["Crescendo III", "Ancestral Crescendo", "Crescendo III"],
  ["Elemental Armament III", "Elemental Conflux", "Armamento elemental III"],
  ["Empowered Sparks I", "Charged Sparks", "Chispas potenciadas I"],
  ["Empowered Sparks II", "Polar Sparks", "Chispas potenciadas II"],
  ["Eternal Flame III", "Inferno", "Llama eterna III"],
  ["Fresh Clip I", "Fresh Clip", "Peine recargado I"],
  ["Fresh Clip II", "Rapid Clip", "Peine recargado II"],
  ["Inhibitor", "Charge Inhibitor", "Inhibidor"],
  ["Jagged Ground II", "Tectonic Ground", "Suelo irregular II"],
  ["Nova Projectiles II", "Burst Nova", "Proyectiles de nova II"],
  ["Overcharge", "Overamplification", "Sobrecarga"],
  ["Pin I", "Pin", "Retener I"],
  ["Profanity II", "Pervasive Profanity", "Obscenidad II"],
  ["Projectile Acceleration II", "Phasing", "Aceleración de proyectiles II"],
  ["Projectile Deceleration I", "Heavy Projectiles I", "Desaceleración de proyectiles I"],
  ["Projectile Deceleration II", "Heavy Projectiles II", "Desaceleración de proyectiles II"],
  ["Refraction III", "Subjugation", "Refracción III"],
  ["Remnant Potency II", "Remnant Resonance", "Potencia de remanentes II"],
  ["Stun III", "Relentless Stun", "Aturdimiento III"],
  ["Swift Affliction III", "Acute Affliction", "Aflicción veloz III"],
  ["Thrill of the Kill", "Thrill of the Kill I", "Emoción asesina"],
  ["Upheaval II", "Seismic Upheaval", "Agitación II"],
];

// ---------------------------------------------------------------------------
// Piezas comunes
// ---------------------------------------------------------------------------

const bare = (url: string) => url.replace(/^https?:\/\/(?:www\.)?/, "");
const quoted = (text: string, lang: AdviceLang) => (lang === "en" ? `“${text}”` : `«${text}»`);
const isOut = (ctx: OneZeroChangesContext) => (ctx.now ?? new Date()).toISOString() >= FULL_RELEASE_FAQ.launchAt;
/** «Con la 1.0» antes de que salga; «Desde la 1.0» después. */
const since = (ctx: OneZeroChangesContext) => (ctx.lang === "en" ? (isOut(ctx) ? "Since 1.0" : "With 1.0") : isOut(ctx) ? "Desde la 1.0" : "Con la 1.0");
const sourceLine = (lang: AdviceLang) =>
  lang === "en"
    ? `Source: Grinding Gear Games' 1.0.0 patch notes (${bare(PATCH_NOTES_1_0.source)}, read on ${shownDate(PATCH_NOTES_1_0.readAt, lang)}). No AI.`
    : `Fuente: las notas del parche 1.0.0 de Grinding Gear Games (${bare(PATCH_NOTES_1_0.source)}, leídas el ${shownDate(PATCH_NOTES_1_0.readAt, lang)}; solo están en inglés). Sin IA.`;
/** Las frases de las notas, tal cual, en una sola línea del detalle. */
const wordForWord = (quotes: readonly string[], lang: AdviceLang) =>
  `• ${lang === "en" ? "Word for word" : "Tal cual, en inglés"}: ${quotes.map((quote) => quoted(quote, lang)).join(" ")}`;
const answer = (main: string[], detail: string[], lang: AdviceLang) =>
  foldedMentorAnswer(main.filter(Boolean).join("\n"), [...detail.filter(Boolean), sourceLine(lang)].join("\n"), lang);
/** La versión del árbol que dibuja la web: GGG lo publica antes que el parche, así que no es la de los demás datos. */
const siteTree = (ctx: OneZeroChangesContext) => (ctx.treeVersion ?? loadPassiveTree().source.commitMessage).trim();
/** Con el árbol de la web aún en 0.x, es el de antes del parche. */
const oldTree = (ctx: OneZeroChangesContext) => /^0[._]/.test(siteTree(ctx));

// ---------------------------------------------------------------------------
// ¿La pregunta habla de un cambio?
// ---------------------------------------------------------------------------

const PATCH = /\b1 0\b|\bparche\b|\bpatch\b|\blanzamiento\b|\bfull release\b/;
const CHANGED =
  /\bcambian?\b|\bcambiado\b|\bcambiaron\b|\bcambios\b|\b(?:algun|que|un|el) cambio\b|\bchanges?\b|\bchanged\b|\brehech\w+|\breworked?\b|\bnerf\w*|\bbuff\w*|\bque (?:les? )?(?:ha )?pas(?:a|o|ado) con\b|\bwhat happened\b|\bhan tocado\b|\bmejorado\b|\bempeorado\b|\bquitado\b|\bremoved\b/;
/** «¿Cuándo cambio de frasco?», «¿cambia algo si pongo…?», «¿lo cambio por un foco?»: cambiar de pieza, no un cambio del juego. */
const SWAP =
  /\bcuando\b|\bwhen\b|\bse cambian?\b|\bcomo (?:se )?cambi\w+|\bhow (?:do|to|can)\b|\bpor (?:un|una|otro|otra)\b|\bfor an?\b|\bsi (?:pongo|uso|llevo|cambio|juego|me)\b|\bif i\b/;
const asksChange = (q: string) => PATCH.test(q) || (CHANGED.test(q) && !SWAP.test(q));
const DEFINE = /\bque (?:es|son)\b|\bwhat (?:is|are|s)\b|\bdiferencia\w*|\bdifferen\w+|\bpara que sirven?\b/;

// ---------------------------------------------------------------------------
// Escudos
// ---------------------------------------------------------------------------

const SHIELD_WORD = /\bescudos?\b(?! de energ)|(?<!energy )\bshields?\b|\bbroquel\w*|\bbucklers?\b/;
const SHIELD_CLASS = /\btower shields?\b|\bcrest shields?\b|\btarges?\b|\bescudos? torre\b|\bescudos? de torre\b|\bescudos? heraldicos?\b/;
const SHIELD_KINDS = /\b(?:tipos?|clases?|kinds?|types?) (?:de |of )?(?:escudos?|shields?)\b/;
const PARRY = /\bparada\b|\bparry\b|\bparar\b/;

function answerShields(q: string, ctx: OneZeroChangesContext): string | null {
  const named = SHIELD_CLASS.test(q) && (DEFINE.test(q) || asksChange(q) || PARRY.test(q));
  const asked = SHIELD_KINDS.test(q) || (SHIELD_WORD.test(q) && (asksChange(q) || PARRY.test(q)));
  if (!named && !asked) return null;
  const { lang } = ctx;
  return lang === "en"
    ? answer(
        [
          `${since(ctx)}, shields are split into three item classes: Tower Shields, Crest Shields and Targes.`,
          "• All three, and Bucklers too, still count as shields.",
          "• Targes now grant “Parry” instead of “Raise Shield”.",
          "• The shields you already had move to their new class on their own.",
        ],
        [
          "• You can tell them apart by the base name: “… Tower Shield”, “… Crest Shield”, “… Targe”.",
          "• “Parry” and “Raise Shield” now level up, from 1 to 20; they used to have a single level.",
          "• What else sets the three classes apart, the notes don't say.",
          wordForWord([NOTES.shields, NOTES.targesParry, NOTES.parryLevels], lang),
        ],
        lang,
      )
    : answer(
        [
          `${since(ctx)} los escudos se parten en tres clases de objeto: «Tower Shields», «Crest Shields» y «Targes».`,
          "• Los tres, y también los broqueles, siguen contando como escudos.",
          "• Los Targes dan «Parada» en vez de «Levantar escudo».",
          "• Los escudos que ya tenías pasan solos a su clase nueva.",
        ],
        [
          "• Los distingues por el nombre de la base: «Escudo torre…» (Tower Shield), «Escudo heráldico…» (Crest Shield) y «Targe…».",
          "• «Parada» y «Levantar escudo» ahora suben de nivel, del 1 al 20; antes tenían uno solo.",
          "• Qué más separa a las tres clases, las notas no lo dicen. Cómo se llamarán en español, tampoco lo sé aún.",
          wordForWord([NOTES.shields, NOTES.targesParry, NOTES.parryLevels], lang),
        ],
        lang,
      );
}

// ---------------------------------------------------------------------------
// Frascos
// ---------------------------------------------------------------------------

const FLASK = /\bfrascos?\b|\bflasks?\b|\bpocion(?:es)?\b|\bpotions?\b/;

function answerFlasks(q: string, ctx: OneZeroChangesContext): string | null {
  if (!FLASK.test(q) || !asksChange(q)) return null;
  const { lang } = ctx;
  return lang === "en"
    ? answer(
        [
          `${since(ctx)}, investing in flasks pays off much more: GGG wants it to keep you going on bosses as well as life or mana leech does.`,
          "• Flask passives on the tree give about twice as much: life recovery from flasks, mostly 20% (was 10%); mana flask recovery rate, 25% (was 10%); charges per second, 0.25 (was 0.1).",
          "• Passives that gave a bonus “during the flask effect” now give it for a fixed time: it no longer cuts off when you fill up.",
          "• New passives: 35 flask ones in the Huntress and Ranger area, and 23 mana flask ones in the Witch and Sorceress area.",
        ],
        [
          "• Belts: new prefixes that give flask charges per second, up to +0.56-0.62 at the highest tier.",
          "• The flask itself (how much it heals, how many charges it holds): the notes list no change there. What goes up is what the tree, the belt and some skills and uniques give.",
          "• You use them the same way: ask me “How do flasks work?”.",
          wordForWord([NOTES.flasksGoal, NOTES.flaskFixedDuration, NOTES.flaskLifePassives, NOTES.flaskManaPassives, NOTES.flaskChargePassives], lang),
          wordForWord([NOTES.flaskNewPassives, NOTES.flaskNewManaPassives, NOTES.beltFlaskCharges], lang),
        ],
        lang,
      )
    : answer(
        [
          `${since(ctx)} invertir en frascos rinde mucho más: GGG quiere que te sostenga en los jefes tanto como el robo de vida o de maná.`,
          "• Las pasivas de frasco del árbol dan cerca del doble: recuperación de vida de frascos, la mayoría 20 % (antes 10 %); velocidad de recuperación del frasco de maná, 25 % (antes 10 %); cargas por segundo, 0,25 (antes 0,1).",
          "• Las pasivas que daban un extra «mientras dura el frasco» ahora lo dan durante un tiempo fijo: ya no se corta al llenarte.",
          "• Pasivas nuevas: 35 de frasco en la zona de la Cazadora y la Exploradora, y 23 de frasco de maná en la de la Bruja y la Hechicera.",
        ],
        [
          "• Cinturones: prefijos nuevos que dan cargas de frasco por segundo, hasta +0,56-0,62 en el nivel más alto.",
          "• El frasco en sí (cuánto cura, cuántas cargas tiene): las notas no listan ningún cambio. Sube lo que dan el árbol, el cinturón y algunas habilidades y únicos.",
          "• Se usan igual que antes: pregúntame «¿Cómo funcionan los frascos?».",
          wordForWord([NOTES.flasksGoal, NOTES.flaskFixedDuration, NOTES.flaskLifePassives, NOTES.flaskManaPassives, NOTES.flaskChargePassives], lang),
          wordForWord([NOTES.flaskNewPassives, NOTES.flaskNewManaPassives, NOTES.beltFlaskCharges], lang),
        ],
        lang,
      );
}

// ---------------------------------------------------------------------------
// Crítico fuera del árbol
// ---------------------------------------------------------------------------

const CRIT = /\bcritic\w*|\bcrits?\b/;
const TREE = /\barbol\b|\btree\b|\bpasivas?\b|\bpassives?\b|\bnodos?\b|\bnodes?\b/;
const STILL_THERE =
  /\bsiguen?\b|\bstill\b|\bhay\b|\bquedan?\b|\bdonde\b|\bwhere\b|\bquitad\w+|\bya no\b|\bno (?:hay|encuentro|veo|salen?|aparecen?)\b|\bis there\b|\bany\b/;

function answerCrit(q: string, ctx: OneZeroChangesContext): string | null {
  if (!CRIT.test(q)) return null;
  if (!asksChange(q) && !(TREE.test(q) && STILL_THERE.test(q))) return null;
  const { lang } = ctx;
  const old = oldTree(ctx);
  return lang === "en"
    ? answer(
        [
          `${since(ctx)}, almost all critical hit chance is gone from the passive tree.`,
          "• GGG doesn't want 100% crit chance to be easy to reach.",
          "• Those nodes now give damage with a condition when you crit, or critical damage bonus.",
          "• Crit chance still comes from each weapon's and skill's base and from your gear.",
        ],
        [
          "• Characters you already had get a free passive tree refund: if your build lived on tree crit, redo the tree.",
          old
            ? "• Which exact nodes change I don't know yet: GGG publishes the new tree shortly before release. This site's tree is still the old one: if I suggest a crit chance node, it is from before."
            : isPreviewTree(siteTree(ctx))
              ? "• This site's tree is already the 1.0 one, as a preview: GGG may still change a node at launch."
              : "",
          "• The notes also adjust the base crit chance of many martial weapons.",
          wordForWord([NOTES.critTree, NOTES.weaponCrit, NOTES.treeRefund], lang),
        ],
        lang,
      )
    : answer(
        [
          `${since(ctx)} casi toda la probabilidad de golpe crítico desaparece del árbol de pasivas.`,
          "• GGG no quiere que llegar al 100 % de crítico sea fácil.",
          "• Esos nodos pasan a dar daño con una condición al hacer crítico, o bonificación de daño crítico.",
          "• La probabilidad de crítico sigue estando en la base de cada arma y de cada habilidad, y en el equipo.",
        ],
        [
          "• Los personajes que ya tenías reciben gratis la devolución del árbol: si tu build vivía del crítico del árbol, rehazlo.",
          old
            ? "• Qué nodos exactos cambian aún no lo sé: GGG publica el árbol nuevo poco antes del lanzamiento. El árbol de esta web sigue siendo el de antes: si te aconsejo un nodo de probabilidad de crítico, es de antes."
            : isPreviewTree(siteTree(ctx))
              ? "• El árbol de esta web ya es el de la 1.0, en vista previa: GGG aún puede cambiar algún nodo en el lanzamiento."
              : "",
          "• Las notas también retocan la probabilidad de crítico de base de muchas armas.",
          wordForWord([NOTES.critTree, NOTES.weaponCrit, NOTES.treeRefund], lang),
        ],
        lang,
      );
}

// ---------------------------------------------------------------------------
// Niveles de gema de hechizo en báculos, varitas y focos
// ---------------------------------------------------------------------------

/**
 * El juego en español llama «Báculo» al «Staff» de hechizos y «Bastón» al
 * «Quarterstaff» de golpear. Mucha gente dice «bastón» por los dos: se entiende
 * y se aclara en la respuesta. («quarterstaff» es una sola palabra: no casa con «staff».)
 */
const STAFF = /\bbaculos?\b|\bbaston(?:es)?\b|\bstaffs?\b|\bstaves\b/;
const SAID_BASTON = /\bbaston(?:es)?\b/;
const WAND = /\bvaritas?\b|\bwands?\b/;
const FOCUS = /\bfocos?\b|\bfoci\b|\bfocus\b/;
const SPELL_GEM_LEVELS =
  /\bnivel(?:es)? (?:de |a |al |para )(?:todas? )?(?:l[oa]s? |mis |tus |sus )?(?:gemas?|hechizos?|habilidad(?:es)? de hechizos?)\b|\b(?:spell|gem)s? (?:gem |skill )?levels?\b|\blevels? (?:to|of|for) (?:all )?(?:my )?(?:spell|gem)s?\b/;
const SPELL = /\bhechizos?\b|\bspells?\b/;
const HOW_MANY = /\bcuant[oa]s?\b|\bmaximo\b|\btope\b|\bhow many\b|\bhow much\b|\bmax(?:imum)?\b/;
const LOWERED = /\bbajad\w+|\bbajan\b|\brecort\w+|\breducid\w+|\blowered\b|\breduced\b|\bcut\b/;

function answerSpellGemLevels(q: string, ctx: OneZeroChangesContext): string | null {
  const weapon = STAFF.test(q) || WAND.test(q) || FOCUS.test(q);
  const levels = SPELL_GEM_LEVELS.test(q);
  const change = asksChange(q) || (LOWERED.test(q) && !SWAP.test(q));
  // «¿Me conviene una varita con +3 a nivel de hechizos?» es una pregunta de equipo, no de aquí.
  const asked = weapon ? change || (levels && HOW_MANY.test(q)) : levels && SPELL.test(q) && change;
  if (!asked) return null;
  const { lang } = ctx;
  const quotes = [
    wordForWord([NOTES.gemLevelsGoal, NOTES.staffAllSpells, NOTES.staffTagSpells, NOTES.wandAllSpells, NOTES.wandTagSpells, NOTES.focusAllSpells], lang),
    wordForWord([NOTES.casterDamagePrefixes, NOTES.castSpeedWands, NOTES.castSpeedStaves], lang),
  ];
  return lang === "en"
    ? answer(
        [
          `${since(ctx)}, staves and wands give fewer levels to spell gems.`,
          "• Staff: up to +4 to all spell gems (was +6), and up to +5 to those with one tag, such as fire (was +7).",
          "• Wand: up to +3 to all (was +4), and up to +4 to those with one tag (was +5).",
          "• Focus: +1 to all (was up to +2).",
        ],
        [
          "• Why: GGG doesn't want gem levels to beat every other source of damage on spellcasters.",
          "• Those modifiers are now prefixes; they used to be suffixes.",
          "• Spell damage prefixes on staves, wands and foci go from “increased” to “more” damage, with generally lower numbers. At the top tier: 52-57% more spell damage on wands, 88-99% on staves and 20-21% on foci.",
          "• Cast speed at the highest tier: 28-30% on wands and foci (was 33-35%) and 43-48% on staves (was 50-52%).",
          "• Whether the items you already own change, the notes don't say.",
          "• This is about staves, not quarterstaves.",
          ...quotes,
        ],
        lang,
      )
    : answer(
        [
          `${since(ctx)} los báculos y las varitas dan menos niveles a las gemas de hechizo.`,
          "• Báculo («Staff»): hasta +4 a todas las gemas de hechizo (antes +6) y hasta +5 a las de una sola etiqueta, como fuego (antes +7).",
          "• Varita: hasta +3 a todas (antes +4) y hasta +4 a las de una sola etiqueta (antes +5).",
          "• Foco: +1 a todas (antes hasta +2).",
        ],
        [
          "• Ojo con el nombre: en el juego en español, «Báculo» es el «Staff» de hechizos y «Bastón» es el «Quarterstaff» de golpear. Esto va de los báculos.",
          SAID_BASTON.test(q)
            ? `• De los bastones de golpear las notas cambian otra cosa: las armas marciales a dos manos pegan unas 1,3 veces lo que una de una mano (antes 1,4). ${quoted(NOTES.twoHandDamage, lang)}`
            : "",
          "• Por qué: GGG no quiere que los niveles de gema pesen más que cualquier otra fuente de daño en los personajes de hechizos.",
          "• Esos modificadores pasan a ser prefijos; antes eran sufijos.",
          "• Los prefijos de daño de hechizos de báculos, varitas y focos pasan de daño «aumentado» a «más» daño, con cifras en general más bajas. En el grado más alto: 52-57% más daño de hechizos en varitas, 88-99% en báculos y 20-21% en focos.",
          "• Velocidad de lanzamiento en el nivel más alto: 28-30 % en varitas y focos (antes 33-35 %) y 43-48 % en báculos (antes 50-52 %).",
          "• Si cambian las piezas que ya tienes, las notas no lo dicen.",
          ...quotes,
        ],
        lang,
      );
}

// ---------------------------------------------------------------------------
// Sangrado y quemadura
// ---------------------------------------------------------------------------

const BLEED = /\bsangrad\w*|\bbleed\w*|\bhemorragias?\b/;
const IGNITE = /\bignici\w+|\bignite\w*|\bquemaduras?\b/;
const HOW_LONG = /\bcuanto duran?\b|\bduracion\b|\bhow long\b|\bduration\b|\bcuanto (?:dano )?(?:hacen?|quitan?|pegan?)\b|\bhow much damage\b/;

function answerBleedAndIgnite(q: string, ctx: OneZeroChangesContext): string | null {
  const bleed = BLEED.test(q);
  const ignite = IGNITE.test(q);
  if (!bleed && !ignite) return null;
  if (!asksChange(q) && !HOW_LONG.test(q)) return null;
  const { lang } = ctx;
  const en = lang === "en";
  const lines = en
    ? {
        bleedDamage: "Bleeding: physical damage per second equal to 30% of the physical damage of the hit that caused it, before mitigation (was 15%).",
        bleedTime: "Bleeding on monsters lasts 8 seconds (was 5). On players and minions it doesn't change.",
        ignite: "Ignite lasts 5 seconds (was 4).",
        tree: "The passive tree no longer gives bleeding or poison: GGG wants them harder to inflict and stronger.",
      }
    : {
        bleedDamage: "Sangrado: daño físico por segundo igual al 30 % del daño físico del golpe que lo causa, antes de reducciones (antes 15 %).",
        bleedTime: "El sangrado en los monstruos dura 8 segundos (antes 5). En jugadores y esbirros no cambia.",
        ignite: "La quemadura («Ignite», la ignición) dura 5 segundos (antes 4).",
        tree: "El árbol de pasivas ya no da sangrado ni veneno: GGG quiere que cueste más causarlos y que peguen más.",
      };
  const igniteOnly = ignite && !bleed;
  const lead = igniteOnly
    ? en
      ? `${since(ctx)}, ignite lasts 5 seconds by default; it was 4.`
      : `${since(ctx)} la quemadura («Ignite», la ignición) dura 5 segundos de base; antes, 4.`
    : en
      ? `${since(ctx)}, bleeding hits twice as hard by default and lasts longer on monsters.`
      : `${since(ctx)} el sangrado pega el doble de base y dura más en los monstruos.`;
  const main = igniteOnly
    ? [
        lead,
        en
          ? "• Bleeding changes too: it hits twice as hard by default (30% of the hit, was 15%) and lasts 8 seconds on monsters (was 5)."
          : "• El sangrado también cambia: pega el doble de base (30 % del golpe, antes 15 %) y dura 8 segundos en los monstruos (antes 5).",
        en ? "• Poison lasts 4 seconds (was 2)." : "• El veneno dura 4 segundos (antes 2).",
      ]
    : [lead, `• ${lines.bleedDamage}`, `• ${lines.bleedTime}`, `• ${lines.ignite}`, `• ${lines.tree}`];
  return answer(
    main,
    [
      en ? "• The “Bleed” supports I to IV can no longer be obtained." : "• Las asistencias «Sangrado» I a IV ya no se consiguen.",
      igniteOnly ? `• ${lines.tree}` : en ? "• Poison lasts 4 seconds (was 2)." : "• El veneno dura 4 segundos (antes 2).",
      wordForWord([NOTES.bleedMagnitude, NOTES.bleedDuration, NOTES.igniteDuration, NOTES.ailmentsTree, NOTES.bleedSupports], lang),
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// Compañeros
// ---------------------------------------------------------------------------

const COMPANION = /\bcompaner[oa]s?\b|\bcompanions?\b/;
const REVIVE = /\breviv\w+|\bresucit\w+|\brespawn\w*|\bvuelven?\b|\bvolver\b|\btardan?\b|\bcomes? back\b/;
/** «¿Cómo revivo a mi compañero?» habla de un amigo con el que juegas, no del esbirro. */
const COOP = /\bamig\w+|\bgrupo\b|\bparty\b|\bcoop\w*|\bhermano\b|\bfriends?\b|\brevivo\b|\breviv\w+ a\b|\bjugador\w*|\bplayers?\b|\brevive (?:my|a) /;

function answerCompanions(q: string, ctx: OneZeroChangesContext): string | null {
  if (!COMPANION.test(q) || COOP.test(q)) return null;
  if (!REVIVE.test(q) && !asksChange(q)) return null;
  const { lang } = ctx;
  return lang === "en"
    ? answer(
        [
          `${since(ctx)}, a fallen companion comes back on its own after 15 seconds.`,
          "• Companions now have their own revival timer.",
          "• Other reviving minions still take 7.5 seconds.",
          "• A companion is the ally a companion skill gives you, such as a tamed beast.",
        ],
        [
          "• The Infernalist's Infernal Hound no longer counts as a companion.",
          "• New keystone near the Duelist and Mercenary start, “Emergency Aid”: your companions use your life flasks when on low life.",
          wordForWord([NOTES.companions, NOTES.hound, NOTES.emergencyAid], lang),
        ],
        lang,
      )
    : answer(
        [
          `${since(ctx)} un compañero caído vuelve solo a los 15 segundos.`,
          "• Los compañeros tienen ahora su propio contador para revivir.",
          "• Los demás esbirros que reviven siguen tardando 7,5 segundos.",
          "• Un compañero es el aliado que te da una habilidad de compañero, como la bestia domada.",
        ],
        [
          "• El sabueso infernal de la Infernalista ya no cuenta como compañero.",
          "• Piedra angular nueva cerca de la salida del Duelista y el Mercenario, «Emergency Aid»: tus compañeros usan tus frascos de vida cuando están con poca vida.",
          wordForWord([NOTES.companions, NOTES.hound, NOTES.emergencyAid], lang),
        ],
        lang,
      );
}

// ---------------------------------------------------------------------------
// Habilidades y asistencias con nombre nuevo
// ---------------------------------------------------------------------------

const RENAME_CUE =
  /\bnombres?\b|\bllaman?\b|\brenombr\w+|\brenamed?\b|\bnames?\b|\bcalled\b|\bdonde (?:esta|estan|salen?)\b|\bwhere\b|\bno (?:la |lo |las |los )?(?:encuentro|veo|tengo)\b|\bno (?:aparecen?|salen?|existen?)\b|\bcan t find\b|\bdesaparec\w+|\bgone\b/;
const ANY_RENAME =
  /\b(?:habilidad(?:es)?|gemas?|asistencias?|skills?|gems?|supports?)\b.*\b(?:cambian? de nombre|nombres? nuevos?|nuevos? nombres?|renombrad\w+|renamed|new names?|change[ds]? names?)\b|\b(?:cambian? de nombre|nombres? nuevos?|renombrad\w+|renamed|new names?)\b.*\b(?:habilidad(?:es)?|gemas?|asistencias?|skills?|gems?|supports?)\b/;

let loadedGems: { data: GemData; locale: GemLocale } | null = null;
const gemsOf = (ctx: OneZeroChangesContext) => ctx.gems ?? (loadedGems ??= { data: loadGemData(), locale: loadEnglishGemLocale() });

/** El nombre de hoy en español de una gema, por su nombre en inglés. */
function spanishGemName(ctx: OneZeroChangesContext, english: string): string | null {
  const { data, locale } = gemsOf(ctx);
  const slug = locale.slugByName.get(normalizeGemText(english));
  if (!slug) return null;
  return [...data.skills, ...data.supports].find((gem) => gem.slug === slug)?.name ?? null;
}

const inQuestion = (q: string, name: string) => new RegExp(`\\b${normalizeQuestion(name)}\\b`).test(q);

function answerRenames(q: string, ctx: OneZeroChangesContext): string | null {
  const { lang } = ctx;
  const en = lang === "en";
  const cue = RENAME_CUE.test(q) || asksChange(q);
  const knownToday = (english: string) => gemsOf(ctx).locale.slugByName.has(normalizeGemText(english));
  // Con las gemas de la 1.0 la ficha de la web ya es la nueva.
  const gemsBeforePatch = /^0[.]/.test(gemsOf(ctx).data.patch ?? "0.");
  /** «Encontrar debilidad» («Find Weakness»), o solo «Find Weakness» si aún no está en español. */
  const newName = (english: string) => {
    const es = en ? null : spanishGemName(ctx, english);
    return es && es !== english ? `«${es}» («${english}»)` : quoted(english, lang);
  };

  // Una de las tres habilidades, por su nombre de antes (en español o en inglés) o por el nuevo.
  const skill = RENAMED_SKILLS_1_0.find(
    (one) => (cue && (inQuestion(q, one.from) || inQuestion(q, one.es))) || (inQuestion(q, one.to) && (cue || !knownToday(one.to))),
  );
  // Una asistencia: solo por el nombre de antes. Los nuevos («Pin», «Inferno») se confunden con otras cosas.
  const support =
    skill || !cue
      ? null
      : (RENAMED_SUPPORTS_1_0.map(([from, to, spanishBefore]) => ({
          from,
          to,
          es: spanishBefore,
        }))
          .filter((one) => inQuestion(q, one.from) || inQuestion(q, one.es))
          // «Proyectiles lentos II» antes que «Proyectiles lentos I»: el nombre más largo gana.
          .sort((a, b) => b.from.length - a.from.length)[0] ?? null);
  if (!skill && !support && !ANY_RENAME.test(q)) return null;

  const skillLine = (one: (typeof RENAMED_SKILLS_1_0)[number]) =>
    en ? `• “${one.from}” becomes “${one.to}”.` : `• «${one.es}» («${one.from}») pasa a llamarse ${newName(one.to)}.`;
  const crossed = en
    ? "• Careful: two of them swap words. The old “Galvanic Shards” is now “Shockburst Shards”, and the old “Shockburst Rounds” is now “Galvanic Rounds”."
    : gemsBeforePatch
      ? "• Ojo, que dos se cruzan: lo que era «Galvanic Shards» ahora es «Shockburst Shards», y lo que era «Shockburst Rounds» ahora es «Galvanic Rounds»."
      : "• Ojo, que dos se cruzan: las de antes «Esquirlas galvánicas» ahora son «Esquirlas de estallido eléctrico», y las de antes «Saetas de estallido eléctrico» ahora son «Saetas galvánicas».";
  const noSpanish = en || !gemsBeforePatch ? "" : "• El nombre nuevo en español aún no lo tengo: llega con los archivos del juego.";
  const stale = !gemsBeforePatch
    ? ""
    : en
      ? "• It changes what it does too: this site's card for it is still the one from before the patch."
      : "• También cambia lo que hace: la ficha de esta web sigue siendo la de antes del parche.";

  if (support) {
    const shown = en ? quoted(support.from, lang) : `«${support.es}» («${support.from}»)`;
    return answer(
      [
        en ? `${since(ctx)}, the support ${shown} is called “${support.to}”.` : `${since(ctx)} la asistencia ${shown} pasa a llamarse ${newName(support.to)}.`,
        en ? "• It is the same gem with a new name: you don't lose it." : "• Es la misma gema con otro nombre: no la pierdes.",
        !gemsBeforePatch
          ? en
            ? `• Ask me about it by its new name to see what it does now: “What does ${support.to} do?”.`
            : `• Para ver lo que hace ahora, pregúntame por su nombre nuevo: «¿Qué hace ${spanishGemName(ctx, support.to) ?? support.to}?».`
          : en
            ? "• It may also change what it does: this site's card for it is still the one from before the patch."
            : "• Puede que también cambie lo que hace: la ficha de esta web sigue siendo la de antes del parche.",
        noSpanish,
      ],
      [
        en
          ? `• ${RENAMED_SUPPORTS_1_0.length} supports and three skills get a new name. Ask me “Which skills change name?”.`
          : `• Cambian de nombre ${RENAMED_SUPPORTS_1_0.length} asistencias y tres habilidades. Pregúntame «¿Qué habilidades cambian de nombre?».`,
        en
          ? `• In the notes, under “Support Gem Changes”: “${support.from}: Has been renamed to ${support.to}”, or the same with other words.`
          : `• En las notas, apartado «Support Gem Changes»: «${support.from}» pasa a «${support.to}».`,
      ],
      lang,
    );
  }

  if (skill) {
    const tier = skill.tier
      ? en
        ? `• It now needs an uncut skill gem of level ${skill.tier[1]} (was ${skill.tier[0]}).`
        : `• Ahora pide una gema de habilidad sin tallar de nivel ${skill.tier[1]} (antes ${skill.tier[0]}).`
      : "";
    return answer(
      [
        en ? `${since(ctx)}, “${skill.from}” is called “${skill.to}”.` : `${since(ctx)} «${skill.es}» («${skill.from}») pasa a llamarse ${newName(skill.to)}.`,
        tier,
        skill.tier ? stale : "",
        skill.from === "Mirage Archer" ? "" : crossed,
        noSpanish,
      ],
      [
        en ? "• The three skills that get a new name:" : "• Las tres habilidades que cambian de nombre:",
        ...RENAMED_SKILLS_1_0.map(skillLine),
        wordForWord([skill.quote], lang),
      ],
      lang,
    );
  }

  const example = RENAMED_SUPPORTS_1_0.find(([from]) => from === "Ambush")!;
  const exampleName = en ? example[0] : example[2];
  const pairs = RENAMED_SUPPORTS_1_0.map(([from, to, spanishBefore]) => {
    if (en) return `${from} → ${to}`;
    const now = spanishGemName(ctx, to);
    return `${spanishBefore} → ${now && now !== to ? `${now} (${to})` : to}`;
  }).join("; ");
  return answer(
    [en ? `${since(ctx)}, three skills get a new name:` : `${since(ctx)} tres habilidades cambian de nombre:`, ...RENAMED_SKILLS_1_0.map(skillLine), crossed],
    [
      en
        ? `• ${RENAMED_SUPPORTS_1_0.length} supports get a new name too. Ask me about one: “What happened to ${exampleName}?”.`
        : `• También cambian de nombre ${RENAMED_SUPPORTS_1_0.length} asistencias. Pregúntame por una: «¿Qué ha pasado con ${exampleName}?».`,
      en ? `• All of them, old name → new name: ${pairs}.` : `• Todas, nombre de antes → nombre nuevo: ${pairs}.`,
      noSpanish.replace("El nombre nuevo", "Los nombres nuevos").replace("lo tengo: llega", "los tengo: llegan"),
      wordForWord(
        RENAMED_SKILLS_1_0.map((one) => one.quote),
        lang,
      ),
    ],
    lang,
  );
}

// ---------------------------------------------------------------------------
// macOS, nombres en inglés y la pantalla de muerte
// ---------------------------------------------------------------------------

const MAC = /\bmac ?os\b|\bmacs?\b|\bmacbooks?\b|\bimacs?\b|\bapple\b/;

function answerMac(q: string, ctx: OneZeroChangesContext): string | null {
  if (!MAC.test(q)) return null;
  const { lang } = ctx;
  const out = isOut(ctx);
  return lang === "en"
    ? answer(
        [
          out ? "Yes: since 1.0 the game runs on macOS." : "Yes: with 1.0, on December 11, the game comes to macOS.",
          "• It works with GGG's own client and with Steam.",
          "• Which Mac you need, the notes don't say.",
        ],
        [wordForWord([NOTES.macos], lang)],
        lang,
      )
    : answer(
        [
          out ? "Sí: desde la 1.0 el juego funciona en macOS." : "Sí: con la 1.0, el 11 de diciembre, el juego llega a macOS.",
          "• Vale con el cliente propio de GGG y con Steam.",
          "• Qué Mac hace falta, las notas no lo dicen.",
        ],
        [wordForWord([NOTES.macos], lang)],
        lang,
      );
}

const ENGLISH_NAMES = /\b(?:nombres?|names?|objetos?|items?|equipo)\b.*\b(?:ingles|english)\b|\b(?:ingles|english)\b.*\b(?:nombres?|names?|objetos?|items?)\b/;
const GAME_OPTION =
  /\bpuedo\b|\bse puede\b|\bpuedes\b|\bopcion\b|\bponer\b|\bpongo\b|\bver\b|\bmostrar\b|\bcan i\b|\bcan you\b|\boption\b|\bshow\b|\bdisplay\b|\bsetting\b|\bajuste\b/;
/** «¿Por qué los objetos salen en inglés?» pregunta por esta web, no por la opción del juego. */
const WHY = /\bpor que\b|\bwhy\b/;

function answerEnglishNames(q: string, ctx: OneZeroChangesContext): string | null {
  if (!ENGLISH_NAMES.test(q) || !GAME_OPTION.test(q) || WHY.test(q)) return null;
  const { lang } = ctx;
  return lang === "en"
    ? answer(
        [
          `${since(ctx)}, yes: the game has an option to show item names in English while you play in another language.`,
          "• Handy for looking an item up in guides, wikis and trade, which are mostly in English.",
          "• Where the option sits in the menu, the notes don't say.",
        ],
        [wordForWord([NOTES.englishNames], lang)],
        lang,
      )
    : answer(
        [
          `${since(ctx)}, sí: el juego trae una opción para ver los nombres de los objetos en inglés aunque juegues en español.`,
          "• Sirve para buscar un objeto en guías, wikis y el mercado, que casi siempre van en inglés.",
          "• Dónde está la opción en el menú, las notas no lo dicen.",
        ],
        [wordForWord([NOTES.englishNames], lang)],
        lang,
      );
}

const DEATH_RECAP = /\bdeath recap\b|\bresumen de (?:la |mi )?muerte\b/;

function answerDeathRecap(q: string, ctx: OneZeroChangesContext): string | null {
  if (!DEATH_RECAP.test(q)) return null;
  const { lang } = ctx;
  return lang === "en"
    ? answer(
        [`${since(ctx)}, the game adds “Death Recap”, a new screen.`, "• The notes say only that: what it shows, they don't tell."],
        [wordForWord([NOTES.deathRecap], lang)],
        lang,
      )
    : answer(
        [`${since(ctx)} el juego añade «Death Recap» (resumen de la muerte), una pantalla nueva.`, "• Las notas solo dicen eso: qué enseña, no lo cuentan."],
        [wordForWord([NOTES.deathRecap], lang)],
        lang,
      );
}

// ---------------------------------------------------------------------------
// Todas, por orden
// ---------------------------------------------------------------------------

/** La primera que reconozca la pregunta (ya normalizada y con un espacio a cada lado), o null. */
export function answerOneZeroChanges(q: string, ctx: OneZeroChangesContext): string | null {
  return (
    answerRenames(q, ctx) ??
    answerShields(q, ctx) ??
    answerFlasks(q, ctx) ??
    answerCrit(q, ctx) ??
    answerSpellGemLevels(q, ctx) ??
    answerBleedAndIgnite(q, ctx) ??
    answerCompanions(q, ctx) ??
    answerMac(q, ctx) ??
    answerEnglishNames(q, ctx) ??
    answerDeathRecap(q, ctx)
  );
}
