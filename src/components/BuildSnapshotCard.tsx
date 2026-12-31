import { useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, ChevronDown, Gem, LayoutDashboard, Lightbulb, MessageSquareText, Network, Sparkles } from "lucide-react";
import { analyzeBuildSnapshot, type BuildSnapshot, type LivePobSnapshot } from "@shared/buildSnapshot.js";
import type { CharacterProfile } from "@shared/domain.js";
import type { PassiveTreeData } from "@shared/passiveTree.js";
import { buildSwapCandidates, formatDpsGain, summarizeSupportChanges } from "@shared/pobSupportRanking.js";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { loadPassiveGraph } from "@/lib/passiveTreeData";
import { texts, useLang, useText } from "@/i18n/lang";
import { pobClient, pobOptedIn, rememberPobOptIn } from "@/pob/pobClient";
import { usePobAnalysis, usePobData, type PobRequest } from "@/pob/usePob";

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
    swapsTitle: (skill: string) => `Cambios en asistencias (${skill})`,
    swapsButton: "Medir cambios con PoB2",
    swapsBusy: "Midiendo tus asistencias con PoB2…",
    swapsSwap: (oldName: string, newName: string) => `Cambia «${oldName}» por «${newName}»`,
    swapsWasUtility: "(ahora es utilidad/limpieza)",
    swapsAdd: (name: string) => `Añade «${name}» (si tienes hueco libre)`,
    swapsGain: (gain: string) => `${gain} daño`,
    swapsZeroUtility: (names: string) => `0 % en daño directo: ${names} (utilidad o limpieza).`,
    swapsZeroCheck: (names: string) => `0 % en daño directo: ${names} (revisa si la necesitas).`,
    swapsGood: "Tus asistencias actuales ya rinden bien según PoB2.",
    synergiesTitle: (label: string) => `Claves para tu build de ${label}`,
    synergiesMore: "Ver detalle",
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
    swapsTitle: (skill: string) => `Support swaps (${skill})`,
    swapsButton: "Measure swaps with PoB2",
    swapsBusy: "Measuring your supports with PoB2…",
    swapsSwap: (oldName: string, newName: string) => `Swap “${oldName}” for “${newName}”`,
    swapsWasUtility: "(currently utility/clear)",
    swapsAdd: (name: string) => `Add “${name}” (if you have a free socket)`,
    swapsGain: (gain: string) => `${gain} damage`,
    swapsZeroUtility: (names: string) => `0% direct DPS: ${names} (utility or clear).`,
    swapsZeroCheck: (names: string) => `0% direct DPS: ${names} (worth double-checking).`,
    swapsGood: "Your current supports already perform well in PoB2.",
    synergiesTitle: (label: string) => `Key tips for your ${label} build`,
    synergiesMore: "More detail",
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
 * Foto única de la build (21-12-2026): une habilidad principal, cambios
 * directos de asistencias medidos con PoB2, claves/sinergias reales del
 * arquetipo, bucles gratis del árbol y habilidades sueltas en un solo sitio.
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
  const [pobAuditEnabled, setPobAuditEnabled] = useState(() => pobOptedIn());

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

  // Auditoría directa de asistencias equipadas + swaps con PoB2 (sin formularios).
  const canAuditSupports =
    Boolean(snapshot.skills.mainSkill) &&
    (snapshot.supportCandidates.length > 0 || snapshot.equippedMainSupports.length > 0);
  const { data: pobData } = usePobData(pobAuditEnabled && canAuditSupports);

  const swapCandidates = useMemo(() => {
    if (!pobData || snapshot.supportCandidates.length === 0) return [];
    const equippedNames = snapshot.equippedMainSupports.map((s) => s.nameEn ?? s.name);
    return buildSwapCandidates({
      candidateOptions: snapshot.supportCandidates,
      equippedPobNames: equippedNames,
      pobData,
    });
  }, [pobData, snapshot.supportCandidates, snapshot.equippedMainSupports]);

  const swapRequest: PobRequest | null = useMemo(() => {
    if (!pobAuditEnabled || !snapshot.skills.mainSkill || !pobData) return null;
    if (swapCandidates.length === 0 && snapshot.equippedMainSupports.length === 0) return null;
    return {
      profile,
      mainSkill: snapshot.skills.mainSkill.name,
      auditEquippedSupports: true,
      supports: swapCandidates,
    };
  }, [pobAuditEnabled, profile, snapshot.skills.mainSkill, snapshot.equippedMainSupports.length, pobData, swapCandidates]);

  const swapAnalysis = usePobAnalysis(swapRequest, pobAuditEnabled && swapRequest !== null, 0, "snapshot-swaps");

  const supportChanges = useMemo(() => {
    if (!swapAnalysis.result?.analysis || swapAnalysis.stale) return null;
    const candidateDisplayById = new Map<string, string>();
    for (const cand of snapshot.supportCandidates) {
      candidateDisplayById.set(cand.name, cand.name);
      if (cand.nameEn) candidateDisplayById.set(cand.nameEn, cand.name);
    }
    const equippedDisplayByEnName = new Map<string, string>();
    for (const eq of snapshot.equippedMainSupports) {
      if (eq.nameEn) equippedDisplayByEnName.set(eq.nameEn.toLowerCase(), eq.name);
      equippedDisplayByEnName.set(eq.name.toLowerCase(), eq.name);
    }
    return summarizeSupportChanges({
      pob: swapAnalysis.result.analysis,
      candidateDisplayById,
      equippedDisplayByEnName,
    });
  }, [swapAnalysis.result, swapAnalysis.stale, snapshot.supportCandidates, snapshot.equippedMainSupports]);

  // Si el personaje aún no tiene habilidades ni equipo ni PoB2, no ocupa sitio.
  if (profile.skills.length === 0 && profile.items.length === 0 && !pobSnapshot) return null;

  const effectiveDps = snapshot.pobDps ?? (supportChanges ? Math.round(supportChanges.baseDps) : null);
  const dpsLabel =
    effectiveDps !== null
      ? lang === "en"
        ? Math.round(effectiveDps).toLocaleString("en-US")
        : Math.round(effectiveDps).toLocaleString("es-ES")
      : null;

  const startSupportAudit = () => {
    rememberPobOptIn();
    setPobAuditEnabled(true);
    pobClient.start();
  };

  const zeroUtility = supportChanges?.zeroDpsEquipped.filter((item) => item.isUtilityLike) ?? [];
  const zeroCheck = supportChanges?.zeroDpsEquipped.filter((item) => !item.isUtilityLike) ?? [];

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

      {/* Cambios directos en gemas de asistencia (medidos por PoB2) */}
      {canAuditSupports && snapshot.skills.mainSkill && (
        <div className="mt-3 min-w-0 rounded-lg border border-border/70 bg-secondary/20 p-3" data-testid="snapshot-cambios-asistencias">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1.5 break-words text-sm font-semibold text-foreground">
              <ArrowRightLeft className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0">{t.swapsTitle(snapshot.skills.mainSkill.name)}</span>
            </p>
            {!pobAuditEnabled && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={startSupportAudit}
                className="h-auto max-w-full whitespace-normal py-1.5 text-left"
                data-testid="snapshot-medir-asistencias"
              >
                <Sparkles className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{t.swapsButton}</span>
              </Button>
            )}
          </div>
          {pobAuditEnabled && !supportChanges && swapAnalysis.busy && (
            <p className="mt-1.5 text-xs text-muted-foreground">{t.swapsBusy}</p>
          )}
          {supportChanges && (
            <div className="mt-2 space-y-1.5">
              {supportChanges.bestSwaps.map((swap) => (
                <p key={`${swap.replaceName}->${swap.withName}`} className="flex flex-wrap items-center gap-1.5 text-xs text-foreground">
                  <span className="font-medium">{t.swapsSwap(swap.replaceDisplayName, swap.withDisplayName)}</span>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-300">
                    {t.swapsGain(formatDpsGain(swap.dpsGainPct, lang))}
                  </span>
                  {swap.replaceWasUtility && <span className="text-muted-foreground">{t.swapsWasUtility}</span>}
                </p>
              ))}
              {supportChanges.bestAdd && (
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-foreground">
                  <span className="font-medium">{t.swapsAdd(supportChanges.bestAdd.displayName)}</span>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-300">
                    {t.swapsGain(formatDpsGain(supportChanges.bestAdd.dpsGainPct, lang))}
                  </span>
                </p>
              )}
              {supportChanges.bestSwaps.length === 0 && !supportChanges.bestAdd && (
                <p className="text-xs text-muted-foreground">{t.swapsGood}</p>
              )}
              {zeroUtility.length > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  {t.swapsZeroUtility(zeroUtility.map((item) => item.displayName).join(", "))}
                </p>
              )}
              {zeroCheck.length > 0 && (
                <p className="text-[11px] text-amber-200/90">
                  {t.swapsZeroCheck(zeroCheck.map((item) => item.displayName).join(", "))}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Sinergias y mecánicas clave reales del arquetipo */}
      {snapshot.synergies.tips.length > 0 && (
        <div className="mt-3 min-w-0 rounded-lg border border-border/70 bg-secondary/15 p-3" data-testid="snapshot-sinergias">
          <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-foreground">
            <Lightbulb className="size-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span className="min-w-0 break-words">{t.synergiesTitle(snapshot.synergies.archetypeLabel)}</span>
          </p>
          <ul className="mt-2 space-y-2">
            {snapshot.synergies.tips.map((tip) => (
              <li key={tip.id} className="text-xs">
                <p className="font-medium text-foreground">{tip.title}</p>
                <p className="text-muted-foreground">{tip.summary}</p>
                <details className="group mt-0.5">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] text-primary hover:underline">
                    <ChevronDown className="size-3 transition-transform group-open:rotate-180" aria-hidden="true" />
                    {t.synergiesMore}
                  </summary>
                  <p className="mt-1 whitespace-pre-line pl-4 text-[11px] leading-relaxed text-muted-foreground">
                    {tip.detail}
                  </p>
                </details>
              </li>
            ))}
          </ul>
        </div>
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
