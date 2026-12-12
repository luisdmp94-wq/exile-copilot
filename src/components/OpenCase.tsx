import { useState, type ReactNode } from "react";
import { Bot, ChevronDown } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { OpenCaseSelection } from "@/lib/openCase";
import type { CharacterReadiness } from "@shared/characterReadiness.js";
import { texts, useText } from "@/i18n/lang";

const TEXT = texts(
  {
    partialAvailable: "Veo parte de tu equipo",
    readyToAnalyse: "Listo para analizar",
    incompleteFile: "Faltan datos",
    whatCanICheck: "¿Qué puedo comprobar ya?",
    whatToImprove: "¿Qué mejoro ahora?",
    completeCharacter: "Completa tu personaje",
    partialIntro: (count: number) =>
      `Solo veo ${count} ${count === 1 ? "pieza tuya" : "piezas tuyas"}. Te aconsejo con tus habilidades y tus números; de las piezas que no veo no digo nada.`,
    readyIntro: "El Mentor revisará tu personaje y elegirá una sola prioridad.",
    needDataIntro: "Con lo que tengo aún no puedo recomendarte una mejora sin inventar. Abajo te digo qué falta.",
    gearOnlyEyebrow: "Tu siguiente paso",
    gearOnlyTitle: "Mira qué te frena",
    gearOnlyIntro:
      "Contesta la revisión rápida, aquí abajo, y te digo qué arreglar primero. Si además pegas una pieza de tu equipo, te digo cuál cambiar.",
    laterEyebrow: "Para más adelante",
    laterTitle: "Cuando algo te pare",
    laterIntro:
      "Ahora sigue la guía de arriba: habilidades, árbol y gemas. Cuando un jefe te mate varias veces, contesta la revisión rápida y te digo qué arreglar primero.",
    addMoreItems:
      "Pega más piezas y el consejo sobre tu equipo será más completo.",
    nextStepPartial: (count: number) =>
      `Tu siguiente paso · con ${count === 1 ? "la pieza que he visto" : `las ${count} piezas que he visto`}`,
    nextStep: "Tu siguiente paso",
    nextStepSr: "Una sola decisión cada vez; lo que hagas queda en tu diario.",
    evidence: "Qué sé y qué no",
    firstFix: "Lo primero que arreglaría",
    seeFullReview: "Ver la revisión completa",
    talkToMentor: "Pregúntale a tu Mentor",
    mentorLead: "Ya conoce tu personaje. Pregúntale lo que quieras del juego.",
    openChat: "Abrir conversación",
    close: "Cerrar",
    checkDecision: "Comprobar una decisión",
    decisionHistory: "Historial de decisiones",
    otherOptions: "Otras posibilidades",
    advancedTitle: "Herramientas avanzadas",
    advancedHint: "Comprobar una decisión, historial y otras posibilidades",
  },
  {
    partialAvailable: "I can see part of your gear",
    readyToAnalyse: "Ready to analyse",
    incompleteFile: "Missing details",
    whatCanICheck: "What can I check already?",
    whatToImprove: "What should I improve now?",
    completeCharacter: "Complete your character",
    partialIntro: (count: number) =>
      `I can only see ${count} of your ${count === 1 ? "item" : "items"}. I'll advise you from your skills and numbers; I say nothing about the gear I can't see.`,
    readyIntro: "The Mentor will review your character and pick a single priority.",
    needDataIntro: "With what I have I can't suggest an upgrade without guessing. Below I tell you what's missing.",
    gearOnlyEyebrow: "Your next step",
    gearOnlyTitle: "See what's holding you back",
    gearOnlyIntro:
      "Answer the quick review below and I'll tell you what to fix first. Paste one of your items too and I'll tell you which to replace.",
    laterEyebrow: "For later",
    laterTitle: "When something stops you",
    laterIntro:
      "For now follow the guide above: skills, tree and gems. When a boss kills you several times, answer the quick review and I'll tell you what to fix first.",
    addMoreItems:
      "Paste more items and the advice on your gear will be more complete.",
    nextStepPartial: (count: number) =>
      `Your next step · from the ${count === 1 ? "item" : `${count} items`} I've seen`,
    nextStep: "Your next step",
    nextStepSr: "One decision at a time; whatever you do is saved in your journal.",
    evidence: "What I know and what I don't",
    firstFix: "What I'd fix first",
    seeFullReview: "See the full review",
    talkToMentor: "Ask your Mentor",
    mentorLead: "It already knows your character. Ask anything about the game.",
    openChat: "Open chat",
    close: "Close",
    checkDecision: "Check a decision",
    decisionHistory: "Decision history",
    otherOptions: "Other options",
    advancedTitle: "Advanced tools",
    advancedHint: "Check a decision, history and other options",
  },
);

interface OpenCaseProps {
  selection: OpenCaseSelection;
  /** Evita presentar una captura parcial como un análisis amplio. */
  profileReadiness: CharacterReadiness;
  /** Contenido dominante, uno por cada caso de la jerarquía (§3). */
  sessionSlot: ReactNode;
  journalSlot: ReactNode;
  recommendationSlot: ReactNode;
  generateSlot: ReactNode;
  /** Evidencia del caso; `null` cuando el caso no tiene snapshot que enseñar. */
  evidenceSlot: ReactNode | null;
  /**
   * Lo que más frena según la revisión rápida, si ya se sabe. Respuesta
   * primero: antes la cabecera mandaba a «contestar la revisión, aquí abajo»
   * cuando la respuesta ya estaba calculada dos pantallas más abajo.
   */
  quickAnswer?: { title: string; action: string } | null;
  onSeeQuickReview?: () => void;
  /**
   * Personaje recién creado: sin equipo y de nivel bajo. Su entrada es la guía
   * de arriba; esta tarjeta se queda en segundo plano (7-12-2026: a nivel 3 la
   * página enseñaba tres «empieza por aquí» a la vez).
   */
  newcomer?: boolean;
}

/**
 * Caso Abierto: contenedor de PRESENTACIÓN.
 *
 * No guarda estado de negocio propio. Recibe la selección ya calculada por
 * `selectOpenCase` y pinta un único contenido dominante, seguido de la lectura
 * progresiva.
 *
 * Lo que NUNCA baja a un acordeón son las alertas materiales de la
 * recomendación (irreversible, posible pérdida de mods, presupuesto superado):
 * viven en el contenido dominante, antes del CTA.
 */
export function OpenCase({
  selection,
  profileReadiness,
  sessionSlot,
  journalSlot,
  recommendationSlot,
  generateSlot,
  evidenceSlot,
  quickAnswer = null,
  onSeeQuickReview,
  newcomer = false,
}: OpenCaseProps) {
  const t = useText(TEXT);
  const isWaitingForDiagnosis = selection.kind === "generate";
  const profileReady = profileReadiness.ready;
  const partialAnalysis = profileReadiness.analysisScope === "partial";
  // Solo falta pegar equipo: no es «faltan datos», la revisión rápida ya puede contestar.
  const gearOnly =
    !profileReady && profileReadiness.issues.length === 1 && profileReadiness.issues[0]?.id === "equipment";
  // Sin diagnóstico del motor, la revisión rápida ya tiene algo que decir.
  const answerFirst = quickAnswer !== null && (gearOnly || partialAnalysis);
  // Quien acaba de empezar aún no tiene nada que revisar: la tarjeta lo dice y no grita.
  const later = newcomer && gearOnly && !answerFirst && isWaitingForDiagnosis;
  const dominant =
    selection.kind === "session"
      ? sessionSlot
      : selection.kind === "journal"
        ? journalSlot
        : selection.kind === "recommendation"
          ? recommendationSlot
          : generateSlot;

  return (
    <div className="flex flex-col gap-6">
      {/* tabIndex={-1}: destino programático de la navegación objeto → caso.
          No entra en el orden de tabulación. */}
      {/*
       * UN SOLO TITULAR POR PANEL.
       *
       * Antes este panel pintaba un raíl lateral con «Caso abierto» al mismo
       * tamaño que el título real de la recomendación: dos H2 compitiendo, y el
       * que mandaba visualmente era el que no decía nada. Ahora:
       *
       * - Sin diagnóstico, el panel ES la pregunta: «¿Qué mejoro ahora?».
       * - Con diagnóstico, el titular lo pone el contenido dominante y aquí
       *   solo queda el rótulo de estado; el nombre accesible de la región se
       *   mantiene con un encabezado para lectores de pantalla.
       */}
      {/* «Tu siguiente paso»: la tarjeta la pone el envoltorio para que la
          pregunta al Mentor comparta marco con la decisión sin formar parte
          de la región del caso (que tiene su propia medida de densidad). */}
      <div
        className={later ? "case-panel superficie-panel" : "case-panel superficie-accion"}
        data-testid="tu-siguiente-paso"
        data-mas-adelante={later ? "true" : undefined}
      >
      <section
        id="caso-abierto"
        tabIndex={-1}
        data-testid="caso-abierto"
        data-caso={selection.kind}
        aria-labelledby="caso-abierto-titulo"
        className="scroll-mt-20 p-5 outline-none"
      >
        <div className="relative z-10 flex flex-col gap-3">
          {isWaitingForDiagnosis ? (
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                <Bot className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 max-w-prose">
              <p className="rotulo-seccion text-primary/70">
                {answerFirst
                  ? t.firstFix
                  : partialAnalysis
                  ? t.partialAvailable
                  : profileReady
                    ? t.readyToAnalyse
                    : later
                      ? t.laterEyebrow
                      : gearOnly
                        ? t.gearOnlyEyebrow
                        : t.incompleteFile}
              </p>
              <h2
                id="caso-abierto-titulo"
                className={
                  later
                    ? "mt-1 text-lg font-semibold leading-tight text-foreground"
                    : "dossier-title mt-1.5 text-2xl font-semibold leading-tight text-primary"
                }
              >
                {answerFirst && quickAnswer
                  ? quickAnswer.title
                  : partialAnalysis
                  ? t.whatCanICheck
                  : profileReady
                    ? t.whatToImprove
                    : later
                      ? t.laterTitle
                      : gearOnly
                        ? t.gearOnlyTitle
                        : t.completeCharacter}
              </h2>
              <p
                className={`mt-2 text-sm leading-relaxed ${answerFirst ? "text-foreground" : "text-muted-foreground"}`}
                data-testid={answerFirst ? "caso-respuesta-rapida" : undefined}
              >
                {answerFirst && quickAnswer
                  ? quickAnswer.action
                  : partialAnalysis
                  ? t.partialIntro(profileReadiness.equippedItemCount)
                  : profileReady
                  ? t.readyIntro
                  : later
                    ? t.laterIntro
                    : gearOnly
                      ? t.gearOnlyIntro
                      : t.needDataIntro}
              </p>
              {answerFirst && onSeeQuickReview && (
                <button
                  type="button"
                  className="mt-2 text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                  onClick={onSeeQuickReview}
                  data-testid="caso-ver-revision"
                >
                  {t.seeFullReview}
                </button>
              )}
              {partialAnalysis && (
                <p
                  data-testid="profile-partial-analysis"
                  className="mt-3 border-l-2 border-amber-500/70 pl-3 text-xs leading-relaxed text-amber-200/80"
                >
                  {t.addMoreItems}
                </p>
              )}
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2.5 text-sm font-medium text-primary">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                <Bot className="size-4" aria-hidden="true" />
              </span>
              {partialAnalysis
                ? t.nextStepPartial(profileReadiness.equippedItemCount)
                : t.nextStep}
              <span id="caso-abierto-titulo" className="sr-only">
                {t.nextStepSr}
              </span>
            </p>
          )}
          <div className="min-w-0">{dominant}</div>
        </div>
      </section>
      </div>

      {/* Sin evidencia no se pinta el marco vacío: quedaba una raya suelta. */}
      {evidenceSlot !== null && (
        <Accordion type="multiple" className="superficie-panel px-5">
          <AccordionItem value="evidencia">
            <AccordionTrigger data-testid="acordeon-evidencia">
              {t.evidence}
            </AccordionTrigger>
            <AccordionContent forceMount>{evidenceSlot}</AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  );
}

/**
 * Conversación completa del Mentor, bajo demanda.
 *
 * Vive fuera de `OpenCase` para que el orden de lectura sea honesto en móvil:
 * decisión → expediente/equipo → conversación. El acceso global de cabecera
 * puede abrirla y desplazarse hasta aquí desde cualquier punto.
 */
export function MentorBriefing({
  children,
  open,
  onOpenChange,
  askSlot,
  title,
  lead,
  hero = false,
  heroArt,
}: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Título y frase de la portada, donde aún no hay «tu» personaje. */
  title?: string;
  lead?: string;
  /** En la portada es lo único de la primera pantalla: título grande y más aire. */
  hero?: boolean;
  /** La mascota junto al título de la portada; se va al abrir la conversación. */
  heroArt?: ReactNode;
  /**
   * La caja para preguntar y sus ejemplos. Va en la misma tarjeta, debajo, y
   * se ve con la conversación cerrada: es lo primero de la página (28-11-2026,
   * «el Mentor al centro»). Antes iba al pie de «Tu siguiente paso».
   */
  askSlot?: ReactNode;
}) {
  const t = useText(TEXT);
  return (
    <div className="case-panel superficie-accion" data-testid="mentor-bloque">
      <details
        id="mentor-briefing"
        data-testid="mentor-briefing"
        className="group scroll-mt-20"
        open={open}
        onToggle={(event) => onOpenChange(event.currentTarget.open)}
      >
        <summary
          className={
            hero
              ? "flex cursor-pointer list-none items-start justify-between gap-4 px-5 pb-4 pt-6 marker:content-none group-open:items-center group-open:py-3 sm:px-8 sm:pt-9 sm:group-open:py-4"
              : "flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 marker:content-none sm:px-5"
          }
          data-testid="mentor-briefing-toggle"
        >
          <span className={hero ? "flow-root min-w-0 flex-1" : undefined}>
            {/* Flota a la derecha: el título la rodea y la frase de debajo recupera el ancho. */}
            {hero && heroArt && <span className="float-right -mt-1 ml-3 group-open:hidden sm:-mt-3 sm:ml-6">{heroArt}</span>}
            <span
              id="mentor-briefing-titulo"
              className={
                hero
                  ? "dossier-title block text-balance text-3xl font-semibold leading-tight text-foreground group-open:text-lg sm:text-5xl sm:group-open:text-xl"
                  : "dossier-title block text-lg font-semibold text-foreground"
              }
            >
              {title ?? t.talkToMentor}
            </span>
            <span
              className={
                hero
                  ? "mt-3 block max-w-xl text-sm leading-relaxed text-muted-foreground group-open:hidden sm:text-base"
                  : "mt-0.5 block text-sm text-muted-foreground group-open:hidden"
              }
            >
              {lead ?? t.mentorLead}
            </span>
          </span>
          {/* En el móvil apretaba el título en dos líneas, y la caja ya está debajo. */}
          <span className="shrink-0 text-xs text-muted-foreground group-open:hidden max-sm:hidden" hidden={hero}>
            {t.openChat}
          </span>
          <span className="hidden shrink-0 text-xs text-muted-foreground group-open:inline">
            {t.close}
          </span>
        </summary>
        <div className="border-t border-primary/15 px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
          {children}
        </div>
      </details>
      {askSlot && (
        <div className={hero ? "px-5 pb-6 pt-1 group-open:border-t sm:px-8 sm:pb-8" : "border-t border-border/70 px-4 py-3.5 sm:px-5"}>{askSlot}</div>
      )}
    </div>
  );
}

/**
 * Segundo grupo plegado del Caso Abierto: memoria y alternativas.
 *
 * Va detrás del equipo en móvil (§8) y bajo el caso en escritorio, por eso es
 * un componente aparte y no dos ítems más del acordeón anterior.
 */
export function OpenCaseSecondary({
  selection,
  sessionSlot,
  historySlot,
  othersSlot,
}: {
  selection: OpenCaseSelection;
  /**
   * `DecisionSessionSection` cuando NO domina el caso. Sigue siendo la única
   * instancia: aquí vive su formulario para empezar a comprobar una decisión,
   * y en cuanto hay sesión abierta el componente pasa al contenido dominante.
   */
  sessionSlot: ReactNode | null;
  historySlot: ReactNode;
  othersSlot: ReactNode;
}) {
  const t = useText(TEXT);
  // Plegado de serie: al novato le basta la revisión rápida y el Mentor. La
  // decisión en marcha no vive aquí (pasa al caso principal), así que plegarlo
  // no esconde nada urgente. Se recuerda lo que eligió el jugador.
  const [open, setOpen] = useState(readAdvancedOpen);
  return (
    <details
      className="superficie-panel group"
      open={open}
      onToggle={(event) => {
        const next = event.currentTarget.open;
        setOpen(next);
        try {
          window.localStorage.setItem(ADVANCED_STORAGE_KEY, next ? "abierto" : "plegado");
        } catch {
          // Sin almacenamiento, vale para esta visita.
        }
      }}
      data-testid="herramientas-avanzadas"
    >
      <summary
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-5 py-3 [&::-webkit-details-marker]:hidden"
        data-testid="herramientas-avanzadas-abrir"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-foreground">{t.advancedTitle}</span>
          <span className="block text-xs text-muted-foreground">{t.advancedHint}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
    <Accordion
      type="multiple"
      className="grid grid-cols-1 gap-px border-t border-border/70 px-3 sm:grid-cols-3"
      data-testid="utilidades-caso-abierto"
    >
      {sessionSlot !== null && (
        <AccordionItem value="decision" className="border-border/70 px-2 sm:border-b-0 sm:border-r data-[state=open]:sm:col-span-3 data-[state=open]:sm:border-r-0">
          <AccordionTrigger className="min-h-11 py-2.5 hover:no-underline" data-testid="acordeon-decision">
            {t.checkDecision}
          </AccordionTrigger>
          <AccordionContent forceMount>{sessionSlot}</AccordionContent>
        </AccordionItem>
      )}

      <AccordionItem value="historial" className="border-border/70 px-2 sm:border-b-0 sm:border-r data-[state=open]:sm:col-span-3 data-[state=open]:sm:border-r-0">
        <AccordionTrigger className="min-h-11 py-2.5 hover:no-underline" data-testid="acordeon-historial">
          {t.decisionHistory}
        </AccordionTrigger>
        <AccordionContent forceMount>{historySlot}</AccordionContent>
      </AccordionItem>

      <AccordionItem value="otras" className="border-border/70 px-2 data-[state=open]:sm:col-span-3">
        <AccordionTrigger className="min-h-11 py-2.5 hover:no-underline" data-testid="acordeon-otras">
          {t.otherOptions}
          {selection.otherRecommendations.length > 0 &&
            ` (${selection.otherRecommendations.length})`}
        </AccordionTrigger>
        <AccordionContent forceMount>{othersSlot}</AccordionContent>
      </AccordionItem>
    </Accordion>
    </details>
  );
}

const ADVANCED_STORAGE_KEY = "exile-copilot:herramientas-avanzadas";

function readAdvancedOpen(): boolean {
  try {
    return window.localStorage.getItem(ADVANCED_STORAGE_KEY) === "abierto";
  } catch {
    return false;
  }
}
