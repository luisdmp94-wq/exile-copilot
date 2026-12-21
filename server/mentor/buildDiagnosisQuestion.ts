/**
 * Diagnóstico unificado de la build para el Mentor (21-12-2026).
 *
 * Lee exactamente la misma «foto completa de la build» que `BuildSnapshotCard`
 * (`shared/buildSnapshot.ts`) y aprovecha los números reales de PoB2 que la web
 * ya haya medido (`contextEnvelope.pobSnapshot`).
 *
 * Así, cuando el jugador pregunta «revisa mi build», «¿qué me sobra?» o «me
 * falta daño», el Mentor:
 *  - nombra su habilidad principal de verdad;
 *  - no le manda subir habilidades olvidadas o de otro estilo (como Contagio nv 1);
 *  - avisa si hay puntos gratis en bucle en el árbol;
 *  - cita las ganancias reales en % de PoB2 (asistencia y notable) cuando están.
 */
import { analyzeBuildSnapshot, type LivePobSnapshot } from "../../shared/buildSnapshot.js";
import type { CharacterProfile } from "../../shared/domain.js";
import { foldedMentorAnswer } from "../../shared/mentorAnswerText.js";
import type { PassiveTreeData } from "../../shared/passiveTree.js";
import type { AdviceLang } from "../../shared/supportGemAdvice.js";
import { isVisitorProfile } from "../../shared/visitorProfile.js";
import type { GemKnowledge } from "./gemQuestion.js";

/** Guardas: no robar «¿cómo monto mi build?» (es para elegir build desde cero). */
const NOT_DIAGNOSIS = /\bcomo (?:monto|armo|empiezo|hago) mi build\b|\bhow do i (?:make|start|plan) (?:a|my) build\b/;

const DIAGNOSIS_PATTERNS: readonly RegExp[] = [
  /\b(?:revisa|revisame|analiza|analizame|mira|mirame|evalua|evaluame) (?:mi |la )?(?:build|personaje|arbol)\b/,
  /\bque (?:me )?(?:sobra|sobran|esta mal|falla|desperdicio|quito|quitar) (?:en|de) mi (?:build|personaje|arbol|habilidades)\b/,
  /\bque habilidades (?:me )?(?:sobran|quito|quitar|no encajan|no me sirven)\b/,
  /\bpuntos? (?:gratis|sobrantes?|desperdiciados?|en bucle)\b/,
  /\bcomo (?:mejoro|arreglo|limpio|ordeno|pulir) mi build\b/,
  /\b(?:review|check|analyze|analyse|audit|fix) my (?:build|character|tree)\b/,
  /\bwhat (?:is|'s) wrong with my (?:build|character)\b/,
  /\bwhat (?:should i |to )?(?:remove|drop|cut) (?:from )?my (?:build|skills)\b/,
  /\bwasted (?:passive )?points?\b|\bredundant (?:tree )?nodes?\b/,
];

export function isBuildDiagnosisQuestion(normalizedQuestion: string): boolean {
  if (NOT_DIAGNOSIS.test(normalizedQuestion)) return false;
  return DIAGNOSIS_PATTERNS.some((pattern) => pattern.test(normalizedQuestion));
}

function formatDps(dps: number, lang: AdviceLang): string {
  const rounded = Math.round(dps);
  return lang === "en" ? `${rounded.toLocaleString("en-US")} DPS` : `${rounded.toLocaleString("es-ES")} DPS`;
}

function formatDiagnosisAnswer(
  gems: GemKnowledge | null,
  tree: PassiveTreeData | null,
  profile: CharacterProfile,
  pobSnapshot: LivePobSnapshot | null,
  lang: AdviceLang,
  heading?: string,
): string {
  const en = lang === "en";
  const snap = analyzeBuildSnapshot({
    profile,
    gems: gems?.data ?? null,
    tree,
    pobSnapshot,
    lang,
    enLocale: gems?.locale?.entries ?? null,
  });

  const leadParts: string[] = [];
  if (heading) leadParts.push(heading);
  if (snap.skills.mainSkill) {
    const dpsText = snap.pobDps !== null ? ` (${en ? "PoB2" : "PoB2"}: ${formatDps(snap.pobDps, lang)})` : "";
    leadParts.push(
      en
        ? `Your core skill is ${snap.skills.mainSkill.name}${dpsText}.`
        : `Tu habilidad principal es ${snap.skills.mainSkill.name}${dpsText}.`,
    );
  } else {
    leadParts.push(
      en ? "Here is the summary of your current build:" : "Este es el resumen de tu build ahora mismo:",
    );
  }

  const topLines: string[] = [];
  if (snap.priorities.length > 0) {
    for (const [index, priority] of snap.priorities.entries()) {
      const badge = priority.badge ? ` (${priority.badge})` : "";
      topLines.push(`${index + 1}. ${priority.title}${badge}.`);
    }
  } else {
    topLines.push(
      en
        ? "No urgent gaps detected in your resistances, weapon, gem levels or passive loops."
        : "No veo fallos urgentes en tus resistencias, arma, nivel de gemas ni bucles del árbol.",
    );
  }

  const details: string[] = [];
  if (snap.skills.stray.length > 0) {
    const lines = snap.skills.stray.map((skill) => `• ${skill.name}: ${skill.reason}`);
    details.push(
      `${en ? "Skills that don't fit your build (don't spend gems on them):" : "Habilidades que no encajan con tu build (no gastes gemas en subirlas):"}\n${lines.join("\n")}`,
    );
  }
  if (snap.skills.supporting.length > 0) {
    details.push(
      en
        ? `Supporting skills kept as-is: ${snap.skills.supporting.map((s) => s.name).join(", ")}.`
        : `Habilidades de apoyo que sí encajan: ${snap.skills.supporting.map((s) => s.name).join(", ")}.`,
    );
  }
  if (snap.redundantLoops.length > 0) {
    const names = snap.redundantLoops.map((node) => (en ? node.nameEn : node.nameEs)).join(", ");
    details.push(
      en
        ? `Possible free points in your tree (${snap.redundantLoops.length} closed loop${snap.redundantLoops.length === 1 ? "" : "s"} you can refund without disconnecting anything): ${names}.`
        : `Posibles puntos gratis en tu árbol (${snap.redundantLoops.length} bucle${snap.redundantLoops.length === 1 ? "" : "s"} que puedes devolver sin desconectar nada): ${names}.`,
    );
  }
  if (snap.synergies.tips.length > 0) {
    const tipLines = snap.synergies.tips.slice(0, 2).map((tip) => `• ${tip.title}: ${tip.summary}`);
    const header = en
      ? `Key synergies for your ${snap.synergies.archetypeLabel} build:`
      : `Claves para tu build de ${snap.synergies.archetypeLabel}:`;
    details.push(`${header}\n${tipLines.join("\n")}`);
  }
  if (snap.priorities.length > 0) {
    details.push(snap.priorities.map((p) => `• ${p.title}: ${p.detail}`).join("\n"));
  }
  details.push(
    snap.pobDps !== null
      ? en
        ? "Where this comes from: your character, passive tree, gem data and live PoB2 numbers. No AI."
        : "De dónde sale: tu personaje, el árbol de pasivas, los datos de gemas y tus números reales de PoB2. Sin IA."
      : en
        ? "Where this comes from: your character, passive tree and game gem data. Open the passive tree or support card to calculate real PoB2 DPS %. No AI."
        : "De dónde sale: tu personaje, el árbol de pasivas y los datos de gemas del juego. Abre el árbol o la tarjeta de asistencias para sumar los % reales de PoB2. Sin IA.",
  );

  const top = [leadParts.join(" "), ...topLines].join("\n");
  return foldedMentorAnswer(top, details.join("\n\n"), lang);
}

/** Responde «revisa mi build», «¿qué me sobra?», «¿tengo puntos desperdiciados?», etc. */
export function answerBuildDiagnosisQuestion(
  gems: GemKnowledge | null,
  tree: PassiveTreeData | null,
  normalizedQuestion: string,
  profile: CharacterProfile | null,
  pobSnapshot: LivePobSnapshot | null,
  lang: AdviceLang,
): string | null {
  if (!isBuildDiagnosisQuestion(normalizedQuestion)) return null;
  if (!profile || isVisitorProfile(profile)) return null;
  return formatDiagnosisAnswer(gems, tree, profile, pobSnapshot, lang);
}

/**
 * Para «me falta daño»: solo entra si aporta información real extra (PoB2 vivo,
 * habilidades sueltas que no hay que subir o bucles gratis en el árbol). Si no,
 * devuelve null y sigue la regla habitual `answerDamageQuestion`.
 */
export function answerSmartDamageDiagnosis(
  gems: GemKnowledge | null,
  tree: PassiveTreeData | null,
  profile: CharacterProfile | null,
  pobSnapshot: LivePobSnapshot | null,
  lang: AdviceLang,
): string | null {
  if (!profile || isVisitorProfile(profile)) return null;
  const snap = analyzeBuildSnapshot({
    profile,
    gems: gems?.data ?? null,
    tree,
    pobSnapshot,
    lang,
    enLocale: gems?.locale?.entries ?? null,
  });
  const hasExtra =
    pobSnapshot !== null && (pobSnapshot.dps !== null || pobSnapshot.bestSupport !== null || pobSnapshot.bestPassive !== null)
      ? true
      : snap.skills.stray.length > 0 || snap.redundantLoops.length > 0;
  if (!hasExtra) return null;
  const heading = lang === "en" ? "To get more damage without wasting resources:" : "Para ganar daño sin malgastar gemas ni puntos:";
  return formatDiagnosisAnswer(gems, tree, profile, pobSnapshot, lang, heading);
}
