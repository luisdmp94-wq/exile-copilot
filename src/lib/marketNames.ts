import type { IconFinder } from "@shared/gameIcons.js";

/**
 * poe.ninja solo conoce los nombres en inglés. Quien juega con el cliente en
 * español escribe «Orbe exaltado» y se quedaba con un «No verificado» sin
 * explicación. Aquí se traduce lo que escribe antes de consultar, y al enseñar
 * la tabla se le devuelve el nombre en español.
 *
 * Las seis monedas de uso diario se reconocen sin ayuda de nadie, con las
 * formas habituales («de caos» / «del caos»). Lo demás (runas, esencias,
 * únicos…) sale de la lista de nombres del juego que ya trae la web para los
 * iconos (`finder.names`), si ha llegado.
 */
const SPANISH_CURRENCY: ReadonlyArray<readonly [RegExp, string]> = [
  [/^orbes? de transmutacion$/, "Orb of Transmutation"],
  [/^orbes? de aumento$/, "Orb of Augmentation"],
  [/^orbes? regios?$/, "Regal Orb"],
  [/^orbes? exaltados?$/, "Exalted Orb"],
  [/^orbes? del? caos$/, "Chaos Orb"],
  [/^orbes? divinos?$/, "Divine Orb"],
];

type NameFinder = Pick<IconFinder, "names"> | null;

const plain = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** El nombre con el que hay que preguntar a poe.ninja; el mismo si no se reconoce. */
export function marketName(name: string, finder: NameFinder = null): string {
  const key = plain(name);
  const known = SPANISH_CURRENCY.find(([pattern]) => pattern.test(key))?.[1];
  return known ?? finder?.names(name)?.en ?? name.trim();
}

/**
 * Lo que se pregunta a poe.ninja y, al lado, lo que escribió el jugador: la
 * tabla lo usa si la lista de nombres del juego no ha llegado.
 */
export function marketQuery(text: string, finder: NameFinder = null): { names: string[]; typed: Map<string, string> } {
  const typed = new Map<string, string>();
  const names: string[] = [];
  for (const piece of text.split(",")) {
    const written = piece.replace(/\s+/g, " ").trim();
    if (written.length === 0) continue;
    const asked = marketName(written, finder);
    names.push(asked);
    if (asked !== written && !typed.has(asked)) typed.set(asked, written);
  }
  return { names, typed };
}

/**
 * El nombre que se enseña en la tabla. En español, el del juego en español; si
 * la web no lo conoce, lo que escribió el jugador. En inglés, el de poe.ninja.
 */
export function marketLabel(
  itemName: string,
  lang: "es" | "en",
  finder: NameFinder = null,
  typed: ReadonlyMap<string, string> = new Map(),
): string {
  if (lang === "en") return itemName;
  return finder?.names(itemName)?.es ?? typed.get(itemName) ?? itemName;
}
