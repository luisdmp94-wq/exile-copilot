/**
 * Traductor de efectos: convierte las estadísticas internas del juego
 * (`melee_range_+ = 2`) en la frase que ve el jugador («+0.2 metros al alcance
 * de los golpes cuerpo a cuerpo»), en el idioma que se pida.
 *
 * Las frases están en los archivos `Data/StatDescriptions/*.csd` del juego,
 * con todos los idiomas juntos. El formato es el de siempre:
 *
 *   include "Data/StatDescriptions/otro.csd"     ← hereda las frases de otro archivo
 *   no_description estadistica                   ← esta estadística no se enseña
 *   description
 *     2 estadistica_a estadistica_b              ← a qué estadísticas responde
 *     2                                          ← cuántas variantes en inglés
 *       1 # "frase en singular {0}" negate 1     ← condición por estadística, frase, conversores
 *       # # table_only "Etiqueta@{0}"            ← variante para otra parte del juego: no se usa
 *       # # "frase en plural {0}"
 *     lang "Spanish"
 *     2
 *       …
 *
 * Una condición es `#` (cualquier valor), `3` (justo ese), `1|#` (1 o más),
 * `#|-1` (-1 o menos), `2|5` (entre los dos) o `!0` (distinto de). Los
 * conversores cambian el número antes de escribirlo: `negate`,
 * `milliseconds_to_seconds`, `divide_by_ten_1dp_if_required`…
 *
 * Solo lo usan los scripts `data:*`: nunca se ejecuta al servir la web.
 */

export type DescriptionLang = "English" | "Spanish";
const LANGS: ReadonlySet<string> = new Set<DescriptionLang>(["English", "Spanish"]);

export interface Handler {
  name: string;
  /** A qué estadística de la descripción se aplica (empieza en 0). */
  index: number;
}

export interface Variant {
  conditions: string[];
  text: string;
  handlers: Handler[];
  /**
   * Variante que solo vale en otra parte del juego, no en la ficha: la tabla
   * de detalles (`table_only`) o la línea de calidad de la gema (`gem_quality`).
   */
  elsewhere: boolean;
}

export interface Description {
  stats: string[];
  /** Variantes por idioma. El inglés siempre está. */
  langs: Map<string, Variant[]>;
  /** Puesto dentro de su archivo. */
  index: number;
}

/** Un archivo `.csd` ya leído. */
export interface DescriptionFile {
  includes: string[];
  hidden: Set<string>;
  byStat: Map<string, Description>;
}

function parseVariant(line: string, statCount: number, where: string): Variant {
  const open = line.indexOf('"');
  const close = line.lastIndexOf('"');
  if (open < 0 || close <= open) throw new Error(`${where}: variante sin frase entre comillas: «${line.trim().slice(0, 80)}»`);
  const before = line.slice(0, open).trim().split(/\s+/).filter(Boolean);
  const conditions = before.slice(0, statCount);
  if (conditions.length !== statCount) throw new Error(`${where}: se esperaban ${statCount} condiciones en «${line.trim().slice(0, 80)}»`);
  const flags = before.slice(statCount);
  const tokens = line.slice(close + 1).trim().split(/\s+/).filter(Boolean);
  const handlers: Handler[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const name = tokens[i]!;
    if (name === "canonical_line") continue;
    if (name === "reminderstring") {
      i += 1;
      continue;
    }
    const argument = tokens[i + 1];
    if (argument === undefined || !/^\d+$/.test(argument)) throw new Error(`${where}: el conversor «${name}» no dice a qué número se aplica.`);
    handlers.push({ name, index: Number(argument) - 1 });
    i += 1;
  }
  return { conditions, text: line.slice(open + 1, close), handlers, elsewhere: flags.length > 0 };
}

/**
 * Lee un archivo `.csd` ya convertido a texto. Solo guarda el inglés y el
 * español: el archivo general pesa 15 MB con sus once idiomas.
 */
export function parseStatDescriptionFile(text: string, where = "descripciones"): DescriptionFile {
  const lines = text.split(/\r?\n/);
  const parsed: DescriptionFile = { includes: [], hidden: new Set(), byStat: new Map() };
  let at = 0;
  let count = 0;
  const next = (): string | undefined => {
    while (at < lines.length && lines[at]!.trim() === "") at += 1;
    return at < lines.length ? lines[at++]!.trim() : undefined;
  };
  const peek = (): string | undefined => {
    while (at < lines.length && lines[at]!.trim() === "") at += 1;
    return at < lines.length ? lines[at]!.trim() : undefined;
  };
  const readVariants = (statCount: number, keep: boolean): Variant[] => {
    const total = Number(next());
    if (!Number.isInteger(total) || total < 0) throw new Error(`${where}: línea ${at}: se esperaba el número de variantes.`);
    const variants: Variant[] = [];
    for (let i = 0; i < total; i += 1) {
      const line = next();
      if (line === undefined) throw new Error(`${where}: el archivo se acaba en mitad de una descripción.`);
      if (keep) variants.push(parseVariant(line, statCount, `${where}: línea ${at}`));
    }
    return variants;
  };

  for (let line = next(); line !== undefined; line = next()) {
    if (line.startsWith("include")) {
      const path = /"([^"]+)"/.exec(line)?.[1];
      if (!path) throw new Error(`${where}: «include» sin archivo.`);
      parsed.includes.push(path);
    } else if (line.startsWith("no_description")) {
      const stat = line.split(/\s+/)[1];
      if (stat) {
        parsed.hidden.add(stat);
        parsed.byStat.delete(stat);
      }
    } else if (line.startsWith("description")) {
      const header = (next() ?? "").split(/\s+/);
      const statCount = Number(header[0]);
      const stats = header.slice(1);
      if (!Number.isInteger(statCount) || stats.length !== statCount) throw new Error(`${where}: línea ${at}: cabecera de descripción rara: «${header.join(" ")}»`);
      const langs = new Map<string, Variant[]>([["English", readVariants(statCount, true)]]);
      for (let ahead = peek(); ahead?.startsWith("lang "); ahead = peek()) {
        const lang = /"([^"]+)"/.exec(next()!)?.[1] ?? "";
        const variants = readVariants(statCount, LANGS.has(lang));
        if (LANGS.has(lang)) langs.set(lang, variants);
      }
      const description: Description = { stats, langs, index: count++ };
      // Dentro de un archivo vale lo último que se dice de una estadística.
      for (const stat of stats) {
        parsed.byStat.set(stat, description);
        parsed.hidden.delete(stat);
      }
    } else if (line === "no_identifiers" || line === "has_identifiers") {
      continue;
    } else {
      throw new Error(`${where}: línea ${at}: no se entiende «${line.slice(0, 80)}»`);
    }
  }
  return parsed;
}

export function conditionHolds(condition: string, value: number): boolean {
  if (condition === "#") return true;
  if (condition.startsWith("!")) return value !== Number(condition.slice(1));
  if (condition.includes("|")) {
    const [low, high] = condition.split("|") as [string, string];
    return (low === "#" || value >= Number(low)) && (high === "#" || value <= Number(high));
  }
  return value === Number(condition);
}

type Convert = (value: number) => number | string;

/** Redondeo de toda la vida: 286.95 → 287.0 aunque el ordenador lo guarde como 286.9499…. */
function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return (Math.sign(value) * Math.round(Math.abs(value) * scale + 1e-7)) / scale;
}
const upTo = (digits: number) => (value: number) => round(value, digits);

/** Divisores y multiplicadores que el juego escribe con letra. */
const NUMBER_WORDS: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  ten: 10,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  fifty: 50,
  one_hundred: 100,
  one_thousand: 1000,
  ten_thousand: 10000,
};

/**
 * `_2dp` y `_2dp_if_required` = hasta dos decimales; sin sufijo, lo que diga
 * `fallback`. El juego rellena con ceros los `_2dp` («0.20 segundos»); la web
 * no, como ya hacía con los datos de antes («0.2 segundos»).
 */
function precision(suffix: string | undefined, fallback: Convert): Convert | null {
  if (!suffix) return fallback;
  const match = /^_(\d)dp(_if_required)?$/.exec(suffix);
  return match ? upTo(Number(match[1])) : null;
}

/** Qué hace cada conversor del juego con el número. `null` = no se conoce. */
export function converter(name: string): Convert | null {
  if (name === "negate") return (value) => -value;
  // Marca cuál es la estadística principal de la frase: no cambia el número.
  if (name === "canonical_stat") return (value) => value;
  if (name === "double") return (value) => value * 2;
  if (name === "add_one") return (value) => value + 1;
  if (name === "subtract_one") return (value) => value - 1;
  if (name === "plus_two_hundred") return (value) => value + 200;
  if (name === "divide_by_twenty_then_double_0dp") return (value) => upTo(0)(value / 20) * 2;
  if (name === "negate_and_double") return (value) => -value * 2;
  if (name === "divide_by_one_hundred_and_negate") return (value) => upTo(4)(-value / 100);
  if (name === "multiplicative_damage_modifier") return (value) => value + 100;
  if (name === "one_hundred_divide_by_value") return (value) => upTo(2)(100 / value);
  if (name === "deciseconds_to_seconds") return (value) => upTo(2)(value / 10);
  if (name === "locations_to_metres") return (value) => upTo(1)(value / 10);

  // Grados por segundo → segundos por vuelta (1.0, Blade Vortex: con 360 el juego dice «una vez por segundo»).
  let match = /^degrees_per_second_to_degrees(_.+)?$/.exec(name);
  if (match) {
    const rounding = precision(match[1], upTo(2));
    return rounding && ((value) => rounding(360 / value));
  }
  match = /^milliseconds_to_seconds(_.+)?$/.exec(name);
  if (match) {
    const rounding = precision(match[1], upTo(4));
    return rounding && ((value) => rounding(value / 1000));
  }
  // Sin sufijo, el juego enseña «por segundo» con un decimal como mucho (Contagio: 117 por minuto → 2).
  match = /^per_minute_to_per_second(_.+)?$/.exec(name);
  if (match) {
    const rounding = precision(match[1], upTo(1));
    return rounding && ((value) => rounding(value / 60));
  }
  match = /^divide_by_([a-z_]+?)(_\ddp(?:_if_required)?)?$/.exec(name);
  if (match && NUMBER_WORDS[match[1]!]) {
    const rounding = precision(match[2], upTo(4));
    const divisor = NUMBER_WORDS[match[1]!]!;
    return rounding && ((value) => rounding(value / divisor));
  }
  match = /^(?:multiply_by|times)_([a-z_]+)$/.exec(name);
  if (match && NUMBER_WORDS[match[1]!]) {
    const factor = NUMBER_WORDS[match[1]!]!;
    return (value) => value * factor;
  }
  return null;
}

/** Un valor suelto o un rango `[nivel bajo, nivel alto]`. */
export type StatValue = number | readonly [number, number];

export interface TranslatedLine {
  text: string;
  /** Estadísticas que explica esta línea. */
  stats: string[];
}

export interface TranslateResult {
  /** Las frases, en el orden en que las trae el juego. */
  lines: TranslatedLine[];
  /** Estadísticas con valor que no tienen frase en estos archivos. */
  untranslated: string[];
}

/**
 * Las frases de un archivo y de todo lo que hereda. Lo que dice un archivo
 * manda sobre lo que hereda con `include`.
 */
export class StatTranslator {
  private readonly layers: DescriptionFile[];

  /** El archivo propio primero; detrás, los heredados. */
  constructor(layers: DescriptionFile[]) {
    this.layers = layers;
  }

  private find(stat: string): { description: Description; order: number } | "hidden" | null {
    for (const [depth, layer] of this.layers.entries()) {
      if (layer.hidden.has(stat)) return "hidden";
      const description = layer.byStat.get(stat);
      // Orden de las líneas: primero lo heredado (lo general), después lo propio de la habilidad.
      if (description) return { description, order: (this.layers.length - depth) * 1_000_000 + description.index };
    }
    return null;
  }

  /**
   * Todas las frases que se enseñan, cada una una vez: la del archivo propio
   * manda sobre la heredada. Para recorrer el archivo entero (la traducción de
   * objetos lo hace) en vez de preguntar por unas estadísticas concretas.
   */
  descriptions(): Description[] {
    const found = new Set<Description>();
    for (const layer of this.layers) {
      for (const description of layer.byStat.values()) {
        const shown = this.find(description.stats[0]!);
        if (shown && shown !== "hidden" && shown.description === description) found.add(description);
      }
    }
    return [...found];
  }

  /**
   * Las frases de un conjunto de estadísticas. Con rangos (nivel 1 y nivel 20
   * de una gema) el número sale como `(2—4)`, igual que en la ficha del juego.
   */
  translate(values: ReadonlyMap<string, StatValue>, lang: DescriptionLang): TranslateResult {
    const done = new Set<Description>();
    const lines: Array<TranslatedLine & { order: number }> = [];
    const untranslated: string[] = [];
    const low = (stat: string) => {
      const value = values.get(stat) ?? 0;
      return typeof value === "number" ? value : value[0];
    };
    const high = (stat: string) => {
      const value = values.get(stat) ?? 0;
      return typeof value === "number" ? value : value[1];
    };

    for (const [stat] of values) {
      if (low(stat) === 0 && high(stat) === 0) continue;
      const found = this.find(stat);
      if (found === "hidden") continue;
      if (!found) {
        untranslated.push(stat);
        continue;
      }
      const { description, order } = found;
      if (done.has(description)) continue;
      done.add(description);

      const variants = (description.langs.get(lang) ?? description.langs.get("English")!).filter((entry) => !entry.elsewhere);
      // La variante se elige con los valores del nivel alto: es la que lleva el plural.
      const top = description.stats.map(high);
      const bottom = description.stats.map(low);
      const variant =
        variants.find((entry) => entry.conditions.every((condition, index) => conditionHolds(condition, top[index]!))) ??
        variants.find((entry) => entry.conditions.every((condition, index) => conditionHolds(condition, bottom[index]!)));
      if (!variant || variant.text === "") continue;

      const convert = (index: number, value: number): number | string => {
        let current: number | string = value;
        for (const handler of variant.handlers) {
          if (handler.index !== index) continue;
          const apply = converter(handler.name);
          if (!apply) throw new Error(`Conversor desconocido «${handler.name}» en la frase «${variant.text.slice(0, 60)}» (${description.stats.join(", ")}).`);
          current = apply(Number(current));
        }
        return current;
      };
      const format = (index: number, signed: boolean): string => {
        const ends = [convert(index, bottom[index]!), convert(index, top[index]!)];
        // El rango va del número menor al mayor, como en la ficha del juego: (-49—-35).
        const [from, to] = ends.sort((a, b) => Number(a) - Number(b)).map(String) as [string, string];
        const sign = signed && Number(from) >= 0 ? "+" : "";
        return from === to ? `${sign}${to}` : `${sign}(${from}—${to})`;
      };

      let auto = 0;
      const text = variant.text
        .replace(/\{(\d*)(?::(\+?)[d%]?)?\}/g, (_match, position: string, plus: string | undefined) => {
          const index = position === "" ? auto++ : Number(position);
          return index < description.stats.length ? format(index, plus === "+") : "";
        })
        .replace(/%(\d)(?:\$(\+?)d|%)/g, (whole: string, position: string, plus: string | undefined) => {
          const index = Number(position) - 1;
          return index >= 0 && index < description.stats.length ? format(index, plus === "+") : whole;
        })
        .replace(/%%/g, "%");
      lines.push({ text, stats: description.stats, order });
    }
    lines.sort((a, b) => a.order - b.order);
    return { lines: lines.map(({ text, stats }) => ({ text, stats })), untranslated };
  }
}

/**
 * Todos los archivos de frases de una pasada: cada uno se lee una sola vez y
 * se comparte entre las habilidades que lo heredan.
 */
export class StatDescriptionLibrary {
  private readonly files = new Map<string, DescriptionFile>();
  private readonly translators = new Map<string, StatTranslator>();

  private readonly read: (path: string) => string;

  /** `read` devuelve el texto de un archivo del juego. */
  constructor(read: (path: string) => string) {
    this.read = read;
  }

  /** Los archivos que hereda un `.csd`, sin interpretarlo entero. */
  static includesOf(text: string): string[] {
    return [...text.matchAll(/^\s*include\s+"([^"]+)"/gm)].map((match) => match[1]!);
  }

  private file(path: string): DescriptionFile {
    const key = path.toLowerCase();
    let parsed = this.files.get(key);
    if (!parsed) {
      parsed = parseStatDescriptionFile(this.read(path), path);
      this.files.set(key, parsed);
    }
    return parsed;
  }

  /** El traductor de una habilidad: su archivo y, detrás, los que hereda. */
  translator(root: string): StatTranslator {
    let found = this.translators.get(root);
    if (!found) {
      const layers: DescriptionFile[] = [];
      const seen = new Set<string>();
      const visit = (path: string) => {
        if (seen.has(path.toLowerCase())) return;
        seen.add(path.toLowerCase());
        const file = this.file(path);
        layers.push(file);
        for (const include of file.includes) visit(include);
      };
      visit(root);
      found = new StatTranslator(layers);
      this.translators.set(root, found);
    }
    return found;
  }
}
