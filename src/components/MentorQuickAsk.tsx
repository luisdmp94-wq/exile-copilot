import { useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_MENTOR_QUESTION_LENGTH } from "@shared/mentorQuery.js";
import { looksLikePastedPobCode } from "@shared/pobCodeDetect.js";
import { texts, useText } from "@/i18n/lang";
import { looksLikeGameItemText } from "@/lib/gameItemText";

const TEXT = texts(
  {
    label: "Pregúntale al Mentor",
    // Corto: en el móvil el texto largo se cortaba, y los ejemplos ya van debajo.
    placeholder: "Escribe tu pregunta",
    ask: "Preguntar",
    examplesLabel: "Preguntas de ejemplo",
    pasteHint: "También puedes pegar aquí una pieza del juego (Ctrl+Alt+C) o tu código de PoB2.",
    // Tres preguntas distintas, que las reglas contestan con el personaje delante.
    // Hasta el 30-11-2026 dos de las tres eran la misma («¿Qué mejoro ahora?» y
    // «¿Cuál es mi principal problema?») y repetían la tarjeta de justo debajo.
    examples: ["¿Por qué muero tanto?", "¿Qué gema de asistencia pongo?", "¿Qué habilidad me cojo?"],
  },
  {
    label: "Ask the Mentor",
    placeholder: "Type your question",
    ask: "Ask",
    examplesLabel: "Example questions",
    pasteHint: "You can also paste a game item (Ctrl+Alt+C) or your PoB2 code here.",
    examples: ["Why do I keep dying?", "Which support gem should I use?", "What skill should I pick?"],
  },
);

/**
 * Pregunta rápida en la tarjeta del Mentor, lo primero de la página del
 * personaje (hasta el 28-11-2026 iba al pie de «Tu siguiente paso»). No responde aquí: entrega el
 * texto a la conversación del Mentor, que es la única que valida, envía y
 * guarda el hilo.
 *
 * Lleva tres preguntas de ejemplo que se envían con un clic: en una semana de
 * noviembre de 2026 el Mentor recibió 5 preguntas de 153 visitantes, y nadie
 * sabía qué preguntarle.
 */
export function MentorQuickAsk({
  onAsk,
  examplesOnly = false,
  examples,
  placeholder,
  large = false,
  onPasteItem,
  onPastePobCode,
}: {
  onAsk: (question: string) => void;
  /** Otros ejemplos (la portada, sin personaje: dudas del juego, no «¿qué mejoro?»). */
  examples?: readonly string[];
  placeholder?: string;
  /** En la portada la caja es la puerta de la web: más alta y con letra mayor. */
  large?: boolean;
  /**
   * Si lo pegado es el texto de una pieza del juego, no es una pregunta: se
   * entrega aquí entera (la caja es de una línea y la aplastaría).
   */
  onPasteItem?: (text: string) => void;
  /** Si lo pegado es un código de Path of Building 2, carga el personaje directo sin cortarlo a 500 letras. */
  onPastePobCode?: (code: string) => void;
  /** Con la conversación abierta ya hay una caja para escribir: solo los ejemplos. */
  examplesOnly?: boolean;
}) {
  const t = useText(TEXT);
  const [question, setQuestion] = useState("");
  const canSend = question.trim().length > 0;

  return (
    <div className="flex flex-col gap-2.5">
      <form
        hidden={examplesOnly}
        className={examplesOnly ? undefined : "flex items-center gap-2"}
        data-testid="mentor-pregunta-rapida-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSend) {
            // En la portada el botón no se apaga: sin texto, lleva a la caja.
            document.getElementById("mentor-pregunta-rapida")?.focus();
            return;
          }
          onAsk(question.trim());
          setQuestion("");
        }}
      >
        <Label htmlFor="mentor-pregunta-rapida" className="sr-only">
          {t.label}
        </Label>
        <Input
          id="mentor-pregunta-rapida"
          value={question}
          maxLength={MAX_MENTOR_QUESTION_LENGTH}
          placeholder={placeholder ?? t.placeholder}
          // Sin esto el navegador despliega aquí las preguntas antiguas y tapa
          // los ejemplos de debajo (captura de Luis, 25-11-2026).
          autoComplete="off"
          className={large ? "h-12 min-w-0 flex-1 text-base" : "h-10 min-w-0 flex-1"}
          onChange={(event) => setQuestion(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (onPastePobCode && looksLikePastedPobCode(pasted)) {
              event.preventDefault();
              setQuestion("");
              onPastePobCode(pasted);
              return;
            }
            if (!onPasteItem || !looksLikeGameItemText(pasted)) return;
            event.preventDefault();
            setQuestion("");
            onPasteItem(pasted);
          }}
        />
        {/* En la portada es el botón principal: apagado parecía roto (9-12-2026). */}
        <Button type="submit" variant={large ? "default" : "secondary"} disabled={!large && !canSend} className={large ? "h-12 shrink-0 px-5" : "h-10 shrink-0"} data-mascot-clear>
          <Send className="size-4" aria-hidden="true" />
          {t.ask}
        </Button>
      </form>
      {onPasteItem && !examplesOnly && (
        <p className={large ? "text-sm text-muted-foreground" : "text-xs text-muted-foreground"} data-testid="mentor-pegar-pieza-pista">
          {t.pasteHint}
        </p>
      )}
      {/* Compactos: en el móvil caben dos por fila en vez de uno. */}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.examplesLabel}>
        {(examples ?? t.examples).map((example) => (
          <Button
            key={example}
            type="button"
            variant="outline"
            size="sm"
            className={large ? "h-auto min-h-9 whitespace-normal px-3 py-1.5 text-left text-sm" : "h-auto min-h-8 whitespace-normal px-2.5 py-1 text-left text-xs"}
            data-testid="mentor-ejemplo"
            onClick={() => onAsk(example)}
          >
            {example}
          </Button>
        ))}
      </div>
    </div>
  );
}
