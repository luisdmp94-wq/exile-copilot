/**
 * «Has muerto dos veces aquí»: lo que la ventanita enseña sola cuando el
 * jugador muere varias veces en la misma zona (30-11-2026).
 *
 * El registro del juego apunta cada muerte («Fulano ha muerto.»). A la segunda
 * en una zona, la ventanita se despliega un rato y dice lo que tiene de esa
 * zona, sin que haya que tocar nada:
 * - cómo pelea el jefe, con las frases de la guía del acto (solo si la guía
 *   habla de ese jefe; no se inventa nada);
 * - con qué tipo de daño pegan ahí, si el paso lo dice, y cuánta resistencia
 *   quita ese tramo del juego;
 * - si va por debajo del nivel de la zona;
 * - y si el paso es opcional, que puede seguir y volver más tarde.
 *
 * Todo sale de las guías de la web y de la partida: aquí no hay ni un consejo
 * escrito a mano. Puro: sin ventanas ni archivos.
 */
import type { GuideRouteStep } from "../../src/guides/guide";
import { GUIDES, interludeOf } from "./progress";
import { stepLines, stepSentences, type Element } from "./stepText";

/** Desde cuántas muertes en la misma zona se enseña la ayuda. */
export const DEATHS_TO_HELP = 2;
/** Cuántas frases de la pelea, como mucho: se lee en lo que tarda en volver al jefe. */
const MAX_FIGHT_LINES = 4;

export interface DeathHelp {
  deaths: number;
  title: string;
  lines: string[];
}

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** «El conde Geonor» → «conde geonor»; «Diamora, Canción de muerte» → «diamora». */
function nameCore(name: string): string {
  return fold(name.split(/[,(]/, 1)[0] ?? "")
    .replace(/^(?:el|la|los|las)\s+/, "")
    .trim();
}

/** ¿El texto nombra a ese jefe? Por su nombre entero o, si es un nombre propio largo, por él solo. */
function names(text: string, boss: string): boolean {
  const core = nameCore(boss);
  if (core.length < 4) return false;
  const folded = fold(text);
  if (folded.includes(core)) return true;
  // «Conde Geonor» frente a «El conde Geonor» ya casa arriba; «Geonor, el Conde de hierro» casa por «geonor».
  const proper = core.split(/\s+/).filter((word) => word.length >= 6);
  return proper.length > 0 && proper.every((word) => new RegExp(`(?<![a-z])${word}(?![a-z])`).test(folded));
}

/** Como mucho dos frases de un consejo largo, sin cambiarle una palabra. */
const short = (text: string) => stepSentences(text).slice(0, 2).join(" ");

/**
 * Las frases de la guía sobre la pelea de ese jefe, o ninguna si la guía no
 * habla de él. El jefe final del acto tiene sus fases en tarjetas; de los
 * demás, la guía trae un consejo que empieza por su nombre («El verdugo
 * (pueblo de Ogham):»).
 */
export function fightTips(act: number, boss: string | null, finalStep = false): string[] {
  if (!boss) return [];
  const block = GUIDES.find((guide) => guide.act === act)?.blocks.find((entry) => entry.id === "jefes");
  if (!block) return [];
  const cards = block.cards ?? [];
  const tips = [...block.tips, ...(block.more ?? [])];
  const line = (lead: string | undefined, text: string) => (lead ? `${lead} ${short(text)}` : short(text));

  // El último jefe del acto: sus fases. Se sabe por el paso, no por el nombre:
  // Jamanra sale dos veces en el acto 2 y las fases son las del final.
  if (finalStep) {
    return [
      ...cards.filter((card) => !card.otherBoss).map((card) => `${card.title}: ${card.text}`),
      ...tips.filter((tip) => tip.finalBoss && tip.lead !== undefined).map((tip) => line(tip.lead, tip.text)),
    ].slice(0, MAX_FIGHT_LINES);
  }
  return [
    ...cards.filter((card) => card.otherBoss && names(card.title, boss)).map((card) => `${card.title}: ${card.text}`),
    ...tips.filter((tip) => !tip.finalBoss && names(tip.lead ?? tip.text, boss)).map((tip) => line(tip.lead, tip.text)),
  ].slice(0, MAX_FIGHT_LINES);
}

/** La cifra de una tarjeta de «Resistencias» de la guía («Acto 2», «Interludios», «Mapas»), o null. */
function resistanceCardText(title: string): string | null {
  const cards = GUIDES.flatMap((guide) => guide.blocks).find((block) => block.id === "resistencias")?.cards ?? [];
  return cards.find((card) => card.title === title)?.text ?? null;
}

/** Cuánta resistencia quita ese tramo, tal como lo dice la guía («−20 %»), o null. */
export function resistancePenaltyOf(act: number): string | null {
  return resistanceCardText(interludeOf(act) === null ? `Acto ${act}` : "Interludios");
}

/** Cuánta resistencia quitan los mapas, según la misma guía («−60 %»), o null. */
export function mapsResistancePenalty(): string | null {
  return resistanceCardText("Mapas");
}

/**
 * Has muerto varias veces en el mismo mapa. De los mapas la guía solo sabe
 * cuánta resistencia quitan: eso se dice, y nada más (ni jefes ni mecánicas).
 */
export function mapDeathHelp(deaths: number): DeathHelp | null {
  const penalty = mapsResistancePenalty();
  if (deaths < DEATHS_TO_HELP || !penalty) return null;
  return {
    deaths,
    title: `Has muerto ${deaths} veces en este mapa`,
    lines: [`Mira tus resistencias de fuego, hielo y rayo en tu hoja. En mapas el juego te quita ${penalty}.`],
  };
}

const RESISTANCE_NAME: Partial<Record<Element, string>> = { fuego: "fuego", hielo: "hielo", rayo: "rayo", caos: "caos" };

/** Los tipos de daño que el paso dice que te pegan y contra los que hay resistencia. */
function resistancesHit(text: string): string[] {
  const seen = new Set<string>();
  for (const pieces of stepLines(text)) {
    for (const piece of pieces) {
      const name = piece.element ? RESISTANCE_NAME[piece.element] : undefined;
      if (name) seen.add(name);
    }
  }
  return [...seen];
}

/** El paso dice con qué te pegan y es solo daño físico: contra eso no hay resistencia que mirar. */
function hitsOnlyPhysical(text: string): boolean {
  const elements = stepLines(text).flatMap((pieces) => pieces.flatMap((piece) => piece.element ?? []));
  return elements.length > 0 && elements.every((element) => element === "fisico");
}

const listed = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`);

export interface DeathContext {
  deaths: number;
  act: number;
  step: Pick<GuideRouteStep, "zone" | "text" | "optional" | "skip">;
  /** El jefe del paso y si ya cayó. */
  boss: { name: string; dead: boolean } | null;
  /** Es el último jefe del acto: la guía trae sus fases. */
  finalStep?: boolean;
  /**
   * Lo del paso ya está hecho (jefe muerto, recompensa cogida) y sigue muriendo
   * en la zona: ya no se habla de la pelea ni de si es opcional. En el registro
   * de Luis del 30-11: cogió los 2 puntos y murió dos veces más en la misma zona.
   */
  done?: boolean;
  areaLevel: number | null;
  charLevel: number | null;
}

/** Lo que se enseña tras morir varias veces en la zona, o null si aún no toca. */
export function deathHelpOf(context: DeathContext): DeathHelp | null {
  const { deaths, act, step, boss, areaLevel, charLevel, finalStep = false, done = false } = context;
  if (deaths < DEATHS_TO_HELP) return null;
  const alive = !done && boss !== null && !boss.dead;
  const lines: string[] = [];

  // 1. La pelea: el jefe del paso, o el opcional que la guía nombra en él.
  const fight = alive ? fightTips(act, boss.name, finalStep) : [];
  const optionalFight = !done && fight.length === 0 && step.skip ? fightTips(act, step.skip) : [];
  lines.push(...fight, ...optionalFight);

  // 2. Con qué pegan aquí y cuánta resistencia quita el tramo.
  // Con el jefe del paso ya muerto, «aquí te pegan con hielo» ya no es verdad.
  const hit = done || boss?.dead ? [] : resistancesHit(step.text);
  const penalty = resistancePenaltyOf(act);
  const lost = penalty ? ` En este tramo el juego te quita ${penalty}.` : "";
  if (hit.length > 0) {
    lines.push(`Aquí te pegan con ${listed(hit)}: mira ${hit.length === 1 ? "esa resistencia" : "esas resistencias"} en tu hoja.${lost}`);
  } else if (alive && hitsOnlyPhysical(step.text)) {
    // Azmadi (interludio 2) pega solo con físico: mandar a mirar fuego, hielo y rayo sería despistar.
    // Se dice lo que dice el paso y nada más: la guía no trae qué hacer contra el daño físico.
    lines.push("Aquí te pegan con físico.");
  } else if (penalty) {
    lines.push(`Mira tus resistencias de fuego, hielo y rayo en tu hoja.${lost}`);
  }

  // 3. El nivel. Quince o más por debajo casi siempre es otro personaje: no se dice nada.
  const behind = areaLevel !== null && charLevel !== null ? areaLevel - charLevel : 0;
  if (behind >= 1 && behind < 15) {
    lines.push(`Vas ${behind} ${behind === 1 ? "nivel" : "niveles"} por debajo de la zona (nivel ${areaLevel}).`);
  }

  // 4. Si es opcional, no hace falta ahora.
  if (step.optional && !done && (alive || boss === null)) {
    lines.push("Este paso es opcional: puedes seguir con la historia y volver con más nivel.");
  }

  if (lines.length === 0) return null;
  return {
    deaths,
    title: alive ? `Has muerto ${deaths} veces aquí · ${boss.name}` : `Has muerto ${deaths} veces aquí`,
    lines,
  };
}
