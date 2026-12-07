import { Check } from "lucide-react";
import type { SkillChoice } from "@shared/skillChoice.js";
import { cn } from "@/lib/utils";

interface StarterSkillButtonsProps {
  skills: readonly SkillChoice[];
  /** ¿Está elegida? Lo guardado puede venir en el otro idioma: se compara también con `alias`. */
  isPicked: (skill: SkillChoice) => boolean;
  onPick: (skill: SkillChoice) => void;
  disabled?: boolean;
  /** Nombre del grupo para lectores de pantalla. */
  label: string;
  testId?: string;
}

/** Una fila por habilidad: su nombre y qué hace, en una frase. Se elige con un toque. */
export function StarterSkillButtons({ skills, isPicked, onPick, disabled = false, label, testId }: StarterSkillButtonsProps) {
  return (
    <ul className="flex flex-col gap-1.5" role="group" aria-label={label} data-testid={testId}>
      {skills.map((skill) => {
        const picked = isPicked(skill);
        return (
          <li key={skill.name}>
            <button
              type="button"
              aria-pressed={picked}
              disabled={disabled}
              onClick={() => onPick(skill)}
              className={cn(
                "w-full rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-wait disabled:opacity-60",
                picked ? "border-primary/50 bg-primary/[0.08]" : "border-border hover:bg-accent/40",
              )}
            >
              <span className="block text-sm font-semibold text-foreground">
                {picked && <Check className="mr-1 inline size-3.5 text-primary" aria-hidden="true" />}
                {skill.name}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{skill.summary}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
