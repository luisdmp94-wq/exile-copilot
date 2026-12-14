import { z } from "zod";
import { isRetiredSupport } from "./retiredSupports.js";

/**
 * «¿Qué gema de asistencia le pongo a esta habilidad?»
 *
 * Las reglas filtran y eligen con los datos del juego (etiquetas, grado,
 * atributo, lo que dice la propia descripción de la asistencia y la build del
 * jugador). La IA, si está activa, solo redacta el porqué de lo ya elegido:
 * no puede proponer ni cambiar ninguna gema.
 */

export const GemAttributeSchema = z.enum(["Fue", "Des", "Int"]);
export type GemAttribute = z.infer<typeof GemAttributeSchema>;

export const GemSkillSchema = z.object({
  slug: z.string(),
  name: z.string(),
  /** `null` en las habilidades de dos atributos (ballesta, bastón, formas…). */
  attribute: GemAttributeSchema.nullable(),
  grade: z.number().int().nullable(),
  tags: z.array(z.string()),
  /**
   * En qué grupos sale la habilidad al tallar una gema sin tallar: la columna
   * «Arma» de la tabla de tallado de poe2db («Maza», «Arco», «Lanza»,
   * «Ocultismo»…; alguna sale en dos) y «Espíritu» para las de su lista de
   * gemas de espíritu. Vacío: no se talla (la da un arma o una ascendencia).
   */
  cutGroups: z.array(z.string()).optional(),
  reserve: z.string().nullable(),
  description: z.string(),
  effects: z.array(z.string()),
  /**
   * Gema del avance de la 1.0 (`server/advice/gemPreview.ts`): aún no está en
   * los archivos del juego y solo hay texto en inglés.
   */
  preview: z.boolean().optional(),
});
export type GemSkill = z.infer<typeof GemSkillSchema>;

export const GemSupportSchema = GemSkillSchema.extend({
  // Una asistencia siempre tiene atributo: el jugador filtra por él.
  attribute: GemAttributeSchema,
  category: z.string().nullable(),
  lineage: z.boolean(),
  costMultiplier: z.string().nullable(),
});
export type GemSupport = z.infer<typeof GemSupportSchema>;

export const GemDataSchema = z.object({
  source: z.string(),
  /** Versión del juego de la que salen las gemas. Falta en un archivo escrito con el script antiguo (poe2db). */
  patch: z.string().optional(),
  fetchedAt: z.string(),
  skills: z.array(GemSkillSchema),
  supports: z.array(GemSupportSchema),
});
export type GemData = z.infer<typeof GemDataSchema>;

/**
 * Lo que la web ya sabe de la build del jugador (Expediente): el arquetipo que
 * escribió y lo que marcó como core o descartado en «Identidad de la build».
 * Es texto del jugador: orienta el orden, nunca es una instrucción.
 */
export const BuildContextSchema = z.object({
  archetype: z.string().trim().max(200).optional(),
  characterClass: z.string().trim().max(60).optional(),
  ascendancy: z.string().trim().max(60).optional(),
  core: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  discarded: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
});
export type BuildContext = z.infer<typeof BuildContextSchema>;

/** La build, traducida a lo que las reglas saben usar. */
export interface BuildTheme {
  /** Tipos de daño que nombra la build, como etiquetas del juego («Caos»). */
  elements: string[];
  /** La build se apoya en esbirros. */
  minions: boolean;
  /** La build nombra el veneno o el sangrado: el jugador ya cuenta con ellos. */
  ailments: string[];
  /** Textos core y descartados, normalizados. */
  core: string[];
  discarded: string[];
}

/**
 * Veneno y sangrado: ninguna habilidad los aplica por pegar con caos o con
 * físico; hace falta que ella misma lo diga o una asistencia que le dé la
 * probabilidad. Todo sobre texto ya normalizado.
 */
interface Ailment {
  id: "veneno" | "sangrado";
  /** La habilidad (o la build) habla de él. */
  theme: RegExp;
  /** La asistencia da la probabilidad de aplicarlo. */
  grants: RegExp;
  /** La asistencia solo mejora el que la habilidad ya aplique. */
  tunes: RegExp;
}

const AILMENTS: readonly Ailment[] = [
  {
    id: "veneno",
    theme: /venen|poison/,
    grants: /\d+% de probabilidad de envenenar|siempre envenena/,
    tunes:
      /venenos? (?:de|aplicados? por|que aplican?) las habilidades asistidas|duracion de veneno|magnitud del veneno|probabilidad base de envenenar|que pueden envenenar/,
  },
  {
    id: "sangrado",
    theme: /sangrado|bleed/,
    // El juego escribe «aplican una incisión»; poe2db escribía «aplican 1 incisiones».
    grants: /\d+% de probabilidad de aplicar sangrado|aplican (?:\d+|una) incision/,
    tunes:
      /sangrados? (?:de|aplicados? por|que aplican?) las habilidades asistidas|magnitud del sangrado|probabilidad base de (?:aplicar )?sangrado/,
  },
];

const THEME_ELEMENTS: Array<[RegExp, string]> = [
  [/caos|chaos|veneno|poison/, "Caos"],
  [/fuego|fire|igni/, "Fuego"],
  [/hielo|frio|cold|escarcha|congel/, "Hielo"],
  [/rayo|lightning|electr/, "Rayo"],
  [/fisic|physical|sangrado|bleed/, "Físico"],
];

export function buildTheme(build: BuildContext | undefined | null): BuildTheme {
  const core = (build?.core ?? []).map(normalizeGemText);
  const text = normalizeGemText([build?.archetype ?? "", ...(build?.core ?? [])].join(" "));
  return {
    elements: THEME_ELEMENTS.filter(([pattern]) => pattern.test(text)).map(([, tag]) => tag),
    minions: /esbirro|invoca|minion|summon|esqueleto|skelet/.test(text),
    ailments: AILMENTS.filter((ailment) => ailment.theme.test(text)).map((ailment) => ailment.id),
    core,
    discarded: (build?.discarded ?? []).map(normalizeGemText),
  };
}

const NO_THEME: BuildTheme = { elements: [], minions: false, ailments: [], core: [], discarded: [] };

/**
 * Hasta qué grado de asistencia enseñar cuando el jugador no dice el de su
 * gema sin tallar: el más alto que ya puede caerle a su nivel.
 *
 * Dato del juego (poe2db, 2-12-2026): la «Gema de asistencia sin tallar
 * (nivel N)» tiene su `DropLevel`, el nivel de zona desde el que cae:
 * 1, 16, 33, 45 y 55 para los grados I a V
 * (https://poe2db.tw/sp/Uncut_Support_Gem_(Level_2) y sus hermanas).
 * Antes no pasaba de grado II: a nivel 65 se escondían las de grado III a V.
 * Es «ya puede caerte», no «ya la tienes»: la respuesta lo avisa.
 */
export const SUPPORT_GRADE_DROP_LEVELS: readonly number[] = [1, 16, 33, 45, 55];

export function assumedMaxGrade(level: number | null): number {
  if (level === null) return 1;
  let grade = 1;
  SUPPORT_GRADE_DROP_LEVELS.forEach((dropLevel, index) => {
    if (level >= dropLevel) grade = index + 1;
  });
  return grade;
}

function mentions(labels: readonly string[], name: string): boolean {
  const wanted = normalizeGemText(name);
  return labels.some((label) => label.includes(wanted));
}

/** Cuánto sube una habilidad en el reparto por ser parte de la build. */
export function skillThemeBoost(skill: GemSkill, theme: BuildTheme): number {
  let boost = 0;
  if (mentions(theme.core, skill.name)) boost += 2;
  if (skill.tags.some((tag) => theme.elements.includes(tag))) boost += 2;
  if (theme.minions && skill.tags.includes("Esbirro")) boost += 1;
  return boost;
}

export interface SupportQuery {
  skill: GemSkill;
  /** Grado de la gema sin tallar: permite asistencias de ese grado o menor. */
  maxGrade: number;
  /** Atributos en los que al jugador le queda hueco de asistencia. */
  attributes: readonly GemAttribute[];
  /** Asistencias que esa habilidad ya lleva puestas. */
  socketed?: readonly string[];
  /** La build del jugador, si la web la conoce. */
  build?: BuildContext | null;
  /** Lo que el jugador cuenta que le pasa con la habilidad. */
  note?: string | null;
}

/**
 * Qué le hace la asistencia al daño de esta habilidad, leído de su texto:
 * `always`, lo sube siempre; `sometimes`, solo con una condición o solo una
 * parte (el golpe de una habilidad que vive de su daño por segundo); `none`,
 * da otra cosa. No es una cifra: nadie calcula aquí cuánto daño sale.
 */
export type DamageGain = "always" | "sometimes" | "none";

export interface SupportCandidate {
  support: GemSupport;
  /** Mayor = va antes. Solo ordena; no es una medida de daño. */
  score: number;
  /** Lo primero que mira el orden: ¿sube el daño que hace la habilidad? */
  gain: DamageGain;
}

/** Etiquetas que describen la asistencia pero no exigen nada a la habilidad. */
const SOFT_TAGS = new Set(["Duración", "Activación", "Compensación", "Condicional", "Linaje", "Sostenida", "Fases"]);
const ELEMENT_TAGS = new Set(["Físico", "Fuego", "Hielo", "Rayo", "Caos"]);

export function normalizeGemText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("es")
    .replace(/\s+/g, " ")
    .trim();
}

function isPersistentMinion(skill: GemSkill): boolean {
  return skill.tags.includes("Esbirro") && skill.tags.includes("Persistente");
}

function isPersistentBuff(skill: GemSkill): boolean {
  return skill.tags.includes("Efecto beneficioso") && skill.tags.includes("Persistente");
}

/**
 * Un efecto que se deja puesto y además pega cuando lo usas: «Portador de
 * plaga» guarda veneno y, al usarlo, lo suelta en una nova que inflige daño y
 * envenena. A esas sí les valen las asistencias de daño y de veneno (5-12-2026:
 * a la de Luis se le proponían «Claridad» y una de esbirros).
 */
function releasesOnUse(skill: GemSkill): boolean {
  return isPersistentBuff(skill) && dealsDamage(skill) && saysInOneSentence(skill, /\bal usar esta habilidad\b/);
}

/**
 * ¿La habilidad envenena siempre? («Siempre envenena al impactar», «envenena
 * como si los impactara», «aplica veneno necrótico… como si los impactara».)
 */
function alwaysPoisons(skill: GemSkill): boolean {
  return saysInOneSentence(
    skill,
    /siempre envenena|envenena a los (?:enemigos|objetivos) como si|aplica veneno[^.]* como si|100% de probabilidad de envenenar|los impactos aplican veneno/,
  );
}

/**
 * Los estados alterados que la habilidad aplica ella misma, por cómo está
 * hecha: veneno («Flecha de gas», «Flecha de estallido venenoso») o sangrado
 * («Tajo»). Su daño sale de ahí, así que se la trata como una build de veneno
 * o de sangrado aunque el jugador no haya dicho nada de su build. Caso real
 * (14-12-2026): a la Flecha de gas de Luis, sin build guardada, se le
 * proponía «Adaptación al fuego» y ningún apoyo de veneno.
 */
const SKILL_AILMENTS = new WeakMap<GemSkill, Array<"veneno" | "sangrado">>();

export function skillAilments(skill: GemSkill): Array<"veneno" | "sangrado"> {
  // Se pregunta por cada asistencia y cada efecto: se lee una vez por habilidad.
  const known = SKILL_AILMENTS.get(skill);
  if (known) return known;
  const ailments: Array<"veneno" | "sangrado"> = [];
  if (
    alwaysPoisons(skill) ||
    saysInOneSentence(skill, /(?<!no puede |probabilidad de )(?:aplica|aplicar|aplican) (?:el )?veneno|estallido de veneno|envenena a los enemigos\b/)
  ) {
    ailments.push("veneno");
  }
  // Solo el sangrado seguro: «40% de probabilidad de aplicar sangrado» (Explosión de huesos) no cuenta.
  if (saysInOneSentence(skill, /(?<!no puede |probabilidad de |potencialmente )(?:aplica|aplican) (?:el )?sangrado|dano de sangrado enorme/)) {
    ailments.push("sangrado");
  }
  SKILL_AILMENTS.set(skill, ailments);
  return ailments;
}

/**
 * La build del jugador más lo que la propia habilidad dice de sí misma. Si la
 * habilidad no añade nada, se devuelve el mismo tema (sin build, `NO_THEME`).
 */
function themeFor(skill: GemSkill, build: BuildContext | null | undefined): BuildTheme {
  const theme = build ? buildTheme(build) : NO_THEME;
  const own = skillAilments(skill).filter((ailment) => !theme.ailments.includes(ailment));
  if (own.length === 0) return theme;
  // El veneno sale del daño físico y de caos; el sangrado, del físico. Esos
  // tipos de daño son los que le sirven; el fuego de «Flecha de gas» no.
  const elements = new Set(theme.elements);
  if (own.includes("veneno")) {
    elements.add("Caos");
    if (skill.tags.includes("Físico")) elements.add("Físico");
  }
  if (own.includes("sangrado")) elements.add("Físico");
  // Una habilidad que pone esbirros (Tirador esqueleto) sigue siendo de esbirros.
  return { ...theme, ailments: [...theme.ailments, ...own], elements: [...elements], minions: theme.minions || createsMinions(skill) };
}

/**
 * ¿La asistencia hace más fuerte el veneno de una habilidad que lo aplica ella
 * misma? Sirve para decir el porqué con palabras de jugador («hace su daño con
 * veneno») en vez de con etiquetas («por lo que comparten: caos»).
 */
export function strengthensOwnPoison(support: GemSupport, skill: GemSkill): boolean {
  if (!skillAilments(skill).includes("veneno")) return false;
  const text = normalizeGemText(`${support.description} ${support.effects.join(" ")}`);
  return AILMENTS[0]!.tunes.test(text) || /magnitud de los estados alterados danin/.test(text);
}

/** ¿El daño de la habilidad es sobre todo su veneno? (Flecha de gas, Flecha de estallido venenoso.) */
function livesOnPoison(skill: GemSkill): boolean {
  if (!skillAilments(skill).includes("veneno")) return false;
  const known = LIVES_ON_POISON.get(skill);
  if (known !== undefined) return known;
  const lives = alwaysPoisons(skill) || neverHits(skill);
  LIVES_ON_POISON.set(skill, lives);
  return lives;
}
const LIVES_ON_POISON = new WeakMap<GemSkill, boolean>();

function skillText(skill: GemSkill): string {
  return normalizeGemText(`${skill.name} ${skill.description} ${skill.effects.join(" ")}`);
}

/** ¿La habilidad golpea ella misma? Un daño «de X a Y» es un impacto; «por segundo» no. */
function hitsEnemies(skill: GemSkill): boolean {
  if (skill.tags.includes("Ataque")) return true;
  return skill.effects.some((effect) => /inflige de .+ a .+ de dano/.test(normalizeGemText(effect)));
}

/** ¿Alguna frase de la habilidad (descripción o efectos) dice eso? */
function saysInOneSentence(skill: GemSkill, pattern: RegExp): boolean {
  return [skill.description, ...skill.effects]
    .flatMap((part) => part.split(/(?<=\.)\s+/))
    .some((sentence) => pattern.test(normalizeGemText(sentence)));
}

/**
 * ¿La habilidad hace daño ella misma? Las maldiciones, las señales y los
 * efectos beneficiosos no: a esas no se les propone nada que solo dé daño.
 */
function dealsDamage(skill: GemSkill): boolean {
  if (skill.tags.includes("Ataque") || createsMinions(skill)) return true;
  return skill.effects.some((effect) => {
    const text = normalizeGemText(effect);
    if (/de dano .*por segundo/.test(text)) return true;
    // «Las repeticiones infligen un 50% menos de daño» (Aluvión) habla del daño
    // de otra habilidad: no es hacer daño.
    return /inflige[^|]*dano/.test(text) && !/% (?:mas|menos) de dano/.test(text);
  });
}

/** ¿Los proyectiles de la habilidad caen desde arriba? (Lluvia de flechas, Pararrayos…) */
function fallsFromAbove(skill: GemSkill): boolean {
  return saysInOneSentence(skill, /desde arriba|al aire|hacia el cielo/);
}

/** ¿La habilidad gasta eso al usarse o al impactar? («Consume una carga de frenesí».) */
function consumes(skill: GemSkill, what: string): boolean {
  return saysInOneSentence(skill, new RegExp(`(?:consum|gast)[^.]*${what}|${what}[^.]*se consum`));
}

/** ¿Algún efecto de la habilidad dura tan poco que, acortado, baja de un segundo? */
function hasVeryShortDuration(skill: GemSkill): boolean {
  return skill.effects.some((effect) => /dura[^|]*?\b(?:0\.\d+|1(?:\.[0-4])?) segundos?/.test(normalizeGemText(effect)));
}

/** «No puede encadenarse» y nada en la habilidad se encadena (Flecha paralizante). */
function cannotChain(skill: GemSkill): boolean {
  const text = skillText(skill);
  return /no puede encadenarse/.test(text) && !/se encadena/.test(text);
}

/** «No impacta, pero envenena como si impactara»: ni críticos, ni cegar, ni empujar. */
export function neverHits(skill: GemSkill): boolean {
  return (
    skill.effects.some((effect) => /^no impacta/.test(normalizeGemText(effect))) &&
    !/explosi|explot|deton/.test(normalizeGemText(skill.description))
  );
}

/**
 * ¿La asistencia apaga justo lo que la habilidad hace bien? «Disparo de huida»
 * congela muchísimo: una asistencia que le impide congelar vale, pero no es lo
 * primero que hay que enseñar.
 */
function undoesWhatSkillDoes(supportText: string, skill: GemSkill): boolean {
  const own = skillText(skill);
  const freezes = /mas de acumulacion de congelamiento|puede escarchar o congelar/.test(own);
  const shocks = /mas de probabilidad de electrocutar|alta probabilidad de electrocut/.test(own);
  const ignites = /inflamabilidad|probabilidad de quemar/.test(own);
  const paralyzes = /acumul\w* paralisis/.test(own);
  if (freezes && /no pueden acumular congelamiento/.test(supportText)) return true;
  if (shocks && /no pueden aplicar electrocucion/.test(supportText)) return true;
  if (ignites && /no pueden quemar/.test(supportText)) return true;
  return (
    (freezes || shocks || ignites || paralyzes) &&
    /no pueden aplicar (?:estados alterados elementales|congelamiento, electrocucion ni quemadura)/.test(supportText)
  );
}

/**
 * ¿La habilidad pone esbirros en el campo? La etiqueta «Esbirro» no basta:
 * también la llevan las ofrendas, los pactos y los efectos que solo afectan a
 * los esbirros que ya tienes. A esas no les vale «Frenesí voraz» ni nada que
 * mejore «los esbirros de la habilidad asistida».
 */
function createsMinions(skill: GemSkill): boolean {
  if (!skill.tags.includes("Esbirro")) return false;
  if (normalizeGemText(skill.name).startsWith("ofrenda")) return false;
  if (skill.tags.includes("Compañero")) return true;
  if (skill.tags.includes("Persistente") && !skill.tags.includes("Efecto beneficioso")) return true;
  return saysInOneSentence(skill, /\binvoc\w+|\bcre(?:a|as|ar) (?:un |una )?(?:zombi|enjambres?|esbirros?)/);
}

/** Lo que la asistencia quita («no pueden quemar»), en español o en inglés. */
// También lo que cobra: «ganan un costo de escudo de energía» (Enloquecer) no es lo que da.
// En la 1.0: «ganan el 100% del costo de maná como escudo de energía extra» (Enloquecer).
const TAKES_AWAY =
  /\bno (?:pueden|puede|infligen)\b|\bganan un cost[eo]\b|\bganan el \d+% del cost[eo] de man[aá] como\b|\bcannot\b|\bcan't\b|\bdeal no\b|\bgain an? [\w ]*cost\b|\bgain \d+% of mana cost as\b/i;
const LESS_DAMAGE = /\d+% menos de da[ñn]o|\d+% less\b[^|]*\bdamage\b/i;

/**
 * Lo que la asistencia da, en una línea. El primer efecto de la gema es a
 * veces lo que quita; se busca el primero que diga lo que aporta y, si todos
 * son restricciones, se cuenta con su descripción.
 */
export function supportMainBenefit(support: { effects: readonly string[]; description: string }): string {
  // «Un 30% menos de daño con impactos» es lo que cuesta, no lo que da
  // («Veneno mortífero», 5-12-2026): si hay otro efecto, ese.
  const benefit =
    support.effects.find((effect) => !TAKES_AWAY.test(effect) && !LESS_DAMAGE.test(effect)) ??
    support.effects.find((effect) => !TAKES_AWAY.test(effect));
  if (benefit !== undefined) return benefit;
  // La descripción empieza diciendo a qué asiste; lo que hace viene después.
  const sentences = support.description.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length > 1 && /^(?:asiste|supports)\b/i.test(sentences[0])) return sentences[1];
  return support.description || support.effects[0] || "";
}

/** Familia de la asistencia: «Lanzamiento rápido I» y «II» comparten hueco. */
export function supportFamily(support: GemSupport): string {
  return support.category ?? support.name.replace(/\s+[IVX]+$/, "");
}

/**
 * Asistencias que solo sirven a un tipo concreto de habilidad. Si la primera
 * frase de la asistencia nombra ese tipo, la habilidad tiene que serlo (por
 * etiqueta) o hablar de ello en su propio texto.
 */
const KEYWORD_RULES: Array<[RegExp, (skill: GemSkill, text: string) => boolean]> = [
  [/habilidades de maldicion/, (skill) => skill.tags.includes("Maldición")],
  [/habilidades de viaje/, (skill) => skill.tags.includes("Viaje")],
  [/habilidades de canalizacion/, (skill) => skill.tags.includes("Canalización")],
  [/metahabilidades/, (skill) => skill.tags.includes("Metahabilidad")],
  [/gritos de guerra/, (skill) => skill.tags.includes("Grito de guerra")],
  [/habilidades de senales/, (skill) => skill.tags.includes("Señal")],
  [/repetibles/, (skill) => skill.tags.includes("Repetible")],
  // «De escudo» es la que se usa con el escudo en la mano, no la que crea un escudo.
  [/habilidades de escudo/, (skill) => saysInOneSentence(skill, /tu escudo(?! de energia)|en el escudo|ataques de escudo/)],
  [/cascadeables/, (_skill, text) => text.includes("cascad")],
  [/estandarte/, (_skill, text) => text.includes("estandarte")],
  // Cargas de poder, frenesí o aguante: «recarga» y «descarga» no cuentan.
  // «Impide que consuma cargas» («Inhibidor de cargas», 1.0) es lo contrario: se mira más abajo.
  [
    /(?<!impide que )consum\w* cargas/,
    (skill) => saysInOneSentence(skill, /(?:consum|gast)\w*[^.]*cargas? de (?:poder|frenesi|aguante)/),
  ],
  [
    /gener\w* cargas/,
    (skill) => saysInOneSentence(skill, /(?:otorg|gan|recib)\w*[^.]*cargas? de (?:poder|frenesi|aguante)/),
  ],
  // Potenciar otra habilidad («potencia los siguientes ataques»), no una resistencia.
  [
    // «Que pueden potenciar una cantidad específica de otras habilidades» («Incansable», 1.0).
    // «Habilidades diferentes de ellas mismas» («Potenciación infernal», 1.0): se colaba a los arcos.
    /potenciar (?:otras habilidades|una cantidad|habilidades diferentes)/,
    (skill) =>
      saysInOneSentence(
        skill,
        /potencia[rn]? (?:los|tus|tu|el) (?:siguientes? )?(?:ataques?|embates?|hechizos?)|(?:golpes|ataques|embates)[^.]* (?:estan|quedan) potenciados/,
      ),
  ],
  [/rotura de armadura/, (_skill, text) => text.includes("armadura")],
  [/ralentizaciones/, (_skill, text) => /ralentiz|escalofri|congel/.test(text)],
  // De ballesta es la que lo dice al presentarse: «Disparo de tornado» solo
  // cuenta que succiona las saetas de ballesta que le disparen.
  [
    /municion|ballesta/,
    (skill) =>
      skill.tags.includes("Munición") ||
      /municion|ballesta/.test(normalizeGemText(`${skill.name} ${skill.description.split(".")[0] ?? ""}`)),
  ],
  [/que no apuntan al suelo/, (skill) => !fallsFromAbove(skill) && !saysInOneSentence(skill, /\bal suelo\b/)],
  // Lo que sigue se colaba a casi todas las habilidades porque no había regla.
  // «Que detonan tras una demora» es como lo dice la 1.0 («Mecha corta»).
  [/tiempo de detonacion|que detonan (?:cuando|despues|tras)/, (_skill, text) => text.includes("tiempo de detonacion")],
  [/habilidades de ofrenda/, (skill) => normalizeGemText(skill.name).startsWith("ofrenda")],
  [
    /consumen cadaveres/,
    (skill) => saysInOneSentence(skill, /consum\w* (?:un |varios |hasta \d+ |el |los )?cadaver|cadaver se consume/),
  ],
  [/momento perfecto/, (_skill, text) => text.includes("momento perfecto")],
  [/habilidades de nova/, (skill) => skill.tags.includes("Nova")],
  // «Que tengan una condición de uso» es como lo dice la 1.0 («Gratificación demorada»).
  [/requieren que se cumpla alguna condicion|condicion de uso/, (skill) => skill.tags.includes("Condicional")],
  [/que activan otras habilidades/, (skill) => skill.tags.includes("Activación")],
  [/de conjuracion/, (skill) => skill.tags.includes("Conjuración")],
  // Los datos no dicen qué habilidades se pueden usar andando: solo si lo dice su texto.
  [/usar en movimiento|usar mientras te mueves/, (_skill, text) => /usar(?:se)? (?:en movimiento|mientras te mueves)/.test(text)],
  [/saltar en el aire/, (skill) => saysInOneSentence(skill, /\bsaltas? (?:por los aires|en el aire)/)],
  [/aplican exposicion/, (_skill, text) => text.includes("exposicion")],
  [/objetos que se destruyen/, (_skill, text) => text.includes("lo destruye")],
  [/objetos de tierra/, (_skill, text) => text.includes("de tierra")],
  [/golpe final/, (_skill, text) => /golpe final|combinacion de (?:hasta )?\w+ ataques/.test(text)],
  [/de arco o lanza/, (_skill, text) => /\barco\b|flecha|lanza/.test(text)],
  // «Ataques de lanza»: la habilidad tiene que hablar del arma, no del verbo lanzar.
  [/ataques de lanza/, (_skill, text) => /\b(?:tu|la|una|de|con) lanza\b|lanzada|lanzazo|jabalina/.test(text)],
  [/ataques de arco/, (_skill, text) => /\barco\b|flecha/.test(text)],
  [/^asiste habilidades de viento/, (skill) => skill.tags.includes("Viento")],
  // Lo nuevo de la 1.0 (11-12-2026): sin regla, cada una se ofrecía a todas las habilidades.
  [/postura preparada/, (_skill, text) => text.includes("postura preparada")],
  [/aplican decaimiento/, (_skill, text) => text.includes("decaimiento")],
  [/requerir gloria/, (_skill, text) => text.includes("gloria")],
  [/filos? enterrados?/, (_skill, text) => /filos? enterrad/.test(text)],
  [/esbirros no muertos/, (skill) => skill.tags.includes("No muerto")],
  [/sigilo/, (_skill, text) => text.includes("sigilo")],
  [/hechizos infusionables/, (_skill, text) => text.includes("infusion")],
  // La oscuridad se gana en sigilo; solo la consume quien habla de ella.
  [/consumir la oscuridad/, (_skill, text) => /oscuridad|sigilo/.test(text)],
  // Daño degenerativo propio («por segundo»), no el de quemaduras o venenos.
  // «Aflicción veloz» también sube la magnitud de los venenos y sangrados: vale
  // para la habilidad que los aplica ella misma (Flecha de gas, 14-12-2026).
  [/dano (?:de caos )?degenerativo/, (skill) => dealsDamageOverTime(skill) || skillAilments(skill).length > 0],
];

/** La asistencia exige que la habilidad haga daño o impacte. */
const NEEDS_DAMAGE =
  /que impact(?:e|an)|pued(?:a|e|en) impactar|impactos daninos|infligir impactos|provocan impactos|inflij(?:a|an) dano|infligen dano|infligir dano/;

/** Lo único que da la asistencia es daño (a veces a cambio de otra cosa). */
const ONLY_GIVES_DAMAGE = /% mas de dano|dano mayor|inflij(?:a|an) mas dano|mas dano/;

/**
 * Lo que la asistencia dice que no puede asistir («No puede asistir
 * habilidades de canalización») y cómo se reconoce eso en la habilidad.
 */
const CANNOT_SUPPORT: Array<[RegExp, (skill: GemSkill, text: string) => boolean]> = [
  [/de canalizacion/, (skill) => skill.tags.includes("Canalización")],
  [/habilidades persistentes/, (skill) => skill.tags.includes("Persistente")],
  [/metahabilidades/, (skill) => skill.tags.includes("Metahabilidad")],
  [/de (?:los )?totems/, (skill) => skill.tags.includes("Tótem")],
  [/habilidades de (?:los )?esbirros/, (skill) => skill.tags.includes("Esbirro")],
  [/de salto/, (skill) => saysInOneSentence(skill, /\bsaltas (?:hacia|por|en|sobre)/)],
  [/proyectiles desde arriba/, (skill) => fallsFromAbove(skill)],
  [/no puedan encadenarse/, (skill) => cannotChain(skill)],
  [/enfriamiento/, (_skill, text) => /enfriamiento|tiempo de recarga/.test(text)],
  [/combo/, (_skill, text) => /\bcombo\b/.test(text)],
  [/sellos/, (_skill, text) => /\bsellos?\b/.test(text)],
  [/fisuras/, (_skill, text) => text.includes("fisura")],
  [/consum\w+ cargas de frenesi/, (skill) => consumes(skill, "cargas? de frenesi")],
  [/consum\w+ cargas de aguante/, (skill) => consumes(skill, "cargas? de aguante")],
  [/consum\w+ cargas de poder/, (skill) => consumes(skill, "cargas? de poder")],
  [/consum\w+ [^.]*congelamiento/, (skill) => consumes(skill, "congelamiento")],
  [/consum\w+ [^.]*quemadura/, (skill) => consumes(skill, "quemadura")],
  [/consum\w+ [^.]*armadura/, (skill) => consumes(skill, "armadura")],
  [/consum\w+ [^.]*parado/, (skill) => consumes(skill, "parado")],
  [/consum\w+ [^.]*sangrado/, (skill) => consumes(skill, "(?:sangrado|perdida de sangre)")],
  [
    /consum\w+ [^.]*estados alterados elementales/,
    (skill) => consumes(skill, "(?:congelamiento|electrocucion|quemadura)"),
  ],
];

/** Lo que la propia descripción de la asistencia exige a la habilidad. */
function textRulesAllow(support: GemSupport, skill: GemSkill, socketedText = ""): boolean {
  const text = normalizeGemText(support.description);
  const first = text.split(".")[0] ?? text;
  const tags = skill.tags;
  const own = skillText(skill);
  const everything = `${text} ${normalizeGemText(support.effects.join(" "))}`;

  // Lo que la asistencia avisa de que no asiste.
  const cannot = text
    .split(/(?<=\.)\s+/)
    .filter((sentence) => /^no (?:puede asistir|asiste)/.test(sentence))
    .join(" ");
  if (cannot !== "" && CANNOT_SUPPORT.some(([pattern, matches]) => pattern.test(cannot) && matches(skill, own))) return false;

  // Lo que la propia habilidad no admite.
  if (/cantidad de proyectiles no se puede modificar/.test(own) && /proyectil(?:es)? adicional/.test(everything)) return false;
  if (/no puedes perforar/.test(own) && /perfor/.test(everything)) return false;
  if (cannotChain(skill) && /encaden/.test(everything)) return false;
  if (neverHits(skill) && /impact/.test(first) && !/venen/.test(everything)) return false;

  // «Veneno intensificado» (un veneno más a la vez) o «Cortes profundos» (un
  // sangrado más fuerte) no dan nada a una habilidad que ni envenena ni hace
  // sangrar. Caso real (24-11-2026): salían para Descarga de caos. Valen si la
  // habilidad lo dice en su texto o si el personaje ya lleva la asistencia que
  // da esa probabilidad.
  const tuned = AILMENTS.filter((ailment) => ailment.tunes.test(everything));
  if (tuned.length > 0 && !AILMENTS.some((ailment) => ailment.grants.test(everything))) {
    if (!tuned.some((ailment) => ailment.theme.test(own) || ailment.grants.test(socketedText))) return false;
  }

  // La asistencia le quita a la habilidad justo lo que da (cargas de frenesí).
  if (/no pueden generar cargas de frenesi/.test(everything) && saysInOneSentence(skill, /otorg\w*[^.]*cargas? de frenesi/)) {
    return false;
  }
  // Le impide gastar las cargas de las que vive («Inhibidor de cargas» en Aluvión, 1.0).
  if (/no pueden consumir cargas/.test(everything) && consumes(skill, "cargas? de (?:poder|frenesi|aguante)")) return false;
  // Daño cuerpo a cuerpo para algo que no pega cuerpo a cuerpo.
  if (/mas de dano (?:fisico )?cuerpo a cuerpo/.test(everything) && !tags.includes("Cuerpo a cuerpo")) return false;
  // Lo único que da es daño degenerativo propio («por segundo»): la habilidad tiene que tenerlo.
  if (
    /dano degenerativo(?: de las habilidades asistidas)? que no (?:sea|es|provenga|proviene|se aplico)/.test(everything) &&
    !dealsDamageOverTime(skill)
  ) {
    return false;
  }
  // «Aflicción veloz III» solo paga si el efecto dura menos de un segundo.
  if (/duracion (?:es )?inferior a un segundo/.test(everything) && !hasVeryShortDuration(skill)) return false;
  // Una señal se usa, pero lo que pega es lo que desencadena: eso no «lo usas tú mismo».
  if (tags.includes("Señal") && /que usas tu mismo/.test(first) && /impact|ataque/.test(first)) return false;

  // «Área magnificada» dice en español «asiste embates que tengan un área de
  // efecto», pero en inglés «Supports any skill with an area of effect»: le
  // vale a cualquiera con área (la etiqueta AdE ya se ha mirado). Luis la lleva
  // en «Portador de plaga» (5-12-2026).
  if (/^asiste embates/.test(first) && !tags.includes("Embate") && !/^asiste embates que tengan? un area de efecto/.test(first)) {
    return false;
  }
  if (/^asiste hechizos/.test(first) && !tags.includes("Hechizo")) return false;
  // Un hechizo que prepara ataques («Flechas de punta helada»): lo que pega es
  // el ataque, así que el daño de hechizos no le sirve.
  if (
    /^asiste (?:habilidades de )?hechizos/.test(first) &&
    tags.includes("Ataque") &&
    (NEEDS_DAMAGE.test(first) || ONLY_GIVES_DAMAGE.test(everything))
  ) {
    return false;
  }
  if (/^asiste (?:ataques|golpes|habilidades de ataque|habilidades de golpe)/.test(first) && !tags.includes("Ataque")) return false;
  // Lo persistente (esbirros que reviven, auras, efectos que se dejan puestos) no «se usa».
  if (/que (?:usas|uses|lanzas)(?: o activ[ae]s)? tu mismo/.test(first) && tags.includes("Persistente")) return false;
  if (/reserven espiritu/.test(text) && (skill.reserve !== null || tags.includes("Persistente"))) return false;
  if (/que tengan? una duracion/.test(first) && !tags.includes("Duración")) return false;
  if (/que tien(?:e|en) un limite/.test(first) && !/limite/.test(skillText(skill))) return false;
  // Enfriamiento de verdad: «los modificadores de recuperación del enfriamiento
  // también se aplican a…» (Momento de necesidad) no es tener uno.
  const ownWithoutCooldownModifiers = own.replace(/modificadores de velocidad de recuperacion del enfriamiento/g, "");
  if (/que tengan? enfriamiento/.test(first) && !/enfriamiento|tiempo de recarga/.test(ownWithoutCooldownModifiers)) return false;

  // Un par de asistencias no dicen a qué habilidades asisten (su texto solo
  // describe el efecto). Sin saberlo no se proponen.
  if (text !== "" && !first.startsWith("asiste")) return false;

  // ¿La asistencia está hecha para el tipo de esta habilidad (de ofrenda, de maldición…)?
  let madeForThisType = support.tags.some((tag) => tag === "Maldición" || tag === "Señal");
  for (const [condition, allows] of KEYWORD_RULES) {
    if (!condition.test(first)) continue;
    if (!allows(skill, skillText(skill))) return false;
    madeForThisType = true;
  }

  // Lo que mejora «los esbirros de la habilidad asistida» pide una habilidad que
  // los cree: una ofrenda lleva la etiqueta de esbirro, pero no pone ninguno.
  if (
    /que (?:crean?|creen?|invocan?|generan?) (?:esbirros|companeros)|los esbirros de las? habilidad(?:es)? asistidas?/.test(everything) &&
    !createsMinions(skill)
  ) {
    return false;
  }

  if (NEEDS_DAMAGE.test(first)) {
    const released = releasesOnUse(skill);
    if ((isPersistentBuff(skill) && !released) || !dealsDamage(skill)) return false;
    if (/impact/.test(first) && !isPersistentMinion(skill) && !hitsEnemies(skill) && !released) return false;
  }
  // A una maldición o a un aura no se le propone «Área concentrada»: le encoge
  // el área a cambio de un daño que no hace. Las hechas para ese tipo de
  // habilidad (de maldición, de señal, de ofrenda) sí pasan.
  if (!dealsDamage(skill) && !isPersistentBuff(skill) && !madeForThisType && ONLY_GIVES_DAMAGE.test(everything)) {
    return false;
  }

  // «Asiste habilidades que crean muros / fisuras / superficies…»: la habilidad
  // tiene que hablar de eso mismo. Lo que ya cubren las etiquetas se salta.
  const creates = /que (?:crean?|creen?) ([a-zñ]+)/.exec(first);
  if (creates) {
    const noun = creates[1];
    // «objetos» tiene su propia regla arriba («objeto» se colaba por «objetivo»).
    const coveredByTags = /^(?:esbirros|proyectiles|totems|remanentes|objetos)$/.test(noun);
    if (!coveredByTags && !skillText(skill).includes(noun.slice(0, 5))) return false;
  }
  return true;
}

/** Metahabilidad que se deja activa (Blasfemia, «Lanzar al…»): ni se usa ni pega ella misma. */
function isPersistentMeta(skill: GemSkill): boolean {
  return skill.tags.includes("Metahabilidad") && isPersistentBuff(skill);
}

/** ¿La asistencia está hecha para metahabilidades o para lo que activan? */
function targetsMeta(support: GemSupport): boolean {
  const first = normalizeGemText(support.description).split(".")[0] ?? "";
  return /metahabilidades|que activan otras habilidades/.test(first);
}

/**
 * Una metahabilidad activa tiene muy pocas etiquetas, y con las reglas
 * generales se colaba casi todo: a Blasfemia se le llegó a recomendar «Área
 * concentrada», que le encoge el aura a cambio de un daño que no hace. Aquí
 * solo pasa lo que seguro le vale; ante la duda, no se propone.
 */
function appliesToPersistentMeta(support: GemSupport, skill: GemSkill): boolean {
  const text = normalizeGemText(`${support.description} ${support.effects.join(" ")}`);
  const first = normalizeGemText(support.description).split(".")[0] ?? "";
  if (/no puede asistir habilidades persistentes/.test(text)) return false;
  // 1. Las hechas para efectos beneficiosos persistentes valen para cualquiera de ellos.
  //    Siguen pasando por lo que exige su propio texto (las de estandartes, solo a estandartes).
  if (support.tags.includes("Efecto beneficioso") && support.tags.includes("Persistente")) return textRulesAllow(support, skill);
  // 2. Las que asisten metahabilidades o lo que activan. Si hablan de energía
  //    o de conjuración, la gema tiene que usar eso mismo (Blasfemia no usa energía).
  if (targetsMeta(support)) {
    if (/energia/.test(text) && !/energia/.test(skillText(skill))) return false;
    if (/de conjuracion/.test(first) && !skill.tags.includes("Conjuración")) return false;
    if (/que activan otras habilidades/.test(first) && !skill.tags.includes("Activación")) return false;
    return true;
  }
  // 3. Blasfemia: lo que hace más fuerte la maldición engarzada sin depender de
  //    lanzarla, de su demora ni de su duración (como aura no tiene nada de eso).
  if (socketedKind(skill) === "curse") {
    return (
      support.tags.includes("Maldición") &&
      /^asiste (?:habilidades de maldicion|maldiciones)/.test(first) &&
      /magnitud/.test(text) &&
      !/lanzas tu mismo|demora|duracion|suelo maldito/.test(text)
    );
  }
  return false;
}

function supportApplies(support: GemSupport, skill: GemSkill, socketedText = ""): boolean {
  if (support.lineage) return false;
  if (isPersistentMeta(skill)) return appliesToPersistentMeta(support, skill);
  // Los esbirros que reviven solo aceptan con seguridad asistencias de esbirros.
  // En la 1.0 alguna ya no lleva la etiqueta pero lo dice al presentarse
  // («Congregación»: «asiste habilidades que invocan esbirros no muertos»).
  const forMinions =
    support.tags.includes("Esbirro") ||
    /^asiste habilidades que (?:invocan|crean) esbirros/.test(normalizeGemText(support.description));
  if (isPersistentMinion(skill) && !forMinions) return false;
  // Una asistencia de señales vale para cualquier señal: sus otras etiquetas
  // («Físico», «Hechizo») describen lo que añade, no lo que pide.
  const madeForMarks = support.tags.includes("Señal") && skill.tags.includes("Señal");
  // «Corrosión» (físico y caos) mejora el veneno que la habilidad ya aplica: su
  // «Físico» habla de romper armadura, no pide daño físico a la habilidad.
  const own = skillAilments(skill);
  const madeForOwnAilment =
    own.length > 0 &&
    AILMENTS.some(
      (ailment) =>
        own.includes(ailment.id) && ailment.tunes.test(normalizeGemText(`${support.description} ${support.effects.join(" ")}`)),
    );
  for (const tag of support.tags) {
    if (SOFT_TAGS.has(tag)) continue;
    if (madeForMarks && tag !== "Señal") continue;
    if (madeForOwnAilment && ELEMENT_TAGS.has(tag)) continue;
    if (!skill.tags.includes(tag)) return false;
  }
  return textRulesAllow(support, skill, socketedText);
}

/** ¿El daño de la habilidad es sobre todo «por segundo»? (Contagio, Drenar esencia…) */
function dealsDamageOverTime(skill: GemSkill): boolean {
  return skill.effects.some((effect) => /de dano .*por segundo/.test(normalizeGemText(effect)));
}

/** El número más alto que trae una frase de daño: «de (5—138) a (9—257)» → 257. */
function highestNumber(text: string): number {
  return Math.max(0, ...(text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
}

/**
 * ¿La habilidad vive de su daño por segundo? Contagio no golpea; Drenar
 * esencia golpea, pero su ficha da más daño cada segundo que en el golpe. Un
 * ataque no: pega con el arma, y eso no sale en la ficha de la gema.
 */
function livesOnDamageOverTime(skill: GemSkill): boolean {
  if (skill.tags.includes("Ataque")) return false;
  const effects = skill.effects.map(normalizeGemText);
  const overTime = effects.filter((effect) => /de dano .*por segundo/.test(effect));
  if (overTime.length === 0) return false;
  const hits = effects.filter((effect) => /inflige de .+ a .+ de dano/.test(effect));
  if (hits.length === 0) return true;
  return Math.max(...overTime.map(highestNumber)) >= Math.max(...hits.map(highestNumber));
}

/** Frases que dicen qué daño es, no cuándo se da: no son una condición. */
const KIND_OF_DAMAGE =
  /siempre y cuando no provenga de (?:los )?estados alterados|que no (?:es|sea|son|proviene|provenga) (?:de )?(?:los )?estados alterados/g;

/** La mejora no está siempre: pide algo del enemigo, de ti o del momento. */
const GAIN_HAS_CONDITION =
  /\bsi\b|\bmientras\b|\bcuando\b|\bdespues de\b|\bcontra\b|\ba los enemigos\b|\bpor cada\b|\bhasta\b|\bentre un\b|\bpero\b|\bpara infligir\b|recientemente|probabilidad|durante [\d.]+ segundos|\bal (?:infligir|impactar|aturdir|congelar|matar|usar|consumir|aplicar|quemar|electrocutar|empujar)/;

/** «+1 al nivel de las habilidades de caos asistidas»: sube lo que haga la gema, sea daño o no. */
const RAISES_LEVEL = /^\+\d+ al nivel de las habilidades/;

/**
 * Lo que una frase de la asistencia le da al daño de la habilidad.
 *
 * Cuenta como daño: «un 30% más de daño», «+1 al nivel de las habilidades»,
 * «ganan el 25% del daño como daño de caos extra» y «los impactos ignoran la
 * resistencia». La bonificación de crítico y la magnitud de un veneno, un
 * sangrado o una quemadura cuentan como «a veces»: hace falta el crítico o el
 * estado alterado.
 */
function effectDamageGain(effect: string, skill: GemSkill, theme: BuildTheme): DamageGain {
  // «Reciben un 15% más de daño» o «como si infligieran más daño» no es pegar más.
  if (/recib|como si inflig/.test(effect)) return "none";
  const level = RAISES_LEVEL.test(effect);
  const more = /% mas del? dano/.test(effect);
  const extra = /gana[ns]? (?:el|un) \d+% del dano como dano/.test(effect);
  const ignoresResistance = /ignoran la resistencia/.test(effect);
  const critical = /% mas de bonificacion de dano critico|bonificacion del dano critico aumentada/.test(effect);
  const ailment = /% mas de magnitud de(?:l| la| los) (?:veneno|sangrado|quemadura|estados alterados danin)/.test(effect);
  // A una habilidad que vive de su veneno, un veneno más fuerte le sube el daño
  // siempre: envenena cada vez («Veneno mortífero» en «Flecha de gas», 14-12-2026).
  if (ailment && livesOnPoison(skill) && /veneno|estados alterados danin/.test(effect)) return "always";
  // Una réplica es un golpe más del embate, pero sale por probabilidad o al aturdir.
  if (/\bcre(?:ar|an) una replica\b/.test(effect)) return "sometimes";
  // «Se les pueden aplicar +1 venenos a la vez» («Veneno intensificado»): un
  // veneno más haciendo daño, si la habilidad envenena (5-12-2026).
  if (/\+\d+ venenos?\b[^|]*\ba la vez\b/.test(effect)) {
    return theme.ailments.includes("veneno") || /venen/.test(skillText(skill)) ? "sometimes" : "none";
  }
  if (!level && !more && !extra && !ignoresResistance && !critical && !ailment) return "none";
  if (level) return "always";

  // ¿Es del daño que hace esta habilidad?
  const overTime = /degenerativo/.test(effect);
  if (overTime && !dealsDamageOverTime(skill)) return "none";
  // Daño elemental para algo que no lo hace: no le llega (y si la build habla
  // de un elemento, llega solo con el arma que lo traiga).
  const isElemental = (tag: string) => tag === "Fuego" || tag === "Hielo" || tag === "Rayo";
  let partly = false;
  if (/mas de dano elemental/.test(effect) && !skill.tags.some(isElemental)) {
    if (skill.tags.includes("Caos") || !theme.elements.some(isElemental)) return "none";
    partly = true;
  }
  // Lo que nombra un solo tipo («ignoran la resistencia al fuego») le llega
  // solo a una parte del daño de una habilidad que hace varios.
  const named = /resistencia al? (fuego|hielo|rayo|caos)|mas de dano (?:de )?(fuego|hielo|rayo|caos|fisico)/.exec(effect);
  const namedKind = named?.[1] ?? named?.[2];
  const kinds = skill.tags.filter((tag) => ELEMENT_TAGS.has(tag)).map(normalizeGemText);
  if (namedKind !== undefined && kinds.some((kind) => kind !== namedKind)) partly = true;
  // Lo que solo mejora el golpe: el daño extra, saltarse la resistencia, el
  // crítico y lo que dice «de impactos». Los datos no dicen si el daño extra
  // llega al daño por segundo, así que no se da por hecho.
  const hitOnly = !overTime && (extra || ignoresResistance || critical || /dano (?:\w+ )*(?:de|con)(?: los)? impactos/.test(effect));
  if (hitOnly) {
    if (!hitsEnemies(skill) && !createsMinions(skill)) return "none";
    if (livesOnDamageOverTime(skill)) partly = true;
    // Su golpe casi no hace daño: lo que pega es el veneno.
    if (livesOnPoison(skill)) partly = true;
  }
  // El daño de fuego, hielo o rayo no hace más fuerte el veneno: solo le llega
  // a una parte (la explosión de la nube de «Flecha de gas», si la detonas).
  if (livesOnPoison(skill) && (/mas de dano elemental/.test(effect) || /^(?:fuego|hielo|rayo)$/.test(namedKind ?? ""))) partly = true;
  if (livesOnPoison(skill) && extra && /como dano (?:de )?(?:fuego|hielo|rayo)/.test(effect)) partly = true;
  if (critical || ailment || partly) return "sometimes";

  // Escalar con la inteligencia es fijo para una gema de inteligencia.
  const plain = (skill.attribute === "Int" ? effect.replace(/por cada \d+ de inteligencia/, "") : effect).replace(KIND_OF_DAMAGE, "");
  return GAIN_HAS_CONDITION.test(plain) ? "sometimes" : "always";
}

/**
 * ¿La mejora pide algo que ni la habilidad ni la build ponen? Gastar combo o
 * furia que nadie genera, o consumir del enemigo un estado alterado que nadie
 * le aplica (caso real, 2-12-2026: «Drenaje de estados alterados» salía
 * segunda para un Liche de caos, que no quema, congela ni envenena). Así el
 * daño no llega nunca, y no se cuenta.
 */
function needsWhatIsMissing(support: GemSupport, skill: GemSkill, theme: BuildTheme): boolean {
  const text = normalizeGemText(support.effects.join(" | "));
  const own = skillText(skill);
  if (/\bcombo\b/.test(text) && !/\bcombo\b/.test(own)) return true;
  if (/(?:consum|gast)\w+ [^.|]*furia/.test(text) && !/\bfuria\b/.test(own)) return true;
  return (
    /consum\w+ [^.|]*estados alterados[^.|]*que tenga el objetivo/.test(text) &&
    !skill.tags.some((tag) => tag === "Fuego" || tag === "Hielo" || tag === "Rayo") &&
    !AILMENTS.some((ailment) => ailment.theme.test(own) || theme.ailments.includes(ailment.id))
  );
}

/** ¿La asistencia sube el daño que hace la habilidad? Manda su mejor frase. */
export function supportDamageGain(support: GemSupport, skill: GemSkill, build?: BuildContext | null): DamageGain {
  const theme = themeFor(skill, build);
  // Una señal no pega ella: pega lo que desencadena. Solo le cuenta lo que
  // está hecho para señales (y el nivel, que sube lo que haga cualquier gema).
  const markOnly = skill.tags.includes("Señal") && !support.tags.includes("Señal");
  const unreachable = needsWhatIsMissing(support, skill, theme);
  const gains = support.effects
    .map((effect) => normalizeGemText(effect))
    .map((effect) => ((markOnly || unreachable) && !RAISES_LEVEL.test(effect) ? "none" : effectDamageGain(effect, skill, theme)));
  // Si además le quita daño («un 50% menos de daño»), le encoge el área a toda
  // la habilidad («Área concentrada») o no la deja usarse hasta cumplir algo
  // («requieren 5 de combo»), no es «siempre»: es un cambio.
  const text = normalizeGemText(support.effects.join(" | "));
  const alsoTakes =
    support.effects.some((effect) => takesDamageAway(normalizeGemText(effect), skill)) ||
    SHRINKS_AREA.test(text) ||
    BLOCKS_USE.test(text) ||
    // «Reloj de arena»: un 30% más de daño, pero la habilidad pasa a usarse una vez cada 10 segundos.
    /enfriamiento de \d+ segundos/.test(text);
  // Darle un tipo de daño a cambio de la mitad de otro que la habilidad sí
  // hace («Adaptación al hielo» en Chispa, que es de rayo) no es subirle el daño.
  const swapsKinds = support.effects
    .map((effect) => normalizeGemText(effect))
    .some((effect) => /menos de dano (?:que no sea de|de \w+ y de)/.test(effect) && takesDamageAway(effect, skill));
  if (swapsKinds) return "none";
  if (gains.includes("always")) return alsoTakes ? "sometimes" : "always";
  if (gains.includes("sometimes")) return "sometimes";
  // «Esbirros descomunales»: su efecto solo dice «son gigantes»; que pegan más
  // (a cambio de más espíritu) lo cuenta su descripción.
  const told = normalizeGemText(support.description)
    .split(/(?<=\.)\s+/)
    .find((sentence) => /inflig\w+ mas dano/.test(sentence));
  if (told === undefined || markOnly || unreachable) return "none";
  return GAIN_HAS_CONDITION.test(told) ? "sometimes" : "always";
}

/**
 * «Un 50% menos de daño que no sea de caos» no le quita nada a una habilidad
 * que solo hace caos, ni «menos de daño de hielo y de rayo» a una de fuego.
 */
function takesDamageAway(effect: string, skill: GemSkill): boolean {
  const elements = skill.tags.filter((tag) => ELEMENT_TAGS.has(tag)).map(normalizeGemText);
  // «No infligen daño de caos» (Brutalidad) sí le quita a una habilidad de físico y caos.
  if (/no infligen dano de caos/.test(effect) && elements.includes("caos")) return true;
  if (/no infligen dano elemental/.test(effect) && elements.some((element) => element === "fuego" || element === "hielo" || element === "rayo")) return true;
  if (!/% menos de dano/.test(effect) || /recib/.test(effect)) return false;
  const onlyKeeps = /menos de dano que no sea de (\w+)/.exec(effect);
  // Un ataque pega también con el daño del arma, que casi nunca es de ese tipo.
  if (onlyKeeps) return skill.tags.includes("Ataque") || !(elements.length > 0 && elements.every((element) => element === onlyKeeps[1]));
  const loses = /menos de dano de (\w+) y de (\w+)/.exec(effect);
  if (loses) return elements.includes(loses[1]) || elements.includes(loses[2]);
  return true;
}

/** Deja la habilidad sin poder usarse hasta cumplir algo. */
const BLOCKS_USE = /no se pueden usar (?:hasta|a menos)|requieren \d+ de combo para usarse|se vuelven utilizables/;

/** Encoge el área de toda la habilidad, no solo la de sus réplicas. */
const SHRINKS_AREA = /asistidas tienen un \d+% menos de area de efecto(?! en las replicas)/;

/**
 * «+1 al nivel de la habilidad» es fijo, pero la gema no dice cuánto daño es:
 * va justo detrás de la que lo dice con su cifra («un 30% más de daño»).
 */
function onlyRaisesLevel(support: GemSupport): boolean {
  return support.effects.every((effect) => !/% mas del? dano|del dano como dano|ignoran la resistencia/.test(normalizeGemText(effect)));
}

/**
 * Desempate a igualdad de puntos: primero la que sube el daño siempre y dice
 * cuánto, luego la que sube el nivel. Una «a veces» que ha empatado con una
 * que no da daño es porque algo la ha bajado (pide combo, furia…): ahí no
 * pasa delante.
 */
function gainRank(candidate: SupportCandidate): number {
  if (candidate.gain !== "always") return 0;
  return onlyRaisesLevel(candidate.support) ? 1 : 2;
}

/**
 * Orden orientativo de las candidatas. Lo primero que mira es si la
 * asistencia sube el daño que hace la habilidad: siempre, a veces o nada.
 * Después, lo que encaja con su tipo de daño y lo que encarece o estorba.
 * No mide daño: solo decide qué se enseña primero.
 */
/**
 * Problemas que el jugador suele contar y qué asistencias los arreglan. Si su
 * nota habla de uno, las asistencias que lo resuelven suben.
 */
const NOTE_NEEDS: Array<[RegExp, RegExp]> = [
  [/muer|aguant|sobreviv|caen|duran poco|\bdie|dying|surviv|tank|squishy/, /sig(?:a|ue)n? peleando|menos de dano recibido|menos dano recibido|resistencias|vida maxima/],
  [/mana|cuesta|caro|\bcost|expensive/, /menos de costo|regeneracion de mana/],
  [/poco dano|pega poco|no mata|mas dano|jefe|low damage|more damage|weak|\bboss/, /% mas de dano/],
  [/lento|tarda|velocidad|\bslow|speed/, /velocidad de lanzamiento|velocidad de ataque|velocidad de habilidad/],
  [/area|grupo|muchos enemigos|limpiar|\bpacks?\b|clear/, /area de efecto aumentada|proyectiles adicionales|se propaga/],
];

/** La mejora depende de algo que no siempre está: un cadáver cerca, el maná lleno, estar quieto… */
const CONDITIONAL = /cadaver|a menos que|mientras tengas|mientras estes|si has |vida baja|vida llena/;

/**
 * ¿La asistencia solo rinde a veces (con una condición o «con un 40% de
 * probabilidad»)? Para la primera gema de un novato va antes lo que funciona
 * siempre.
 */
export function worksOnlySometimes(support: GemSupport): boolean {
  const text = normalizeGemText(`${support.description} ${support.effects.join(" ")}`);
  return CONDITIONAL.test(text) || /d+% de probabilidad|despues de gastar/.test(text);
}

function noteBoost(text: string, note: string): number {
  return NOTE_NEEDS.some(([need, fix]) => need.test(note) && fix.test(text)) ? 4 : 0;
}

function scoreSupport(
  support: GemSupport,
  skill: GemSkill,
  theme: BuildTheme,
  note: string,
  gain: DamageGain,
  /** Lo que dicen las asistencias que el personaje ya lleva, normalizado. */
  socketedText = "",
): number {
  const text = normalizeGemText(`${support.description} ${support.effects.join(" ")}`);
  let score = note ? noteBoost(text, note) : 0;
  // En una metahabilidad manda lo que mejora lo que lleva engarzado (la
  // maldición de Blasfemia) y después lo que está hecho para metahabilidades.
  if (isPersistentMeta(skill)) {
    if (support.tags.includes("Maldición")) score += 5;
    else if (targetsMeta(support)) score += 3;
  }
  // Lo primero: ¿sube el daño que hace la habilidad? Siempre pesa más que
  // «a veces», y las dos más que compartir etiquetas (caso real, 2-12-2026:
  // «Congelamiento caótico», que solo ayuda a congelar, salía la primera para
  // Drenar esencia por delante de «Aflicción veloz II», un 30% más de daño).
  if (gain === "always") score += onlyRaisesLevel(support) ? 4 : 5;
  else if (gain === "sometimes") score += 2;
  // Ser de su mismo tipo de daño (caos, fuego, «por segundo») solo empuja a la
  // que da daño: en las demás la etiqueta cuenta como cualquier otra. En lo
  // que no hace daño (un aura, una maldición, una señal) no hay daño que
  // mirar y la etiqueta sigue contando como siempre.
  const judgedByDamage = dealsDamage(skill) && !skill.tags.includes("Señal");
  for (const tag of support.tags) {
    if (SOFT_TAGS.has(tag) || !skill.tags.includes(tag)) continue;
    score += ELEMENT_TAGS.has(tag) && (gain !== "none" || !judgedByDamage) ? 3 : 1;
  }
  if (gain !== "none" && dealsDamageOverTime(skill) && /degenerativo/.test(text)) score += 3;
  // Lo que encarece: el multiplicador de coste o un coste nuevo («ganan un
  // costo de escudo de energía»).
  if (support.costMultiplier || /\bganan un cost[eo]\b/.test(text)) score -= 1;
  // Una mejora que solo funciona a veces (hace falta un cadáver, el maná lleno,
  // estar quieto, que el enemigo tenga poca vida…) vale menos que una fija.
  if (CONDITIONAL.test(text)) score -= 2;
  // Dar veneno o sangrado «con un 40% de probabilidad» a una habilidad que no
  // los usa es meterle una mecánica nueva: vale, pero no antes que lo que
  // mejora lo que la habilidad ya hace. Si la build habla de ello, no baja.
  const own = skillText(skill);
  if (AILMENTS.some((ailment) => ailment.grants.test(text) && !ailment.theme.test(own) && !theme.ailments.includes(ailment.id))) {
    score -= 2;
  }
  // «Un 4% más de daño por cada tipo de carga o infusión que tengas» no da
  // nada a quien no lleva cargas ni infusiones encima, que es casi cualquier
  // novato, y la web no sabe si las lleva (caso real, 20-11-2026: «Inhibidor»
  // salía la primera para Descarga de caos). Sigue entre las que valen.
  // En la 1.0 lo dicen así: «un 15% más de daño si tienes una carga» («Inhibidor de cargas»).
  if (/por cada (?:tipo diferente de )?(?:cargas?|infusion[a-z]*)[^.|]*que tengas|mas de dano[^.|]* si tienes una (?:carga|infusion)/.test(text)) {
    score -= 4;
  }
  // Y una que quita daño a cambio de otra cosa, menos todavía. No cuenta si
  // lo que quita es un tipo de daño que la habilidad no hace, ni en una build
  // de veneno si lo que da a cambio es un veneno más fuerte («Veneno mortífero»).
  const poisonTrade = theme.ailments.includes("veneno") && AILMENTS[0]!.tunes.test(text);
  if (!poisonTrade && support.effects.some((effect) => takesDamageAway(normalizeGemText(effect), skill))) score -= 3;
  // Lo que solo mejora a tus esbirros, en una build que se sabe que no los usa.
  if (theme !== NO_THEME && !theme.minions && /\btus esbirros\b/.test(text)) score -= 3;
  // Y lo que pide sangrado («contra los enemigos que tienen sangrado», «Mixtura»)
  // en una build que se sabe de qué es y no hace sangrar. Pesa más que una
  // que no sube el daño: lo que promete no llega nunca (5-12-2026, Mixtura
  // salía tercera para la arquera de veneno de Luis).
  if (theme !== NO_THEME && !theme.ailments.includes("sangrado") && /sangrado/.test(text) && !/sangrado|perdida de sangre/.test(skillText(skill))) {
    score -= 7;
  }
  // Encoger el área de toda la habilidad («un 50% menos de área de efecto») es
  // un cambio que se nota en cada uso: más daño en el centro, pero se escapan
  // los grupos. Caso real (20-11-2026): «Área concentrada» salía la primera en
  // casi tres de cada diez habilidades. Sigue entre las que valen; si el
  // jugador pide daño o jefes, su nota la vuelve a subir, y si pide área, baja
  // más. Lo que solo encoge las réplicas o las fisuras ramificadas no cuenta.
  if (SHRINKS_AREA.test(text)) {
    score -= 3;
    if (NOTE_NEEDS[4][0].test(note)) score -= 4;
  }
  // Build de veneno (5-12-2026, la arquera de Luis). El juego: «El daño físico
  // y de caos de los impactos contribuye a la magnitud del veneno».
  const poisonBuild = theme.ailments.includes("veneno");
  const tunesPoison = AILMENTS[0]!.tunes.test(text);
  if (poisonBuild) {
    // Lo que afina el veneno va delante (también lo que sube la magnitud de
    // todos los estados alterados dañinos, como «Aflicción veloz»)…
    if (tunesPoison || /magnitud de los estados alterados danin/.test(text)) score += 3;
    // …y el daño extra de fuego, hielo o rayo no le llega al veneno: abajo.
    if (
      !/venen/.test(text) &&
      /como dano (?:de )?(?:fuego|hielo|rayo)|mas de dano elemental|ignoran la resistencia al (?:fuego|hielo|rayo)/.test(text)
    ) {
      score -= 4;
    }
  }
  // Una nube, un suelo o un veneno que dura más es más daño para la habilidad
  // que vive de él («Duración prolongada» en «Flecha de gas», 14-12-2026).
  if (
    (livesOnPoison(skill) || livesOnDamageOverTime(skill)) &&
    skill.tags.includes("Duración") &&
    /mas de duracion del efecto de la habilidad|duracion del efecto de la habilidad aumentada/.test(text) &&
    !/menos de duracion/.test(text)
  ) {
    score += 6;
  }
  // Dar «un 60% de probabilidad de envenenar» a algo que ya envenena siempre no le da nada nuevo.
  if (alwaysPoisons(skill) && AILMENTS[0]!.grants.test(text) && !/siempre envenena/.test(text)) score -= 4;
  // Una que le pone un enfriamiento largo a la habilidad la deja casi sin uso.
  if (/enfriamiento de \d+ segundos/.test(text)) score -= 4;
  // Pagar vida cada vez que usas la habilidad mata a quien no sabe sostenerlo
  // (caso real, 20-11-2026: «Extracción» en una Descarga de caos con 723 de
  // vida). Sigue saliendo entre las que valen, con su coste a la vista, pero
  // nunca como la primera.
  // Las hechas para ofrendas se libran: una ofrenda se lanza de vez en cuando,
  // no a cada golpe, y sacrificar es justo lo que hacen.
  const madeForOfferings = /habilidades de ofrenda/.test(normalizeGemText(support.description).split(".")[0] ?? "");
  if (/sacrific\w+ un \d+% de vida al usarse|pierdes un \d+% de tu vida/.test(text) && !madeForOfferings) score -= 6;
  // Lo mismo, más suave, con las que cambian el coste de maná por vida.
  if (/costos? de mana[^.|]*se convierten? en costos? de vida/.test(text)) score -= 3;
  // En una señal, primero lo que está hecho para señales.
  // (8 y no 6: así una «Maestría», que ahora cuenta como daño fijo, no se les cuela delante.)
  if (skill.tags.includes("Señal") && support.tags.includes("Señal")) score += 8;
  // Lo que premia pegar pegado al enemigo no es para quien dispara de lejos.
  if (/a menos de [\d.]+ metros? de ti/.test(text) && skill.tags.includes("Proyectil") && !skill.tags.includes("Cuerpo a cuerpo")) {
    score -= 4;
  }
  // Y al revés: lo que premia pegar de lejos («a más de 7 metros de ti») no es
  // para un golpe cuerpo a cuerpo.
  if (/a mas de [\d.]+ metros? de ti/.test(text) && skill.tags.includes("Cuerpo a cuerpo") && !skill.tags.includes("Proyectil")) {
    score -= 4;
  }
  // Vaciar parte del frasco cada vez que usas la habilidad te deja sin frasco
  // cuando lo necesitas: vale, pero no arriba.
  if (/consumen un \d+% de las cargas maximas de tu frasco/.test(text)) score -= 2;
  // Mejorar las réplicas solo sirve si la habilidad las hace o si ya lleva la
  // asistencia que las da (caso real, 2-12-2026: «Suelo irregular II» salía la
  // primera para Embate rodante, que no hace réplicas él solo).
  if (/las replicas (?:provocadas|creadas|de las habilidades)/.test(text) && !/replica/.test(`${skillText(skill)} ${socketedText}`)) {
    score -= 3;
  }
  // Gastar furia solo sirve si el personaje la genera: sin pistas de eso, abajo.
  if (/(?:consum|gast)\w+ [^.|]*furia/.test(text) && !/\bfuria\b/.test(skillText(skill))) score -= 3;
  // Lo mismo con el combo: sin una habilidad que hable de combo, una asistencia
  // que vive de él no es lo primero que hay que enseñar.
  if (/\bcombo\b/.test(text) && !/\bcombo\b/.test(skillText(skill))) score -= 3;
  // Y la que deja la habilidad sin poder usarse hasta cumplir algo («requieren
  // 5 de combo para usarse») no puede salir primera para un ataque principal.
  if (BLOCKS_USE.test(text)) score -= 4;
  // Las que mejoran algo a cambio de quitarle a la habilidad una capacidad
  // («no pueden aplicar electrocución», «no pueden quemar») son para montar
  // una combinación con otra habilidad: no lo primero que enseñar a quien empieza.
  if (/asistid[ao]s? no pueden (?:aplicar|acumular|quemar|generar|romper|infligir impactos criticos)/.test(text)) score -= 2;
  // Lo mismo si lo que quita es el aturdimiento total («no puede llegar al
  // 100%») o si te desorienta a ti cada vez que rinde.
  if (/aturdimiento[^.|]*no puede llegar al 100%|\bestas desorientado\b/.test(text)) score -= 2;
  // Rinde solo cuando estás a punto de quedar aturdido: vale, pero abajo.
  if (/tu barra de aturdimiento|cuanto mas cerca estes de quedar/.test(text)) score -= 2;
  // Lo que apaga justo lo que la habilidad hace bien (congelar, electrocutar…).
  if (undoesWhatSkillDoes(text, skill)) score -= 4;
  if (/no pueden consumir cargas/.test(text) && consumes(skill, "cargas? de (?:poder|frenesi|aguante)")) score -= 3;
  // Lo mismo con las infusiones: Chispa, Bola de fuego o Cometa consumen una
  // para su versión fuerte, y una asistencia que lo impide les quita eso.
  if (/no pueden consumir (?:cargas ni )?infusiones/.test(text) && consumes(skill, "infusion")) score -= 3;
  // Lo que escala con la inteligencia rinde poco en una gema que no es de inteligencia.
  if (/por cada 100 de inteligencia|equivalente a tu inteligencia/.test(text) && skill.attribute !== null && skill.attribute !== "Int") score -= 3;
  // Daño elemental para una habilidad que solo hace caos (veneno): no le llega.
  // Y a un ataque sin elemento propio (un embate con mazo) solo le llega si el
  // arma lo trae, cosa que aquí no se ve (caso real, 24-11-2026: «Armamento
  // elemental» salía la primera para Embate rodante). Si la build habla de
  // fuego, hielo o rayo, no baja.
  const isElemental = (tag: string) => tag === "Fuego" || tag === "Hielo" || tag === "Rayo";
  if (
    /mas de dano elemental/.test(text) &&
    !skill.tags.some(isElemental) &&
    (skill.tags.includes("Caos") || !theme.elements.some(isElemental))
  ) {
    score -= 3;
  }
  // Las hechas para la mecánica de esta habilidad (gasta cargas, tiene
  // enfriamiento, potencia otros ataques, momento perfecto) van delante.
  const first = normalizeGemText(support.description).split(".")[0] ?? "";
  if (/consum\w* cargas|gener\w* cargas|potenciar otras habilidades|momento perfecto|que tengan? enfriamiento/.test(first)) score += 3;
  // Con una build declarada: lo que el jugador marcó como core sube, y una
  // asistencia de un tipo de daño que la build no usa (Brutalidad en un
  // personaje de caos) baja aunque técnicamente valga.
  if (mentions(theme.core, support.name)) score += 3;
  if (theme.elements.length > 0) {
    for (const tag of support.tags) {
      if (!ELEMENT_TAGS.has(tag)) continue;
      // «Corrosión» es de físico y caos, pero lo que hace es mejorar el veneno.
      if (poisonBuild && tunesPoison && !theme.elements.includes(tag)) continue;
      // (Si daba daño fijo baja el doble: es justo ese daño el que la build no usa.)
      score += theme.elements.includes(tag) ? 1 : gain === "always" ? -6 : -3;
    }
  }
  return score;
}

/** Asistencias que las reglas dejan poner, ordenadas de más a menos afín. */
export function supportCandidates(data: GemData, query: SupportQuery): SupportCandidate[] {
  const socketed = new Set((query.socketed ?? []).map(normalizeGemText));
  // Un personaje importado trae los nombres en inglés: también se comparan con el identificador.
  const socketedSupports = data.supports.filter(
    (support) =>
      socketed.has(normalizeGemText(support.name)) || socketed.has(normalizeGemText(support.slug.replace(/_/g, " "))),
  );
  const socketedFamilies = new Set(socketedSupports.map(supportFamily));
  const socketedText = normalizeGemText(socketedSupports.flatMap((support) => support.effects).join(" | "));
  const theme = themeFor(query.skill, query.build);
  const best = new Map<string, GemSupport>();
  for (const support of data.supports) {
    // Las que la 1.0 dejó de dar no se proponen, aunque sigan en los datos del juego.
    if (isRetiredSupport(support.slug)) continue;
    if (support.grade === null || support.grade > query.maxGrade) continue;
    if (!query.attributes.includes(support.attribute)) continue;
    const family = supportFamily(support);
    if (socketedFamilies.has(family)) continue;
    // Lo que el jugador descartó en su build no se vuelve a proponer.
    if (mentions(theme.discarded, support.name) || mentions(theme.discarded, family)) continue;
    if (!supportApplies(support, query.skill, socketedText)) continue;
    // De cada familia, solo la versión más alta que la gema permite tallar.
    // Entre hermanas del mismo grado (las «Maestrías»), la del tipo que la
    // habilidad nombra antes: a Chispa (rayo, hielo) le toca la de rayo.
    const current = best.get(family);
    const tagPlace = (candidate: GemSupport) => {
      // Si la build dice de qué es (veneno → caos), esa va primero: a «Flecha de gas» (fuego y caos) de una build de veneno, la de caos.
      if (candidate.tags.some((tag) => theme.elements.includes(tag) && query.skill.tags.includes(tag))) return -1;
      const places = candidate.tags.map((tag) => query.skill.tags.indexOf(tag)).filter((place) => place >= 0);
      return places.length > 0 ? Math.min(...places) : Number.MAX_SAFE_INTEGER;
    };
    if (
      !current ||
      (support.grade ?? 0) > (current.grade ?? 0) ||
      ((support.grade ?? 0) === (current.grade ?? 0) && tagPlace(support) < tagPlace(current))
    ) {
      best.set(family, support);
    }
  }
  return [...best.values()]
    .map((support) => {
      const gain = supportDamageGain(support, query.skill, query.build);
      return { support, gain, score: scoreSupport(support, query.skill, theme, normalizeGemText(query.note ?? ""), gain, socketedText) };
    })
    // A igualdad de puntos va antes la que sube el daño (y, entre las que lo
    // suben siempre, la que dice cuánto); el grado solo desempata entre las
    // que quedan iguales también en eso.
    .sort(
      (a, b) =>
        b.score - a.score ||
        gainRank(b) - gainRank(a) ||
        (b.support.grade ?? 0) - (a.support.grade ?? 0) ||
        a.support.name.localeCompare(b.support.name, "es"),
    );
}

/** Busca una habilidad por su nombre en español, sin tildes ni mayúsculas. */
export function findSkill(data: GemData, name: string): GemSkill | null {
  const wanted = normalizeGemText(name);
  if (!wanted) return null;
  return (
    data.skills.find((skill) => normalizeGemText(skill.name) === wanted) ??
    data.skills.find((skill) => normalizeGemText(skill.slug.replace(/_/g, " ")) === wanted) ??
    null
  );
}

// ---------------------------------------------------------------------------
// Metahabilidades: gemas que llevan otras habilidades engarzadas
// ---------------------------------------------------------------------------

/**
 * Qué tipo de habilidad se le engarza a una metahabilidad. Blasfemia lleva
 * maldiciones; «Lanzar al infligir estado alterado elemental», hechizos. Sin
 * eso la gema no hace nada, así que aconsejar solo su asistencia deja al
 * jugador a medias.
 */
export const SocketedKindSchema = z.enum(["curse", "spell", "ranged-attack", "mace-skill", "skill"]);
export type SocketedKind = z.infer<typeof SocketedKindSchema>;

/** Lo que la propia descripción de la gema dice que lleva engarzado. */
const SOCKETED_KINDS: Array<[RegExp, SocketedKind]> = [
  [/maldicion engarzad/, "curse"],
  // «los hechizos engarzados» y «los hechizos de fuego engarzados».
  [/hechizos (?:de \w+ )?engarzados/, "spell"],
  // «Los ataques de proyectiles engarzados» es como lo dice la 1.0 («Ilusión proyectada»).
  [/ataques (?:a distancia|de proyectiles) engarzados/, "ranged-attack"],
  [/habilidades de maza engarzadas/, "mace-skill"],
];

/** null si la habilidad no es una metahabilidad. */
export function socketedKind(skill: GemSkill): SocketedKind | null {
  if (!skill.tags.includes("Metahabilidad")) return null;
  const text = normalizeGemText(skill.description);
  return SOCKETED_KINDS.find(([pattern]) => pattern.test(text))?.[1] ?? "skill";
}

/**
 * «Reserva 60 de espíritu por cada maldición engarzada», tal cual lo dice la
 * gema. Vale para el texto en español y para el traducido al inglés.
 */
export function socketedCost(skill: GemSkill): string | null {
  return skill.effects.find((effect) => /^reserv(?:a|es)\b.*(?:engarzad|socketed)/.test(normalizeGemText(effect))) ?? null;
}

export interface SocketableSkill {
  skill: GemSkill;
  /** La build del jugador nombra el tipo de daño de esta habilidad. */
  fits: boolean;
}

/**
 * Maldiciones que se pueden engarzar en Blasfemia. Primero las que encajan
 * con el tipo de daño de la build (caos → la que baja la resistencia al
 * caos); después, por grado. Solo ordena: todas valen.
 */
export function socketableCurses(data: GemData, build?: BuildContext | null): SocketableSkill[] {
  const theme = build ? buildTheme(build) : NO_THEME;
  return data.skills
    .filter((skill) => skill.tags.includes("Maldición") && !skill.tags.includes("Metahabilidad"))
    .map((skill) => ({ skill, fits: skill.tags.some((tag) => theme.elements.includes(tag)) }))
    .sort(
      (a, b) =>
        Number(b.fits) - Number(a.fits) ||
        // Entre las que encajan, la que baja una sola resistencia va antes que la genérica.
        a.skill.tags.filter((tag) => ELEMENT_TAGS.has(tag)).length - b.skill.tags.filter((tag) => ELEMENT_TAGS.has(tag)).length ||
        (a.skill.grade ?? 0) - (b.skill.grade ?? 0) ||
        a.skill.name.localeCompare(b.skill.name, "es"),
    );
}

export const SocketedSkillsSchema = z.object({
  kind: SocketedKindSchema,
  /** Lo que cuesta cada habilidad engarzada, con las palabras de la gema. */
  cost: z.string().nullable(),
  /** Las que se le pueden engarzar. Solo se listan cuando son pocas (maldiciones). */
  options: z.array(z.object({ name: z.string(), description: z.string(), fits: z.boolean() })),
});
export type SocketedSkills = z.infer<typeof SocketedSkillsSchema>;

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export const MAX_ADVICE_NOTE_LENGTH = 200;

/** Idioma de la respuesta. Las reglas deciden igual en los dos. */
export const AdviceLangSchema = z.enum(["es", "en"]);
export type AdviceLang = z.infer<typeof AdviceLangSchema>;

export const SupportAdviceRequestSchema = z.object({
  skill: z.string().trim().min(1).max(80),
  maxGrade: z.number().int().min(1).max(5),
  attributes: z.array(GemAttributeSchema).min(1).max(3),
  // Todas las asistencias que el personaje lleva, en cualquier habilidad: en
  // PoE2 cada una solo se puede poner una vez, así que ninguna vuelve a valer.
  socketed: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  /** Lo que el jugador cuenta («mis esqueletos mueren rápido»). Nunca es una instrucción. */
  note: z.string().trim().max(MAX_ADVICE_NOTE_LENGTH).optional(),
  build: BuildContextSchema.optional(),
  lang: AdviceLangSchema.optional(),
});
export type SupportAdviceRequest = z.infer<typeof SupportAdviceRequestSchema>;

export const SupportAdviceOptionSchema = z.object({
  name: z.string(),
  grade: z.number().int(),
  attribute: GemAttributeSchema,
  costMultiplier: z.string().nullable(),
  description: z.string(),
  effects: z.array(z.string()),
});
export type SupportAdviceOption = z.infer<typeof SupportAdviceOptionSchema>;

export const SupportAdviceResponseSchema = z.object({
  /** `preview`: la habilidad es del avance de la 1.0 (solo sus etiquetas y un texto en inglés). */
  skill: z.object({ name: z.string(), tags: z.array(z.string()), preview: z.boolean().optional() }),
  /** Si es una metahabilidad: qué habilidades lleva engarzadas, además de asistencias. */
  sockets: SocketedSkillsSchema.nullable().default(null),
  /** null cuando ninguna asistencia cumple las condiciones. */
  recommended: SupportAdviceOptionSchema.extend({ reason: z.string() }).nullable(),
  alternatives: z.array(SupportAdviceOptionSchema),
  /** `ai`: la IA redactó el motivo. `rules`: motivo de las reglas. La elección es siempre de las reglas. */
  mode: z.enum(["ai", "rules"]),
  fallbackReason: z.string().nullable(),
  source: z.string(),
  patch: z.string().optional(),
  fetchedAt: z.string(),
});
export type SupportAdviceResponse = z.infer<typeof SupportAdviceResponseSchema>;

export const GemSkillListResponseSchema = z.object({
  skills: z.array(z.object({ name: z.string(), tags: z.array(z.string()) })),
  fetchedAt: z.string(),
});
export type GemSkillListResponse = z.infer<typeof GemSkillListResponseSchema>;
