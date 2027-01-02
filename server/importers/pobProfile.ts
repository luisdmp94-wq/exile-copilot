import { UNNAMED_IMPORT } from "../../shared/overlayLink.js";
import {
  PLACEHOLDER_CHARACTER_LEVEL,
  type CharacterProfile,
} from "../../shared/domain.js";
import type { PobPartial } from "../adapters/pobXml.js";
import { pobContentDigests, trimPobXml } from "../../shared/pobBuild.js";

/**
 * El XML se guarda recortado a lo que se calcula (árbol, equipo, gemas y
 * configuración activos) y solo si es razonable: el personaje entero no puede
 * pasar de 512 KiB al guardarse. Si no cabe, la web escribe la build desde la ficha.
 */
const MAX_STORED_XML = 250_000;

/**
 * Personaje a partir de lo leído en un código PoB2, sin dependencias de Node:
 * lo usan el importador del servidor y el chequeo de build en el navegador.
 */

export interface ImportDefaults {
  league: string;
  patch: string;
}

/** Convierte 0_5, 0.5 o 0.5.4f en una familia comparable: 0.5. */
function versionFamily(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^\s*(\d+)[_.](\d+)/.exec(value);
  return match ? `${match[1]}.${match[2]}` : null;
}

function storedXml(partial: PobPartial): { xml?: string; itemsDigest?: string; skillsDigest?: string } {
  if (!partial.xml) return {};
  const xml = trimPobXml(partial.xml);
  return xml.length <= MAX_STORED_XML ? { xml, ...digestsOf(partial) } : {};
}

function digestsOf(partial: PobPartial): { itemsDigest: string; skillsDigest: string } {
  const digests = pobContentDigests({ items: partial.items, skills: partial.skills });
  return { itemsDigest: digests.items, skillsDigest: digests.skills };
}

export function profileFromPob(
  partial: PobPartial,
  decodeWarnings: string[],
  defaults: ImportDefaults,
): { profile: CharacterProfile; warnings: string[] } {
  const now = new Date().toISOString();
  const warnings = [...decodeWarnings];
  const treeFamily = versionFamily(partial.passiveTreeVersion);
  const patchFamily = versionFamily(defaults.patch);
  const versionMismatch = treeFamily !== null
    && patchFamily !== null
    && treeFamily !== patchFamily;
  const pobVersionLabel = [
    partial.targetVersion ? `compatibilidad ${partial.targetVersion}` : null,
    partial.passiveTreeVersion ? `árbol ${partial.passiveTreeVersion}` : null,
  ].filter((value): value is string => value !== null).join(" · ");
  const profile: CharacterProfile = {
    id: crypto.randomUUID(),
    name: UNNAMED_IMPORT,
    characterClass: partial.characterClass ?? "Desconocida",
    // ascendClassName de PoB es un nombre visible, no un id oficial verificado.
    ascendancy: partial.ascendancy ?? null,
    ascendancyId: null,
    // PoB puede no traer nivel: entonces el número es un mínimo técnico y así
    // queda declarado, en vez de pasar por un nivel 1 observado.
    level: partial.level ?? PLACEHOLDER_CHARACTER_LEVEL,
    levelSource: partial.level !== undefined ? "observed" : "placeholder",
    archetype: null, // nunca hardcodeado: el usuario lo declara si quiere
    league: defaults.league,
    patch: defaults.patch,
    items: partial.items,
    skills: partial.skills,
    passives: {
      allocated: partial.passives,
      ...(partial.attributeChoices ? { attributeChoices: partial.attributeChoices } : {}),
    },
    attributes: partial.attributes ?? { str: null, dex: null, int: null },
    resistances: partial.resistances ?? { fire: null, cold: null, lightning: null, chaos: null },
    ...(partial.life !== undefined ? { life: partial.life } : {}),
    ...(partial.mana !== undefined ? { mana: partial.mana } : {}),
    ...(partial.energyShield !== undefined ? { energyShield: partial.energyShield } : {}),
    ...(partial.evasion !== undefined ? { evasion: partial.evasion } : {}),
    ...(partial.armour !== undefined ? { armour: partial.armour } : {}),
    ...(partial.notes ? { notes: partial.notes } : {}),
    ...(partial.targetVersion || partial.passiveTreeVersion || partial.xml
      ? {
          pobImport: {
            ...(partial.targetVersion ? { targetVersion: partial.targetVersion } : {}),
            ...(partial.passiveTreeVersion
              ? { passiveTreeVersion: partial.passiveTreeVersion }
              : {}),
            ...storedXml(partial),
          },
        }
      : {}),
    sources: [
      {
        kind: "user",
        label: `Instantánea importada desde Path of Building 2${pobVersionLabel ? ` · ${pobVersionLabel}` : ""}`,
        retrievedAt: now,
      },
    ],
    importedAt: now,
  };

  if (versionMismatch) {
    warnings.unshift(
      `Incompatibilidad de versión — el árbol pasivo de PoB2 declara ${partial.passiveTreeVersion} (familia ${treeFamily}), pero Exile Copilot está analizando con ${defaults.patch}. Actualiza o convierte la build en PoB2 antes de aceptar recomendaciones.`,
    );
  }
  warnings.push(
    partial.passiveTreeVersion && treeFamily === patchFamily
      ? `Versión parcial — PoB2 declara el árbol pasivo ${partial.passiveTreeVersion}, compatible con la familia ${patchFamily}; la liga y el parche exactos "${defaults.patch}" siguen sin verificarse.`
      : `No verificado — se asume liga "${defaults.league}" y parche "${defaults.patch}" por defecto.`,
    ...(partial.items.length === 0
      ? ["Completa el equipo manualmente o exporta desde PoB2 un personaje que tenga el set de objetos activo."]
      : []),
  );
  return { profile, warnings };
}
