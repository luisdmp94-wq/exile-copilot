import { useEffect, useRef, useState } from "react";
import { Loader2, UserRoundPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { canonicalSkillName, isKnownSkillName, sameSkillName } from "@/lib/skillNames";
import { StarterSkillButtons } from "@/components/StarterSkillButtons";
import { MentorMini } from "@/components/ContextualMentor";
import { useClassStyle, useClassStyles, useStarterSkills } from "@/hooks/useStarterSkills";
import { GROUP_LABEL, announcedStartFor, isSpellGroup } from "@shared/skillChoice.js";
import { texts, useLang, useText } from "@/i18n/lang";

/**
 * Clases que se pueden jugar hoy, tal como las nombra el cliente en español.
 *
 * Duelista y Sombra llegan con la 1.0 (11-12-2026). Templario y Merodeador
 * existen en el árbol oficial, pero sin ninguna ascendencia: están reservadas
 * y aún no se pueden elegir (comprobado el 18-11-2026 en
 * grindinggear/poe2-skilltree-export y en poe2db). Se añaden aquí cuando el
 * juego las abra.
 */
export const CHARACTER_CLASSES = [
  "Bruja",
  "Hechicera",
  "Guerrero",
  "Monje",
  "Mercenario",
  "Exploradora",
  "Cazadora",
  "Druida",
  "Duelista",
  "Sombra",
] as const;

/** Las mismas clases con su nombre en el cliente en inglés. */
const CLASS_EN: Record<(typeof CHARACTER_CLASSES)[number], string> = {
  Bruja: "Witch",
  Hechicera: "Sorceress",
  Guerrero: "Warrior",
  Monje: "Monk",
  Mercenario: "Mercenary",
  Exploradora: "Ranger",
  Cazadora: "Huntress",
  Druida: "Druid",
  Duelista: "Duelist",
  Sombra: "Shadow",
};

/** La clase guardada (en cualquiera de los dos idiomas) → su nombre en español, que es el que usa el formulario. */
function classId(stored: string): string {
  if ((CHARACTER_CLASSES as readonly string[]).includes(stored)) return stored;
  return CHARACTER_CLASSES.find((option) => CLASS_EN[option].toLowerCase() === stored.trim().toLowerCase()) ?? "";
}

const TEXT = texts(
  {
    completeTitle: "Completa tu personaje",
    newTitle: "Tu personaje, en tres datos",
    completeLead: "Solo falta esto. El equipo y lo demás que ya tenías se quedan como están.",
    newLead: "Con esto te digo por dónde ir en el árbol de pasivas y qué te frena. El equipo lo añades cuando quieras.",
    pickClass: "Elige la clase de tu personaje.",
    needLevel: "Pon tu nivel: sin él no puedo decirte qué te frena.",
    badLevel: "El nivel va de 1 a 100.",
    defaultName: (className: string) => `Mi ${className.toLocaleLowerCase("es")}`,
    myCharacter: "Mi personaje",
    classLegend: "1. Clase",
    classGroup: "Clase del personaje",
    buildLabel: "Tu build en una frase (opcional)",
    buildPlaceholder: "Ej.: brujo de caos con esbirros",
    buildHelp: "Di con qué haces daño (caos, fuego, hielo, rayo o físico) y si llevas esbirros. Es lo que más me ayuda.",
    skillsLabel: "3. Tus habilidades",
    typeAndEnter: "Escribe una habilidad",
    // Con qué empieza la clase y cómo se juega, contado en los datos del juego (grupos de tallado y etiquetas).
    classPick: "Toca una clase y te cuento con qué empieza.",
    classIntro: (start: string, spells: boolean, count: number, traits: string) =>
      spells
        ? `Empieza con habilidades de ${start} (sin arma fija). Hay ${count}: sobre todo ${traits}.`
        : `Empieza con ${start}. Hay ${count} habilidades de ${start}: sobre todo ${traits}.`,
    // La segunda arma de la clase (las trampas de la Sombra).
    classAlso: (weapon: string, count: number) => ` Además tiene ${count} habilidades de ${weapon}.`,
    // Una clase anunciada, hasta que el juego traiga sus habilidades: lo que dice la web oficial y nada más.
    classIntroNew: (start: string) =>
      `Empieza con ${start}. Es nueva de la 1.0 y aún no tengo sus habilidades: llegan con los datos del parche.`,
    compareRowNew: (start: string) => `con ${start}: nueva de la 1.0`,
    levelExample: "Ej.: 9",
    and: "y",
    compareAll: (count: number) => `¿No sabes cuál? Compara las ${count}`,
    compareRow: (start: string, spells: boolean, traits: string) => (spells ? `sin arma fija (${start}): ${traits}` : `con ${start}: ${traits}`),
    // «¿Cómo quieres que sea tu build?»: se contesta eligiendo entre las primeras de la clase, que dicen en qué se distinguen.
    styleLabel: "3. ¿Cómo quieres jugar?",
    starterHint: "Son las primeras habilidades de tu clase. Toca la que más te guste, o déjalo para luego: se cambia cuando quieras.",
    starterGroup: "Habilidades de inicio de tu clase",
    otherSkill: "¿Llevas otra? Escríbela",
    add: "Añadir",
    skillsList: "Habilidades del personaje",
    unknownSkill: (names: string) =>
      `No reconozco ${names}. Mira que esté escrita como en el juego. Puedes guardarla igual.`,
    remove: (name: string) => `Quitar ${name}`,
    name: "Nombre (opcional)",
    level: "2. Tu nivel",
    levelHelp: "Lo ves en el juego, en la hoja del personaje (tecla C).",
    fullForm: "Prefiero el formulario completo",
    save: "Guardar",
    saveCharacter: "Guardar personaje",
  },
  {
    completeTitle: "Complete your character",
    newTitle: "Your character, in three answers",
    completeLead: "Just this is missing. Your gear and everything else you had stay as they are.",
    newLead: "With this I'll show you where to go on the passive tree and what's holding you back. You can add your gear whenever you like.",
    pickClass: "Pick your character's class.",
    needLevel: "Enter your level: without it I can't tell what's holding you back.",
    badLevel: "Level goes from 1 to 100.",
    defaultName: (className: string) => `My ${className}`,
    myCharacter: "My character",
    classLegend: "1. Class",
    classGroup: "Character class",
    buildLabel: "Your build in one sentence (optional)",
    buildPlaceholder: "E.g. chaos warlock with minions",
    buildHelp: "Say what you deal damage with (chaos, fire, cold, lightning or physical) and whether you use minions. That helps me most.",
    skillsLabel: "3. Your skills",
    typeAndEnter: "Type a skill",
    classPick: "Tap a class and I'll tell you what it starts with.",
    classIntro: (start: string, spells: boolean, count: number, traits: string) =>
      spells
        ? `Starts with ${start} skills (no fixed weapon). There are ${count}: mostly ${traits}.`
        : `Starts with a ${start}. There are ${count} ${start} skills: mostly ${traits}.`,
    classAlso: (weapon: string, count: number) => ` It also has ${count} ${weapon} skills.`,
    classIntroNew: (start: string) =>
      `Starts with ${start}. It's new in 1.0 and I don't have its skills yet: they arrive with the patch data.`,
    compareRowNew: (start: string) => `with ${start}: new in 1.0`,
    levelExample: "E.g. 9",
    and: "and",
    compareAll: (count: number) => `Not sure which? Compare all ${count}`,
    compareRow: (start: string, spells: boolean, traits: string) => (spells ? `no fixed weapon (${start}): ${traits}` : `with a ${start}: ${traits}`),
    styleLabel: "3. How do you want to play?",
    starterHint: "These are your class's first skills. Tap the one you like most, or leave it for later: you can change it any time.",
    starterGroup: "Your class's starting skills",
    otherSkill: "Using another one? Type it",
    add: "Add",
    skillsList: "Character skills",
    unknownSkill: (names: string) =>
      `I don't recognise ${names}. Check it's written as in the game. You can still save it.`,
    remove: (name: string) => `Remove ${name}`,
    name: "Name (optional)",
    level: "2. Your level",
    levelHelp: "You can see it in the game, on the character sheet (C key).",
    fullForm: "I'd rather use the full form",
    save: "Save",
    saveCharacter: "Save character",
  },
);

const MAX_SKILLS = 8;
const GEM_CARD_STORAGE_KEY = "exile-copilot:asistencia";

export interface QuickCharacterInput {
  name: string;
  characterClass: string;
  /** null = el jugador no lo ha dicho todavía. */
  level: number | null;
  archetype: string;
  skills: string[];
}

/** Las habilidades que el jugador ya escribió en la tarjeta de gemas, si las hay. */
function rememberedSkills(): string[] {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(GEM_CARD_STORAGE_KEY) ?? "null",
    ) as { mySkills?: unknown } | null;
    return Array.isArray(parsed?.mySkills)
      ? parsed.mySkills
          .filter(
            (name): name is string =>
              typeof name === "string" && name.trim() !== "",
          )
          .slice(0, MAX_SKILLS)
      : [];
  } catch {
    return [];
  }
}

interface QuickCharacterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Con datos de partida, el diálogo completa un personaje que ya existe (por
   * ejemplo, uno creado al pegar un objeto) en vez de crear otro.
   */
  initial?: QuickCharacterInput | null;
  saving: boolean;
  /** Devuelve true cuando el personaje ha quedado guardado. */
  onCreate: (input: QuickCharacterInput) => Promise<boolean>;
  /** Abre el formulario completo del Expediente, para quien lo prefiera. */
  onOpenFullEditor: () => void;
}

/**
 * Alta corta de personaje: clase, una frase con la build y las habilidades.
 * Guarda un personaje normal del Expediente; el resto de campos se quedan en
 * blanco y se pueden completar después en el formulario de siempre.
 */
export function QuickCharacterDialog({
  open,
  onOpenChange,
  initial = null,
  saving,
  onCreate,
  onOpenFullEditor,
}: QuickCharacterDialogProps) {
  const t = useText(TEXT);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] overflow-y-auto sm:max-w-lg"
        data-testid="alta-rapida"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserRoundPlus className="size-5 text-primary" aria-hidden="true" />
            {initial ? t.completeTitle : t.newTitle}
          </DialogTitle>
          <DialogDescription>
            {initial ? t.completeLead : t.newLead}
          </DialogDescription>
        </DialogHeader>
        {/* El formulario se monta al abrir: así empieza limpio cada vez. */}
        <QuickCharacterForm
          initial={initial}
          saving={saving}
          onCreate={onCreate}
          onOpenFullEditor={onOpenFullEditor}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

interface QuickCharacterFormProps {
  initial: QuickCharacterInput | null;
  saving: boolean;
  onCreate: (input: QuickCharacterInput) => Promise<boolean>;
  onOpenFullEditor: () => void;
  onDone: () => void;
}

function QuickCharacterForm({
  initial,
  saving,
  onCreate,
  onOpenFullEditor,
  onDone,
}: QuickCharacterFormProps) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const [name, setName] = useState(initial?.name ?? "");
  // Se elige por el nombre en español; se guarda el del idioma de la web.
  const [characterClass, setCharacterClass] = useState(() => classId(initial?.characterClass ?? ""));
  const shownClass = (option: string) =>
    lang === "en" ? (CLASS_EN[option as (typeof CHARACTER_CLASSES)[number]] ?? option) : option;
  const [level, setLevel] = useState(initial?.level ? String(initial.level) : "");
  const [archetype, setArchetype] = useState(initial?.archetype ?? "");
  // Empieza con las habilidades del personaje o, si no tiene, con las que el
  // jugador ya escribió en la tarjeta de gemas.
  const [skills, setSkills] = useState<string[]>(() =>
    initial && initial.skills.length > 0 ? initial.skills.slice(0, MAX_SKILLS) : rememberedSkills(),
  );
  const [draftSkill, setDraftSkill] = useState("");
  const [skillNames, setSkillNames] = useState<string[]>([]);
  // Los nombres en el otro idioma: quien juega con el cliente en español puede
  // usar la web en inglés (y al revés), y su habilidad tiene que reconocerse.
  const [otherLangNames, setOtherLangNames] = useState<string[]>([]);
  // El aviso sale junto al dato que falta: en el móvil el botón de guardar queda lejos del nivel.
  const [error, setErrorState] = useState<{ field: "class" | "level"; message: string } | null>(null);
  const setError = (message: string | null, field: "class" | "level" = "class") => setErrorState(message === null ? null : { field, message });
  const levelInput = useRef<HTMLInputElement>(null);
  const failLevel = (message: string) => {
    setError(message, "level");
    levelInput.current?.focus();
    levelInput.current?.scrollIntoView({ block: "center" });
  };
  // Quien empieza de cero no sabe escribir su habilidad: se le enseñan las de inicio de su clase.
  const starters = useStarterSkills(characterClass || null);
  const style = useClassStyle(characterClass || null);
  const joinTraits = (traits: readonly string[]) =>
    traits.length > 1 ? `${traits.slice(0, -1).join(", ")} ${t.and} ${traits[traits.length - 1]}` : (traits[0] ?? "");
  const styleTraits = style ? joinTraits(style.traits) : "";
  const allStyles = useClassStyles(CHARACTER_CLASSES);
  // Las clases nuevas que aún no tienen lista: se presentan con lo que dice la web oficial.
  const announcedStart = style ? null : announcedStartFor(characterClass || null, lang);
  const announcedClasses = CHARACTER_CLASSES.flatMap((option) => {
    const start = announcedStartFor(option, lang);
    return start ? [{ characterClass: option, start }] : [];
  });
  const errorLine = (field: "class" | "level") =>
    error?.field === field ? (
      <p className="mt-2 text-sm text-rose-300" role="alert" data-testid="alta-error">
        {error.message}
      </p>
    ) : null;

  useEffect(() => {
    let cancelled = false;
    api
      .gemSkills(lang)
      .then((response) => {
        if (!cancelled)
          setSkillNames(
            response.skills
              .map((item) => item.name)
              .sort((a, b) => a.localeCompare(b, lang)),
          );
      })
      .catch(() => {
        // Sin la lista se puede seguir escribiendo el nombre a mano.
      });
    api
      .gemSkills(lang === "en" ? "es" : "en")
      .then((response) => {
        if (!cancelled) setOtherLangNames(response.skills.map((item) => item.name));
      })
      .catch(() => {
        // Sin esta lista solo se reconocen los nombres del idioma de la web.
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  /** «killing palm» → «Killing Palm»: como lo escribe el juego, si la web la conoce. */
  const asInGame = (typed: string) => canonicalSkillName(typed, skillNames, otherLangNames);

  const addSkill = () => {
    const next = asInGame(draftSkill);
    if (!next) return;
    if (!skills.some((item) => sameSkillName(item, next)) && skills.length < MAX_SKILLS) {
      setSkills([...skills, next]);
    }
    setDraftSkill("");
  };

  /** Las elegidas que no son un botón de inicio: esas se enseñan como etiqueta, para poder quitarlas. */
  const typedSkills = skills.filter(
    (item) => !starters.some((skill) => sameSkillName(item, skill.name) || sameSkillName(item, skill.alias)),
  );

  /** Habilidades que la web no conoce: se avisa sin impedir guardarlas. */
  const unknownSkills =
    skillNames.length === 0 ? [] : skills.filter((item) => !isKnownSkillName(item, skillNames, otherLangNames));

  const submit = async () => {
    if (!characterClass) {
      setError(t.pickClass);
      return;
    }
    // El nivel es obligatorio: sin él la web guardaba el personaje y acto seguido
    // decía «faltan datos» (25-11-2026).
    if (level.trim() === "") {
      failLevel(t.needLevel);
      return;
    }
    const parsedLevel = Number(level);
    if (!Number.isInteger(parsedLevel) || parsedLevel < 1 || parsedLevel > 100) {
      failLevel(t.badLevel);
      return;
    }
    const pending = asInGame(draftSkill);
    // Las que venían de antes (o se añadieron sin la lista cargada) también se
    // guardan como las escribe el juego.
    const listed = skills.map(asInGame);
    const allSkills =
      pending && !listed.some((item) => sameSkillName(item, pending)) && listed.length < MAX_SKILLS
        ? [...listed, pending]
        : listed;
    setError(null);
    const saved = await onCreate({
      name: name.trim() || t.defaultName(shownClass(characterClass)),
      characterClass: shownClass(characterClass),
      level: parsedLevel,
      archetype: archetype.trim(),
      skills: allSkills,
    });
    if (saved) onDone();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset>
        <legend className="text-sm font-medium text-foreground">
          {t.classLegend}
        </legend>
        <div
          className="mt-2 flex flex-wrap gap-1.5"
          role="group"
          aria-label={t.classGroup}
        >
          {CHARACTER_CLASSES.map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={characterClass === option ? "default" : "outline"}
              aria-pressed={characterClass === option}
              onClick={() => {
                setCharacterClass(option);
                setError(null);
              }}
              data-testid={`alta-clase-${option}`}
            >
              {shownClass(option)}
            </Button>
          ))}
        </div>
        {/* La mascota presenta la clase al tocarla, y deja compararlas todas sin salir de aquí. */}
        <div className="mt-3 flex items-start gap-2.5" data-testid="alta-mascota">
          <MentorMini />
          <div className="min-w-0 flex-1 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-foreground/85">
            <div aria-live="polite">
              {characterClass === "" ? (
                <p className="text-muted-foreground">{t.classPick}</p>
              ) : style && styleTraits !== "" ? (
                <p data-testid="alta-con-que-empieza">
                  {t.classIntro(GROUP_LABEL[lang][style.group] ?? style.group, isSpellGroup(style.group), style.count, styleTraits)}
                  {style.also && t.classAlso(GROUP_LABEL[lang][style.also.group] ?? style.also.group, style.also.count)}
                </p>
              ) : (
                announcedStart && <p data-testid="alta-con-que-empieza">{t.classIntroNew(announcedStart)}</p>
              )}
            </div>
            {allStyles.length > 1 && (
              <details className="mt-1" data-testid="alta-comparar-clases">
                <summary className="cursor-pointer text-primary">{t.compareAll(allStyles.length + announcedClasses.length)}</summary>
                <ul className="mt-1.5 space-y-1">
                  {allStyles.map((row) => (
                    <li key={row.characterClass}>
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={() => {
                          setCharacterClass(row.characterClass);
                          setError(null);
                        }}
                      >
                        <span className="font-semibold text-foreground">{shownClass(row.characterClass)}</span>{" "}
                        <span className="text-muted-foreground">
                          {t.compareRow(GROUP_LABEL[lang][row.style.group] ?? row.style.group, isSpellGroup(row.style.group), joinTraits(row.style.traits))}
                        </span>
                      </button>
                    </li>
                  ))}
                  {announcedClasses.map((row) => (
                    <li key={row.characterClass}>
                      <button
                        type="button"
                        className="text-left hover:underline"
                        onClick={() => {
                          setCharacterClass(row.characterClass);
                          setError(null);
                        }}
                      >
                        <span className="font-semibold text-foreground">{shownClass(row.characterClass)}</span>{" "}
                        <span className="text-muted-foreground">{t.compareRowNew(row.start)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        </div>
        {errorLine("class")}
      </fieldset>

      <div>
        <Label htmlFor="alta-nivel" className="text-sm font-medium text-foreground">
          {t.level}
        </Label>
        <Input
          id="alta-nivel"
          ref={levelInput}
          value={level}
          inputMode="numeric"
          maxLength={3}
          onChange={(event) => {
            setLevel(event.target.value.replace(/[^\d]/g, ""));
            setError(null);
          }}
          placeholder={t.levelExample}
          className="mt-2 w-24"
          data-testid="alta-nivel"
        />
        <p className="mt-1 text-xs text-muted-foreground">{t.levelHelp}</p>
        {errorLine("level")}
      </div>

      <div>
        <Label
          htmlFor="alta-habilidad"
          className="text-sm font-medium text-foreground"
        >
          {starters.length > 0 ? t.styleLabel : t.skillsLabel}
        </Label>
        {starters.length > 0 && (
          <>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t.starterHint}</p>
            <div className="mt-2">
              <StarterSkillButtons
                skills={starters}
                label={t.starterGroup}
                testId="alta-habilidades-inicio"
                isPicked={(skill) => skills.some((item) => sameSkillName(item, skill.name) || sameSkillName(item, skill.alias))}
                onPick={(skill) => {
                  const same = (item: string) => sameSkillName(item, skill.name) || sameSkillName(item, skill.alias);
                  if (skills.some(same)) setSkills(skills.filter((item) => !same(item)));
                  else if (skills.length < MAX_SKILLS) setSkills([...skills, skill.name]);
                }}
              />
            </div>
          </>
        )}
        <div className="mt-2 flex gap-2">
          <Input
            id="alta-habilidad"
            list="alta-habilidades"
            value={draftSkill}
            onChange={(event) => setDraftSkill(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addSkill();
              }
            }}
            placeholder={starters.length > 0 ? t.otherSkill : t.typeAndEnter}
            autoComplete="off"
            data-testid="alta-habilidad"
          />
          <Button
            type="button"
            variant="outline"
            onClick={addSkill}
            data-testid="alta-anadir-habilidad"
          >
            {t.add}
          </Button>
        </div>
        <datalist id="alta-habilidades">
          {skillNames.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
        {typedSkills.length > 0 && (
          <ul
            className="mt-2 flex flex-wrap gap-1.5"
            aria-label={t.skillsList}
            data-testid="alta-lista-habilidades"
          >
            {typedSkills.map((item) => (
              <li
                key={item}
                className="flex items-center gap-1 rounded-full bg-secondary/70 py-0.5 pl-2.5 pr-1 text-sm"
              >
                {item}
                <button
                  type="button"
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                  aria-label={t.remove(item)}
                  onClick={() =>
                    setSkills(skills.filter((skill) => skill !== item))
                  }
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {unknownSkills.length > 0 && (
          <p className="mt-2 text-xs leading-relaxed text-amber-200/90" data-testid="alta-habilidad-desconocida">
            {t.unknownSkill(unknownSkills.map((item) => `«${item}»`).join(", "))}
          </p>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label
            htmlFor="alta-nombre"
            className="text-xs text-muted-foreground"
          >
            {t.name}
          </Label>
          <Input
            id="alta-nombre"
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            placeholder={
              characterClass ? t.defaultName(shownClass(characterClass)) : t.myCharacter
            }
            className="mt-1"
            data-testid="alta-nombre"
          />
        </div>
        <div>
          <Label htmlFor="alta-build" className="text-xs text-muted-foreground">
            {t.buildLabel}
          </Label>
          <Input
            id="alta-build"
            value={archetype}
            maxLength={200}
            onChange={(event) => setArchetype(event.target.value)}
            placeholder={t.buildPlaceholder}
            className="mt-1"
            data-testid="alta-build"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="min-h-9 py-1.5 text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
          onClick={onOpenFullEditor}
          data-testid="alta-rapida-completo"
        >
          {t.fullForm}
        </button>
        <Button type="submit" disabled={saving} data-testid="alta-guardar">
          {saving && (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          )}
          {initial ? t.save : t.saveCharacter}
        </Button>
      </div>
    </form>
  );
}
