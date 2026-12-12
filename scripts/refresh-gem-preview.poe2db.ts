/**
 * Avance de las gemas de la 1.0, leído de poe2db (8-12-2026).
 *
 * Hasta que el parche esté en los servidores de Grinding Gear Games, los
 * archivos del juego no traen las gemas del Duelista ni de la Sombra. poe2db
 * tiene una página de avance con las que GGG ha enseñado (nombre, etiquetas,
 * arma, nivel de la gema sin tallar y texto):
 *
 *      https://poe2db.tw/us/Conquerors_of_Wraeclast_gems
 *
 * Este script la lee y escribe `server/data/gemsPreview.json`. La web añade
 * esas gemas a las del juego SOLO si el juego aún no las trae
 * (`server/advice/gemPreview.ts`): el día que `npm run data:gems` lea la 1.0,
 * el avance deja de usarse solo y se borra el archivo.
 *
 * Límites, que la web dice al enseñarlas:
 *  - Solo hay inglés: poe2db no tiene estas gemas en español.
 *  - Son las cifras del nivel de gema que se enseñó, no una tabla por nivel.
 *  - Las asistencias no traen el nivel al que se tallan: la web las conoce,
 *    pero no las aconseja.
 *
 * Uso:  npm run data:gems:avance
 *       npm run data:gems:avance -- --input pagina.html   (una copia ya bajada)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SOURCE_URL = "https://poe2db.tw/us/Conquerors_of_Wraeclast_gems";
const OUTPUT = fileURLToPath(new URL("../server/data/gemsPreview.json", import.meta.url));
// Con «Mozilla/5.0» a secas poe2db y el foro contestan 403.
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/** Etiquetas del juego, inglés → español: tabla `GemTags` de los archivos del juego 0.5.5.10. */
const TAG_ES: Record<string, string> = {
  Fire: "Fuego",
  Cold: "Hielo",
  Lightning: "Rayo",
  Chaos: "Caos",
  Spell: "Hechizo",
  Projectile: "Proyectil",
  Melee: "Cuerpo a cuerpo",
  Minion: "Esbirro",
  Aura: "Aura",
  Attack: "Ataque",
  AoE: "AdE",
  Duration: "Duración",
  Curse: "Maldición",
  Chaining: "Encadenamiento",
  Totem: "Tótem",
  Trap: "Trampa",
  Trigger: "Activación",
  Warcry: "Grito de guerra",
  Channelling: "Canalización",
  Herald: "Heraldo",
  Physical: "Físico",
  Travel: "Viaje",
  Strike: "Golpe",
  Nova: "Nova",
  Banner: "Estandarte",
  Slam: "Embate",
  Mark: "Señal",
  Orb: "Orbe",
  Meta: "Metahabilidad",
  Detonator: "Detonadora",
  Buff: "Efecto beneficioso",
  Persistent: "Persistente",
  Sustained: "Sostenida",
  Payoff: "Compensación",
  Grenade: "Granada",
  Command: "Orden",
  Remnant: "Remanente",
  Staged: "Fases",
  Conditional: "Condicional",
  Companion: "Compañero",
  Hazard: "Peligro",
  Repeatable: "Repetible",
  Plant: "Planta",
  Wind: "Viento",
  Storm: "Tormenta",
};

/** El arma que pide la gema → el grupo de tallado con que la web la ordena. */
const WEAPON_GROUP: ReadonlyArray<{ pattern: RegExp; group: string }> = [
  { pattern: /\bSwords?\b/, group: "Espada" },
  { pattern: /\bDaggers?\b/, group: "Daga" },
  { pattern: /\bTrap\b/, group: "Trampa" },
  { pattern: /\bCrossbow\b/, group: "Ballesta" },
  { pattern: /\bMace\b/, group: "Maza" },
];

const ATTRIBUTE: Record<string, "Fue" | "Des" | "Int"> = {
  Str: "Fue",
  Dex: "Des",
  Int: "Int",
};

/** Erratas de la transcripción de poe2db. Solo las evidentes. */
const TYPOS: ReadonlyArray<[RegExp, string]> = [
  [/\bshofr delay\b/g, "short delay"],
  [/\bcoount\b/g, "count"],
  [/\bafteriimages\b/g, "afterimages"],
  [/\bmaximum Mama\b/g, "maximum Mana"],
  [/\bsignficantly\b/g, "significantly"],
  [/\bcreates of nightmare\b/g, "creatures of nightmare"],
  [/\bin a across pattern\b/g, "in a cross pattern"],
  [/\bOverchannell\b/g, "Overchannel"],
];

export interface PreviewGem {
  slug: string;
  name: string;
  kind: "skill" | "support";
  attribute: "Fue" | "Des" | "Int" | null;
  /** Nivel de la gema sin tallar («Tier» en poe2db). null: la página no lo dice. */
  grade: number | null;
  tags: string[];
  cutGroups: string[];
  /** El arma que pide, tal como lo dice la página («Dagger», «One Hand Sword, Two Hand Sword»). */
  weapon: string | null;
  reserve: string | null;
  category: string | null;
  costMultiplier: string | null;
  /** El nivel de gema del que son las cifras («13», «20 (Max)»). */
  shownLevel: string | null;
  description: string;
  effects: string[];
}

const args = process.argv.slice(2);
const inputAt = args.indexOf("--input");

async function page(): Promise<string> {
  if (inputAt >= 0) return readFileSync(args[inputAt + 1], "utf8");
  const response = await fetch(SOURCE_URL, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!response.ok) throw new Error(`poe2db contesta ${response.status} en ${SOURCE_URL}`);
  return response.text();
}

const text = (html: string) =>
  TYPOS.reduce(
    (out, [pattern, fixed]) => out.replace(pattern, fixed),
    html
      .replace(/<[^>]+>/g, "")
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .replace(/&nbsp;/g, " ")
      // «[Rupture|Ruptured]» → «Ruptured».
      .replace(/\[[^\]|]*\|([^\]]*)\]/g, "$1")
      .replace(/\s+/g, " ")
      .trim(),
  );

const slugOf = (name: string) => encodeURIComponent(name.replace(/['’]/g, "").replace(/ /g, "_"));

export function parsePreview(html: string): {
  gems: PreviewGem[];
  unknownTags: string[];
  skipped: string[];
} {
  const from = html.indexOf("Conquerors of Wraeclast Gem");
  if (from < 0) throw new Error("La página ya no tiene la lista «Conquerors of Wraeclast Gem»: mirar poe2db a mano.");
  const cards = html.slice(from).split('<div class="col">').slice(1);
  const gems: PreviewGem[] = [];
  const unknownTags = new Set<string>();
  const skipped: string[] = [];
  for (const card of cards) {
    // Las fichas con el enlace `GemItem` son las del avance. Las otras son las
    // gemas a medio hacer que ya estaban en los archivos de la 0.5.5: se saltan.
    // El tipo («Attack», «Support») va a veces dentro de un enlace de palabra clave.
    const title = /<a class="GemItem"[^>]*>([^<]+)<\/a><\/div><div>(.*?)<\/div>/.exec(card);
    if (!title) {
      const other = /<a class="[^"]*"[^>]*href="\/us\/[^"]*">([^<]+)<\/a><\/div>/.exec(card);
      if (other) skipped.push(text(other[1]));
      continue;
    }
    const name = text(title[1]);
    const type = text(title[2]);
    const properties = [...card.matchAll(/<div class="property">(.*?)<\/div>/g)].map((match) => text(match[1]));
    const requirements = [...card.matchAll(/<div class="requirements">(.*?)<\/div>/g)].map((match) => text(match[1]));
    const property = (label: RegExp) => {
      const found = properties.find((line) => label.test(line));
      return found ? found.replace(label, "").trim() : null;
    };
    const rawTags = [type, ...(properties[0] && !properties[0].includes(":") ? properties[0].split(",") : [])]
      .map((tag) => tag.replace(/[[\]]/g, "").trim())
      .filter(Boolean);
    const kind = type === "Support" ? "support" : "skill";
    const tags: string[] = [];
    for (const tag of rawTags) {
      if (tag === "Support") continue;
      const spanish = TAG_ES[tag];
      if (!spanish) unknownTags.add(tag);
      else if (!tags.includes(spanish)) tags.push(spanish);
    }
    const needs = requirements.join(" | ");
    const attributes = [...new Set([...needs.matchAll(/\b(Str|Dex|Int)\b/g)].map((match) => ATTRIBUTE[match[1]]))];
    const weaponLine = requirements.find((line) => !/\b(Level|Str|Dex|Int)\b/.test(line)) ?? null;
    const weapon = weaponLine ? weaponLine.replace(/^Requires:\s*/, "").trim() : null;
    const tier = property(/^Tier:/);
    const grade = tier && /^\d+$/.test(tier) ? Number(tier) : null;
    const reservation = property(/^Reservation:/);
    const reserve = reservation ? reservation.replace("Spirit", "Espíritu") : null;
    // Solo se pone en un grupo de tallado la gema de la que se sabe a qué nivel se talla.
    const cutGroups =
      kind === "skill" && grade !== null
        ? [
            ...(weapon ? WEAPON_GROUP.filter((entry) => entry.pattern.test(weapon)).map((entry) => entry.group) : []),
            ...(reserve ? ["Espíritu"] : []),
          ]
        : [];
    const description = text(/<div class="secDescrText">(.*?)<\/div>/.exec(card)?.[1] ?? "");
    const quality = card.indexOf("Additional Effects From Quality");
    const body = quality >= 0 ? card.slice(0, quality) : card;
    const effects = [...body.matchAll(/<div class="explicitMod">(.*?)<\/div>/g)].map((match) => text(match[1])).filter(Boolean);
    gems.push({
      slug: slugOf(name),
      name,
      kind,
      attribute: attributes.length === 1 ? attributes[0] : null,
      grade,
      tags,
      cutGroups,
      weapon,
      reserve,
      category: property(/^Category:/),
      costMultiplier: property(/^Cost( & Reservation)? Multiplier:/),
      shownLevel: property(/^Level:/),
      description,
      effects,
    });
  }
  return { gems, unknownTags: [...unknownTags], skipped };
}

async function main() {
  const { gems, unknownTags, skipped } = parsePreview(await page());
  if (gems.length < 60) throw new Error(`Solo ${gems.length} gemas leídas: la página ha cambiado de forma. No se escribe nada.`);
  const skills = gems.filter((gem) => gem.kind === "skill");
  const supports = gems.filter((gem) => gem.kind === "support");
  const data = {
    source: "poe2db, avance de la 1.0 (lo que Grinding Gear Games ha enseñado antes del parche)",
    sourceUrl: SOURCE_URL,
    patch: "1.0",
    fetchedAt: new Date().toISOString().slice(0, 10),
    skills,
    supports,
  };
  writeFileSync(OUTPUT, `${JSON.stringify(data, null, 1)}\n`, "utf8");
  console.log(`${skills.length} habilidades y ${supports.length} asistencias del avance de la 1.0`);
  const byGroup = new Map<string, string[]>();
  for (const gem of skills)
    for (const group of gem.cutGroups) byGroup.set(group, [...(byGroup.get(group) ?? []), `${gem.name} (${gem.grade})`]);
  for (const [group, names] of byGroup) console.log(`  ${group}: ${names.join(", ")}`);
  const loose = skills.filter((gem) => gem.cutGroups.length === 0).map((gem) => gem.name);
  if (loose.length > 0) console.log(`  sin grupo de tallado (no dicen nivel o no piden arma): ${loose.join(", ")}`);
  const noAttribute = supports.filter((gem) => gem.attribute === null).map((gem) => gem.name);
  if (noAttribute.length > 0) console.log(`  asistencias sin atributo en la página (la web no las carga): ${noAttribute.join(", ")}`);
  if (skipped.length > 0) console.log(`fuera: ${skipped.length} fichas de la 0.5.5 repetidas en la página: ${skipped.join(", ")}`);
  if (unknownTags.length > 0) console.log(`etiquetas que el juego 0.5.5 no tiene (no se enseñan): ${unknownTags.join(", ")}`);
  console.log(`escrito ${OUTPUT}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
