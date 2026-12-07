/**
 * Asistencias que la 1.0 deja de dar (7-12-2026).
 *
 * Los archivos del juego pueden seguir trayéndolas (quien ya tenía una la
 * conserva), así que regenerar las gemas no basta: sin esta lista, la web
 * seguiría aconsejando a un novato una gema que ya no puede conseguir.
 *
 * OJO, BORRADOR HASTA EL 11-12: la lista sale de las notas del parche 1.0.0
 * que publica poe2db (traducción de las notas chinas, no las de GGG),
 * apartado «Support Gem Changes». Son nombres que ya existían en el juego, y
 * de esos poe2db dice que usa el inglés oficial. El día de la 1.0
 * (docs/DIA-DE-LA-1.0.md, paso «4 bis») se repasa con las notas oficiales.
 *
 * Cada grupo lleva su frase, copiada tal cual. Tres nombres de las notas no
 * están en los datos de la 0.5.5 («Forked Fissures», «Catha's Brilliance» y
 * «Pitiless Critical I y II»): se dejan por si aparecen al regenerar.
 */

export const RETIRED_SUPPORTS_SOURCE = {
  source: "https://poe2db.tw/us/Version_1.0.0",
  fetchedAt: "2026-12-07",
  /** No son las notas de GGG: traducción de las chinas. */
  official: false,
} as const;

/** Qué pasa con las que el jugador ya tiene, cuando las notas lo dicen. */
export type RetiredFate = "break-endurance" | "deleted" | "elemental-penetration";

interface RetiredGroup {
  /** Nombres en inglés, como los escribe el juego. */
  names: readonly string[];
  quote: string;
  fate?: RetiredFate;
}

export const RETIRED_SUPPORTS_1_0: readonly RetiredGroup[] = [
  { names: ["Admixture"], quote: "Admixture: Can no longer be obtained." },
  {
    names: ["Armour Break I", "Armour Break II", "Armour Break III"],
    quote:
      "Armour Break I, II and III: Can no longer be obtained. Existing gems now provide the same effect as Break Endurance and have been moved into the same Support Gem lineage.",
    fate: "break-endurance",
  },
  { names: ["Bleed I", "Bleed II", "Bleed III", "Bleed IV"], quote: "Bleed I, Bleed II, Bleed III and Bleed IV can no longer be obtained." },
  { names: ["Blindside"], quote: "Blindside: Can no longer be obtained." },
  { names: ["Bounty II"], quote: "Bounty II: Can no longer be obtained." },
  { names: ["Forked Fissures"], quote: "Forked Fissures: Can no longer be obtained." },
  { names: ["Brutus' Brain"], quote: "Brutus' Brain: Can no longer be obtained." },
  { names: ["Catha's Brilliance"], quote: "Catha's Brilliance: Can no longer be obtained." },
  { names: ["Catharsis"], quote: "Catharsis: Can no longer be obtained. Existing copies of this gem will be removed upon login.", fate: "deleted" },
  {
    names: ["Cold Penetration"],
    quote: "Cold Penetration: Can no longer be obtained. Existing gems have been converted into the new Elemental Penetration Support Gem.",
    fate: "elemental-penetration",
  },
  { names: ["Commiserate"], quote: "Commiserate: Can no longer be obtained." },
  { names: ["Excise"], quote: "Excise: Can no longer be obtained." },
  {
    // Las notas dicen «Fire Penetration» a secas; en los datos de la 0.5.5 hay dos, I y II.
    names: ["Fire Penetration", "Fire Penetration I", "Fire Penetration II"],
    quote: "Fire Penetration: Can no longer be obtained. Existing Gems have been converted to the new Elemental Penetration Support Gem.",
    fate: "elemental-penetration",
  },
  { names: ["Incision"], quote: "Incision: Can no longer be obtained." },
  { names: ["Pitiless Critical I"], quote: "Pitiless Critical I: Can no longer be obtained." },
  { names: ["Pitiless Critical II"], quote: "Pitiless Critical II: Can no longer be obtained." },
  {
    names: ["Lightning Penetration"],
    quote: "Lightning Penetration: Can no longer be obtained. Existing Gems have been converted to the new Elemental Penetration Support Gem.",
    fate: "elemental-penetration",
  },
  { names: ["Overreach"], quote: "Overreach: Can no longer be obtained." },
  { names: ["Persistent Ground III"], quote: "Persistent Ground III: Can no longer be obtained." },
  { names: ["Pin II"], quote: "Pin II: Can no longer be obtained." },
  { names: ["Pin III"], quote: "Pin III: Can no longer be obtained." },
  { names: ["Pinpoint Critical"], quote: "Pinpoint Critical: Can no longer be obtained." },
  { names: ["Poison I", "Poison II", "Poison III"], quote: "Poison I, II and III: Can no longer be obtained." },
  { names: ["Practical Magic II"], quote: "Practical Magic II: Can no longer be obtained." },
  { names: ["Projectile Acceleration III"], quote: "Projectile Acceleration III: Can no longer be obtained." },
  { names: ["Rapid Attacks III"], quote: "Rapid Attacks III: Can no longer be obtained." },
  { names: ["Remnant Potency III"], quote: "Remnant Potency III can no longer be obtained." },
  { names: ["Rending Apex"], quote: "Rending Apex can no longer be obtained." },
  { names: ["Upwelling I", "Upwelling II"], quote: "Upwelling I and Upwelling II can no longer be obtained." },
  { names: ["Urgent Totems III"], quote: "Urgent Totems III can no longer be obtained." },
  { names: ["Volatility"], quote: "Volatility can no longer be obtained. Existing items will be deleted on login.", fate: "deleted" },
];

/** «Brutus' Brain», «Brutus_Brain» y «brutus brain» son la misma. */
const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

const BY_KEY = new Map<string, RetiredGroup>(RETIRED_SUPPORTS_1_0.flatMap((group) => group.names.map((name) => [key(name), group] as const)));

/** ¿Ya no se consigue desde la 1.0? Vale el identificador de los datos («Poison_I») o el nombre en inglés. */
export function isRetiredSupport(slugOrEnglishName: string): boolean {
  return BY_KEY.has(key(slugOrEnglishName));
}

/** Qué pasa con las que el jugador ya tiene; null si las notas no lo dicen (o si no está retirada). */
export function retiredSupportFate(slugOrEnglishName: string): RetiredFate | null {
  return BY_KEY.get(key(slugOrEnglishName))?.fate ?? null;
}
