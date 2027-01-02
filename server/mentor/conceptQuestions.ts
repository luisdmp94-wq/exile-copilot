/**
 * Preguntas reales que el Mentor no supo contestar el 13 y el 14-12-2026
 * (estadísticas, «Preguntas que el Mentor no supo contestar»):
 *
 * - «como enseño el personaje», «como lo enseño»: los tres caminos para
 *   meterlo, con botones que llevan allí (`actions` de la respuesta);
 * - «item level»: qué es el nivel de objeto, con un ejemplo de la tabla de
 *   modificadores del juego;
 * - «que significan los tiers de las gemas»: los grados I–V de las
 *   asistencias y el nivel de las gemas de habilidad;
 * - «What game mode gives the fastest XP?»: lo que dice la ayuda del propio
 *   juego sobre Estándar, Hardcore y Solo Self-Found;
 * - «E»: una letra suelta no es una pregunta; se dice qué se puede preguntar.
 *
 * Sin IA. Cada dato sale de los archivos del juego (textos de su ayuda, tabla
 * de modificadores, datos de gemas) y lo que no se sabe se dice.
 */
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import type { CharacterProfile } from "../../shared/domain.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import type { MentorAnswerAction } from "../../shared/mentorQuery.js";
import { looksLikePastedPobCode } from "../../shared/pobCodeDetect.js";
import { isRetiredSupport, RETIRED_SUPPORTS_1_0, retiredSupportFate } from "../../shared/retiredSupports.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { localizeSkill, localizeSupport } from "../advice/gemLocale.js";
import type { GemKnowledge } from "./gemQuestion.js";
import { loadItemModPool, type ItemModPool } from "./itemModPool.js";

// ---------------------------------------------------------------------------
// Código de Path of Building 2 enviado como pregunta (cortado a 500 letras)
// ---------------------------------------------------------------------------

export const PASTED_POB_ACTIONS: readonly MentorAnswerAction[] = ["character-pob"];

/**
 * Si el código de PoB2 llega al servidor como pregunta (p. ej. desde el chip de
 * portapapeles de un teclado móvil que no dispara `paste`, cortado a 500
 * letras), no se apunta como pregunta sin respuesta: se explica qué pasó y se
 * ofrece el botón del importador completo.
 */
export function answerPastedPobCodeQuestion(rawQuestion: string, lang: AdviceLang): string | null {
  if (!looksLikePastedPobCode(rawQuestion)) return null;
  return lang === "en"
    ? "That's a Path of Building 2 character code, and this question box cut it short at 500 characters. Open the PoB2 importer with the button below and paste the full code there so I can load your whole character."
    : "Eso es un código de personaje de Path of Building 2, y esta caja de preguntas lo ha cortado a 500 letras. Abre el importador de PoB2 con el botón de abajo y pégalo entero allí para cargar tu personaje.";
}

// ---------------------------------------------------------------------------
// «¿Cómo te enseño mi personaje?»
// ---------------------------------------------------------------------------

const SHOW_VERBS =
  "(?:ensen\\w*|muestr\\w*|mostrar\\w*|meto|meter\\w*|mete|cargo|cargar\\w*|carga|subo|subir\\w*|importo|importar\\w*|paso|pasar\\w*|pongo|poner\\w*|anado|anadir\\w*|agrego|agregar\\w*|copio(?: y pego)?|copiar(?: y pegar)?|pego|pegar\\w*)";
const SHOW_PRONOUN_VERBS =
  "(?:ensen\\w*|muestr\\w*|mostrar\\w*|meto|meter\\w*|mete|cargo|cargar\\w*|carga|subo|subir\\w*|importo|importar\\w*|paso|pasar\\w*|pongo|poner\\w*|anado|anadir\\w*|agrego|agregar\\w*|copio(?: y pego)?|copiar(?: y pegar)?)";
const SHOW_TARGETS_ES =
  "(?:personaje|pj|build|char|char(?:ac|ca|ach|c)ter|pob2?|codigo(?: de pob2?)?|(?:nivel|lvl|level) ?\\d+|bruja|hechicera|guerrero|monje|mercenario|exploradora|cazadora|druida|duelista|sombra)";
const SHOW_VERBS_EN =
  "(?:show|load|import|add|upload|enter|put in|give you|share|copy(?: (?:and )?paste)?|paste)";
const SHOW_TARGETS_EN =
  "(?:char(?:ac|ca|ach|c)ter|build|char|pob2?(?: code)?|code|(?:lvl|level|lv) ?\\d+|witch|sorceress|warrior|monk|mercenary|ranger|huntress|druid|duelist|shadow)";
const SHOW_CHARACTER: RegExp[] = [
  // «¿cómo enseño el personaje?», «¿dónde meto mi build?», «¿cómo copio y pego mi nivel 70?»
  new RegExp(`^(?:y )?(?:como|donde|por donde) (?:(?:te|le|se) )?(?:puedo )?${SHOW_VERBS} (?:(?:a )?(?:el|mi|un|tu) )?${SHOW_TARGETS_ES}\\b`),
  // «¿puedo importar mi personaje aquí?», «¿se puede cargar mi build?»
  new RegExp(`^(?:se puede|puedo) ${SHOW_VERBS} (?:(?:a )?(?:el|mi|un|tu) )?${SHOW_TARGETS_ES}\\b`),
  // «¿cómo lo enseño?»: en la web, «lo» es el personaje («Enséñame tu personaje»).
  new RegExp(`^(?:y )?(?:como|donde) (?:(?:te|se) )?(?:lo|la) (?:puedo )?${SHOW_PRONOUN_VERBS}$`),
  // «how do i copy paste my lvl 70», «where do i paste my pob2 code»
  new RegExp(`^(?:how|where) (?:do|can|should) i ${SHOW_VERBS_EN} (?:you )?(?:(?:my|a|the) )?${SHOW_TARGETS_EN}\\b`),
  // «can i import my charcater into this site?», «is there a way to load my build?»
  new RegExp(`^(?:can|could|may) i ${SHOW_VERBS_EN} (?:you )?(?:(?:my|a|the) )?${SHOW_TARGETS_EN}\\b`),
  new RegExp(`^(?:is it possible to|is there a way to) ${SHOW_VERBS_EN} (?:(?:my|a|the) )?${SHOW_TARGETS_EN}\\b`),
  /^how (?:do|can|should) i (?:show|load|import|add|upload|share|copy(?: (?:and )?paste)?|paste) (?:it|that)$/,
];

export function isShowCharacterQuestion(normalizedQuestion: string): boolean {
  if (/\bsub\w*\b.*\bde nivel\b/.test(normalizedQuestion)) return false;
  return SHOW_CHARACTER.some((pattern) => pattern.test(normalizedQuestion));
}

/** Los botones de la respuesta, en el orden del texto. */
export const SHOW_CHARACTER_ACTIONS: readonly MentorAnswerAction[] = ["character-manual", "character-screenshot", "character-pob"];

export function answerShowCharacterQuestion(normalizedQuestion: string, lang: AdviceLang): string | null {
  if (!isShowCharacterQuestion(normalizedQuestion)) return null;
  return lang === "en"
    ? [
        "Three ways to show me your character:",
        "• By hand, in a minute: class, level and skills.",
        "• With a screenshot: in “Check your character”, paste a screenshot of the character sheet (C key) or the skills window.",
        "• With your Path of Building 2 code: you can paste it right into this box or open the button below (it brings gear, tree and skills).",
        "The game itself only copies single items (Ctrl+Alt+C), not the whole character. Pick one with the buttons below.",
      ].join("\n")
    : [
        "Tienes tres formas de enseñarme tu personaje:",
        "• A mano, en un minuto: clase, nivel y habilidades.",
        "• Con una captura: en «Revisa tu personaje», pega una captura de la hoja del personaje (tecla C) o de la ventana de habilidades.",
        "• Con tu código de Path of Building 2: puedes pegarlo directamente en esta caja o abrir el botón de abajo (trae equipo, árbol y habilidades).",
        "El juego solo copia piezas sueltas (Ctrl+Alt+C), no el personaje entero. Elige uno con los botones de abajo.",
      ].join("\n");
}

// ---------------------------------------------------------------------------
// «Have you got my character settings?» / «¿Tienes mi personaje cargado?»
// ---------------------------------------------------------------------------

const HAS_CHARACTER_PATTERNS: readonly RegExp[] = [
  /^(?:have you got|do you have|can you see|do you see|did you get|did you load|are you seeing|are you using) (?:my )?(?:char(?:ac|ca|ach|c)ter|char|build|profile|pob2?)(?: (?:settings|data|info|stats|gear|sheet|details))?(?: (?:loaded|saved|yet|right now|now))?$/,
  /^(?:tienes|ves|puedes ver|has cargado|cargaste|te llega|usas) (?:los datos de |la configuracion de |los ajustes de )?(?:mi )?(?:personaje|pj|build|perfil|pob2?)(?: (?:cargado|guardado|ya|ahora|ahora mismo))?$/,
];

export function answerHasCharacterQuestion(
  normalizedQuestion: string,
  profile: CharacterProfile,
  lang: AdviceLang,
): { answer: string; actions?: readonly MentorAnswerAction[] } | null {
  if (!HAS_CHARACTER_PATTERNS.some((pattern) => pattern.test(normalizedQuestion))) return null;
  const en = lang === "en";
  if (isVisitorProfile(profile)) {
    return {
      answer: en
        ? [
            "No, I don't have a character loaded yet. Three ways to show me yours:",
            "• By hand, in a minute: class, level and skills.",
            "• With a screenshot: paste the character sheet (C key) or the skills window.",
            "• With your Path of Building 2 code: paste it right into this box or use the button below.",
          ].join("\n")
        : [
            "No, todavía no tengo ningún personaje cargado. Tienes tres formas de enseñarme el tuyo:",
            "• A mano, en un minuto: clase, nivel y habilidades.",
            "• Con una captura: pega la hoja del personaje (tecla C) o la ventana de habilidades.",
            "• Con tu código de Path of Building 2: pégalo directamente en esta caja o usa el botón de abajo.",
          ].join("\n"),
      actions: SHOW_CHARACTER_ACTIONS,
    };
  }
  const hasLevel = profile.level > 0 && profile.levelSource !== "placeholder";
  const whoParts = [
    profile.name?.trim() || null,
    profile.ascendancy?.trim() || profile.characterClass?.trim() || null,
    hasLevel ? (en ? `level ${profile.level}` : `nivel ${profile.level}`) : null,
  ].filter((part): part is string => part !== null);
  const who = whoParts.length > 0 ? whoParts.join(", ") : en ? "your character" : "tu personaje";
  const counts = en
    ? `${profile.skills.length} skills, ${profile.items.length} gear pieces and ${profile.passives.allocated.length} passive nodes`
    : `${profile.skills.length} habilidades, ${profile.items.length} piezas de equipo y ${profile.passives.allocated.length} nodos del árbol`;
  return {
    answer: en
      ? `Yes, I have your character loaded: ${who} (${counts}). I don't read PoE2 live, so if you changed anything in-game, update it under “Your character”.`
      : `Sí, tengo tu personaje cargado: ${who} (${counts}). No leo PoE2 en directo, así que si cambiaste algo en el juego, actualízalo en «Tu personaje».`,
  };
}

// ---------------------------------------------------------------------------
// «bloodlust non esiste» / «no encuentro bloodlust» / gemas retiradas
// ---------------------------------------------------------------------------

const MISSING_GEM_SUFFIX_RE =
  /^(.+?) (?:non esiste|no existe|doesnt exist|does not exist|doesn t exist|is gone|is missing|was removed|not found|not in (?:the )?game|no esta|no sale|no aparece|ya no existe|ya no esta)$/;
const MISSING_GEM_PREFIX_RE =
  /^(?:no encuentro|donde esta|donde consigo|donde sale|por que no esta|por que no sale|por que no aparece|por que no encuentro|i cant find|i can t find|cant find|can t find|cannot find|where is|why isnt|why isn t|why is) (.+?)(?: in (?:the )?game| en el juego| anymore| ya| not in (?:the )?game| missing| gone)?$/;
const MISSING_GEM_ARTICLES = /^(?:(?:the|a|an|la|el|las|los|un|una)\s+)+/;
const MISSING_GEM_WORDS = /^(?:(?:gems?|supports?|skills?|gemas?|asistencias?|habilidad(?:es)?)\s+(?:de\s+)?)+/;
const gemKey = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

function extractMissingGemName(normalizedQuestion: string): string | null {
  const match = MISSING_GEM_SUFFIX_RE.exec(normalizedQuestion) ?? MISSING_GEM_PREFIX_RE.exec(normalizedQuestion);
  if (!match?.[1]) return null;
  const cleaned = match[1]
    .trim()
    .replace(MISSING_GEM_ARTICLES, "")
    .replace(MISSING_GEM_WORDS, "")
    .replace(MISSING_GEM_ARTICLES, "")
    .trim();
  if (!cleaned || cleaned.split(" ").length > 5) return null;
  return cleaned;
}

export function answerGemMissingQuestion(gems: GemKnowledge | null, rawQuestion: string, lang: AdviceLang): string | null {
  const normalized = normalizeQuestion(rawQuestion);
  const candidate = extractMissingGemName(normalized);
  if (!candidate) return null;
  const en = lang === "en";

  // 1) ¿Es una asistencia retirada oficialmente en la 1.0?
  if (isRetiredSupport(candidate)) {
    const wantedKey = gemKey(candidate);
    const group = RETIRED_SUPPORTS_1_0.find((entry) => entry.names.some((name) => gemKey(name) === wantedKey));
    const displayName = group?.names.find((name) => gemKey(name) === wantedKey) ?? candidate;
    const fate = retiredSupportFate(candidate);
    const fateNote =
      fate === "elemental-penetration"
        ? en
          ? " Existing copies were converted into Elemental Penetration Support."
          : " Las copias que ya existían se convirtieron en la nueva asistencia de penetración elemental (Elemental Penetration)."
        : fate === "break-endurance"
          ? en
            ? " Existing copies now grant the same benefit as Break Endurance."
            : " Las copias que ya existían dan ahora el mismo efecto que Break Endurance."
          : fate === "deleted"
            ? en
              ? " Existing copies are deleted on login."
              : " Las copias existentes se borran al entrar al juego."
            : "";
    const lead = en
      ? `${displayName} can no longer be obtained since update 1.0.${fateNote}`
      : `${displayName} ya no se puede conseguir desde la actualización 1.0.${fateNote}`;
    const detail = [
      group ? (en ? `Official 1.0 note: “${group.quote}”` : `Nota oficial 1.0: «${group.quote}»`) : null,
      en ? "Source: official Path of Exile 2 1.0 patch notes. No AI." : "Fuente: notas oficiales del parche 1.0 de Path of Exile 2. Sin IA.",
    ].filter((line): line is string => line !== null);
    return foldedMentorAnswer(lead, detail.join("\n"), lang);
  }

  // 2) ¿Existe en el catálogo de gemas del juego?
  if (!gems) return null;
  const catalog = [
    ...gems.data.supports.map((support) => ({ gem: support, support: true as const })),
    ...gems.data.skills.map((skill) => ({ gem: skill, support: false as const })),
  ];
  const entry = catalog.find((item) => {
    const english = item.support
      ? localizeSupport(item.gem, "en", gems.locale).name
      : localizeSkill(item.gem, "en", gems.locale).name;
    return [item.gem.name, english].map(normalizeQuestion).includes(candidate);
  });
  if (!entry) return null;

  const localized = entry.support ? localizeSupport(entry.gem, lang, gems.locale) : localizeSkill(entry.gem, lang, gems.locale);
  const englishName = entry.support
    ? localizeSupport(entry.gem, "en", gems.locale).name
    : localizeSkill(entry.gem, "en", gems.locale).name;
  const sharesSpanishName = !en && catalog.filter((item) => item.gem.name === entry.gem.name).length > 1;
  const shownName = sharesSpanishName && englishName !== localized.name ? `${localized.name} (${englishName})` : localized.name;
  const gradeLabel = entry.gem.grade !== null ? ROMAN[entry.gem.grade] ?? String(entry.gem.grade) : null;
  const kind = entry.support
    ? en
      ? `a support gem${gradeLabel ? ` (tier ${gradeLabel})` : ""}`
      : `una gema de asistencia${gradeLabel ? ` (grado ${gradeLabel})` : ""}`
    : en
      ? "a skill gem"
      : "una gema de habilidad";
  const lead = en
    ? `${shownName} is in the game's files as ${kind}. ${localized.description}`
    : `${shownName} aparece en los archivos del juego como ${kind}. ${localized.description}`;
  const detail = en
    ? [
        `• In the gem-cutting screen, uncheck the “Recommended” filter at the bottom to see all gems and check that your uncut gem is at least the required tier${gradeLabel ? ` (${gradeLabel})` : ""}.`,
        "• Some gems present in the game files don't have a direct engraving source in this patch, and I can't confirm from the files alone whether it can be cut right now.",
        "Source: the game's gem files. No AI.",
      ].join("\n")
    : [
        `• En la pantalla de tallado, desmarca el filtro «Recomendadas» abajo para ver todas las gemas y revisa que tu gema sin tallar llegue al grado mínimo${gradeLabel ? ` (${gradeLabel})` : ""}.`,
        "• Algunas gemas que están en los archivos del juego no tienen forma de tallado directa en este parche, y desde los archivos no puedo confirmar si se puede tallar ahora mismo.",
        "Fuente: los archivos de gemas del juego. Sin IA.",
      ].join("\n");
  return foldedMentorAnswer(lead, detail, lang);
}

// ---------------------------------------------------------------------------
// «Item level»
// ---------------------------------------------------------------------------

const ITEM_LEVEL = /\b(?:item ?level|ilvl|ilevel|nivel (?:de|del) (?:objeto|item|la pieza)|niveles (?:de|del) (?:objeto|item))\b/;
/** Pide qué es, no «¿qué nivel de objeto necesita…?» ni «mi arma es de nivel de objeto 9». */
const ASKS_MEANING =
  /^(?:y )?(?:que|q) (?:es|son|significa|significan|quiere decir|hace|sirve)\b|^para que sirve|^(?:what|wat) (?:is|are|does|do)\b|^(?:explain|explica|explicame|meaning|define)\b|\bque significa\b|\bwhat (?:is|does) .* mean\b|\bmeaning of\b|\bcomo funciona\b|\bhow does .* work\b/;
const NUMBER = /\b\d+\b/;

function isItemLevelQuestion(q: string): boolean {
  if (!ITEM_LEVEL.test(q) || NUMBER.test(q)) return false;
  // «item level», «ilvl?», «nivel de objeto»: el término solo.
  const bare = q.replace(/^(?:el|la|the|y)\s+/, "");
  return ASKS_MEANING.test(q) || ITEM_LEVEL.exec(bare)?.[0] === bare;
}

/** El ejemplo: la vida máxima de un casco, con su mejor grado y el más bajo, de la tabla de modificadores del juego. */
function itemLevelExample(pool: ItemModPool | null, lang: AdviceLang): string | null {
  const mod = pool?.classes.Helmet?.mods.find((entry) => entry.key === "+# to maximum life");
  if (!mod) return null;
  const low = /\([\d.—–-]+\)|\d+/.exec(mod.lowEn)?.[0];
  if (lang === "en") {
    return `• An example from the game: on a helmet, maximum Life has ${mod.tiers} tiers. The best one, ${mod.en}, needs item level ${mod.level}; the lowest gives ${mod.lowEn}.`;
  }
  const lowEs = low ? mod.keyEs.replace("#", low).replace(/^\+?/, "+") : null;
  return `• Un ejemplo del juego: en un casco, la vida máxima tiene ${mod.tiers} grados. El mejor, ${mod.es}, pide nivel de objeto ${mod.level}${lowEs ? `; el más bajo da ${lowEs}` : ""}.`;
}

export function answerItemLevelQuestion(normalizedQuestion: string, lang: AdviceLang, pool = loadItemModPool()): string | null {
  if (!isItemLevelQuestion(normalizedQuestion)) return null;
  const en = lang === "en";
  const example = itemLevelExample(pool, lang);
  const lead = en
    ? "Item level decides which modifiers can roll on an item: every tier of a modifier needs a minimum item level. A low item level item never gets the high tiers, not even with orbs. You see it on the item when you hover over it, and it depends on where it dropped: higher-level areas and monsters drop higher-level items."
    : "El nivel de objeto decide qué modificadores pueden salir en una pieza: cada grado de un modificador pide un nivel de objeto mínimo. Una pieza de nivel bajo nunca trae los grados altos, ni usando orbes. Lo ves en la pieza al pasar el ratón, y depende de dónde cayó: las zonas y los monstruos de más nivel sueltan piezas de más nivel.";
  const detail = [
    example,
    en
      ? "• Uncut gems also have a level, and the game asks for it: “Level X Uncut Gem required to Engrave”."
      : "• Las gemas sin tallar también tienen nivel, y el juego lo pide: «Necesitas una gema sin tallar de nivel X para grabarla».",
    en
      ? `Source: the game files${pool ? ` (${pool.patch})` : ""}: its modifier table and its texts. No AI.`
      : `Fuente: los archivos del juego${pool ? ` (${pool.patch})` : ""}: su tabla de modificadores y sus textos. Sin IA.`,
  ].filter((line): line is string => line !== null);
  return foldedMentorAnswer(lead, detail.join("\n"), lang);
}

// ---------------------------------------------------------------------------
// «¿Qué significan los tiers de las gemas?»
// ---------------------------------------------------------------------------

const TIER_WORD = /\b(?:tiers?|grados?|niveles?|nivel|levels?|rangos?|ranks?|numeros romanos|roman numerals)\b/;
const GEM_WORD = /\b(?:gemas?|gems?|asistencias?|supports?|soportes?)\b/;

function isGemTierQuestion(q: string): boolean {
  if (!TIER_WORD.test(q) || !GEM_WORD.test(q) || NUMBER.test(q)) return false;
  // «¿Qué gema de nivel alto me pongo?» no pide qué son: solo si pregunta el significado.
  return ASKS_MEANING.test(q) || /^(?:los |las |the )?(?:tiers?|grados?|niveles?|levels?) (?:de (?:las |la )?)?(?:gemas?|gems?|asistencias?|supports?)$/.test(q) || /^(?:gem|support) (?:tiers?|levels?)$/.test(q);
}

/**
 * Niveles de las gemas sin tallar que trae el juego (tabla `BaseItemTypes`:
 * «Gema de habilidad sin tallar (nivel 1)» … «(nivel 20)»), leídos el 14-12-2026.
 */
const UNCUT_LEVELS = { skill: [1, 20], support: [1, 5], spirit: [4, 20] } as const;
const ROMAN = ["", "I", "II", "III", "IV", "V"];

/**
 * Una asistencia con grados I, II y III cuyo nivel sube con el número
 * (Encadenamiento I, II, III), para el ejemplo. Algunas familias del juego
 * no siguen ese orden (Legión infernal III pide nivel 1): esas no sirven.
 */
function tierExample(gems: GemKnowledge, lang: AdviceLang): string | null {
  const families = new Map<string, Array<{ name: string; grade: number; tier: number }>>();
  for (const support of gems.data.supports) {
    const match = /^(.+) (I{1,3}|IV|V)$/.exec(support.name);
    if (!match || support.grade === null) continue;
    const list = families.get(match[1]!) ?? [];
    list.push({ name: support.name, grade: support.grade, tier: ROMAN.indexOf(match[2]!) });
    families.set(match[1]!, list);
  }
  const ordered = [...families.entries()]
    .map(([base, list]) => ({ base, list: list.sort((a, b) => a.tier - b.tier) }))
    .filter(({ list }) => list.length >= 3 && list[0]!.tier === 1 && list.every((entry, index) => index === 0 || entry.grade > list[index - 1]!.grade));
  // Encadenamiento, si está: la conoce todo el mundo.
  const family = (ordered.find(({ base }) => base === "Encadenamiento") ?? ordered[0])?.list;
  if (!family) return null;
  const sorted = family.slice(0, 3);
  const english = (name: string) => {
    const support = gems.data.supports.find((entry) => entry.name === name);
    return support ? (gems.locale.entries.get(support.slug)?.name ?? name) : name;
  };
  const parts = sorted.map((entry, index) => {
    const tier = ROMAN[entry.grade] ?? String(entry.grade);
    if (lang === "en") return index === 0 ? `${english(entry.name)} needs tier ${tier}` : `${english(entry.name)} tier ${tier}`;
    return index === 0 ? `${entry.name} pide grado ${tier}` : `${entry.name} grado ${tier}`;
  });
  const last = parts.pop()!;
  return `${parts.join(", ")} ${lang === "en" ? "and" : "y"} ${last}.`;
}

export function answerGemTierQuestion(gems: GemKnowledge | null, normalizedQuestion: string, lang: AdviceLang): string | null {
  if (!gems || !isGemTierQuestion(normalizedQuestion)) return null;
  const en = lang === "en";
  const example = tierExample(gems, lang);
  const supportGrades = new Map<number, number>();
  for (const support of gems.data.supports) {
    if (support.grade !== null) supportGrades.set(support.grade, (supportGrades.get(support.grade) ?? 0) + 1);
  }
  const skillGrades = [...new Set(gems.data.skills.map((skill) => skill.grade).filter((grade): grade is number => grade !== null))].sort((a, b) => a - b);
  const [skillLow, skillHigh] = UNCUT_LEVELS.skill;
  const [supportLow, supportHigh] = UNCUT_LEVELS.support;
  const lead = en
    ? [
        "Gems have two different numbers:",
        `• Support gems: uncut ones go from level ${supportLow} to ${supportHigh} (tiers ${ROMAN[supportLow]} to ${ROMAN[supportHigh]}), and each support needs a minimum tier to cut it. Some come in versions with a number in the name: the higher number does more but needs a higher tier${example ? `. ${example}` : "."}`,
        `• Skill gems: level ${skillLow} to ${skillHigh}. Each skill needs an uncut skill gem of a minimum level to cut it, and the higher the gem's level, the stronger it is: its numbers go up from level 1 to 20.`,
      ].join("\n")
    : [
        "Las gemas tienen dos números distintos:",
        `• Gemas de asistencia: las sin tallar van del nivel ${supportLow} al ${supportHigh} (grados ${ROMAN[supportLow]} a ${ROMAN[supportHigh]}), y cada asistencia pide un grado mínimo para tallarla. Algunas tienen versiones con número en el nombre: la de número alto hace más, pero pide más grado${example ? `. ${example}` : "."}`,
        `• Gemas de habilidad: nivel ${skillLow} a ${skillHigh}. Cada habilidad pide una gema de habilidad sin tallar de un nivel mínimo para tallarla, y cuanto más nivel tiene la gema, más fuerte: sus números suben del nivel 1 al 20.`,
      ].join("\n");
  const counts = [...supportGrades.entries()].sort((a, b) => a[0] - b[0]).map(([grade, count]) => `${ROMAN[grade] ?? grade}: ${count}`);
  const [spiritLow, spiritHigh] = UNCUT_LEVELS.spirit;
  const detail = en
    ? [
        `• Supports by tier: ${counts.join(", ")}.`,
        `• Minimum level to cut a skill: ${skillGrades.join(", ")}.`,
        `• Spirit gems (persistent skills) come uncut from level ${spiritLow} to ${spiritHigh}.`,
        "• The game says it like this: “Level X Uncut Gem required to Engrave”.",
        "• A gem you no longer use can be reshaped into an uncut gem of the same level.",
        "Source: the game files. No AI.",
      ]
    : [
        `• Asistencias de cada grado: ${counts.join(", ")}.`,
        `• Nivel mínimo para tallar una habilidad: ${skillGrades.join(", ")}.`,
        `• Las gemas de espíritu (habilidades persistentes) salen sin tallar del nivel ${spiritLow} al ${spiritHigh}.`,
        "• El juego lo dice así: «Necesitas una gema sin tallar de nivel X para grabarla».",
        "• Una gema que ya no usas se puede remodelar en una gema sin tallar del mismo nivel.",
        "Fuente: los archivos del juego. Sin IA.",
      ];
  return foldedMentorAnswer(lead, detail.join("\n"), lang);
}

// ---------------------------------------------------------------------------
// «What game mode gives the fastest XP?»
// ---------------------------------------------------------------------------

const MODE_WORD = /\b(?:modos?|mode|modes|ligas?|leagues?|hardcore|hc|ssf|solo self found|estandar|standard|softcore|sc)\b/;
const XP_WORD = /\b(?:xp|exp|experiencia|experience|subir de nivel|level(?:ing|ling)? up|leveling|levelling|nivelar|subo de nivel)\b/;

function isModeXpQuestion(q: string): boolean {
  return MODE_WORD.test(q) && XP_WORD.test(q);
}

export function answerModeXpQuestion(normalizedQuestion: string, lang: AdviceLang): string | null {
  if (!isModeXpQuestion(normalizedQuestion)) return null;
  if (lang === "en") {
    return foldedMentorAnswer(
      "No game mode gives more experience. The game's own help says it: “There is no tangible benefit to playing Hardcore or SSF -- only the prestige.” What does change is dying: in Standard, at higher levels you lose part of your experience when you die (you can't lose a level); in Hardcore one death sends the character to Standard.",
      [
        "• What does give more experience, according to the game: Enlightening Shrines (“cause you to gain increased Experience”) and stronger monsters (every 2% increased Monster Effectiveness gives 1% more experience).",
        "• Which zones give the most experience per hour: I have no data on that and I won't make it up. For the campaign, following your act's route without detours is the fastest way: it's in the act guides.",
        "• Where to read it in the game: its help, under “Standard, Hardcore and Solo Self-Found”.",
        "Source: the game's own texts. No AI.",
      ].join("\n"),
      lang,
    );
  }
  return foldedMentorAnswer(
    "Ningún modo da más experiencia. Lo dice la ayuda del propio juego: «No hay ninguna ventaja especial por jugar en Hardcore o Solo Self-Found: solo el prestigio». Lo que cambia es morir: en Estándar, a niveles altos pierdes una parte de tu experiencia al morir (sin bajar de nivel); en Hardcore, una muerte y el personaje pasa a Estándar.",
    [
      "• Lo que sí da más experiencia, según el juego: los santuarios de instrucción («hacen que ganes experiencia aumentada») y los monstruos más fuertes (cada 2% de efectividad de los monstruos da un 1% más de experiencia).",
      "• Qué zonas dan más experiencia por hora: de eso no tengo datos y no me lo invento. En la campaña, lo más rápido es seguir la ruta de tu acto sin desvíos: está en las guías de los actos.",
      "• Dónde leerlo en el juego: en su ayuda, en «Estándar, Hardcore y Solo Self-Found».",
      "Fuente: los textos del propio juego. Sin IA.",
    ].join("\n"),
    lang,
  );
}

// ---------------------------------------------------------------------------
// «E»
// ---------------------------------------------------------------------------

/** Una letra suelta, dos, o solo signos: no hay pregunta que contestar. */
export function isTooShortQuestion(question: string): boolean {
  const letters = normalizeQuestion(question).replace(/[^a-z]/g, "");
  const digits = normalizeQuestion(question).replace(/[^0-9]/g, "");
  return letters.length <= 2 && digits.length === 0 && !/^(?:hi|yo|ok)$/.test(letters);
}

export function answerTooShortQuestion(question: string, lang: AdviceLang): string | null {
  if (!isTooShortQuestion(question)) return null;
  return lang === "en"
    ? [
        "Write your question in a few words and I'll answer with the game's data. For example:",
        "• Which build should I start with?",
        "• How do I beat the act 1 boss?",
        "• What is item level?",
      ].join("\n")
    : [
        "Escríbeme tu duda con unas palabras y te contesto con los datos del juego. Por ejemplo:",
        "• ¿Qué build me hago para empezar?",
        "• ¿Cómo mato al jefe del acto 1?",
        "• ¿Qué es el nivel de objeto?",
      ].join("\n");
}
