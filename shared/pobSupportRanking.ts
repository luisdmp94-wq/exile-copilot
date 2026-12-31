/**
 * Ordenación real de gemas de asistencia con Path of Building 2.
 *
 * Convierte las candidatas elegidas por las reglas en peticiones para el motor
 * de PoB2 y separa claramente las que suben el daño real (`>= +0,5 %`) de las
 * de utilidad, supervivencia o limpieza (que nunca se ocultan, solo van aparte).
 */
import type { PobAnalysis, PobSupportCandidate } from "../src/pob/pobTypes.js";
import { findPobGem, type PobBuildData } from "./pobBuild.js";
import type { SupportAdviceOption } from "./supportGemAdvice.js";

export interface RankedSupportDamage<T extends SupportAdviceOption> {
  option: T;
  dpsGainPct: number;
  afterDps: number;
}

export interface RankedSupportUtility<T extends SupportAdviceOption> {
  option: T;
  dpsGainPct: number | null;
}

export interface PobSupportRanking<T extends SupportAdviceOption> {
  baseDps: number;
  damage: Array<RankedSupportDamage<T>>;
  utility: Array<RankedSupportUtility<T>>;
}

const MIN_DAMAGE_GAIN_PCT = 0.5;

/** DPS comparable de una salida de PoB2 (usa esbirros si la habilidad no pega ella misma). */
export function effectivePobDps(summary: { dps: number; minionDps: number }): number {
  if (summary.dps > 0) return summary.dps;
  return summary.minionDps > 0 ? summary.minionDps : 0;
}

/** Traduce las candidatas de las reglas a nombres exactos de soporte en PoB2. */
export function toPobSupportCandidates(
  options: readonly SupportAdviceOption[],
  pobData: PobBuildData,
  maxCount = 16,
): PobSupportCandidate[] {
  const out: PobSupportCandidate[] = [];
  const seen = new Set<string>();
  for (const option of options) {
    if (out.length >= maxCount) break;
    const found = findPobGem(pobData, option.name);
    if (!found || !found.support) continue;
    const key = found.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: option.name, name: found.name });
  }
  return out;
}

/** Separa las asistencias que suben daño real en PoB2 de las de utilidad/limpieza. */
export function rankSupportsWithPob<T extends SupportAdviceOption>(
  options: readonly T[],
  pob: PobAnalysis | null,
): PobSupportRanking<T> {
  if (!pob || !pob.supports || pob.supports.length === 0) {
    return {
      baseDps: pob ? effectivePobDps(pob.main) : 0,
      damage: [],
      utility: options.map((option) => ({ option, dpsGainPct: null })),
    };
  }
  const baseDps = effectivePobDps(pob.main);
  if (baseDps <= 0) {
    return {
      baseDps: 0,
      damage: [],
      utility: options.map((option) => ({ option, dpsGainPct: null })),
    };
  }
  const byId = new Map(pob.supports.map((entry) => [entry.id, entry]));
  const damage: Array<RankedSupportDamage<T>> = [];
  const utility: Array<RankedSupportUtility<T>> = [];
  for (const option of options) {
    const measured = byId.get(option.name);
    if (!measured) {
      utility.push({ option, dpsGainPct: null });
      continue;
    }
    const afterDps = effectivePobDps(measured.after);
    const pct = ((afterDps - baseDps) / baseDps) * 100;
    if (Number.isFinite(pct) && pct >= MIN_DAMAGE_GAIN_PCT) {
      damage.push({ option, dpsGainPct: pct, afterDps });
    } else {
      utility.push({ option, dpsGainPct: Number.isFinite(pct) ? pct : null });
    }
  }
  damage.sort((a, b) => b.dpsGainPct - a.dpsGainPct || a.option.name.localeCompare(b.option.name));
  return { baseDps, damage, utility };
}

/** Formatea un porcentaje de mejora real: «+32,2 %» en español o «+32.2%» en inglés. */
export function formatDpsGain(pct: number, lang: "es" | "en"): string {
  const rounded = Math.round(pct * 10) / 10;
  const sign = rounded > 0 ? "+" : "";
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return lang === "en" ? `${sign}${text}%` : `${sign}${text.replace(".", ",")} %`;
}

export interface EquippedSupportImpact {
  name: string;
  displayName: string;
  dpsContributionPct: number;
  isUtilityLike: boolean;
}

export interface SupportSwapRecommendation {
  replaceName: string;
  replaceDisplayName: string;
  withName: string;
  withDisplayName: string;
  dpsGainPct: number;
  replaceWasUtility: boolean;
}

export interface SupportAddRecommendation {
  name: string;
  displayName: string;
  dpsGainPct: number;
}

export interface SupportChangeSummary {
  baseDps: number;
  bestAdd: SupportAddRecommendation | null;
  bestSwaps: SupportSwapRecommendation[];
  zeroDpsEquipped: EquippedSupportImpact[];
  equippedImpact: EquippedSupportImpact[];
}

const UTILITY_SUPPORT_HINT =
  /pierce|perforar|fork|bifurcar|chain|encaden|multiple projectiles|multishot|disparo m[uú]ltiple|maim|lisiar|blind|cegar|culling|remate|life tap|sangr[ií]a|inspiration|inspiraci[oó]n|arcane surge|oleada arcana|bursting plague|plaga pustulosa|corrosion|corrosi[oó]n|wither|marchit|mobility|momentum|impulso|herald|clarity|claridad|vitality|vitalidad|cannibalism|canibalismo/i;

function foldSupportName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function isUtilityLikeSupport(name: string): boolean {
  return UTILITY_SUPPORT_HINT.test(name);
}

/**
 * Genera candidatos para simular en una sola pasada de PoB2:
 * - añadir en hueco libre (`maxAdd`, por defecto 8)
 * - sustituir asistencias equipadas por las mejores candidatas (`maxSwapTargets`, por defecto 3 × top 5)
 */
export function buildSwapCandidates(params: {
  candidateOptions: ReadonlyArray<{ name: string; nameEn?: string | null }>;
  equippedPobNames: readonly string[];
  pobData: PobBuildData;
  maxAdd?: number;
  maxSwapTargets?: number;
  maxSwapCandidates?: number;
}): PobSupportCandidate[] {
  const {
    candidateOptions,
    equippedPobNames,
    pobData,
    maxAdd = 8,
    maxSwapTargets = 3,
    maxSwapCandidates = 5,
  } = params;

  const equippedLower = new Set(equippedPobNames.map((n) => n.toLowerCase()));
  const resolved: Array<{ id: string; pobName: string }> = [];
  const seen = new Set<string>();

  for (const option of candidateOptions) {
    const found =
      findPobGem(pobData, option.name) ??
      (option.nameEn ? findPobGem(pobData, option.nameEn) : null);
    if (!found || !found.support) continue;
    const key = found.name.toLowerCase();
    if (seen.has(key) || equippedLower.has(key)) continue;
    seen.add(key);
    resolved.push({ id: option.name, pobName: found.name });
    if (resolved.length >= Math.max(maxAdd, maxSwapCandidates)) break;
  }

  const out: PobSupportCandidate[] = [];
  for (const item of resolved.slice(0, maxAdd)) {
    out.push({ id: item.id, name: item.pobName });
  }

  // Solo sustituimos asistencias reales conocidas por PoB2; tope seguro para no exceder el límite de Lua (28).
  const swapTargets = [...new Set(equippedPobNames)]
    .map((raw) => findPobGem(pobData, raw)?.name ?? raw)
    .filter((name) => name.trim().length > 0)
    .slice(0, maxSwapTargets);
  const swapPool = resolved.slice(0, maxSwapCandidates);

  for (const equipped of swapTargets) {
    for (const cand of swapPool) {
      if (out.length >= 28) break;
      if (foldSupportName(equipped) === foldSupportName(cand.pobName)) continue;
      out.push({
        id: `swap:${equipped}->${cand.id}`,
        name: cand.pobName,
        replace: equipped,
      });
    }
  }
  return out;
}

/**
 * Resume la auditoría de asistencias equipadas y los mejores cambios medidos
 * por PoB2 (añadir en hueco libre o sustituir una equipada por otra).
 */
export function summarizeSupportChanges(params: {
  pob: PobAnalysis | null;
  candidateDisplayById: ReadonlyMap<string, string>;
  equippedDisplayByEnName: ReadonlyMap<string, string>;
}): SupportChangeSummary | null {
  const { pob, candidateDisplayById, equippedDisplayByEnName } = params;
  if (!pob) return null;
  const baseDps = effectivePobDps(pob.main);
  if (baseDps <= 0) return null;

  const displayEquipped = (enName: string): string =>
    equippedDisplayByEnName.get(enName.toLowerCase()) ??
    equippedDisplayByEnName.get(foldSupportName(enName)) ??
    enName;

  const equippedImpact: EquippedSupportImpact[] = [];
  for (const entry of pob.equippedSupports ?? []) {
    const withoutDps = effectivePobDps(entry.afterWithout);
    const contribution = ((baseDps - withoutDps) / baseDps) * 100;
    const displayName = displayEquipped(entry.name);
    equippedImpact.push({
      name: entry.name,
      displayName,
      dpsContributionPct: Number.isFinite(contribution) ? Math.round(contribution * 10) / 10 : 0,
      isUtilityLike: isUtilityLikeSupport(`${entry.name} ${displayName}`),
    });
  }
  equippedImpact.sort((a, b) => a.dpsContributionPct - b.dpsContributionPct || a.displayName.localeCompare(b.displayName));
  const zeroDpsEquipped = equippedImpact.filter((item) => item.dpsContributionPct <= 0.5);

  let bestAdd: SupportAddRecommendation | null = null;
  const swapResults: SupportSwapRecommendation[] = [];

  for (const res of pob.supports ?? []) {
    const afterDps = effectivePobDps(res.after);
    const gainPct = ((afterDps - baseDps) / baseDps) * 100;
    if (!Number.isFinite(gainPct)) continue;

    if (!res.replace) {
      if (gainPct >= 3 && (!bestAdd || gainPct > bestAdd.dpsGainPct)) {
        bestAdd = {
          name: res.name,
          displayName: candidateDisplayById.get(res.id) ?? res.id,
          dpsGainPct: Math.round(gainPct * 10) / 10,
        };
      }
      continue;
    }

    if (gainPct >= 5) {
      const replaceDisplayName = displayEquipped(res.replace);
      const rawWithId = res.id.startsWith("swap:") ? res.id.slice(res.id.indexOf("->") + 2) : res.id;
      const withDisplayName = candidateDisplayById.get(rawWithId) ?? candidateDisplayById.get(res.name) ?? rawWithId;
      swapResults.push({
        replaceName: res.replace,
        replaceDisplayName,
        withName: res.name,
        withDisplayName,
        dpsGainPct: Math.round(gainPct * 10) / 10,
        replaceWasUtility: isUtilityLikeSupport(`${res.replace} ${replaceDisplayName}`),
      });
    }
  }

  swapResults.sort((a, b) => b.dpsGainPct - a.dpsGainPct);
  const bestSwaps: SupportSwapRecommendation[] = [];
  const usedReplace = new Set<string>();
  const usedWith = new Set<string>();
  for (const swap of swapResults) {
    const repKey = swap.replaceName.toLowerCase();
    const withKey = swap.withName.toLowerCase();
    if (usedReplace.has(repKey) || usedWith.has(withKey)) continue;
    usedReplace.add(repKey);
    usedWith.add(withKey);
    bestSwaps.push(swap);
    if (bestSwaps.length >= 2) break;
  }

  return {
    baseDps,
    bestAdd,
    bestSwaps,
    zeroDpsEquipped,
    equippedImpact,
  };
}
