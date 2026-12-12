import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StarterSkillButtons } from "@/components/StarterSkillButtons";
import { useStarterSkills } from "@/hooks/useStarterSkills";
import { api } from "@/lib/api";
import { canonicalSkillName, isKnownSkillName, sameSkillName } from "@/lib/skillNames";
import { texts, useLang, useText } from "@/i18n/lang";

const TEXT = texts(
  {
    starters: "Habilidades de inicio de tu clase",
    other: "¿Es otra? Escribe su nombre",
    otherWithout: "Escribe su nombre, como sale en el juego",
    use: "Usar esta",
    saving: "Guardando…",
    unknown: (name: string) => `No reconozco «${name}». Elígela de la lista que sale al escribir.`,
    cancel: "Dejarlo como está",
  },
  {
    starters: "Your class's starting skills",
    other: "Another one? Type its name",
    otherWithout: "Type its name, as the game shows it",
    use: "Use this one",
    saving: "Saving…",
    unknown: (name: string) => `I don't recognise “${name}”. Pick it from the list that shows as you type.`,
    cancel: "Leave it as it is",
  },
);

interface TreeSkillAskProps {
  characterClass: string | null;
  /** La habilidad principal de ahora, si la hay: sale marcada. */
  current: string | null;
  /** Guarda esa habilidad como la principal. Devuelve true si quedó guardada. */
  onChoose: (name: string) => Promise<boolean>;
  /** Solo cuando se abre para cambiar una que ya hay: cierra sin tocar nada. */
  onCancel?: () => void;
}

/**
 * «¿Con qué habilidad pegas?», dentro de la tarjeta del árbol (7-12-2026).
 * Antes el botón llevaba a la revisión rápida, un formulario de siete casillas
 * en otra parte de la página: el hermano de Luis, en el móvil, creyó que el
 * árbol no funcionaba. Aquí se contesta con un toque, sin salir del árbol.
 */
export function TreeSkillAsk({ characterClass, current, onChoose, onCancel }: TreeSkillAskProps) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const starters = useStarterSkills(characterClass);
  const [names, setNames] = useState<string[]>([]);
  const [otherNames, setOtherNames] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .gemSkills(lang)
      .then((response) => {
        if (!cancelled) setNames(response.skills.map((item) => item.name).sort((a, b) => a.localeCompare(b, lang)));
      })
      .catch(() => {
        // Sin la lista se puede escribir el nombre igual.
      });
    api
      .gemSkills(lang === "en" ? "es" : "en")
      .then((response) => {
        if (!cancelled) setOtherNames(response.skills.map((item) => item.name));
      })
      .catch(() => {
        // Sin esta lista solo se reconocen los nombres del idioma de la web.
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const choose = async (name: string) => {
    setSaving(true);
    setError(null);
    await onChoose(name);
    setSaving(false);
  };

  const submitTyped = () => {
    const name = canonicalSkillName(typed, names, otherNames);
    if (name === "") return;
    // Una habilidad que la web no conoce no le sirve al árbol: se dice aquí, antes de guardar.
    if (!isKnownSkillName(name, names, otherNames)) {
      setError(t.unknown(name));
      return;
    }
    void choose(name);
  };

  return (
    <div className="flex w-full flex-col gap-2" data-testid="arbol-elegir-habilidad">
      {starters.length > 0 && (
        <StarterSkillButtons
          skills={starters}
          label={t.starters}
          testId="arbol-habilidades-inicio"
          disabled={saving}
          isPicked={(skill) => current !== null && (sameSkillName(current, skill.name) || sameSkillName(current, skill.alias))}
          onPick={(skill) => void choose(skill.name)}
        />
      )}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submitTyped();
        }}
      >
        <Input
          list="arbol-habilidades"
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setError(null);
          }}
          placeholder={starters.length > 0 ? t.other : t.otherWithout}
          aria-label={starters.length > 0 ? t.other : t.otherWithout}
          autoComplete="off"
          disabled={saving}
          data-testid="arbol-habilidad-escrita"
        />
        <Button type="submit" variant="outline" disabled={saving || typed.trim() === ""} data-testid="arbol-usar-habilidad">
          {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {saving ? t.saving : t.use}
        </Button>
      </form>
      <datalist id="arbol-habilidades">
        {names.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
      {error && (
        <p className="text-xs leading-relaxed text-amber-200/90" role="alert" data-testid="arbol-habilidad-desconocida">
          {error}
        </p>
      )}
      {onCancel && (
        <button
          type="button"
          className="self-start text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
          onClick={onCancel}
        >
          {t.cancel}
        </button>
      )}
    </div>
  );
}
