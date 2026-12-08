import { GameIcon } from "@/components/GameIconText";
import { Check } from "lucide-react";
import { skillStyle, type SkillChoice } from "@shared/skillChoice.js";
import { useLang } from "@/i18n/lang";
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

/** Una fila por habilidad: su nombre, en qué se distingue de las otras y qué hace, en una frase. Se elige con un toque. */
export function StarterSkillButtons({ skills, isPicked, onPick, disabled = false, label, testId }: StarterSkillButtonsProps) {
  const { lang } = useLang();
  // Duelista y Sombra, hasta que el juego traiga la 1.0: sus habilidades salen del avance de poe2db, en inglés.
  const preview = skills.some((skill) => skill.preview === true);
  const list = (
    <ul className="flex flex-col gap-1.5" role="group" aria-label={label} data-testid={testId}>
      {skills.map((skill) => {
        const picked = isPicked(skill);
        const style = skillStyle(skill, skills, lang);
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
                <GameIcon name={skill.name} />
                {skill.name}
                {style.length > 0 && (
                  <span className="ml-2 text-[11px] font-medium uppercase tracking-wide text-primary/90" data-testid="habilidad-estilo">
                    {style.join(" · ")}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{skill.summary}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  if (!preview) return list;
  return (
    <>
      {list}
      <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground" data-testid="habilidades-avance">
        {lang === "en"
          ? "1.0 preview: what the developers have shown so far. It may change on launch day."
          : "Avance de la 1.0: lo que se ha enseñado hasta ahora, aún en inglés. Puede cambiar el día del lanzamiento."}
      </p>
    </>
  );
}
