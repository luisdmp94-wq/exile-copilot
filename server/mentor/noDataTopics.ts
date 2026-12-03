import { normalizeQuestion } from "../../shared/mentorIntent.js";
import type { GemKnowledge } from "./gemQuestion.js";

/**
 * Contenido del juego del que el Mentor no tiene NI UNA línea de datos
 * (1-12-2026). Caso real del 30-11: «estoy muriendo contra los bosses en los
 * rituales…» recibía «sube las resistencias» como si la hubiera entendido.
 *
 * Aquí no hay datos del juego: solo la palabra que escribe el jugador y cómo
 * nombrarla en la frase. Cuando un tema reciba su ficha, se quita de la lista.
 * No entran los mapas (el Mentor sí sabe cómo se abren y qué resistencias
 * piden) ni las pruebas de ascendencia (están en las guías).
 */
interface NoDataTopic {
  id: string;
  /** Sobre la pregunta normalizada: minúsculas, sin tildes ni signos. */
  pattern: RegExp;
  /** Va tras «De… no tengo datos todavía»: «de los rituales», «del delirio». */
  es: string;
  /** Va tras «I have no data on… yet». */
  en: string;
}

const TOPICS: readonly NoDataTopic[] = [
  { id: "ritual", pattern: /\brituale?s?\b/, es: "de los rituales", en: "rituals" },
  { id: "breach", pattern: /\bbrechas?\b|\bbreach(?:es)?\b/, es: "de las brechas", en: "breaches" },
  { id: "delirium", pattern: /\bdelirios?\b|\bdelirium\b/, es: "del delirio", en: "delirium" },
  { id: "expedition", pattern: /\bexpedicion(?:es)?\b|\bexpeditions?\b/, es: "de las expediciones", en: "expeditions" },
  { id: "abyss", pattern: /\babismos?\b|\babyss(?:es)?\b/, es: "de los abismos", en: "the abyss" },
  // 2-12-2026: «Tengo un hueco de joya para mi liche, ¿qué busco en ella?» → la
  // IA la tomó por una gema y contestó de asistencias. Qué pedirle a una joya
  // no está en ningún dato de la web (el árbol sabe dónde están los huecos, nada más).
  { id: "jewel", pattern: /\bjoyas?\b|\bjewels?\b/, es: "de las joyas", en: "jewels" },
];

/**
 * Nombres de las guías que llevan una de esas palabras y de los que el Mentor
 * SÍ tiene datos: el jefe del acto 1 («Cirio, el Ritual viviente») y el
 * ritual opcional del pantano del acto 3.
 */
const GUIDE_NAMES = [
  /\britual viviente\b/g,
  /\britual (?:opcional )?del pantano\b/g,
  /\bflameskin ritual\b/g,
  /\bliving ritual\b/g,
];

const matchesAnyTopic = (text: string): boolean => TOPICS.some((topic) => topic.pattern.test(text));

/** Gemas cuyo nombre lleva una de esas palabras («Sacrificio ritual», «Into the Breach»). */
const gemNamesByData = new WeakMap<object, string[]>();
function gemNamesWithTopicWords(gems: GemKnowledge): string[] {
  let names = gemNamesByData.get(gems.data);
  if (!names) {
    const all = [
      ...gems.data.skills.map((skill) => skill.name),
      ...gems.data.supports.map((support) => support.name),
      ...[...gems.locale.entries.values()].map((entry) => entry.name),
    ];
    names = Array.from(new Set(all.map(normalizeQuestion).filter((name) => name !== "" && matchesAnyTopic(name))))
      // Los largos primero: «ritual profano» antes que un «ritual» suelto.
      .sort((a, b) => b.length - a.length);
    gemNamesByData.set(gems.data, names);
  }
  return names;
}

/** Los temas sin datos que nombra la pregunta, en el orden en que se escriben. */
export function noDataTopicsIn(question: string, gems: GemKnowledge | null): NoDataTopic[] {
  let text = ` ${normalizeQuestion(question)} `;
  if (!matchesAnyTopic(text)) return [];
  for (const name of gems ? gemNamesWithTopicWords(gems) : []) {
    text = text.split(` ${name} `).join("  ");
  }
  for (const guideName of GUIDE_NAMES) text = text.replace(guideName, " ");
  return TOPICS.map((topic) => ({ topic, at: text.search(topic.pattern) }))
    .filter((found) => found.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((found) => found.topic);
}

function joined(parts: string[], and: string): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} ${and} ${parts[parts.length - 1]}`;
}

/** «De los rituales no tengo datos todavía», sin punto final. */
function noDataSentence(topics: readonly NoDataTopic[], lang: "es" | "en"): string {
  if (lang === "en") return `I have no data on ${joined(topics.map((topic) => topic.en), "or")} yet`;
  const named = joined(topics.map((topic) => topic.es), "y");
  return `${named.charAt(0).toUpperCase()}${named.slice(1)} no tengo datos todavía`;
}

/** Así empieza el «no lo sé» de siempre (`unsupportedAnswer` en `mentorService.ts`). */
const UNKNOWN_LEAD = {
  es: "Esto aún no lo sé, y no me lo voy a inventar.",
  en: "I don't know this yet, and I won't make it up.",
} as const;
const UNKNOWN_TAIL = { es: ", y no me lo voy a inventar.", en: ", and I won't make it up." } as const;
const WHAT_I_KNOW = { es: "Te contesto con lo que sí sé.", en: "Here is what I do know." } as const;

/**
 * La respuesta, con el aviso delante si la pregunta nombra algo de lo que no
 * hay datos. El consejo que sigue es el de siempre: no se toca ni se inventa
 * nada. Un «no lo sé» no se repite: su primera frase pasa a nombrar el tema.
 */
export function withNoDataNotice(
  answer: string,
  question: string,
  gems: GemKnowledge | null,
  lang: "es" | "en",
  isUnknown: boolean,
): string {
  const topics = noDataTopicsIn(question, gems);
  if (topics.length === 0) return answer;
  const sentence = noDataSentence(topics, lang);
  if (answer.startsWith(UNKNOWN_LEAD[lang])) {
    return `${sentence}${UNKNOWN_TAIL[lang]}${answer.slice(UNKNOWN_LEAD[lang].length)}`;
  }
  return isUnknown ? `${sentence}.\n\n${answer}` : `${sentence}. ${WHAT_I_KNOW[lang]}\n\n${answer}`;
}

const NOTICE_START = /^(?:del? .{3,80} no tengo datos todavia|i have no data on .{3,80} yet)\b/;

/** ¿Empieza la respuesta por el aviso? Sirve para apuntar la pregunta como «sin datos». */
export function startsWithNoDataNotice(answer: string): boolean {
  return NOTICE_START.test(normalizeQuestion(answer.slice(0, 200)));
}
