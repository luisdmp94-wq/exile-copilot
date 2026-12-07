import { useEffect, useMemo, useState } from "react";
import { classStyle, starterSkills, type ClassStyle, type SkillChoice } from "@shared/skillChoice.js";
import { api } from "@/lib/api";
import { useLang } from "@/i18n/lang";

/** La lista de «Monta tu build», pedida una vez por idioma para toda la página. */
const loaded = new Map<string, Promise<SkillChoice[]>>();

function loadSkillChoices(lang: "es" | "en"): Promise<SkillChoice[]> {
  let pending = loaded.get(lang);
  if (!pending) {
    pending = api.skillChoices(lang).then((response) => response.skills);
    loaded.set(lang, pending);
    // Si falla, la próxima vez se vuelve a pedir.
    pending.catch(() => loaded.delete(lang));
  }
  return pending;
}

/**
 * Las habilidades con las que empieza esa clase (7-12-2026): quien empieza de
 * cero no sabe escribir el nombre de la suya, pero sí reconocerla entre tres.
 * Devuelve [] mientras carga, si falla o si la clase no tiene lista.
 */
export function useStarterSkills(characterClass: string | null | undefined): SkillChoice[] {
  const choices = useSkillChoices();
  return useMemo(() => (choices ? starterSkills(choices, characterClass) : []), [choices, characterClass]);
}

/** Cómo se juega lo que da el arma con la que empieza esa clase; null mientras carga o si la clase no tiene lista. */
export function useClassStyle(characterClass: string | null | undefined): ClassStyle | null {
  const { lang } = useLang();
  const choices = useSkillChoices();
  return useMemo(() => (choices ? classStyle(choices, characterClass, lang) : null), [choices, characterClass, lang]);
}

/** Lo mismo para varias clases a la vez, para compararlas; las que no tienen lista no salen. */
export function useClassStyles(classes: readonly string[]): Array<{ characterClass: string; style: ClassStyle }> {
  const { lang } = useLang();
  const choices = useSkillChoices();
  return useMemo(() => {
    if (!choices) return [];
    return classes.flatMap((characterClass) => {
      const style = classStyle(choices, characterClass, lang);
      return style ? [{ characterClass, style }] : [];
    });
  }, [choices, classes, lang]);
}

/**
 * El nombre de una habilidad en el idioma de la web. Un personaje traído de
 * PoB2 (o el ejemplo) las guarda en inglés, y la tarjeta de al lado, el árbol,
 * ya las dice en español. Lo que no está en la lista se deja como viene.
 */
export function useSkillDisplayName(): (name: string) => string {
  const choices = useSkillChoices();
  return useMemo(() => {
    const byAlias = new Map((choices ?? []).map((skill) => [skill.alias.trim().toLowerCase(), skill.name]));
    return (name: string) => byAlias.get(name.trim().toLowerCase()) ?? name;
  }, [choices]);
}

/** La lista del idioma de la web, o null mientras carga o si falla. */
function useSkillChoices(): SkillChoice[] | null {
  const { lang } = useLang();
  const [choices, setChoices] = useState<{ lang: string; skills: SkillChoice[] } | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadSkillChoices(lang)
      .then((skills) => {
        if (!cancelled) setChoices({ lang, skills });
      })
      .catch(() => {
        // Sin la lista se sigue pudiendo escribir la habilidad a mano.
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);
  return choices?.lang === lang ? choices.skills : null;
}
