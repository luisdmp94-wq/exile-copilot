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
