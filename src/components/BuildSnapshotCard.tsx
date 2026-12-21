import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Gem, LayoutDashboard, MessageSquareText, Network, Sparkles } from "lucide-react";
import { analyzeBuildSnapshot, type BuildSnapshot, type LivePobSnapshot } from "@shared/buildSnapshot.js";
import type { CharacterProfile } from "@shared/domain.js";
import type { PassiveTreeData } from "@shared/passiveTree.js";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { loadPassiveGraph } from "@/lib/passiveTreeData";
import { texts, useLang, useText } from "@/i18n/lang";

const TEXT = texts(
  {
    title: "Resumen de tu build",
    mainSkill: "Principal:",
    noPriorities: "No veo fallos urgentes en tus resistencias, arma, gemas ni árbol.",
    loopsSummary: (count: number) => `Posibles puntos gratis en tu árbol (${count})`,
    loopsHelp: "Estos nodos pequeños cierran bucles: puedes devolverlos sin desconectar nada.",
    straySummary: (count: number) => `Habilidades que no encajan (${count})`,
    strayHelp: "No gastes gemas sin tallar en subirlas hasta revisar si las usas de verdad.",
    openTree: "Ver árbol",
    openGems: "Ver asistencias",
    askMentor: "Preguntar al Mentor",
    pobLive: (dps: string) => `PoB2: ${dps} DPS`,
    pobTip: "Abre el árbol o las asistencias para sumar los % reales de PoB2.",
  },
  {
    title: "Your build snapshot",
    mainSkill: "Core:",
    noPriorities: "No urgent gaps detected in your resistances, weapon, gems or tree.",
    loopsSummary: (count: number) => `Possible free tree points (${count})`,
    loopsHelp: "These small nodes close loops: you can refund them without disconnecting anything.",
    straySummary: (count: number) => `Off-build skills (${count})`,
    strayHelp: "Don't spend uncut gems levelling these unless you actually rely on them.",
    openTree: "See tree",
    openGems: "See supports",
    askMentor: "Ask the Mentor",
    pobLive: (dps: string) => `PoB2: ${dps} DPS`,
    pobTip: "Open the tree or supports card to include live PoB2 DPS %.",
  },
);

interface BuildSnapshotCardProps {
  profile: CharacterProfile;
  pobSnapshot: LivePobSnapshot | null;
  onSeeTree: () => void;
  onSeeGems: () => void;
  onAskMentor: (question: string) => void;
}

/**
 * Foto única de la build (21-12-2026): une habilidad principal, habilidades que
 * sobran, bucles gratis del árbol y números vivos de PoB2 en 3 prioridades
 * claras, sin muros de texto. Se alimenta del servidor (`/api/advice/build-snapshot`)
 * para usar el mismo catálogo completo de gemas y árbol que el Mentor.
 */
export function BuildSnapshotCard({
  profile,
  pobSnapshot,
  onSeeTree,
  onSeeGems,
  onAskMentor,
}: BuildSnapshotCardProps) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const [treeData, setTreeData] = useState<PassiveTreeData | null>(null);
  const [serverSnapshot, setServerSnapshot] = useState<{ key: string; data: BuildSnapshot } | null>(null);

  const hasPassives = profile.passives.allocated.length >= 4;
  useEffect(() => {
    if (!hasPassives) return;
    let cancelled = false;
    loadPassiveGraph()
      .then((graph) => {
        if (!cancelled) setTreeData(graph.data);
      })
      .catch(() => {
        // Sin árbol seguimos enseñando habilidades, resistencias, arma y PoB2.
      });
    return () => {
      cancelled = true;
    };
  }, [hasPassives, profile.id]);

  const requestKey = useMemo(
    () =>
      JSON.stringify([
        profile.id,
        profile.level,
        profile.characterClass,
        profile.resistances,
        profile.skills,
        profile.items.map((item) => [item.id, item.slot, item.itemLevel]),
        profile.passives.allocated.length,
        pobSnapshot,
        lang,
      ]),
    [profile, pobSnapshot, lang],
  );

  useEffect(() => {
    if (profile.skills.length === 0 && profile.items.length === 0 && !pobSnapshot) return;
    let cancelled = false;
    api
      .buildSnapshot({ profile, pobSnapshot, lang })
      .then((data) => {
        if (!cancelled) setServerSnapshot({ key: requestKey, data });
      })
      .catch(() => {
        // Si el servidor no responde, queda el cálculo local de respaldo.
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const localSnapshot = useMemo(
    () =>
      analyzeBuildSnapshot({
        profile,
        tree: treeData,
        pobSnapshot,
        lang,
      }),
    [profile, treeData, pobSnapshot, lang],
  );

  const snapshot = serverSnapshot?.key === requestKey ? serverSnapshot.data : localSnapshot;

  // Si el personaje aún no tiene habilidades ni equipo ni PoB2, no ocupa sitio.
  if (profile.skills.length === 0 && profile.items.length === 0 && !pobSnapshot) return null;

  const dpsLabel =
    snapshot.pobDps !== null
      ? lang === "en"
        ? Math.round(snapshot.pobDps).toLocaleString("en-US")
        : Math.round(snapshot.pobDps).toLocaleString("es-ES")
      : null;

  const actionButton = (target: "tree" | "gems" | "mentor" | "gear") => {
    if (target === "tree") {
      return (
        <Button type="button" size="sm" variant="outline" onClick={onSeeTree} data-testid="snapshot-ir-arbol">
          <Network className="size-3.5" aria-hidden="true" />
          {t.openTree}
        </Button>
      );
    }
    if (target === "gems") {
      return (
        <Button type="button" size="sm" variant="outline" onClick={onSeeGems} data-testid="snapshot-ir-gemas">
          <Gem className="size-3.5" aria-hidden="true" />
          {t.openGems}
        </Button>
      );
    }
    return (
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => onAskMentor(lang === "en" ? "review my build" : "revisa mi build")}
        data-testid="snapshot-ir-mentor"
      >
        <MessageSquareText className="size-3.5" aria-hidden="true" />
        {t.askMentor}
      </Button>
    );
  };

  return (
    <section
      className="superficie-panel border border-primary/40 p-4 sm:p-5"
      aria-labelledby="build-snapshot-titulo"
      data-testid="build-snapshot-card"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="build-snapshot-titulo" className="flex items-center gap-2 text-base font-semibold text-foreground">
            <LayoutDashboard className="size-4 text-primary" aria-hidden="true" />
            {t.title}
          </h2>
          {snapshot.skills.mainSkill && (
            <span
              className="rounded-full bg-secondary/70 px-2.5 py-0.5 text-xs font-medium text-foreground"
              data-testid="snapshot-principal"
            >
              {t.mainSkill} {snapshot.skills.mainSkill.name}
            </span>
          )}
        </div>
        {dpsLabel ? (
          <span
            className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-300"
            data-testid="snapshot-pob-dps"
          >
            {t.pobLive(dpsLabel)}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            <Sparkles className="mr-1 inline size-3 text-primary" aria-hidden="true" />
            {t.pobTip}
          </span>
        )}
      </div>

      {snapshot.priorities.length > 0 ? (
        <ol className="mt-3 space-y-2.5" data-testid="snapshot-prioridades">
          {snapshot.priorities.map((priority, index) => (
            <li
              key={priority.id}
              className="flex flex-col gap-2 border-t border-border/50 pt-2.5 first:border-t-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                  <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {index + 1}
                  </span>
                  <span>{priority.title}</span>
                  {priority.badge && (
                    <span className="rounded-full border border-primary/35 bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-primary">
                      {priority.badge}
                    </span>
                  )}
                </p>
                <p className="pl-6.5 text-xs text-muted-foreground">{priority.detail}</p>
              </div>
              <div className="shrink-0 pl-6.5 sm:pl-0">{actionButton(priority.target)}</div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2.5 text-sm text-muted-foreground">{t.noPriorities}</p>
      )}

      {(snapshot.redundantLoops.length > 0 || snapshot.skills.stray.length > 0) && (
        <div className="mt-3 space-y-1.5 border-t border-border/50 pt-2.5">
          {snapshot.redundantLoops.length > 0 && (
            <details className="group" data-testid="snapshot-bucles">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm text-amber-200/90 hover:text-amber-100">
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                {t.loopsSummary(snapshot.redundantLoops.length)}
              </summary>
              <p className="mt-1 pl-5 text-xs text-muted-foreground">{t.loopsHelp}</p>
              <ul className="mt-1 space-y-0.5 pl-5 text-xs text-foreground/90">
                {snapshot.redundantLoops.map((loop) => (
                  <li key={loop.id}>· {lang === "en" ? loop.nameEn : loop.nameEs}</li>
                ))}
              </ul>
            </details>
          )}
          {snapshot.skills.stray.length > 0 && (
            <details className="group" data-testid="snapshot-sobran">
              <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm text-amber-200/90 hover:text-amber-100">
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                {t.straySummary(snapshot.skills.stray.length)}
              </summary>
              <p className="mt-1 pl-5 text-xs text-muted-foreground">{t.strayHelp}</p>
              <ul className="mt-1 space-y-0.5 pl-5 text-xs text-foreground/90">
                {snapshot.skills.stray.map((skill) => (
                  <li key={skill.name}>
                    · <span className="font-semibold">{skill.name}</span>: {skill.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 border-t border-border/50 pt-2.5" data-testid="snapshot-accesos">
        <Button type="button" size="sm" variant="secondary" onClick={onSeeGems} data-testid="snapshot-acceso-gemas">
          <Gem className="size-3.5" aria-hidden="true" />
          {t.openGems}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onSeeTree} data-testid="snapshot-acceso-arbol">
          <Network className="size-3.5" aria-hidden="true" />
          {t.openTree}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => onAskMentor(lang === "en" ? "review my build" : "revisa mi build")}
          data-testid="snapshot-acceso-mentor"
        >
          <MessageSquareText className="size-3.5" aria-hidden="true" />
          {t.askMentor}
        </Button>
      </div>
    </section>
  );
}
