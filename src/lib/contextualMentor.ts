import type { CurrencyKind, GoalKind, Item, Recommendation } from "@shared/domain.js";
import {
  CRAFTING_GOAL_LABELS,
  type CraftingGoalCategory,
} from "@shared/craftingGoal.js";
import type { MentorIntent } from "@shared/mentorQuery.js";
import { MENTOR_PLANNER_TOOL_NAMES, isMentorPlannerTool, type MentorCraftingState } from "@shared/mentorContext.js";
import type { CoachFocus } from "@shared/craftingFocus.js";
import type { CraftingBudgetStatus } from "@shared/craftingBudget.js";
import type {
  CoachBaseAssessmentStatus,
  CoachDirection,
  CoachGoalIntent,
  CoachRollMinimum,
} from "@shared/craftingCoach.js";
import { OBSERVED_CRAFTING_ACTIONS, type CraftingActionId } from "@shared/craftingActions.js";
import type { CraftingSuccessCriterion } from "@shared/craftingSuccessCriteria.js";
import { craftingBuildIntentLabel } from "@shared/craftingBuildIntentLabel.js";
import { CURRENCY_LABELS, GOAL_LABELS, SLOT_LABELS } from "./format.js";

/** Cómo llega «equipo» en la lista de lo que falta (en minúsculas, en los dos idiomas). */
export const GEAR_LABELS = new Set(["equipo", "gear"]);

export type ContextualMentorSource = "guide" | "engine" | "market" | "warning";

export interface ContextualMentorAsk {
  question: string;
  /** Intención conocida por la propia interfaz; el servidor sigue validando la petición. */
  intent: Exclude<MentorIntent, "unsupported">;
  /** Contrato estructurado; nunca sustituye a las reglas de crafting. */
  craftingState?: MentorCraftingState;
}

export interface ContextualMentorCue {
  id: string;
  source: ContextualMentorSource;
  eyebrow: string;
  title: string;
  message: string;
  /** Consulta contextual lista para el mentor supervisado. */
  ask: ContextualMentorAsk | null;
  /**
   * `false` cuando el Mentor NO debe anunciarse solo con este aviso porque la
   * pantalla ya lo dice entera. Ausente equivale a `true`.
   */
  announce?: boolean;
}

export type ContextualMentorEvent =
  | { type: "welcome" }
  | { type: "ready"; profileName: string }
  | {
      type: "profileIncomplete";
      profileName: string;
      missing: string[];
      /** Empieza de cero (nivel bajo, sin equipo): no se le riñe por el equipo, se le señala el árbol. */
      newcomer?: boolean;
    }
  | { type: "workspace"; workspace: "expediente" | "plan" | "crafting" | "guias" }
  | { type: "item"; item: Item }
  | { type: "craftingItem"; item: Item }
  | {
      type: "craftingCoachProject";
      itemName: string;
      playerGoal: string;
      intent: Exclude<CoachGoalIntent, "incremental">;
      reason: string;
    }
  | {
      type: "craftingCoachDirection";
      itemName: string;
      playerGoal: string;
      directionLabel: string;
      /** Para rotular la dirección en el otro idioma sin depender del texto. */
      direction?: CoachDirection | null;
      nextStepTitle: string;
      stepKind: "use-currency" | "needs-data" | "stop";
      focus: CoachFocus;
      rollMinimum: CoachRollMinimum;
      rollMinimumLabel: string;
      attemptLimit: number;
      nextAction: Extract<MentorCraftingState, { mode: "coach" }>["nextAction"];
      protectedLineCount?: number;
      unresolvedProtectionCount?: number;
      baseStatus: CoachBaseAssessmentStatus;
      baseVerdictTitle: string;
      baseVerdictSummary: string;
      budgetStatus?: CraftingBudgetStatus | null;
      budgetSummary?: string | null;
    }
  | {
      type: "craftingCoachExample";
      itemName: string;
      origin?: "example" | "practice";
    }
  | {
      type: "craftingCoachContract";
      itemName: string;
      playerGoal: string;
      focus: CoachFocus;
      focusLabel: string;
      rollMinimum: CoachRollMinimum;
      rollMinimumLabel: string;
      attemptLimit: number;
      nextAction: Extract<MentorCraftingState, { mode: "coach" }>["nextAction"];
    }
  | {
      type: "craftingCoachResult";
      itemName: string;
      playerGoal: string;
      headline: string;
      verdict: "continue" | "stop" | "unclear";
      decisionKind: "continue" | "stop" | "restart" | null;
      verdictText: string;
      nextStepTitle: string | null;
      focus: CoachFocus | null;
      rollMinimum: CoachRollMinimum;
      rollMinimumLabel: string;
      attemptCurrent: number;
      attemptLimit: number;
      attemptsRemaining: number;
      nextAction: Extract<MentorCraftingState, { mode: "coach" }>["nextAction"];
    }
  | {
      type: "craftingAdvancedPlan";
      itemName: string;
      state: Extract<MentorCraftingState, { mode: "advanced" }>;
    }
  | {
      type: "craftingGoal";
      itemName: string;
      goal: CraftingGoalCategory;
      currentCount: number;
      nextTarget: number | null;
    }
  | { type: "craftingStop"; itemName: string; criterionLabel: string; criterion?: CraftingSuccessCriterion }
  | { type: "craftingAction"; itemName: string; actionLabel: string; actionId?: CraftingActionId }
  | { type: "editor" }
  | { type: "goal"; goal: GoalKind }
  | { type: "budget"; amount: number; currency: CurrencyKind }
  | { type: "league"; league: string }
  | { type: "recommendations"; recommendations: Recommendation[] }
  | { type: "market"; quoteCount: number; verifiedCount: number; degraded: boolean }
  | { type: "tracked"; title: string }
  | { type: "session"; title: string }
  | { type: "profileSaved" }
  | { type: "planImported"; name: string }
  | { type: "applied"; title: string }
  | { type: "invalidated" }
  | { type: "sessionResult"; title: string }
  | { type: "sessionPaused"; title: string }
  | { type: "error"; area: "mentor" | "mercado" | "recomendaciones" | "diario"; message: string };

export function contextualMentorCue(event: ContextualMentorEvent): ContextualMentorCue {
  switch (event.type) {
    case "welcome":
      return {
        id: "welcome",
        source: "guide",
        eyebrow: "Primer paso",
        title: "Hola, soy tu Mentor",
        message: "Te digo qué mejorar primero en tu personaje. Lo que no sé, no me lo invento.",
        ask: null,
      };
    case "ready":
      return {
        id: `ready:${event.profileName}`,
        source: "guide",
        eyebrow: "Mentor presente",
        title: `Ya tengo cargado a ${event.profileName}`,
        message: "Pregúntame lo que quieras, o abre una pieza y te la explico.",
        ask: {
          question: "¿Qué debería mejorar primero en mi personaje actual?",
          intent: "next_improvement",
        },
      };
    case "profileIncomplete":
      // Quien empieza de cero acaba de caer en su árbol: un aviso amarillo de «me faltan
      // datos» le tapaba el camino y le mandaba a otro formulario (7-12-2026).
      if (event.newcomer && event.missing.length === 1 && GEAR_LABELS.has(event.missing[0] ?? "")) {
        return {
          id: `newcomer:${event.profileName}`,
          source: "guide",
          eyebrow: "Empiezas de cero",
          title: `Ya tengo a ${event.profileName}`,
          message: "Aquí tienes por dónde ir en tu árbol de pasivas. El equipo, cuando quieras.",
          ask: null,
        };
      }
      return {
        id: `profile-incomplete:${event.profileName}:${event.missing.join("|")}`,
        source: "warning",
        eyebrow: "Faltan datos",
        title: `Me faltan datos de ${event.profileName}`,
        message:
          event.missing.length === 1 && GEAR_LABELS.has(event.missing[0] ?? "")
            ? "Aún no tengo tu equipo. Mientras, la revisión rápida ya te dice qué te frena."
            : event.missing.length > 0
              ? `Me falta: ${event.missing.join(", ")}. Complétalo y te digo qué mejorar primero.`
              : "Completa los datos de tu personaje y te digo qué mejorar primero.",
        ask: null,
      };
    case "workspace":
      return event.workspace === "crafting"
        ? {
            id: "workspace:crafting",
            source: "guide",
            eyebrow: "Banco de trabajo",
            title: "Estás en Crafting",
            message:
              "Aquí se trabaja una sola pieza y una sola moneda. Comprueba la pieza antes de gastar y vuelve a pegar el resultado para compararlo.",
            ask: {
              question:
                "¿Por qué la pieza seleccionada está relacionada con mi prioridad y qué dato debo comprobar antes de cambiarla?",
              intent: "explain_priority",
            },
          }
        : event.workspace === "guias"
        ? {
            id: "workspace:guias",
            source: "guide",
            eyebrow: "Actos",
            title: "Estás en las guías por acto",
            message:
              "Léelas sin prisa. Al final de cada guía puedes comprobar si tu personaje está listo para el siguiente acto.",
            ask: null,
          }
        : event.workspace === "plan"
        ? {
            id: "workspace:plan",
            source: "guide",
            eyebrow: "Cambio de contexto",
            title: "Estás en Plan y mercado",
            message:
              "Aquí dices qué buscas con tu build y cuánto puedes gastar. Si lo cambias, puede cambiar lo que te recomiendo.",
            ask: {
              question: "¿Qué debería mejorar primero con mi objetivo y presupuesto actuales?",
              intent: "next_improvement",
            },
          }
        : {
            id: "workspace:expediente",
            source: "guide",
            eyebrow: "Cambio de contexto",
            title: "Has vuelto al personaje",
            message:
              "Aquí están tu equipo y lo que te conviene mejorar ahora.",
            ask: {
              question: "¿Cuál es ahora mismo el principal problema de mi personaje?",
              intent: "explain_priority",
            },
          };
    case "item": {
      const name = event.item.name || event.item.baseType || "esta pieza";
      const slot = SLOT_LABELS[event.item.slot];
      return {
        id: `item:${event.item.id}`,
        source: "guide",
        eyebrow: `Inspeccionando ${slot.toLowerCase()}`,
        title: name,
        message:
          "No mires la pieza sola: fíjate en qué te arregla y en qué perderías al cambiarla.",
        ask: {
          question: `Estoy mirando ${name} en ${slot}. ¿Por qué está relacionada con mi prioridad y qué dato debo comprobar antes de cambiarla?`,
          intent: "explain_priority",
        },
      };
    }
    case "craftingItem": {
      const name = event.item.name || event.item.baseType || "esta pieza";
      return {
        id: `crafting-item:${event.item.id}`,
        source: "guide",
        eyebrow: "Pieza seleccionada",
        title: name,
        message:
          "Primero elige qué quieres mejorar. Después decide qué no quieres perder y cuándo vas a parar.",
        ask: {
          question: `Estoy preparando ${name} para crafting. ¿Por qué está relacionada con mi prioridad y qué debo comprobar antes de gastar?`,
          intent: "explain_priority",
        },
      };
    }
    case "craftingCoachProject": {
      const unique = event.intent === "unique-acquisition";
      return {
        id: `crafting-project-gate:${event.intent}:${event.itemName}:${event.playerGoal}`,
        source: "warning",
        eyebrow: unique ? "Objeto único detectado" : "Proyecto endgame detectado",
        title: unique ? "No gastes en esta pieza todavía" : "Define el proyecto completo",
        message: event.reason,
        ask: null,
      };
    }
    case "craftingCoachExample":
      return {
        id: `crafting-${event.origin ?? "example"}:${event.itemName}`,
        source: "guide",
        eyebrow: "Simulación de Crafting",
        title: event.itemName,
        message:
          event.origin === "practice"
            ? "Esta pieza de práctica tampoco existe en tu cuenta. Úsala para entender la recomendación, pero no gastes moneda ni pegues un resultado real. Vuelve a tu pieza o pega un objeto real de PoE2."
            : "Esta pieza pertenece al personaje de ejemplo y no existe en tu cuenta. No gastes ninguna moneda: usa una pieza de práctica o pega un objeto real de PoE2.",
        ask: null,
      };
    case "craftingCoachDirection": {
      const directionTitle = event.directionLabel.charAt(0).toLocaleUpperCase("es") +
        event.directionLabel.slice(1);
      const protection = (event.protectedLineCount ?? 0) > 0
        ? ` He vinculado ${event.protectedLineCount} ${event.protectedLineCount === 1 ? "línea existente" : "líneas existentes"} que no quieres perder.`
        : "";
      const unresolved = (event.unresolvedProtectionCount ?? 0) > 0
        ? ` Quedan ${event.unresolvedProtectionCount} ${event.unresolvedProtectionCount === 1 ? "protección sin vincular" : "protecciones sin vincular"}; no las trataré como hechos.`
        : "";
      const budget = event.budgetSummary ? ` ${event.budgetSummary}` : "";
      const baseMessage = event.stepKind === "use-currency"
        ? `${event.baseVerdictTitle}. ${event.baseVerdictSummary} Tu objetivo es «${event.playerGoal}». El guía lo ha reducido a «${event.nextStepTitle}». La parada exige ${event.rollMinimumLabel} y permite como máximo ${event.attemptLimit} ${event.attemptLimit === 1 ? "paso" : "pasos"}.`
        : event.stepKind === "needs-data"
          ? `${event.baseVerdictTitle}. ${event.baseVerdictSummary} Tu objetivo es «${event.playerGoal}». Antes de gastar, el guía necesita «${event.nextStepTitle}». Completa ese dato para no inventar una acción.`
          : `${event.baseVerdictTitle}. ${event.baseVerdictSummary} Tu objetivo es «${event.playerGoal}». El guía recomienda detenerse: «${event.nextStepTitle}».`;
      const question = event.stepKind === "use-currency"
        ? `Quiero «${event.playerGoal}» con ${event.itemName}. La app propone «${event.nextStepTitle}». ¿Por qué es el siguiente paso y qué debo comprobar antes?`
        : `Quiero «${event.playerGoal}» con ${event.itemName}, pero la app indica «${event.nextStepTitle}». Explícame qué falta o por qué debo parar antes de gastar.`;
      return {
        id: `crafting-coach:${event.itemName}:${event.playerGoal}:${event.nextStepTitle}:${event.budgetStatus ?? "sin-presupuesto"}`,
        // Con la lectura bloqueada, el bloqueo ES la pantalla: titular, aviso y
        // acciones hablan solo de eso. El bocadillo repetía el mismo hecho con
        // unas terceras palabras. El Mentor sigue disponible al pulsarlo.
        announce: event.baseStatus !== "needs-data",
        source:
          event.budgetStatus === "over-budget"
            ? "warning"
            : event.baseStatus === "aligned" || event.baseStatus === "already-satisfied"
            ? "engine"
            : "warning",
        eyebrow: "Base evaluada",
        title: `${directionTitle} · ${event.itemName}`,
        message: `${baseMessage}${protection}${unresolved}${budget}`,
        ask: {
          question,
          intent: "explain_priority",
          craftingState: {
            mode: "coach",
            focus: event.focus,
            rollMinimum: event.rollMinimum,
            attemptCurrent: 0,
            attemptLimit: event.attemptLimit,
            phase: "planning",
            decision: null,
            nextAction: event.nextAction,
          },
        },
      };
    }
    case "craftingCoachContract": {
      const steps = `${event.attemptLimit} ${event.attemptLimit === 1 ? "paso" : "pasos"}`;
      return {
        id: `crafting-contract:${event.itemName}:${event.focusLabel}:${event.rollMinimumLabel}:${event.attemptLimit}`,
        source: "engine",
        eyebrow: "Límite actualizado",
        title: `${event.focusLabel} · ${event.rollMinimumLabel}`,
        message:
          `Aceptarás el resultado solo si aporta ${event.focusLabel} con ${event.rollMinimumLabel}. El límite de esta base es ${steps}; alcanzarlo obliga a parar y reevaluar. La tirada se mide dentro del rango visible, no como probabilidad.`,
        ask: {
          question:
            `Estoy crafteando ${event.itemName} para «${event.playerGoal}». He fijado ${event.rollMinimumLabel} y un máximo de ${steps}. ¿Por qué debo respetar esta parada antes de gastar?`,
          intent: "explain_priority",
          craftingState: {
            mode: "coach",
            focus: event.focus,
            rollMinimum: event.rollMinimum,
            attemptCurrent: 0,
            attemptLimit: event.attemptLimit,
            phase: "planning",
            decision: null,
            nextAction: event.nextAction,
          },
        },
      };
    }
    case "craftingCoachResult": {
      // Progreso antiguo o una restauración interrumpida nunca deben producir
      // mensajes imposibles como «Paso 2 de 1». El límite visible es el
      // contrato del jugador y esta frontera lo normaliza antes de explicarlo.
      const attemptLimit = Math.max(1, Math.floor(event.attemptLimit));
      const attemptCurrent = Math.max(
        1,
        Math.min(Math.floor(event.attemptCurrent), attemptLimit),
      );
      const attemptsRemaining = Math.max(
        0,
        Math.min(Math.floor(event.attemptsRemaining), attemptLimit - attemptCurrent),
      );
      const next = event.nextStepTitle === null
        ? "El guía no propone otro gasto todavía."
        : `La siguiente decisión comprobable es «${event.nextStepTitle}».`;
      const progress = `Paso ${attemptCurrent} de ${attemptLimit}.`;
      const remaining = attemptsRemaining === 0
        ? "No queda ningún paso dentro del límite."
        : attemptsRemaining === 1
          ? "Queda 1 paso dentro del límite."
          : `Quedan ${attemptsRemaining} pasos dentro del límite.`;
      return {
        id: `crafting-result:${event.itemName}:${event.headline}:${event.verdict}`,
        source: event.verdict === "continue" && event.decisionKind !== "restart" ? "engine" : "warning",
        eyebrow: "Resultado leído",
        title: event.headline,
        message: `${progress} ${remaining} Objetivo: «${event.playerGoal}». ${event.verdictText} ${next}`,
        ask: {
          question: `Tras el paso ${attemptCurrent} de ${attemptLimit} al craftear ${event.itemName}, el resultado dice «${event.headline}» y buscaba «${event.playerGoal}» con ${event.rollMinimumLabel}. ${event.verdictText} Explícame por qué debo continuar, parar o cambiar de base.`,
          intent: "explain_priority",
          craftingState: {
            mode: "coach",
            focus: event.focus,
            rollMinimum: event.rollMinimum,
            attemptCurrent,
            attemptLimit,
            phase: "result",
            decision: event.decisionKind ?? (event.verdict === "unclear" ? "unclear" : event.verdict),
            nextAction: event.nextAction,
          },
        },
      };
    }
    case "craftingAdvancedPlan": {
      const state = event.state;
      const goal = CRAFTING_GOAL_LABELS[state.goalCategory];
      const protectedCopy = state.protectedModifierCount === 0
        ? "sin líneas protegidas"
        : `${state.protectedModifierCount} ${state.protectedModifierCount === 1 ? "línea protegida" : "líneas protegidas"}`;
      const stopCopy = state.stopCriteria.length === 0
        ? "sin condición de parada"
        : `${state.stopCriteria.length} ${state.stopCriteria.length === 1 ? "condición de parada" : "condiciones de parada"}`;
      const actionLabel = state.action === null
        ? state.tool === "currency"
          ? "sin moneda elegida"
          : state.tool === "essence"
            ? "esencia todavía sin comprobar del todo"
            : isMentorPlannerTool(state.tool)
              ? `mirando ${MENTOR_PLANNER_TOOL_NAMES[state.tool].es}`
              : "aleación todavía sin comprobar del todo"
        : OBSERVED_CRAFTING_ACTIONS.find((action) => action.id === state.action)?.label ??
          "moneda observada";
      const buildCopy = state.buildIntent === null
        ? "encaje con el personaje sin comprobar"
        : state.buildIntent.alignment === "aligned"
          ? `encaje alineado con ${craftingBuildIntentLabel(state.buildIntent)}`
          : state.buildIntent.alignment === "choice-required"
            ? `el personaje apunta a ${craftingBuildIntentLabel(state.buildIntent)}; falta elegir`
            : state.buildIntent.alignment === "conflict"
              ? `encaje por revisar: el contexto apunta a ${craftingBuildIntentLabel(state.buildIntent)}`
              : "el personaje no demuestra una prioridad para esta pieza";
      const phaseCopy = {
        blocked: "lectura bloqueada",
        base: "selección de base",
        foundation: "fundación del craft",
        finishing: "cierre del craft",
        recovery: "recuperación",
        finished: "proyecto terminado",
      }[state.projectPhase];
      const baseDecisionCopy = {
        hold: "no invertir todavía",
        continue: "la base puede continuar",
        recover: "evaluar recuperación",
        "change-base": "cambiar de base",
        stop: "conservar y parar",
      }[state.baseDecision];
      const projectMemory = state.attemptCount === 0
        ? "Aún no hay intentos registrados"
        : `${state.attemptCount} ${state.attemptCount === 1 ? "intento registrado" : "intentos registrados"}; último resultado: ${
            state.latestBranch === "success"
              ? "objetivo alcanzado"
              : state.latestBranch === "failure"
                ? "ruta agotada"
                : "resultado aprovechable"
          }`;
      const targetEvidenceCopy = state.targetEvidence === "target-on-current"
        ? "El objetivo ya está observado en la base actual"
        : state.targetEvidence === "target-observed-locally"
          ? "el objetivo aparece en otra base comparable importada"
          : state.targetEvidence === "partial-local-evidence"
            ? `${state.localObservationCount ?? 0} señales locales, pero el contrato completo no está demostrado`
            : state.targetEvidence === "unobserved"
              ? "el objetivo no aparece todavía en la evidencia local"
              : "evidencia local del objetivo sin evaluar";
      const poolCopy = state.modPoolCoverage === "available-complete"
        ? "pool completo disponible"
        : state.modPoolCoverage === "available-partial"
          ? "pool parcial sin probabilidades normalizables"
          : state.modPoolCoverage === "unavailable"
            ? "sin pool autorizado"
            : "cobertura del pool pendiente";
      const status = state.stopAlreadyReached
        ? "La condición ya se cumple: no debes gastar para perseguir el mismo resultado."
        : state.ready
          ? "El contrato y la comprobación previa están completos; revisa una última vez antes de abrir la sesión."
          : "El contrato aún no autoriza el gasto: completa lo que falta antes de preparar la sesión.";
      return {
        id: `crafting-advanced:${event.itemName}:${state.goalCategory}:${state.projectPhase}:${state.baseDecision}:${state.targetEvidence ?? "unknown"}:${state.localObservationCount ?? 0}:${state.modPoolCoverage ?? "unknown"}:${state.attemptCount}:${state.latestBranch ?? "none"}:${state.buildIntent?.source ?? "none"}:${state.buildIntent?.alignment ?? "unknown"}:${state.buildIntent?.suggestedCategories.join(",") ?? "none"}:${state.protectedModifierCount}:${state.stopCriteria.length}:${state.tool}:${state.action ?? "none"}:${state.variant ?? "none"}:${state.preflightConfirmed}`,
        source:
          state.stopAlreadyReached || state.buildIntent?.alignment === "conflict"
            ? "warning"
            : "engine",
        eyebrow: "Proyecto avanzado",
        title: `${goal} · ${event.itemName}`,
        message: `Fase: ${phaseCopy} · decisión: ${baseDecisionCopy}. ${targetEvidenceCopy}; ${poolCopy}. ${projectMemory}. ${buildCopy} · ${protectedCopy} · ${stopCopy} · ${actionLabel}. ${status}`,
        ask: {
          question:
            `Estoy revisando el proyecto avanzado de ${event.itemName}: fase ${phaseCopy}, decisión ${baseDecisionCopy}, ${targetEvidenceCopy}, ${poolCopy}, ${projectMemory}, objetivo ${goal}, ${buildCopy}, ${protectedCopy}, ${stopCopy} y ${actionLabel}. Explícame qué falta, qué rama seguiría tras el resultado o por qué ya está listo sin cambiar la decisión del banco.`,
          intent: "explain_priority",
          craftingState: state,
        },
      };
    }
    case "craftingGoal": {
      if (event.goal === "other") {
        return {
          id: `crafting-goal:${event.itemName}:other`,
          source: "guide",
          eyebrow: "Objetivo pendiente",
          title: "Describe el resultado que buscas",
          message:
            "La app no interpretará un objetivo libre que aún esté vacío. Escríbelo con tus palabras antes de preparar el gasto.",
          ask: null,
        };
      }
      const goalLabel = CRAFTING_GOAL_LABELS[event.goal];
      return {
        id: `crafting-goal:${event.itemName}:${event.goal}:${event.currentCount}`,
        source: "engine",
        eyebrow: "Objetivo de la pieza",
        title: `${goalLabel} en ${event.itemName}`,
        message: event.nextTarget === null
          ? `Ya se observan ${event.currentCount} afijos con etiquetas de ${goalLabel.toLocaleLowerCase("es")}. Define otra condición de parada verificable.`
          : `Se observan ${event.currentCount}. Puedes parar al llegar a ${event.nextTarget}; eso confirma una etiqueta más, no que el afijo sea bueno para tu build.`,
        ask: {
          question: `Estoy crafteando ${event.itemName} para mejorar ${goalLabel}. ¿Por qué puede ser mi prioridad y qué debo comprobar antes de gastar?`,
          intent: "explain_priority",
        },
      };
    }
    case "craftingStop":
      return {
        id: `crafting-stop:${event.itemName}:${event.criterionLabel}`,
        source: "engine",
        eyebrow: "Punto de parada fijado",
        title: event.criterionLabel,
        message:
          "La comparación usará esta condición contra el texto avanzado resultante. Cumplirla no sustituye tu valoración final del objeto.",
        ask: {
          question: `He fijado «${event.criterionLabel}» al craftear ${event.itemName}. ¿Por qué debo comprobar esta señal antes de continuar?`,
          intent: "explain_priority",
        },
      };
    case "craftingAction":
      return {
        id: `crafting-action:${event.itemName}:${event.actionLabel}`,
        source: "warning",
        eyebrow: "Gasto preparado",
        title: event.actionLabel,
        message:
          "Comprueba la variante exacta y confirma que el objeto sigue igual. La compatibilidad estructural no predice el modificador que aparecerá.",
        ask: {
          question: `Voy a usar ${event.actionLabel} sobre ${event.itemName}. ¿Por qué debo comprobar este paso antes de gastar?`,
          intent: "explain_priority",
        },
      };
    case "editor":
      return {
        id: "editor:open",
        source: "guide",
        eyebrow: "Calidad del diagnóstico",
        title: "Cuanto más sepa de tu personaje, mejor será el consejo",
        message:
          "Corrige solo datos que puedas confirmar. Un valor desconocido es más útil que un cero inventado.",
        ask: {
          question: "¿Qué debería mejorar primero al completar mi personaje?",
          intent: "next_improvement",
        },
      };
    case "goal":
      return {
        id: `goal:${event.goal}`,
        source: "guide",
        eyebrow: "Objetivo actualizado",
        title: GOAL_LABELS[event.goal],
        message:
          "El motor volverá a ponderar las mejoras con este objetivo. Las recomendaciones anteriores dejan de ser vigentes.",
        ask: {
          question: `He cambiado mi objetivo a ${GOAL_LABELS[event.goal]}. ¿Qué debería mejorar primero ahora?`,
          intent: "next_improvement",
        },
      };
    case "budget":
      return {
        id: `budget:${event.amount}:${event.currency}`,
        source: "market",
        eyebrow: "Presupuesto actualizado",
        title: `${event.amount} ${CURRENCY_LABELS[event.currency]}`,
        message:
          "Este límite solo permite confirmar costes cuando existen precios y conversiones verificables; no convierte estimaciones en compras seguras.",
        ask: {
          question: `Con un presupuesto de ${event.amount} ${CURRENCY_LABELS[event.currency]}, ¿qué mejora verificable debería priorizar?`,
          intent: "next_improvement",
        },
      };
    case "league":
      return {
        id: `league:${event.league}`,
        source: "market",
        eyebrow: "Mercado actualizado",
        title: event.league,
        message:
          "Los precios dependen de la liga. Vuelve a consultar el mercado antes de usar una referencia anterior.",
        ask: {
          question: `Estoy jugando en ${event.league}. ¿Qué debería mejorar primero con esta liga seleccionada?`,
          intent: "next_improvement",
        },
      };
    case "recommendations": {
      const first = event.recommendations[0] ?? null;
      return {
        id: `recommendations:${event.recommendations.map((rec) => rec.id).join(",")}`,
        source: "engine",
        eyebrow: "Diagnóstico actualizado",
        title: first ? `Prioridad: ${first.title}` : "No apareció una mejora accionable",
        message: first
          ? `El motor encontró ${event.recommendations.length} posibilidad(es), pero solo una debe guiar el siguiente paso. Abre la prioridad para revisar evidencia, coste y riesgo.`
          : "No voy a inventar una tarea. Revisa los datos desconocidos o cambia el objetivo antes de intentarlo de nuevo.",
        ask: first
          ? {
              question: `¿Por qué ${first.title} debe ser mi siguiente paso y qué tengo que comprobar antes?`,
              intent: "explain_priority",
            }
          : {
              question: "¿Qué debería mejorar primero para obtener una recomendación útil?",
              intent: "next_improvement",
            },
      };
    }
    case "market":
      return {
        id: `market:${event.quoteCount}:${event.verifiedCount}:${event.degraded}`,
        source: "market",
        eyebrow: event.degraded ? "Mercado degradado" : "Consulta terminada",
        title: `${event.verifiedCount} de ${event.quoteCount} precio(s) verificado(s)`,
        message: event.degraded
          ? "Hay datos de caché o ejemplo. Úsalos para orientarte, nunca para justificar una compra irreversible."
          : "Los precios verificados ya pueden acotar la decisión, pero todavía hay que comprobar que la pieza encaja en tu personaje.",
        ask: {
          question: "Con estos precios, ¿qué debería mejorar primero dentro de mi presupuesto?",
          intent: "next_improvement",
        },
      };
    case "tracked":
      return {
        id: `tracked:${event.title}`,
        source: "engine",
        eyebrow: "Memoria actualizada",
        title: `Has guardado «${event.title}»`,
        message:
          "El Mentor la tratará como tu única acción activa y evitará proponerte tareas paralelas hasta que registres el resultado.",
        ask: {
          question: `¿Por qué ${event.title} debe seguir siendo mi prioridad mientras observo el resultado?`,
          intent: "explain_priority",
        },
      };
    case "session":
      return {
        id: `session:${event.title}`,
        source: "engine",
        eyebrow: "Sesión guiada iniciada",
        title: event.title,
        message:
          "Antes de cambiar nada, fija qué esperas que mejore y qué señal te haría detenerte. El resultado quedará en el diario.",
        ask: {
          question: `¿Por qué ${event.title} es la decisión que debo comprobar ahora?`,
          intent: "explain_priority",
        },
      };
    case "profileSaved":
      return {
        id: "profile:saved",
        source: "engine",
        eyebrow: "Personaje actualizado",
        title: "Los cambios ya forman parte del diagnóstico",
        message:
          "Las recomendaciones y respuestas anteriores pueden haber quedado obsoletas. Genera un diagnóstico nuevo antes de gastar.",
        ask: {
          question: "He guardado mi personaje. ¿Qué debería mejorar primero ahora?",
          intent: "next_improvement",
        },
      };
    case "planImported":
      return {
        id: `plan:imported:${event.name}`,
        source: "guide",
        eyebrow: "Plan de referencia importado",
        title: event.name,
        message:
          "Esto orienta el destino de la build, pero no describe tu personaje actual. El motor mantendrá ambas cosas separadas.",
        ask: {
          question: `He importado el plan ${event.name}. ¿Qué debería mejorar primero para acercarme sin confundirlo con mi personaje?`,
          intent: "next_improvement",
        },
      };
    case "applied":
      return {
        id: `applied:${event.title}`,
        source: "engine",
        eyebrow: "Cambio marcado",
        title: `Has marcado «${event.title}» como aplicada`,
        message:
          "Esto describe lo que planeas exportar; no demuestra que el resultado haya funcionado en el juego. Registra después lo observado.",
        ask: {
          question: `¿Por qué debo comprobar el resultado de ${event.title} antes de continuar?`,
          intent: "explain_priority",
        },
      };
    case "invalidated":
      return {
        id: "recommendations:invalidated",
        source: "warning",
        eyebrow: "Diagnóstico obsoleto",
        title: "Tus datos cambiaron",
        message:
          "He retirado las prioridades anteriores porque ya no representan el personaje, objetivo o presupuesto actual.",
        ask: {
          question: "Mis datos cambiaron. ¿Qué debería mejorar primero ahora?",
          intent: "next_improvement",
        },
      };
    case "sessionResult":
      return {
        id: `session-result:${event.title}`,
        source: "engine",
        eyebrow: "Resultado registrado",
        title: event.title,
        message:
          "El resultado ya está en el diario. El siguiente diagnóstico debe partir de lo observado, no de la hipótesis anterior.",
        ask: {
          question: "He registrado el resultado de mi decisión. ¿Qué debería mejorar primero ahora?",
          intent: "next_improvement",
        },
      };
    case "sessionPaused":
      return {
        id: `session-paused:${event.title}`,
        source: "warning",
        eyebrow: "Decisión en pausa",
        title: event.title,
        message:
          "No trataré esta decisión como un fracaso ni abriré otra sin revisar por qué se detuvo.",
        ask: {
          question: `¿Por qué debo revisar ${event.title} antes de elegir otra mejora?`,
          intent: "explain_priority",
        },
      };
    case "error":
      return {
        id: `error:${event.area}:${event.message}`,
        source: "warning",
        eyebrow: "No se pudo actualizar el contexto",
        title: `Problema en ${event.area}`,
        message: event.message,
        ask: null,
      };
  }
}
