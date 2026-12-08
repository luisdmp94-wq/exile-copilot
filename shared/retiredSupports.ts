/**
 * Asistencias que la 1.0 deja de dar (7-12-2026).
 *
 * Los archivos del juego pueden seguir trayéndolas (quien ya tenía una la
 * conserva), así que regenerar las gemas no basta: sin esta lista, la web
 * seguiría aconsejando a un novato una gema que ya no puede conseguir.
 *
 * Contrastada el 8-12-2026 con las notas oficiales de GGG («Content Update
 * 1.0.0», apartado «Support Gem Changes»): cada grupo lleva su frase, copiada
 * tal cual. Antes salía de la traducción que publica poe2db; tres nombres
 * eran otros («Branching Fissures», «Inexorable Critical I y II») y faltaban
 * seis familias.
 *
 * «Rapid Attacks III» sale dos veces en las notas, una como retirada y otra
 * como renombrada a «Frantic Rapid Attacks»: se deja como retirada, que es lo
 * prudente para no aconsejarla.
 */

export const RETIRED_SUPPORTS_SOURCE = {
  source: "https://pathofexile2.com/community/post/683",
  fetchedAt: "2026-12-08",
  /** Las notas del parche de Grinding Gear Games. */
  official: true,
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
      "Armour Break I, II, III: Can no longer be obtained. Existing gems now grant the same benefit as Break Endurance, and now have the same family as Break Endurance.",
    fate: "break-endurance",
  },
  { names: ["Bleed I", "Bleed II", "Bleed III", "Bleed IV"], quote: "Bleed I, II, III, and IV: Can no longer be obtained." },
  { names: ["Blindside"], quote: "Blindside: Can no longer be obtained." },
  { names: ["Bounty II"], quote: "Bounty II: Can no longer be obtained." },
  { names: ["Branching Fissures"], quote: "Branching Fissures: Can no longer be obtained." },
  { names: ["Brutus' Brain"], quote: "Brutus' Brain: Can no longer be obtained." },
  { names: ["Catha's Brilliance"], quote: "Catha's Brilliance: Can no longer be obtained." },
  { names: ["Catharsis"], quote: "Catharsis: Can no longer be obtained, existing versions of this gem will be deleted upon logging in.", fate: "deleted" },
  {
    names: ["Cold Penetration"],
    quote: "Cold Penetration: Can no longer be obtained, existing items have been converted into the new Elemental Penetration Support.",
    fate: "elemental-penetration",
  },
  { names: ["Commiserate"], quote: "Commiserate: Can no longer be obtained." },
  { names: ["Excise"], quote: "Excise: Can no longer be obtained." },
  {
    // Las notas dicen «Fire Penetration» a secas para la que se convierte; la II va en su propia línea, sin decir qué pasa.
    names: ["Fire Penetration", "Fire Penetration I"],
    quote: "Fire Penetration: Can no longer be obtained, existing items have been converted into the new Elemental Penetration Support.",
    fate: "elemental-penetration",
  },
  { names: ["Fire Penetration II"], quote: "Fire Penetration II: Can no longer be obtained." },
  { names: ["Incision"], quote: "Incision: Can no longer be obtained." },
  { names: ["Inexorable Critical I"], quote: "Inexorable Critical I: Can no longer be obtained." },
  { names: ["Inexorable Critical II"], quote: "Inexorable Critical II: Can no longer be obtained." },
  {
    names: ["Lightning Penetration"],
    // Las notas oficiales la escriben con una errata («Lighting»): se copia tal cual.
    quote: "Lighting Penetration: Can no longer be obtained, existing items have been converted into the new Elemental Penetration Support.",
    fate: "elemental-penetration",
  },
  { names: ["Overreach"], quote: "Overreach: Can no longer be obtained." },
  { names: ["Persistent Ground III"], quote: "Persistent Ground III: Can no longer be obtained." },
  { names: ["Pin II"], quote: "Pin II: Can no longer be obtained." },
  { names: ["Pin III"], quote: "Pin III: Can no longer be obtained." },
  { names: ["Pinpoint Critical"], quote: "Pinpoint Critical: Can no longer be obtained." },
  { names: ["Poison I", "Poison II", "Poison III"], quote: "Poison I, II, and III: Can no longer be obtained." },
  { names: ["Practical Magic II"], quote: "Practical Magic II: Can no longer be obtained." },
  { names: ["Projectile Acceleration III"], quote: "Projectile Acceleration III: Can no longer be obtained." },
  { names: ["Rapid Attacks III"], quote: "Rapid Attacks III: Can no longer be obtained." },
  { names: ["Remnant Potency III"], quote: "Remnant Potency III: Can no longer be obtained." },
  { names: ["Rending Apex"], quote: "Rending Apex: Can no longer be obtained." },
  { names: ["Upwelling I", "Upwelling II"], quote: "Upwelling I and II: Can no longer be obtained." },
  { names: ["Urgent Totems III"], quote: "Urgent Totems III: Can no longer be obtained." },
  { names: ["Volatility"], quote: "Volatility: Can no longer be obtained, and existing items will be deleted upon logging in.", fate: "deleted" },
  // Añadidas el 8-12-2026 al leer las notas oficiales: la traducción no las traía.
  { names: ["Alignment I", "Alignment II", "Alignment III"], quote: "Alignment I, II, and III: Can no longer be obtained." },
  { names: ["Barbs III"], quote: "Barbs III: Can no longer be obtained." },
  { names: ["Crackling Barrier"], quote: "Crackling Barrier: Can no longer be obtained." },
  { names: ["Execrate"], quote: "Execrate: Can no longer be obtained." },
  { names: ["Reinforced Totems I", "Reinforced Totems II"], quote: "Reinforced Totems I and II: Can no longer be obtained." },
  { names: ["Syzygy"], quote: "Syzygy: Can no longer be obtained." },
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
