import { splitMentorAnswer } from "@shared/mentorAnswerText.js";
import { GameIconText } from "@/components/GameIconText";
import { useText } from "@/i18n/lang";
import { cn } from "@/lib/utils";

const TEXT = {
  es: { more: "Más detalle" },
  en: { more: "More detail" },
};

/**
 * El texto de una respuesta del Mentor: lo esencial a la vista y, si la
 * respuesta trae detalle (cómo buscarlo en el mercado, de dónde sale), plegado
 * debajo (4-12-2026). Luis se abruma con los muros de texto.
 *
 * Texto plano: React escapa el contenido, nunca se interpreta HTML. Delante
 * de cada moneda o runa que nombra va su icono del juego (`GameIconText`).
 */
export function MentorAnswerText({ text, className }: { text: string; className?: string }) {
  const t = useText(TEXT);
  const { main, detail } = splitMentorAnswer(text);
  return (
    <>
      <p className={cn("whitespace-pre-wrap break-words text-foreground", className)}>
        <GameIconText text={main} />
      </p>
      {detail !== null && (
        <details className="mt-2" data-testid="mentor-mas-detalle">
          <summary className="cursor-pointer py-2 text-xs font-medium text-primary hover:underline">{t.more}</summary>
          <p className={cn("mt-2 whitespace-pre-wrap break-words text-foreground/85", className)}>
            <GameIconText text={detail} />
          </p>
        </details>
      )}
    </>
  );
}
