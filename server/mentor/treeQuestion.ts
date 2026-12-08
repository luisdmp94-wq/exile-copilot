/**
 * Preguntas al Mentor sobre el árbol de pasivas («¿por dónde sigo en el
 * árbol?», «¿qué notable cojo?»).
 *
 * Contesta lo mismo que la tarjeta «Tu árbol de pasivas»: las reglas y el
 * árbol oficial deciden. Sin IA y sin inventar: si el personaje no trae su
 * árbol, se le dice cómo meterlo.
 */
import type { CharacterProfile } from "../../shared/domain.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { exportClassName } from "../../shared/passiveTree.js";
import { treeRequestFromProfile } from "../../shared/passiveTreeRequest.js";
import type { PassiveTreeAdviceResponse } from "../../shared/passiveTreeRequest.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import { localizeSkill } from "../advice/gemLocale.js";
import { advisePassiveTree, classStartKey, type TreeKnowledge } from "../advice/passiveTreeAdvisor.js";
import { skillInQuestion } from "./gemQuestion.js";

type Lang = "es" | "en";

/** Las clases, como las dice alguien en una pregunta («soy bruja», «mi brujo», «a ranger»). */
const CLASS_ASKS: ReadonlyArray<{ asks: RegExp; exportName: string; es: string; esOf: string; en: string }> = [
  { asks: /\bguerrer[oa]s?\b|\bwarriors?\b/, exportName: "Warrior", es: "el Guerrero", esOf: "del Guerrero", en: "the Warrior" },
  { asks: /\bmercenari[oa]s?\b|\bmercenary\b/, exportName: "Mercenary", es: "el Mercenario", esOf: "del Mercenario", en: "the Mercenary" },
  { asks: /\bexplorador(?:a|es|as)?\b|\brangers?\b/, exportName: "Ranger", es: "la Exploradora", esOf: "de la Exploradora", en: "the Ranger" },
  { asks: /\bcazador(?:a|es|as)?\b|\bhuntress\b/, exportName: "Huntress", es: "la Cazadora", esOf: "de la Cazadora", en: "the Huntress" },
  { asks: /\bmonjes?\b|\bmonks?\b/, exportName: "Monk", es: "el Monje", esOf: "del Monje", en: "the Monk" },
  { asks: /\bhechicer[oa]s?\b|\bsorceress\b/, exportName: "Sorceress", es: "la Hechicera", esOf: "de la Hechicera", en: "the Sorceress" },
  { asks: /\bbruj[oa]s?\b|\bwitch\b/, exportName: "Witch", es: "la Bruja", esOf: "de la Bruja", en: "the Witch" },
  { asks: /\bdruidas?\b|\bdruids?\b/, exportName: "Druid", es: "la Druida", esOf: "de la Druida", en: "the Druid" },
  // Las dos clases de la 1.0. GGG escribe «el Sombra» en su web en español (8-12-2026). «Sombra» es también una palabra corriente («a la sombra de un árbol»):
  // solo vale dicha como clase («soy sombra», «mi sombra», «con la sombra», «a shadow»).
  { asks: /\bduelistas?\b|\bduelists?\b/, exportName: "Duelist", es: "el Duelista", esOf: "del Duelista", en: "the Duelist" },
  {
    asks: /\b(?:soy|mi|como|una|un) sombra\b|\b(?:con|para) (?:la|el|mi|una|un) sombra\b|\b(?:a|my|as|play|playing) shadow\b/,
    exportName: "Shadow",
    es: "el Sombra",
    esOf: "del Sombra",
    en: "the Shadow",
  },
];

const EXAMPLE = {
  es: "«Soy bruja y uso Bola de fuego, ¿dónde pongo los puntos de pasiva?»",
  en: "“I'm a witch and I use Fireball, where do I put my passive points?”",
};
const SHOW_CHARACTER = {
  es: "Si ya llevas puntos puestos, enséñame tu personaje («Enseñarle mi personaje»): dentro marcas a mano los nodos que tienes, sin ningún programa, y te lo digo desde tu árbol de hoy, con el camino dibujado.",
  en: "If you already have points spent, show me your character (“Show it my character”): inside you mark by hand the nodes you have, no program needed, and I'll tell you from your tree as it is today, with the path drawn.",
};

/**
 * «árbol», «pasivas», «qué notable», «puntos de pasiva», «skill tree», «passives».
 *
 * «Notable» y «passive» también son palabras corrientes («una mejora notable»,
 * «a passive playstyle»), y «la pasiva X» pregunta por un nodo, no por dónde
 * seguir: solas no bastan para contestar con el árbol.
 */
export function isPassiveTreeQuestion(normalizedQuestion: string): boolean {
  const q = ` ${normalizedQuestion} `;
  if (/\b(gemas?|asistencias?|soportes?|support)\b/.test(q)) return false;
  return (
    /\barbol\b|\bpasivas\b|\bnotables\b|\bpuntos? de (pasiva|habilidad)|\bpuntos? del arbol\b/.test(q) ||
    /\b(que|cual|cuales|siguiente|proxima|proximo|otra|otro) (pasiva|notable)\b/.test(q) ||
    /\bskill tree\b|\bpassive (tree|skills?|points?|nodes?)\b|\bpassives\b|\bkeystones?\b/.test(q) ||
    /\b(which|what|next) (passive|notable)\b/.test(q)
  );
}

function list(items: string[]): string {
  return items.map((line) => `- ${line}`).join("\n");
}

const pointsOf = (points: number, es: boolean) =>
  es ? `${points} ${points === 1 ? "punto" : "puntos"}` : `${points} ${points === 1 ? "point" : "points"}`;

/** Los notables propuestos, numerados: lo mismo con el árbol del personaje que desde la salida de una clase. */
function offenceLines(advice: PassiveTreeAdviceResponse, es: boolean): string[] {
  return advice.offence.map((step, index) => `${index + 1}. ${step.name} (${pointsOf(step.points, es)}): ${step.stats.join("; ")}. ${step.reasons.join(" ")}`);
}

/**
 * Quien pregunta sin personaje (1-12-2026). Antes solo se le decía «enséñame
 * tu personaje». Ahora, si dice su clase y su habilidad en la misma frase, se
 * le contestan los primeros notables desde la salida de esa clase, con las
 * mismas reglas que la tarjeta del árbol. Si falta una de las dos, se le pide
 * esa.
 */
function answerVisitorTreeQuestion(knowledge: TreeKnowledge, question: string, lang: Lang): string {
  const es = lang === "es";
  const normalized = normalizeQuestion(question);
  const named = skillInQuestion({ data: knowledge.gems, locale: knowledge.locale }, normalized, null);
  const skill = named?.how === "named" ? named.skill : null;
  // El nombre de la habilidad se quita antes de buscar la clase: «Marca del cazador» no es ser cazador.
  let rest = ` ${normalized} `;
  if (skill) {
    for (const name of [skill.name, localizeSkill(skill, "en", knowledge.locale).name]) rest = rest.replace(` ${normalizeQuestion(name)} `, " ");
  }
  const asked = CLASS_ASKS.find((entry) => entry.asks.test(rest)) ?? null;
  const skillShown = skill ? localizeSkill(skill, lang, knowledge.locale).name : null;
  const classShown = asked ? (es ? asked.es : asked.en) : null;

  if (asked && skill && skillShown && classShown) {
    const start = classStartKey(knowledge.tree, asked.exportName);
    const advice = start
      ? advisePassiveTree(knowledge, {
          characterClass: asked.exportName,
          ascendancy: null,
          passives: [start],
          skills: [skill.name],
          weapons: [],
          defence: null,
          usesArmour: false,
          usesEvasion: false,
          treeVersion: null,
          lang,
        })
      : null;
    if (advice && advice.offence.length > 0) {
      const lines = [
        es ? `Desde la salida ${asked.esOf}, para ${skillShown}:` : `From ${classShown}'s start, for ${skillShown}:`,
        ...offenceLines(advice, es),
      ];
      if (advice.defence) {
        const step = advice.defence;
        lines.push(
          es
            ? `Si mueres mucho: ${step.name} (${pointsOf(step.points, es)}): ${step.stats.join("; ")}.`
            : `If you die a lot: ${step.name} (${pointsOf(step.points, es)}): ${step.stats.join("; ")}.`,
        );
      }
      return [
        lines.join("\n"),
        es
          ? "Los puntos se cuentan desde cero: no sé cuáles tienes ya puestos. En el árbol del juego, escribe el nombre en «Busca aquí»."
          : "The points are counted from scratch: I don't know which ones you already have. In the game's tree, type the name in the search box.",
        es ? SHOW_CHARACTER.es : SHOW_CHARACTER.en,
        es
          ? "Sale del árbol oficial de pasivas y de los datos de gemas del juego, sin IA."
          : "This comes from the official passive tree and the game's gem data, no AI.",
      ].join("\n\n");
    }
    return [
      es
        ? `Desde la salida ${asked.esOf} no veo ningún notable cerca que ayude a ${skillShown}.`
        : `From ${classShown}'s start I don't see any nearby notable that helps ${skillShown}.`,
      es ? SHOW_CHARACTER.es : SHOW_CHARACTER.en,
    ].join("\n\n");
  }

  const lead = es
    ? "Depende de dos cosas: tu clase, porque cada una empieza en un sitio del árbol, y la habilidad con la que haces daño."
    : "It depends on two things: your class, because each one starts somewhere different on the tree, and the skill you deal damage with.";
  const ask =
    asked && classShown
      ? es
        ? `Para ${classShown} me falta la habilidad con la que haces daño. Dímela en la misma frase y te digo los primeros notables desde tu salida y cuántos puntos cuesta cada uno. Por ejemplo: ${EXAMPLE.es}.`
        : `For ${classShown} I'm missing the skill you deal damage with. Tell me in the same sentence and I'll give you the first notables from your start and how many points each one costs. For example: ${EXAMPLE.en}.`
      : skill && skillShown
        ? es
          ? `Para ${skillShown} me falta tu clase. Dímela en la misma frase y te digo los primeros notables desde tu salida y cuántos puntos cuesta cada uno. Por ejemplo: ${EXAMPLE.es}.`
          : `For ${skillShown} I'm missing your class. Tell me in the same sentence and I'll give you the first notables from your start and how many points each one costs. For example: ${EXAMPLE.en}.`
        : es
          ? `Dímelas en una frase y te digo los primeros notables desde tu salida y cuántos puntos cuesta cada uno. Por ejemplo: ${EXAMPLE.es}.`
          : `Tell me both in one sentence and I'll give you the first notables from your start and how many points each one costs. For example: ${EXAMPLE.en}.`;
  return [lead, ask, es ? SHOW_CHARACTER.es : SHOW_CHARACTER.en].join("\n\n");
}

export function answerPassiveTreeQuestion(
  knowledge: TreeKnowledge,
  question: string,
  profile: CharacterProfile | null,
  lang: Lang,
): string | null {
  if (!isPassiveTreeQuestion(normalizeQuestion(question))) return null;
  const es = lang === "es";

  // Quien pregunta desde la portada no tiene personaje ni la tarjeta del árbol.
  if (profile && isVisitorProfile(profile)) return answerVisitorTreeQuestion(knowledge, question, lang);

  if (!profile || profile.passives.allocated.length === 0) {
    // Un novato no tiene código de PoB2: la web deja marcar el árbol a mano y
    // antes el Mentor no lo decía (medición del 24-11-2026).
    const needsClass = !profile || exportClassName(profile.characterClass) === null;
    const classFirst = needsClass
      ? es
        ? " Antes pon tu clase en «Editar personaje»: hace falta para marcarlo a mano."
        : " First set your class in “Edit character”: marking it by hand needs it."
      : "";
    return es
      ? "Para decirte dónde poner los puntos necesito ver tu árbol, y aún no lo tengo. No hace falta ningún programa: " +
          "en la tarjeta «Tu árbol de pasivas» pulsa «Marcarlo yo en el árbol» y marca los nodos que ya tienes cogidos." +
          classFirst +
          " Si usas Path of Building 2, en la misma tarjeta está «Pegar mi código de PoB2».\n\n" +
          "Con el árbol puesto, vuelve a preguntarme: te digo tus próximos notables para lo que usas, cuántos puntos " +
          "cuesta llegar a cada uno y el camino dibujado."
      : "To tell you where to put your points I need to see your tree, and I don't have it yet. You don't need any " +
          "program: on the “Your passive tree” card press “Mark it myself on the tree” and mark the nodes you already have." +
          classFirst +
          " If you use Path of Building 2, the same card has “Paste my PoB2 code”.\n\n" +
          "With the tree in, ask me again: I'll tell you your next notables for what you use, how many points each one " +
          "costs to reach and the path drawn.";
  }

  const advice = advisePassiveTree(knowledge, treeRequestFromProfile(profile, lang));
  if (advice.skills.length === 0) {
    return es
      ? "Tengo tu árbol, pero no sé qué habilidad usas para hacer daño. Dímela en «Editar personaje» " +
          "(o en la revisión rápida) y te digo qué notables le sirven."
      : "I have your tree, but I don't know which skill does your damage. Tell me in “Edit character” " +
          "(or in the quick review) and I'll tell you which notables help it.";
  }
  // Ninguna pasiva es de este árbol (escritas a mano, por ejemplo): no es que no haya nada cerca.
  if (advice.unknownCount > 0 && advice.allocated.length === 0) {
    return es
      ? "No he sabido leer tus pasivas: no son nodos de este árbol (pasa con las escritas a mano). Pega tu código de " +
          "Path of Building 2 en «Editar personaje» → «Rellénalo rápido» y te digo por dónde seguir."
      : "I couldn't read your passives: they aren't nodes on this tree (it happens with ones typed by hand). Paste your " +
          "Path of Building 2 code in “Edit character” → “Fill it in fast” and I'll tell you where to go next.";
  }
  if (advice.offence.length === 0 && advice.defence === null) {
    return es
      ? "No veo ningún notable cerca que ayude a lo que usas. Mira tu árbol dibujado en «Tu árbol de pasivas»."
      : "I don't see any nearby notable that helps what you use. Look at your tree in “Your passive tree”.";
  }

  const lines: string[] = [];
  // Las dos primeras, igual que la tarjeta «Tu árbol de pasivas»: son las que hacen el daño.
  const skills = advice.skills.slice(0, 2).join(es ? " y " : " and ");
  lines.push(es ? `Por dónde seguir en tu árbol (para ${skills}):` : `Where to go next in your tree (for ${skills}):`);
  lines.push(...offenceLines(advice, es));
  if (advice.defence) {
    const step = advice.defence;
    lines.push(
      es
        ? `Si mueres mucho: ${step.name} (${step.points} ${step.points === 1 ? "punto" : "puntos"} desde tu árbol de hoy): ${step.stats.join("; ")}.`
        : `If you die a lot: ${step.name} (${step.points} ${step.points === 1 ? "point" : "points"} from your tree today): ${step.stats.join("; ")}.`,
    );
  }
  const notes: string[] = [];
  notes.push(
    es
      ? "En el árbol del juego, escribe el nombre en «Busca aquí». El camino lo tienes dibujado en «Tu árbol de pasivas»."
      : "In the game's tree, type the name in the search box. The path is drawn in “Your passive tree”.",
  );
  if (advice.versionMismatch) {
    notes.push(
      es
        ? `Tu código es del árbol ${advice.versionMismatch.code} y la web usa el ${advice.versionMismatch.tree}: algún nodo puede no casar.`
        : `Your code is from tree ${advice.versionMismatch.code} and the site uses ${advice.versionMismatch.tree}: some nodes may not match.`,
    );
  }
  return `${lines.join("\n")}\n\n${list(notes)}`;
}
