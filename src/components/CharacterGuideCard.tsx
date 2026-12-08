import type { ReactNode } from "react";
import { ChevronDown, Gem, Network, Route, Swords } from "lucide-react";
import type { CharacterProfile } from "@shared/domain.js";
import { classInSpanish } from "@shared/classNames.js";
import { exportClassName } from "@shared/passiveTree.js";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSkillDisplayName } from "@/hooks/useStarterSkills";
import { texts, useLang, useText } from "@/i18n/lang";

const TEXT = texts(
  {
    title: (className: string | null) => (className ? `Guía de tu ${className.toLocaleLowerCase("es")}` : "Guía de tu personaje"),
    lead: "Lo de tu personaje, en tres pasos. La ruta de cada acto va aparte, en «Actos».",
    skills: "Tus habilidades",
    noSkills: "Aún no has elegido ninguna.",
    main: "principal",
    pickSkills: "Elegir habilidades",
    changeSkills: "Cambiar habilidades",
    closeSkills: "Cerrar",
    tree: "Tu árbol de pasivas",
    treeHelp: "Por dónde ir, punto a punto, y por qué.",
    seeTree: "Ver mi camino",
    gems: "Tus gemas de asistencia",
    gemsHelp: "Cuál poner en cada habilidad.",
    seeGems: "Ver cuál pongo",
    foundPiece: "¿Has encontrado una pieza?",
    comparePiece: "Compara una pieza",
  },
  {
    title: (className: string | null) => (className ? `Your ${className.toLowerCase()} guide` : "Your character guide"),
    lead: "Your character, in three steps. Each act's route is separate, under “Acts”.",
    skills: "Your skills",
    noSkills: "You haven't picked any yet.",
    main: "main",
    pickSkills: "Pick skills",
    changeSkills: "Change skills",
    closeSkills: "Close",
    tree: "Your passive tree",
    treeHelp: "Where to go, point by point, and why.",
    seeTree: "See my path",
    gems: "Your support gems",
    gemsHelp: "Which one to put on each skill.",
    seeGems: "See which one",
    foundPiece: "Found an item?",
    comparePiece: "Compare an item",
  },
);

interface CharacterGuideCardProps {
  profile: CharacterProfile;
  /** ¿Está abierto «Monta tu build» dentro del paso 1? */
  buildOpen: boolean;
  onBuildOpenChange: (open: boolean) => void;
  /** «Monta tu build», ya montado: se pinta dentro del paso 1 cuando está abierto. */
  buildSlot: ReactNode;
  onSeeTree: () => void;
  onSeeGems: () => void;
  /** «Compara una pieza»: una línea al pie, fuera de los tres pasos. */
  onComparePiece?: () => void;
  className?: string;
}

/*
 * Los tres botones llevan `data-mascot-lift`: en un PC quedan a la derecha,
 * justo donde descansa la mascota, que sube para no taparlos.
 */
function Step({
  number,
  icon,
  title,
  children,
  action,
}: {
  number: number;
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 border-t border-border/60 pt-3 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
          {number}
        </span>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            {icon}
            {title}
          </p>
          <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
        </div>
      </div>
      <div className="shrink-0 pl-9 sm:pl-0">{action}</div>
    </li>
  );
}

/**
 * «Guía de tu guerrero» (7-12-2026). El hermano de Luis, en el móvil: «pones
 * personaje, guía, pero la guía es la del acto, no la del personaje». Las
 * piezas existían (elegir habilidades, el árbol, las asistencias) pero
 * repartidas y sin nombre común. Aquí van juntas, arriba y en orden.
 */
export function CharacterGuideCard({
  profile,
  buildOpen,
  onBuildOpenChange,
  buildSlot,
  onSeeTree,
  onSeeGems,
  onComparePiece,
  className,
}: CharacterGuideCardProps) {
  const t = useText(TEXT);
  // «Desconocida» y las clases que la web aún no conoce no se nombran en el título.
  // La clase se dice en el idioma de la web: un personaje traído de PoB2 la guarda en
  // inglés («Mercenary») y uno creado aquí, en español («Guerrero»).
  const { lang } = useLang();
  const exportedClass = exportClassName(profile.characterClass);
  const className_ = exportedClass === null ? null : lang === "es" ? classInSpanish(exportedClass) : exportedClass;
  const skillName = useSkillDisplayName();
  const skills = profile.skills
    .map((setup) => (setup.mainSkill || setup.label || "").trim())
    .filter(Boolean)
    .map(skillName);
  return (
    <section
      id="guia-personaje"
      className={cn("rounded-xl border border-primary/30 bg-card p-4 sm:p-5", className)}
      aria-labelledby="guia-personaje-titulo"
      data-testid="guia-personaje"
    >
      <h2 id="guia-personaje-titulo" className="flex items-center gap-2 text-lg font-semibold text-foreground">
        <Route className="size-5 shrink-0 text-primary" aria-hidden="true" />
        {t.title(className_)}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t.lead}</p>
      <ol className="mt-3 flex flex-col gap-3">
        <Step
          number={1}
          icon={<Swords className="size-4 shrink-0 text-primary" aria-hidden="true" />}
          title={t.skills}
          action={
            <Button
              type="button"
              size="sm"
              variant={skills.length === 0 && !buildOpen ? "default" : "outline"}
              aria-expanded={buildOpen}
              onClick={() => onBuildOpenChange(!buildOpen)}
              data-testid="guia-personaje-habilidades" data-mascot-lift
            >
              {buildOpen ? t.closeSkills : skills.length === 0 ? t.pickSkills : t.changeSkills}
              <ChevronDown className={cn("size-4 transition-transform", buildOpen && "rotate-180")} aria-hidden="true" />
            </Button>
          }
        >
          {skills.length === 0 ? (
            t.noSkills
          ) : (
            <span data-testid="guia-personaje-lista">
              {skills.slice(0, 4).map((name, index) => (
                <span key={`${name}-${index}`}>
                  {index > 0 ? ", " : ""}
                  <span className="text-foreground/90">{name}</span>
                  {index === 0 && skills.length > 1 ? ` (${t.main})` : ""}
                </span>
              ))}
              {skills.length > 4 ? "…" : ""}
            </span>
          )}
        </Step>
        {buildOpen && <li className="list-none">{buildSlot}</li>}
        <Step
          number={2}
          icon={<Network className="size-4 shrink-0 text-primary" aria-hidden="true" />}
          title={t.tree}
          action={
            <Button
              type="button"
              size="sm"
              variant={skills.length > 0 ? "default" : "outline"}
              onClick={onSeeTree}
              data-testid="guia-personaje-arbol" data-mascot-lift
            >
              {t.seeTree}
            </Button>
          }
        >
          {t.treeHelp}
        </Step>
        <Step
          number={3}
          icon={<Gem className="size-4 shrink-0 text-primary" aria-hidden="true" />}
          title={t.gems}
          action={
            <Button type="button" size="sm" variant="outline" onClick={onSeeGems} data-testid="guia-personaje-gemas" data-mascot-lift>
              {t.seeGems}
            </Button>
          }
        >
          {t.gemsHelp}
        </Step>
      </ol>
      {onComparePiece && (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border/60 pt-3 text-sm text-muted-foreground">
          {t.foundPiece}
          <Button type="button" size="sm" variant="outline" onClick={onComparePiece} data-testid="abrir-me-sirve">
            {t.comparePiece}
          </Button>
        </p>
      )}
    </section>
  );
}
