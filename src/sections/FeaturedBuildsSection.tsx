import { useState } from "react";
import {
  ChevronDown,
  BookOpenCheck,
  Check,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Target,
} from "lucide-react";
import {
  localizeFeaturedBuild,
  type FeaturedBuild,
  type FeaturedBuildCategory,
  type FeaturedBuildsResponse,
} from "@shared/featuredBuilds.js";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { texts, useLang, useText } from "@/i18n/lang";

const TEXT = texts(
  {
    categories: {
      starter: "Para empezar",
      mapping: "Mapeo",
      bossing: "Jefes",
      survival: "Supervivencia",
      budget: "Calidad/precio",
      ssf: "SSF",
    } as Record<FeaturedBuildCategory, string>,
    budgets: {
      low: "Presupuesto bajo",
      medium: "Presupuesto medio",
      high: "Presupuesto alto",
      unknown: "Coste sin verificar",
    } as Record<FeaturedBuild["budgetBand"], string>,
    externalSource: "fuente externa",
    title: "10 builds destacadas",
    verifiedCount: (count: number, slots: number) => `${count} / ${slots} verificadas`,
    tenSlots: "10 plazas",
    noneYet: (league: string, patch: string) =>
      `Aún no hay builds aprobadas para ${league} · ${patch}. No reutilizamos builds de otro parche.`,
    criteria: "Criterios de entrada",
    reviewNote: (date: string) =>
      `Revisión: ${date}. Elegir una build nunca sustituye tu personaje actual.`,
    editorial: "Una selección editorial por utilidad, no una clasificación universal.",
    loadError: "No se pudo cargar la selección",
    retry: "Reintentar",
    verified: "Verificada",
    limit: "Límite:",
    howToPlay: "Cómo se juega, paso a paso",
    useAsTarget: "Usar como objetivo",
    isTarget: "Es tu objetivo",
    yourClass: "Tu clase",
    classFirst: (name: string) => `Primero, las de tu clase (${name}).`,
    targetSaved: (name: string) => `Objetivo guardado: ${name}.`,
    targetUse: "Lo tengo en cuenta al aconsejarte en Personaje y en Crafting. Tu personaje no cambia.",
    goToCharacter: "Ver qué mejorar ahora",
    showAll: (count: number) => `Ver las ${count} builds`,
    openSourceAria: (label: string, author: string, host: string) => `Abrir ${label} de ${author} en ${host}`,
    source: "Fuente",
    reviewedOn: (date: string) =>
      `Selección revisada el ${date}. Una build se importa como plan de destino; tu personaje actual permanece intacto.`,
  },
  {
    categories: {
      starter: "Starter",
      mapping: "Mapping",
      bossing: "Bossing",
      survival: "Survival",
      budget: "Good value",
      ssf: "SSF",
    } as Record<FeaturedBuildCategory, string>,
    budgets: {
      low: "Low budget",
      medium: "Medium budget",
      high: "High budget",
      unknown: "Cost not verified",
    } as Record<FeaturedBuild["budgetBand"], string>,
    externalSource: "external source",
    title: "10 featured builds",
    verifiedCount: (count: number, slots: number) => `${count} / ${slots} verified`,
    tenSlots: "10 slots",
    noneYet: (league: string, patch: string) =>
      `No approved builds yet for ${league} · ${patch}. We don't reuse builds from another patch.`,
    criteria: "How builds get in",
    reviewNote: (date: string) =>
      `Reviewed: ${date}. Picking a build never replaces your current character.`,
    editorial: "An editorial pick based on usefulness, not a universal ranking.",
    loadError: "Couldn't load the picks",
    retry: "Try again",
    verified: "Verified",
    limit: "Limit:",
    howToPlay: "How to play it, step by step",
    useAsTarget: "Use as target",
    isTarget: "It's your target",
    yourClass: "Your class",
    classFirst: (name: string) => `Your class first (${name}).`,
    targetSaved: (name: string) => `Target saved: ${name}.`,
    targetUse: "I keep it in mind when I advise you in Character and in Crafting. Your character doesn't change.",
    goToCharacter: "See what to improve now",
    showAll: (count: number) => `Show all ${count} builds`,
    openSourceAria: (label: string, author: string, host: string) => `Open ${label} by ${author} on ${host}`,
    source: "Source",
    reviewedOn: (date: string) =>
      `Picks reviewed on ${date}. A build is imported as a target plan; your current character stays as it is.`,
  },
);

function sourceHost(url: string, fallback: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return fallback;
  }
}

interface FeaturedBuildsSectionProps {
  result: FeaturedBuildsResponse | null;
  loading: boolean;
  error: string | null;
  onReload: () => void;
  onUseAsTarget: (build: FeaturedBuild) => void;
  /** Clase del personaje cargado: sus builds salen primero. */
  characterClass?: string | null;
  /** Nombre de la build objetivo actual, para que elegir una deje huella. */
  activeTargetName?: string | null;
  onOpenCharacter?: () => void;
}

/** En móvil, diez fichas son diez pantallas: se enseñan estas y un botón. */
const MOBILE_VISIBLE_BUILDS = 4;

const plain = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

export function FeaturedBuildsSection({
  result,
  loading,
  error,
  onReload,
  onUseAsTarget,
  characterClass = null,
  activeTargetName = null,
  onOpenCharacter,
}: FeaturedBuildsSectionProps) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const [showAll, setShowAll] = useState(false);
  const myClass = plain(characterClass);
  // El número (#3) es el puesto en la selección y no cambia; lo que cambia es
  // el orden en pantalla: primero las de la clase que ya juegas.
  const ranked = (result?.builds ?? []).map((entry, index) => ({
    entry,
    rank: index + 1,
    mine:
      myClass !== "" &&
      (plain(entry.characterClass) === myClass ||
        plain(localizeFeaturedBuild(entry, "en").characterClass) === myClass),
  }));
  const ordered = [...ranked.filter((build) => build.mine), ...ranked.filter((build) => !build.mine)];
  const hasMine = ordered.some((build) => build.mine);
  // El nombre de la clase, en el idioma de la web: el personaje puede traerla
  // en inglés («Mercenary») aunque la web esté en español.
  const firstMine = ordered.find((build) => build.mine);
  const myClassLabel = firstMine
    ? localizeFeaturedBuild(firstMine.entry, lang).characterClass
    : (characterClass?.trim() ?? "");
  const targetName = plain(activeTargetName);
  const targetBuild =
    targetName === ""
      ? null
      : (result?.builds ?? []).find(
          (entry) =>
            plain(entry.title) === targetName ||
            plain(localizeFeaturedBuild(entry, "en").title) === targetName,
        ) ?? null;
  const methodology = (lang === "en" ? result?.methodologyEn : undefined) ?? result?.methodology ?? [];
  if (!loading && !error && result && result.builds.length === 0) {
    return (
      <details
        className="group superficie-panel overflow-hidden"
        data-testid="featured-builds-section"
      >
        <summary className="flex min-h-20 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 marker:content-none sm:px-6">
          <span>
            <span className="dossier-title block text-xl font-semibold text-foreground">
              {t.title}
            </span>
          </span>
          <Badge
            variant="outline"
            className="shrink-0 border-primary/45 bg-primary/10 px-3 py-1 text-primary"
            data-testid="featured-builds-count"
          >
            {t.verifiedCount(0, result.slots)}
          </Badge>
        </summary>
        <div className="space-y-3 border-t border-border/70 px-5 py-4 sm:px-6">
          <p className="text-sm text-muted-foreground">
            {t.noneYet(result.league, result.patch)}
          </p>
          <details className="rounded-md border border-border/70 bg-background/35 px-4 py-2.5">
            <summary className="rotulo-seccion flex min-h-9 cursor-pointer list-none items-center gap-2 text-muted-foreground marker:content-none hover:text-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary/70" aria-hidden="true" />
              {t.criteria}
            </summary>
            <ul className="mt-3 space-y-2 border-t border-border/60 pt-3 text-sm text-muted-foreground">
              {methodology.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </details>
          <p className="text-xs text-muted-foreground">
            {t.reviewNote(result.selectionAsOf)}
          </p>
        </div>
      </details>
    );
  }

  return (
    <section className="superficie-panel overflow-hidden" data-testid="featured-builds-section">
      <header className="border-b border-border/70 px-6 py-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="dossier-title text-xl font-semibold text-foreground">
              {t.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {t.editorial}
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-primary/45 bg-primary/10 px-3 py-1 text-primary"
            data-testid="featured-builds-count"
          >
            {result ? t.verifiedCount(result.builds.length, result.slots) : t.tenSlots}
          </Badge>
        </div>
      </header>

      <div className="flex flex-col gap-5 p-6">
        {loading && (
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        )}

        {!loading && error && (
          <Alert variant="destructive">
            <AlertTitle>{t.loadError}</AlertTitle>
            <AlertDescription className="mt-2 flex flex-wrap items-center gap-3">
              <span>{error}</span>
              <Button type="button" size="sm" variant="outline" onClick={onReload}>
                <RefreshCw className="size-4" aria-hidden="true" />
                {t.retry}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Elegir una build deja huella: antes solo salía un aviso de tres segundos. */}
        {!loading && !error && targetBuild && (
          <div
            className="flex flex-col gap-3 rounded-md border border-primary/40 bg-primary/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
            role="status"
            data-testid="featured-builds-target"
          >
            <p className="min-w-0 text-sm">
              <span className="font-semibold text-foreground">
                {t.targetSaved(localizeFeaturedBuild(targetBuild, lang).title)}
              </span>{" "}
              <span className="text-muted-foreground">{t.targetUse}</span>
            </p>
            {onOpenCharacter && (
              <Button type="button" size="sm" className="shrink-0" onClick={onOpenCharacter}>
                {t.goToCharacter}
              </Button>
            )}
          </div>
        )}

        {!loading && !error && result && result.builds.length > 0 && hasMine && (
          <p className="-mb-2 text-sm text-muted-foreground" data-testid="featured-builds-class-first">
            {t.classFirst(myClassLabel)}
          </p>
        )}

        {!loading && !error && result && result.builds.length > 0 && (
          <div className="grid items-start gap-2 lg:grid-cols-2">
            {ordered.map(({ entry, rank, mine }, position) => {
              const build = localizeFeaturedBuild(entry, lang);
              const isTarget = targetBuild?.id === entry.id;
              return (
              <article
                key={build.id}
                data-target={isTarget ? "true" : undefined}
                className={`${!showAll && position >= MOBILE_VISIBLE_BUILDS ? "hidden sm:block" : "block"} overflow-hidden rounded-md border bg-background/40 ${
                  isTarget ? "border-primary/70 ring-1 ring-primary/40" : "border-border/80"
                }`}
              >
                {/* Aligerar (7-12-2026): cada build es una línea (puesto, nombre,
                    clase y para qué sirve). El porqué, el límite y los botones se
                    abren al tocarla; la elegida como objetivo sale abierta. */}
                <details className="group/build" open={isTarget || undefined} data-testid="featured-build">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
                    <span className="dossier-title w-9 shrink-0 text-xl text-primary">#{rank}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h3 className="text-base font-semibold leading-snug text-foreground">{build.title}</h3>
                        {mine && <span className="text-[11px] font-semibold text-primary">{t.yourClass}</span>}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {[build.characterClass, ...build.categories.map((category) => t.categories[category])].join(" · ")}
                      </span>
                    </span>
                    <ChevronDown
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-open/build:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="flex flex-col gap-3 border-t border-border/60 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="border-emerald-500/40 text-emerald-300">
                        <BookOpenCheck className="size-3.5" aria-hidden="true" />
                        {t.verified}
                      </Badge>
                      <Badge variant="outline">{t.budgets[build.budgetBand]}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {build.ascendancy ?? build.characterClass} · {build.mainSkills.join(" + ")}
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">{build.whyFeatured}</p>
                    <p className="text-xs text-amber-200/80">{t.limit} {build.caveats[0]}</p>
                    {build.playGuide && (
                      <details
                        className="group/guide rounded-md border border-border/70 bg-background/35"
                        data-testid="featured-build-guide"
                      >
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                          {t.howToPlay}
                          <ChevronDown
                            className="size-4 shrink-0 text-muted-foreground transition-transform group-open/guide:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <div className="space-y-4 border-t border-border/60 px-3 py-3">
                          {build.playGuide.map((stage) => (
                            <div key={stage.title}>
                              <h4 className="text-sm font-semibold text-primary">{stage.title}</h4>
                              <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
                                {stage.steps.map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={isTarget ? "secondary" : "default"}
                        aria-pressed={isTarget}
                        onClick={() => onUseAsTarget(build)}
                      >
                        {isTarget ? (
                          <Check className="size-4" aria-hidden="true" />
                        ) : (
                          <Target className="size-4" aria-hidden="true" />
                        )}
                        {isTarget ? t.isTarget : t.useAsTarget}
                      </Button>
                      <Button asChild type="button" size="sm" variant="outline">
                        <a
                          href={build.source.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={t.openSourceAria(
                            build.source.label,
                            build.source.author,
                            sourceHost(build.source.url, t.externalSource),
                          )}
                        >
                          <ExternalLink className="size-4" aria-hidden="true" />
                          {t.source} · {sourceHost(build.source.url, t.externalSource)}
                        </a>
                      </Button>
                    </div>
                  </div>
                </details>
              </article>
              );
            })}
          </div>
        )}

        {!loading && !error && result && result.builds.length > MOBILE_VISIBLE_BUILDS && !showAll && (
          <Button
            type="button"
            variant="outline"
            className="sm:hidden"
            onClick={() => setShowAll(true)}
            data-testid="featured-builds-show-all"
          >
            {t.showAll(result.builds.length)}
          </Button>
        )}

        {/* De dónde salen los porcentajes y por qué estas diez: a un clic. */}
        {result && result.builds.length > 0 && methodology.length > 0 && (
          <details
            className="rounded-md border border-border/70 bg-background/35 px-4 py-2.5"
            data-testid="featured-builds-criteria"
          >
            <summary className="rotulo-seccion flex min-h-9 cursor-pointer list-none items-center gap-2 text-muted-foreground marker:content-none hover:text-foreground">
              <ShieldCheck className="size-4 shrink-0 text-primary/70" aria-hidden="true" />
              {t.criteria}
            </summary>
            <ul className="mt-3 space-y-2 border-t border-border/60 pt-3 text-sm text-muted-foreground">
              {methodology.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </details>
        )}

        {result && (
          <p className="text-xs text-muted-foreground">
            {t.reviewedOn(result.selectionAsOf)}
          </p>
        )}
      </div>
    </section>
  );
}
