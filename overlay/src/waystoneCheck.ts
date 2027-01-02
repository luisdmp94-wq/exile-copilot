/**
 * Aviso de peligro en piedras guía (mapas) con Alt+A, en español y en inglés.
 *
 * No arranca Path of Building: lee directamente las líneas copiadas de la
 * piedra guía y las cruza con los datos oficiales de PoE2 (1.0.1.2.3) y, si
 * hay personaje cargado, con sus resistencias y vida.
 */
import type { Item } from "../../shared/domain";
import type { OverlayLink } from "../../shared/overlayLink";
import type { Tip, TipLine } from "./gearTry";

const WAYSTONE_CLASS_RE = /^(?:(?:piedras?|rocas?)\s+gu[ií]a|waystones?|mapas?|maps?)$/i;
const WAYSTONE_NAME_RE = /\b(?:piedra|roca)\s+gu[ií]a\b|\bwaystone\b/i;
const WAYSTONE_BODY_RE =
  /^(?:grado de la piedra gu[ií]a|waystone tier|resurrecciones disponibles|revives available|probabilidad de que caigan piedras gu[ií]a|waystone drop chance)\s*:/im;
const WAYSTONE_FOOTER_RE = /(?:rocas?|piedras?)\s+gu[ií]a\s+solo\s+se\s+pueden\s+usar|can be used in a map device/i;

const WAYSTONE_TIER_RES = [
  /^(?:grado de la piedra gu[ií]a|waystone tier)\s*:\s*(\d+)/im,
  /\((?:grado|tier)\s+(\d+)\)/i,
];

/** ¿La pieza copiada es una piedra guía (mapa)? */
export function isWaystoneItem(text: string, item: Item): boolean {
  if (item.itemClass && WAYSTONE_CLASS_RE.test(item.itemClass.trim())) return true;
  if (WAYSTONE_NAME_RE.test(item.baseType) || WAYSTONE_NAME_RE.test(item.name)) return true;
  const head = text.split(/^-{8,}$/m, 1)[0] ?? "";
  if (WAYSTONE_NAME_RE.test(head)) return true;
  if (WAYSTONE_BODY_RE.test(text) || WAYSTONE_FOOTER_RE.test(text)) return true;
  return false;
}

/** Grado de la piedra guía (1–16) si aparece en el texto copiado. */
export function waystoneTier(text: string, item: Item): number | null {
  for (const re of WAYSTONE_TIER_RES) {
    const match = re.exec(text) ?? re.exec(item.baseType) ?? re.exec(item.name);
    if (match?.[1]) {
      const tier = Number.parseInt(match[1], 10);
      if (Number.isFinite(tier) && tier > 0 && tier <= 20) return tier;
    }
  }
  return null;
}

interface Finding {
  severity: "alto" | "medio";
  text: string;
}

const firstNumber = (line: string): number | null => {
  const match = /-?\d+(?:[.,]\d+)?/.exec(line);
  if (!match) return null;
  const value = Number.parseFloat(match[0].replace(",", "."));
  return Number.isFinite(value) ? Math.abs(value) : null;
};

const hasUncappedElemental = (linked: OverlayLink | null): boolean => {
  if (!linked) return false;
  const { fire, cold, lightning } = linked.res;
  return (fire !== null && fire < 75) || (cold !== null && cold < 75) || (lightning !== null && lightning < 75);
};

const MAX_LINES = 6;

/** Evalúa una piedra guía (ES o EN) y devuelve el cartelito para el ratón. */
export function tipForWaystone(text: string, item: Item, linked: OverlayLink | null): Tip {
  if (item.craftingState?.unidentified) {
    return {
      tone: "aviso",
      title: "Piedra guía sin identificar",
      subtitle: null,
      lines: [],
      hint: "Identifícala y vuelve a pulsar la tecla para ver sus peligros.",
    };
  }

  const lines = item.modifiers
    .flatMap((mod) => mod.text.split("\n"))
    .map((line) => line.replace(/^\{\w+\}/, "").trim())
    .filter(Boolean);

  const findings: Finding[] = [];
  let critChance: number | null = null;
  let critBonus: number | null = null;
  let sawCrit = false;

  for (const line of lines) {
    const low = line.toLowerCase();

    // --- Peligros altos ---
    if (
      (low.includes("resistencias máximas") || low.includes("resistencias maximas") || low.includes("maximum player resistances"))
    ) {
      const value = firstNumber(line);
      const uncapped = hasUncappedElemental(linked) ? " (vas sin tope)" : "";
      findings.push({
        severity: "alto",
        text: `${value !== null ? `−${value} %` : "Menos"} a tus resistencias máximas${uncapped}`,
      });
      continue;
    }

    if (low.includes("penetra el") && low.includes("resistencias elementales") || (low.includes("penetrates") && low.includes("elemental resistances"))) {
      const value = firstNumber(line);
      findings.push({
        severity: "alto",
        text: value !== null ? `Penetran ${value} % de tus resistencias elementales` : "Penetran tus resistencias elementales",
      });
      continue;
    }

    if (
      (low.includes("recuperación de vida y escudo") || low.includes("recuperacion de vida y escudo") || low.includes("recovery rate of life and energy shield"))
    ) {
      const value = firstNumber(line);
      findings.push({
        severity: "alto",
        text: value !== null ? `−${value} % de recuperación de vida y escudo` : "Menos recuperación de vida y escudo",
      });
      continue;
    }

    if (low.includes("debilidad elemental") || low.includes("elemental weakness")) {
      const uncapped = hasUncappedElemental(linked) ? " (ya vas sin tope)" : "";
      findings.push({
        severity: "alto",
        text: `Maldición Debilidad elemental${uncapped}`,
      });
      continue;
    }

    // Críticos de monstruos: agrupa probabilidad y bonificación en una sola línea.
    // Evita confundir «reciben el daño extra de los impactos críticos reducido» / «take reduced Extra Damage from Critical Hits».
    if (
      (low.includes("probabilidad de impacto crítico aumentada") ||
        low.includes("probabilidad de impacto critico aumentada") ||
        low.includes("increased critical hit chance")) &&
      !low.includes("reducido") &&
      !low.includes("reduced")
    ) {
      sawCrit = true;
      critChance = firstNumber(line);
      continue;
    }
    if (
      (low.includes("bonificación de daño crítico") ||
        low.includes("bonificacion de dano critico") ||
        low.includes("critical damage bonus")) &&
      !low.includes("reducido") &&
      !low.includes("reduced")
    ) {
      sawCrit = true;
      critBonus = firstNumber(line);
      continue;
    }

    if (low.includes("como daño de caos extra") || low.includes("como dano de caos extra") || low.includes("as extra chaos")) {
      const value = firstNumber(line);
      const chaos = linked?.res.chaos ?? null;
      const severity: Finding["severity"] = chaos === null || chaos < 35 ? "alto" : "medio";
      const suffix = chaos !== null ? ` (tu caos: ${chaos} %)` : "";
      findings.push({
        severity,
        text: `${value !== null ? `Monstruos con +${value} %` : "Monstruos con"} daño de caos extra${suffix}`,
      });
      continue;
    }

    const extraElem =
      low.includes("como daño de fuego extra") || low.includes("como dano de fuego extra") || low.includes("as extra fire")
        ? { key: "fire" as const, label: "fuego" }
        : low.includes("como daño de hielo extra") || low.includes("como dano de hielo extra") || low.includes("as extra cold")
          ? { key: "cold" as const, label: "hielo" }
          : low.includes("como daño de rayo extra") || low.includes("como dano de rayo extra") || low.includes("as extra lightning")
            ? { key: "lightning" as const, label: "rayo" }
            : null;
    if (extraElem) {
      const value = firstNumber(line);
      const res = linked?.res[extraElem.key] ?? null;
      const uncapped = res !== null && res < 75;
      const suffix = uncapped ? ` (tu ${extraElem.label}: ${res} %)` : "";
      findings.push({
        severity: uncapped ? "alto" : "medio",
        text: `${value !== null ? `+${value} %` : "Más"} daño de ${extraElem.label} extra${suffix}`,
      });
      continue;
    }

    if (low.includes("daño de los monstruos aumentado") || low.includes("dano de los monstruos aumentado") || low.includes("increased monster damage")) {
      const value = firstNumber(line);
      const lowLife = linked?.life != null && linked.lifeTarget != null && linked.life < linked.lifeTarget * 0.85;
      const severity: Finding["severity"] = (value !== null && value >= 20) || lowLife ? "alto" : "medio";
      findings.push({
        severity,
        text: value !== null ? `Monstruos hacen +${value} % de daño` : "Monstruos hacen más daño",
      });
      continue;
    }

    // --- Peligros medios ---
    if (
      (low.includes("velocidades de ataque, lanzamiento") || low.includes("attack, cast and movement speed"))
    ) {
      const value = firstNumber(line);
      findings.push({
        severity: "medio",
        text: value !== null ? `Monstruos +${value} % más rápidos` : "Monstruos más rápidos",
      });
      continue;
    }

    if (low.includes("suelo electrificado") || low.includes("shocked ground")) {
      findings.push({ severity: "medio", text: "Suelo electrificado (recibes más daño encima)" });
      continue;
    }

    if (low.includes("suelo quemado") || low.includes("ignited ground")) {
      findings.push({ severity: "medio", text: "Suelo quemado" });
      continue;
    }

    if (low.includes("suelo escarchado") || low.includes("chilled ground")) {
      findings.push({ severity: "medio", text: "Suelo escarchado (te ralentiza)" });
      continue;
    }

    if (low.includes("cadenas temporales") || low.includes("temporal chains")) {
      findings.push({ severity: "medio", text: "Maldición Cadenas temporales (te ralentiza)" });
      continue;
    }

    if (low.includes("maldición de debilitar") || low.includes("maldicion de debilitar") || low.includes("cursed with enfeeble")) {
      findings.push({ severity: "medio", text: "Maldición Debilitar (haces menos daño)" });
      continue;
    }

    if (low.includes("rompen una cantidad de armadura") || low.includes("break armour")) {
      findings.push({ severity: "medio", text: "Rompen armadura al golpear" });
      continue;
    }

    if (low.includes("cargas de frascos reducidas") || low.includes("reduced flask charges")) {
      findings.push({ severity: "medio", text: "Menos cargas de frascos" });
      continue;
    }

    if (low.includes("recuperación del enfriamiento") || low.includes("recuperacion del enfriamiento") || low.includes("less cooldown recovery rate")) {
      findings.push({ severity: "medio", text: "Menos recuperación de enfriamiento" });
      continue;
    }

    if (low.includes("envenenar al impactar") || low.includes("poison on hit")) {
      findings.push({ severity: "medio", text: "Los monstruos envenenan al golpear" });
      continue;
    }

    if (low.includes("aplicar sangrado") || low.includes("bleeding on hit")) {
      findings.push({ severity: "medio", text: "Los monstruos aplican sangrado al golpear" });
    }
  }

  if (sawCrit) {
    const parts: string[] = [];
    if (critChance !== null) parts.push(`+${critChance} % prob.`);
    if (critBonus !== null) parts.push(`+${critBonus} % daño`);
    findings.push({
      severity: "alto",
      text: parts.length > 0 ? `Críticos fuertes de monstruos (${parts.join(" / ")})` : "Críticos fuertes de monstruos",
    });
  }

  const highCount = findings.filter((f) => f.severity === "alto").length;
  const medCount = findings.filter((f) => f.severity === "medio").length;
  const sorted = [...findings.filter((f) => f.severity === "alto"), ...findings.filter((f) => f.severity === "medio")];
  const tier = waystoneTier(text, item);
  const subtitle = tier !== null ? `Piedra guía · Grado ${tier}` : "Piedra guía";
  const hint = linked ? `Según tus resistencias de ${linked.name}` : "Trae tu personaje al overlay y miro también tus resistencias";

  if (highCount === 0 && medCount === 0) {
    return {
      tone: "mejor",
      // «Segura» solo si no lleva nada: un modificador que aquí no se puntúa también cuenta algo.
      title: lines.length === 0 ? "▲ Piedra guía segura" : "▲ Sin peligros conocidos",
      subtitle,
      lines: [
        {
          text:
            lines.length === 0
              ? "Sin modificadores todavía."
              : lines.length === 1
                ? "Su modificador no es de los peligrosos."
                : `Ninguno de sus ${lines.length} modificadores es de los peligrosos.`,
          tone: "neutro",
        },
      ],
      hint,
    };
  }

  const tipLines: TipLine[] = sorted.slice(0, MAX_LINES).map((entry) => ({
    text: entry.text,
    tone: entry.severity === "alto" ? "baja" : "neutro",
  }));

  if (highCount >= 2 || (highCount === 1 && medCount >= 2)) {
    return { tone: "peor", title: "▼ Piedra guía muy peligrosa", subtitle, lines: tipLines, hint };
  }
  if (highCount === 1) {
    return { tone: "igual", title: "⚠ Piedra guía dura", subtitle, lines: tipLines, hint };
  }
  return { tone: "igual", title: "⚠ Ojo con esta piedra guía", subtitle, lines: tipLines, hint };
}

/**
 * Filtro regex negado para el buscador del alijo de PoE2 (≤ 50 caracteres):
 * ilumina las piedras guía sin los modificadores más peligrosos.
 */
export function waystoneStashFilter(lang: "es" | "en"): string {
  return lang === "en"
    ? '!"max.+res|penetrat|recovery|weakness|extra chaos"'
    : '!"máximas|penetra|recuperación|debilidad|caos"';
}
