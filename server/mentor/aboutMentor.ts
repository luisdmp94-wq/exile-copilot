/**
 * «¿Ese mensaje es automático?», «¿quién ha diseñado esta página?» (3-12-2026).
 *
 * Dos visitantes lo preguntaron el 2-12-2026 y el Mentor contestó «esto aún no
 * lo sé». Quien llega quiere saber con quién habla antes de fiarse. La
 * respuesta es fija y corta: es un programa, de dónde saca los datos, qué hace
 * la IA y qué no, y que la web no es de Grinding Gear Games.
 */
import type { AdviceLang } from "../../shared/supportGemAdvice.js";

/** ¿Pregunta si contesta una máquina o una persona? Solo frases cortas que hablan del Mentor o de su mensaje. */
const AUTOMATIC =
  /\b(?:automatic[oa]s?|bot|robot|persona real|humano|ia|inteligencia artificial|chatgpt|automated|automatic|real person|human|ai|artificial intelligence)\b/;
const ABOUT_IT =
  /\b(?:eres|sois|es|esto|este|esta|ese|esa|mensajes?|respuestas?|contestas?|respondes?|mentor|hablo|hablando|usas|are you|is this|is that|is it|am i|messages?|answers?|repl(?:y|ies)|do you use)\b/;

/** ¿Pregunta quién ha hecho la web o el Mentor? No «¿quién hizo el juego?». */
const WHO_MADE =
  /\b(?:quien|quienes|who)\b.*\b(?:hizo|hace|hecho|creo|creado|diseno|disenado|programo|programado|desarroll\w*|detras|made|makes|built|created|designed|develop\w*|behind|runs)\b/;
const THE_SITE = /\b(?:pagina|web|sitio|esto|mentor|copilot|app|herramienta|te|site|page|website|this|tool|you)\b/;

export type AboutAsk = "automatic" | "who";

/** Qué pregunta la frase (ya normalizada) sobre el propio Mentor, o null. */
export function aboutMentorAsk(normalizedQuestion: string): AboutAsk | null {
  const q = normalizedQuestion.trim();
  const words = q.split(" ").length;
  if (words <= 12 && WHO_MADE.test(q) && THE_SITE.test(q)) return "who";
  if (words <= 8 && AUTOMATIC.test(q) && ABOUT_IT.test(q)) return "automatic";
  return null;
}

const TEXT = {
  es: {
    automatic: "Sí, es automático: soy un programa, no una persona.",
    program: "El Mentor es un programa, no una persona.",
    how: "Contesto con reglas fijas sobre datos del juego: sus propios archivos, poe2db, el foro oficial y las guías de esta web. A veces una IA elige cuáles de esas frases enseñar; no puede añadir datos suyos. Si no tengo el dato, te lo digo.",
    who: "Exile Copilot es una web gratuita hecha por un jugador. No es de Grinding Gear Games.",
  },
  en: {
    automatic: "Yes, it's automatic: I'm a program, not a person.",
    program: "The Mentor is a program, not a person.",
    how: "I answer with fixed rules over game data: the game's own files, poe2db, the official forum and this site's guides. Sometimes an AI picks which of those sentences to show; it can't add facts of its own. If I don't have the data, I tell you.",
    who: "Exile Copilot is a free site made by a player. It isn't from Grinding Gear Games.",
  },
} as const;

/** La respuesta fija, empezando por lo que se pregunta. null si la frase no va de esto. */
export function answerAboutMentor(normalizedQuestion: string, lang: AdviceLang): string | null {
  const ask = aboutMentorAsk(normalizedQuestion);
  if (ask === null) return null;
  const t = TEXT[lang];
  return (ask === "who" ? [t.who, t.program, t.how] : [t.automatic, t.how, t.who]).join("\n\n");
}
