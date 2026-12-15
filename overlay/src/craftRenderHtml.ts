import type {
  InspectedCandidateMod,
  InspectedCurrentAffix,
} from "../../shared/craftingInspector";
import type { OverlayCraftView } from "./craftState";

function esc(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const COPY = {
  es: {
    title: "Inspector de crafteo",
    dragTitle: "Arrastra para mover",
    readBtn: "Leer copia",
    readTitle: "Vuelve a leer el objeto que tengas copiado (Ctrl+C o Ctrl+Alt+C)",
    pinOn: "📌 Fijado",
    pinOff: "📌 Fijar",
    pinTitle: "Mantener abierto al pulsar otra vez el atajo",
    closeTitle: "Cerrar inspector",
    emptyTitle: "Pasa el ratón sobre un objeto en PoE2 y pulsa tu tecla (o Ctrl+Alt+C y «Leer copia»).",
    unrecognized: "Lo que hay en el portapapeles no parece un objeto copiado de Path of Exile 2.",
    rarity: {
      normal: "Normal",
      magic: "Mágico",
      rare: "Raro",
      unique: "Único",
      currency: "Moneda",
      gem: "Gema",
      other: "Objeto",
    } as Record<string, string>,
    ilvl: (lvl: number | null) => (lvl !== null ? `Nv. objeto ${lvl}` : "Nv. no indicado"),
    prefixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Prefijos ${used}/${max} (${free === 0 ? "lleno" : `${free} libre${free === 1 ? "" : "s"}`})` : `Prefijos: ${used}`,
    suffixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Sufijos ${used}/${max} (${free === 0 ? "lleno" : `${free} libre${free === 1 ? "" : "s"}`})` : `Sufijos: ${used}`,
    dps: "DPS",
    phys: "Fís",
    elem: "Elem",
    chaos: "Caos",
    q20: (p20: number, t20: number) => `+20 % calidad: ${p20} fís (${t20} total)`,
    curPrefixes: "Prefijos actuales",
    curSuffixes: "Sufijos actuales",
    implicits: "Implícitos y runas",
    uniqueFixed: "Modificadores fijos del único",
    nonePrefixes: "Sin prefijos",
    noneSuffixes: "Sin sufijos",
    unclassified: "Otras líneas",
    tier: (t: number, total: number | null) => (total ? `G${t}/${total}` : `G${t}`),
    tierUnknown: "G?",
    fractured: "Fracturado",
    desecrated: "Profanado",
    risk: (pct: number | null) => (pct !== null ? `Riesgo: ${pct} %` : "En riesgo"),
    lock: (pct: number) => `Fijar: ${pct} %`,
    allBtn: "Todo",
    catOrbs: "Orbes",
    catEssences: "Esencias",
    catBones: "Huesos",
    variants: { base: "Base", greater: "Superior", perfect: "Perfecto" } as Record<string, string>,
    minLvl: (lvl: number) => (lvl > 1 ? `nv.${lvl}+` : "todos"),
    pickEssence: "Elige esencia o aleación compatible…",
    noEssences: "Sin esencias para esta clase.",
    noBones: "Sin huesos abisales para esta clase.",
    omens: "Augurios:",
    prices: "poe.ninja:",
    currencyUnit: (currency: string, val: number) => {
      if (currency === "exalted") return val === 1 ? "exaltado" : "exaltados";
      if (currency === "divine") return val === 1 ? "divino" : "divinos";
      if (currency === "chaos") return "caos";
      if (currency === "gold") return "oro";
      return currency;
    },
    blocked: "No aplicable:",
    destructive: "⚠ Crafteo destructivo:",
    guaranteed: "Garantizado (100 %)",
    rollPrefixes: (n: number) => `Prefijos posibles (${n})`,
    rollSuffixes: (n: number) => `Sufijos posibles (${n})`,
    noRollPrefixes: "Ningún prefijo con este filtro.",
    noRollSuffixes: "Ningún sufijo con este filtro.",
    searchPh: "Filtrar afijo (velocidad, vida, fuego)…",
    span: (best: number, worst: number) => (best === worst ? `G${best}` : `G${best}–G${worst}`),
    tierRow: (t: number, lvl: number, pct: number | null) =>
      `G${t} · nv.${lvl}${pct !== null ? ` · ${pct} %` : ""}`,
    abyssBadge: "◆ Abisal",
    guarBadge: "100 %",
  },
  en: {
    title: "Crafting Inspector",
    dragTitle: "Drag to move",
    readBtn: "Read copy",
    readTitle: "Re-read the item currently on your clipboard (Ctrl+C or Ctrl+Alt+C)",
    pinOn: "📌 Pinned",
    pinOff: "📌 Pin",
    pinTitle: "Keep open when pressing the shortcut again",
    closeTitle: "Close inspector",
    emptyTitle: "Hover an item in PoE2 and press your hotkey (or Ctrl+Alt+C then «Read copy»).",
    unrecognized: "Your clipboard does not contain a recognized Path of Exile 2 item.",
    rarity: {
      normal: "Normal",
      magic: "Magic",
      rare: "Rare",
      unique: "Unique",
      currency: "Currency",
      gem: "Gem",
      other: "Item",
    } as Record<string, string>,
    ilvl: (lvl: number | null) => (lvl !== null ? `ilvl ${lvl}` : "ilvl ?"),
    prefixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Prefixes ${used}/${max} (${free === 0 ? "full" : `${free} free`})` : `Prefixes: ${used}`,
    suffixesSlot: (used: number, max: number, free: number) =>
      max > 0 ? `Suffixes ${used}/${max} (${free === 0 ? "full" : `${free} free`})` : `Suffixes: ${used}`,
    dps: "DPS",
    phys: "Phys",
    elem: "Elem",
    chaos: "Chaos",
    q20: (p20: number, t20: number) => `+20% qual: ${p20} phys (${t20} total)`,
    curPrefixes: "Current prefixes",
    curSuffixes: "Current suffixes",
    implicits: "Implicits & runes",
    uniqueFixed: "Fixed unique modifiers",
    nonePrefixes: "No prefixes",
    noneSuffixes: "No suffixes",
    unclassified: "Other lines",
    tier: (t: number, total: number | null) => (total ? `T${t}/${total}` : `T${t}`),
    tierUnknown: "T?",
    fractured: "Fractured",
    desecrated: "Desecrated",
    risk: (pct: number | null) => (pct !== null ? `Risk: ${pct}%` : "At risk"),
    lock: (pct: number) => `Lock: ${pct}%`,
    allBtn: "All",
    catOrbs: "Orbs",
    catEssences: "Essences",
    catBones: "Bones",
    variants: { base: "Base", greater: "Greater", perfect: "Perfect" } as Record<string, string>,
    minLvl: (lvl: number) => (lvl > 1 ? `ilvl ${lvl}+` : "all"),
    pickEssence: "Choose a compatible Essence or Alloy…",
    noEssences: "No Essence applies to this class.",
    noBones: "No Abyssal Bone applies to this class.",
    omens: "Omens:",
    prices: "poe.ninja:",
    currencyUnit: (currency: string): string => currency,
    blocked: "Cannot apply:",
    destructive: "⚠ Destructive craft:",
    guaranteed: "Guaranteed (100%)",
    rollPrefixes: (n: number) => `Rollable prefixes (${n})`,
    rollSuffixes: (n: number) => `Rollable suffixes (${n})`,
    noRollPrefixes: "No prefixes with this filter.",
    noRollSuffixes: "No suffixes with this filter.",
    searchPh: "Filter mod (speed, life, fire)…",
    span: (best: number, worst: number) => (best === worst ? `T${best}` : `T${best}–T${worst}`),
    tierRow: (t: number, lvl: number, pct: number | null) =>
      `T${t} · ilvl ${lvl}${pct !== null ? ` · ${pct}%` : ""}`,
    abyssBadge: "◆ Abyssal",
    guarBadge: "100%",
  },
} as const;

function tierToneClass(tier: number | null): string {
  if (tier === null) return "grado-neutro";
  if (tier <= 2) return "grado-top";
  if (tier <= 4) return "grado-medio";
  return "grado-neutro";
}

function shortOrbLabel(fullName: string, lang: "es" | "en"): string {
  if (lang === "es") {
    return fullName
      .replace(/^Orbe de /i, "")
      .replace(/^Orbe del /i, "")
      .replace(/^Orbe /i, "")
      .replace(/^\w/, (c) => c.toUpperCase());
  }
  return fullName
    .replace(/^Orb of /i, "")
    .replace(/\s+Orb$/i, "");
}

function renderCurrentAffix(
  affix: InspectedCurrentAffix,
  c: (typeof COPY)["es"] | (typeof COPY)["en"],
  expanded: boolean,
  isFracturing: boolean,
): string {
  const rowCls = affix.atRiskOfRemoval
    ? "afijo-fila afijo-riesgo"
    : affix.fractured
      ? "afijo-fila afijo-fracturado"
      : "afijo-fila";
  const badge =
    affix.tier !== null ? c.tier(affix.tier, affix.totalTiers) : c.tierUnknown;
  const riskChip =
    affix.atRiskOfRemoval && !isFracturing
      ? `<span class="chip chip-rojo">${esc(c.risk(affix.targetActionPercent))}</span>`
      : isFracturing && affix.targetActionPercent !== null
        ? `<span class="chip chip-oro">${esc(c.lock(affix.targetActionPercent))}</span>`
        : "";
  const extraFlags = [
    affix.fractured ? `<span class="chip chip-oro">${esc(c.fractured)}</span>` : "",
    affix.desecrated ? `<span class="chip chip-abisal">${esc(c.desecrated)}</span>` : "",
  ].join("");
  const expandable = affix.allTiers.length > 1;
  const details =
    expandable && expanded
      ? `<ul class="desglose-grados">${affix.allTiers
          .map(
            (tr) =>
              `<li class="${tr.tier === affix.tier ? "grado-actual" : ""}"><span>${esc(tr.text)}</span><span class="mono">${esc(c.tierRow(tr.tier, tr.ilvl, null))}</span></li>`,
          )
          .join("")}</ul>`
      : "";
  return `<li class="${rowCls}" ${expandable ? `data-accion="plegar-actual" data-valor="${esc(affix.id)}"` : ""}>
    <div class="afijo-cab">
      <span class="grado ${tierToneClass(affix.tier)}">${esc(badge)}</span>
      <span class="afijo-txt">${esc(affix.text)}</span>
      ${extraFlags}${riskChip}
      ${expandable ? `<span class="flecha">${expanded ? "▾" : "▸"}</span>` : ""}
    </div>
    ${details}
  </li>`;
}

function renderCandidateMod(
  mod: InspectedCandidateMod,
  c: (typeof COPY)["es"] | (typeof COPY)["en"],
  expanded: boolean,
): string {
  const right = mod.guaranteed
    ? `<span class="prob prob-verde">${esc(c.guarBadge)}</span>`
    : mod.chancePercent !== null
      ? `<span class="prob">${esc(mod.chancePercent)} %</span>`
      : mod.isAbyssal
        ? `<span class="prob prob-abisal">${esc(c.abyssBadge)}</span>`
        : "";
  const expandable = mod.eligibleTiers.length > 1;
  const details =
    expandable && expanded
      ? `<ul class="desglose-grados">${mod.eligibleTiers
          .map(
            (tr) =>
              `<li><span>${esc(tr.text)}</span><span class="mono">${esc(c.tierRow(tr.tier, tr.ilvl, tr.chancePercent))}</span></li>`,
          )
          .join("")}</ul>`
      : "";
  return `<li class="cand-fila" ${expandable ? `data-accion="plegar-candidato" data-valor="${esc(mod.id)}"` : ""}>
    <div class="cand-cab">
      <span class="grado grado-neutro">${esc(c.span(mod.bestTier, mod.worstTier))}</span>
      <span class="cand-txt">${esc(mod.bestText)}</span>
      ${right}
      ${expandable ? `<span class="flecha">${expanded ? "▾" : "▸"}</span>` : ""}
    </div>
    ${details}
  </li>`;
}

export function renderOverlayCraftInnerHtml(view: OverlayCraftView): string {
  const c = COPY[view.lang];
  const nextLang = view.lang === "es" ? "en" : "es";

  const header = `<div class="cabecera" data-raton>
    <span id="craft-asa" title="${esc(c.dragTitle)}">⠿</span>
    <span class="titulo">${esc(c.title)}</span>
    ${view.shortcutLabel ? `<span class="tecla-chip">${esc(view.shortcutLabel)}</span>` : ""}
    <button type="button" class="btn-cab" data-accion="releer" title="${esc(c.readTitle)}">${esc(c.readBtn)}</button>
    <button type="button" class="btn-cab" id="craft-btn-idioma" data-accion="idioma" data-valor="${nextLang}">${view.lang.toUpperCase()} ⇄ ${nextLang.toUpperCase()}</button>
    <button type="button" class="btn-cab ${view.pinned ? "activo" : ""}" id="craft-btn-fijar" data-accion="fijar" title="${esc(c.pinTitle)}">${esc(view.pinned ? c.pinOn : c.pinOff)}</button>
    <span class="cerrar-ventana" id="craft-cerrar" data-accion="cerrar" title="${esc(c.closeTitle)}">✕</span>
  </div>`;

  if (!view.hasText) {
    return `${header}<div class="vacio" data-raton>${esc(c.emptyTitle)}</div>`;
  }
  if (!view.recognized || !view.report) {
    return `${header}<div class="vacio vacio-aviso" data-raton>${esc(c.unrecognized)}</div>`;
  }

  const r = view.report;
  const classLabel = r.classInfo
    ? view.lang === "en"
      ? r.classInfo.en
      : r.classInfo.es
    : r.item.baseType;

  const weaponBar = r.weapon
    ? `<div class="dps-barra" id="craft-dps">
        <span class="dps-total">⚔ ${esc(c.dps)}: <b>${r.weapon.totalDps}</b></span>
        ${r.weapon.physicalDps > 0 ? `<span>${esc(c.phys)}: <b>${r.weapon.physicalDps}</b></span>` : ""}
        ${r.weapon.elementalDps > 0 ? `<span>${esc(c.elem)}: <b>${r.weapon.elementalDps}</b></span>` : ""}
        ${r.weapon.chaosDps > 0 ? `<span>${esc(c.chaos)}: <b>${r.weapon.chaosDps}</b></span>` : ""}
        ${
          r.weapon.canImproveQualityTo20
            ? `<span class="dps-q20">${esc(c.q20(r.weapon.physicalDpsAt20Quality, r.weapon.totalDpsAt20Quality))}</span>`
            : ""
        }
      </div>`
    : "";

  const isFracturing = view.tool.kind === "currency" && view.tool.id === "fracturing";

  const itemSummary = `<div class="pieza-resumen" data-raton>
    <div class="pieza-top">
      <div class="pieza-nombres">
        <div class="pieza-nombre-fila">
          <span class="pieza-nombre">${esc(r.item.name)}</span>
          <span class="rareza-chip rareza-${esc(r.item.rarity)}">${esc(c.rarity[r.item.rarity] ?? r.item.rarity)}</span>
        </div>
        <div class="pieza-sub">${esc(classLabel)} · ${esc(c.ilvl(r.itemLevel))}</div>
      </div>
      <div class="huecos-fila" id="craft-huecos">
        <span class="hueco-chip ${r.freePrefixes > 0 ? "hueco-libre" : ""}">${esc(c.prefixesSlot(r.prefixCount, r.maxPrefixes, r.freePrefixes))}</span>
        <span class="hueco-chip ${r.freeSuffixes > 0 ? "hueco-libre" : ""}">${esc(c.suffixesSlot(r.suffixCount, r.maxSuffixes, r.freeSuffixes))}</span>
      </div>
    </div>
    ${weaponBar}
  </div>`;

  const implicitsBlock =
    r.implicitsAndRunes.length > 0
      ? `<div class="bloque-extra" data-raton>
          <div class="sec-titulo">${esc(r.item.rarity === "unique" ? c.uniqueFixed : c.implicits)}</div>
          <div class="vacio-corto">${r.implicitsAndRunes.map((line) => `<span>• ${esc(line)}</span>`).join(" &nbsp; ")}</div>
        </div>`
      : "";

  const currentCols =
    r.item.rarity === "unique"
      ? ""
      : `<div class="cols-dos" data-raton>
    <div class="col">
      <div class="sec-titulo">${esc(c.curPrefixes)}</div>
      ${
        r.prefixes.length === 0
          ? `<div class="vacio-corto">${esc(c.nonePrefixes)}</div>`
          : `<ul class="lista-afijos">${r.prefixes
              .map((a) => renderCurrentAffix(a, c, view.expandedCurrentIds.includes(a.id), isFracturing))
              .join("")}</ul>`
      }
    </div>
    <div class="col">
      <div class="sec-titulo">${esc(c.curSuffixes)}</div>
      ${
        r.suffixes.length === 0
          ? `<div class="vacio-corto">${esc(c.noneSuffixes)}</div>`
          : `<ul class="lista-afijos">${r.suffixes
              .map((a) => renderCurrentAffix(a, c, view.expandedCurrentIds.includes(a.id), isFracturing))
              .join("")}</ul>`
      }
    </div>
  </div>`;

  const unclassifiedBlock =
    r.unclassified.length > 0
      ? `<div class="bloque-extra" data-raton>
          <div class="sec-titulo">${esc(c.unclassified)}</div>
          <ul class="lista-afijos">${r.unclassified.map((a) => renderCurrentAffix(a, c, false, false)).join("")}</ul>
        </div>`
      : "";

  const orbsBody =
    view.category === "orbs"
      ? `<div class="orbes-lista">
          ${view.currencies
            .map((orb) => {
              const active = view.tool.kind === "currency" && view.tool.id === orb.id;
              const full = view.lang === "en" ? orb.en : orb.es;
              return `<button type="button" id="craft-orbe-${esc(orb.id)}" class="${active ? "activo" : ""}" data-accion="orbe" data-valor="${esc(orb.id)}" title="${esc(full)}">${esc(shortOrbLabel(full, view.lang))}</button>`;
            })
            .join("")}
        </div>
        ${
          view.activeOrb && view.activeOrb.variants.length > 1 && view.tool.kind === "currency"
            ? `<div class="variantes-fila">
                ${view.activeOrb.variants
                  .map((v) => {
                    const active = view.tool.kind === "currency" && view.tool.variant === v.id;
                    return `<button type="button" id="craft-var-${esc(v.id)}" class="${active ? "activo" : ""}" data-accion="variante" data-valor="${esc(v.id)}">${esc(c.variants[v.id] ?? v.id)} (${esc(c.minLvl(v.minModLevel))})</button>`;
                  })
                  .join("")}
              </div>`
            : ""
        }`
      : "";

  const essencesBody =
    view.category === "essences"
      ? view.essences.length === 0
        ? `<div class="vacio-corto">${esc(c.noEssences)}</div>`
        : `<select id="craft-esencia-select" class="selector-esencia">
            <option value="">${esc(c.pickEssence)}</option>
            ${view.essences
              .map(
                (opt) =>
                  `<option value="${esc(opt.id)}" ${view.tool.kind === "essence" && view.tool.id === opt.id ? "selected" : ""}>${esc(opt.label)}</option>`,
              )
              .join("")}
          </select>`
      : "";

  const bonesBody =
    view.category === "bones"
      ? view.bones.length === 0
        ? `<div class="vacio-corto">${esc(c.noBones)}</div>`
        : `<div class="orbes-lista">
            ${view.bones
              .map((bone) => {
                const active = view.tool.kind === "bone" && view.tool.id === bone.id;
                const name = view.lang === "en" ? bone.en : bone.es;
                const lim =
                  bone.minModLevel > 0
                    ? ` (${bone.minModLevel}+)`
                    : bone.maxItemLevel !== null
                      ? ` (≤${bone.maxItemLevel})`
                      : "";
                return `<button type="button" class="${active ? "activo-abisal" : ""}" data-accion="hueso" data-valor="${esc(bone.id)}">${esc(name + lim)}</button>`;
              })
              .join("")}
          </div>`
      : "";

  const omensBody =
    view.omens.length > 0
      ? `<div class="augurios-fila" id="craft-augurios">
          <span class="augurios-etq">${esc(c.omens)}</span>
          ${view.omens
            .map((omen) => {
              const checked = view.omenIds.includes(omen.id);
              const label = view.lang === "en" ? omen.en : omen.es;
              const desc = view.lang === "en" ? omen.descEn : omen.descEs;
              return `<button type="button" id="craft-aug-${esc(omen.id)}" class="${checked ? "activo" : ""}" data-accion="augurio" data-valor="${esc(omen.id)}" title="${esc(desc)}">${esc(label)}</button>`;
            })
            .join("")}
        </div>`
      : "";

  const pricesBody =
    view.prices.length > 0
      ? `<div class="precios-fila" id="craft-precios">
          <span class="suave">${esc(c.prices)}</span>
          ${view.prices
            .map((p) => `<span class="precio-chip">${esc(p.name)}: <b>${esc(p.value)}</b> ${esc(c.currencyUnit(p.currency, p.value))}</span>`)
            .join("")}
        </div>`
      : "";

  const currencyBar = `<div class="monedas-caja" data-raton>
    <div class="cats-fila">
      <button type="button" id="craft-todas" class="${view.tool.kind === "none" ? "activo" : ""}" data-accion="todas">${esc(c.allBtn)}</button>
      <button type="button" id="craft-cat-orbs" class="${view.category === "orbs" ? "cat-activa" : ""}" data-accion="cat" data-valor="orbs">${esc(c.catOrbs)}</button>
      <button type="button" id="craft-cat-essences" class="${view.category === "essences" ? "cat-activa" : ""}" data-accion="cat" data-valor="essences">${esc(c.catEssences)}</button>
      <button type="button" id="craft-cat-bones" class="${view.category === "bones" ? "cat-activa" : ""}" data-accion="cat" data-valor="bones">${esc(c.catBones)}</button>
    </div>
    ${orbsBody}${essencesBody}${bonesBody}${omensBody}${pricesBody}
  </div>`;

  const alerts = [
    r.craftStatus === "blocked" && r.craftStatusReason
      ? `<div class="alerta alerta-ambar" id="craft-bloqueado" data-raton><b>${esc(c.blocked)}</b> ${esc(r.craftStatusReason)}</div>`
      : "",
    r.isDestructive && r.destructiveReason
      ? `<div class="alerta alerta-roja" id="craft-alerta-roja" data-raton><b>${esc(c.destructive)}</b> ${esc(r.destructiveReason)}</div>`
      : "",
    r.chancesNote
      ? `<div class="nota-pesos" id="craft-nota-pesos" data-raton>${esc(r.chancesNote)}</div>`
      : "",
  ].join("");

  const candidatesSection =
    r.craftStatus !== "blocked"
      ? `<div class="buscador-fila" data-raton>
          <input id="craft-buscar" type="text" value="${esc(view.search)}" placeholder="${esc(c.searchPh)}" autocomplete="off" spellcheck="false" />
        </div>
        ${
          r.guaranteedEither.length > 0
            ? `<div class="bloque-extra" data-raton>
                <div class="col-cab ${r.isDestructive ? "col-cab-roja" : "col-cab-verde"}">${esc(c.guaranteed)}</div>
                <ul class="lista-cands">${r.guaranteedEither
                  .map((m) => renderCandidateMod(m, c, view.expandedCandidateIds.includes(m.id)))
                  .join("")}</ul>
              </div>`
            : ""
        }
        <div class="cols-dos cols-cands" data-raton>
          <div class="col">
            <div class="col-cab ${r.isDestructive ? "col-cab-roja" : ""}" id="craft-cab-prefijos">${esc(c.rollPrefixes(r.candidatePrefixes.length))}</div>
            ${
              r.candidatePrefixes.length === 0
                ? `<div class="vacio-corto">${esc(c.noRollPrefixes)}</div>`
                : `<ul class="lista-cands lista-scroll">${r.candidatePrefixes
                    .map((m) => renderCandidateMod(m, c, view.expandedCandidateIds.includes(m.id)))
                    .join("")}</ul>`
            }
          </div>
          <div class="col">
            <div class="col-cab ${r.isDestructive ? "col-cab-roja" : ""}" id="craft-cab-sufijos">${esc(c.rollSuffixes(r.candidateSuffixes.length))}</div>
            ${
              r.candidateSuffixes.length === 0
                ? `<div class="vacio-corto">${esc(c.noRollSuffixes)}</div>`
                : `<ul class="lista-cands lista-scroll">${r.candidateSuffixes
                    .map((m) => renderCandidateMod(m, c, view.expandedCandidateIds.includes(m.id)))
                    .join("")}</ul>`
            }
          </div>
        </div>`
      : "";

  return `${header}${itemSummary}${implicitsBlock}${currentCols}${unclassifiedBlock}${currencyBar}${alerts}${candidatesSection}`;
}
