/**
 * Los avisos de importación, en el idioma de la página.
 *
 * Los importadores (pieza pegada, código de PoB2, archivo .build) escriben sus
 * avisos en español y varias pantallas los reconocen por cómo empiezan
 * («Incompatibilidad de versión…»). Por eso se traducen al ENSEÑARLOS, no al
 * crearlos: el aviso guardado no cambia y al pasar de idioma se ve en el nuevo.
 *
 * Un aviso que no esté en la tabla se enseña tal cual: mejor en español que
 * escondido. `tests/unit/importWarningText.test.ts` recorre los importadores de
 * verdad para que un aviso nuevo sin traducir no pase desapercibido.
 */
type Rule = [RegExp, (match: RegExpExecArray) => string];

const ENGLISH: Rule[] = [
  // --- Pieza pegada desde el juego (server/importers/itemTextParser.ts) ---
  [/^Texto vacío o sin secciones reconocibles\.$/, () => "The text is empty or I can't find an item in it."],
  [/^No reconozco la rareza «(.*)»\.$/, (m) => `I don't recognise the rarity “${m[1]}”.`],
  [
    /^Falta la primera línea, «Clase de objeto»\. Copia la pieza entera con Ctrl\+Alt\+C\.$/,
    () => "The first line, “Item Class”, is missing. Copy the whole item with Ctrl+Alt+C.",
  ],
  [/^Falta la línea «Rareza»\.$/, () => "The “Rarity” line is missing."],
  [/^No encuentro el nombre de la pieza\.$/, () => "I can't find the item's name."],
  [/^Hay un modificador sin texto: no lo he guardado\.$/, () => "One modifier has no text: I didn't save it."],
  [
    /^Pegaste (\d+) piezas juntas: solo se guardó la primera\. Pega cada pieza por separado\.$/,
    (m) => `You pasted ${m[1]} items together: only the first one was saved. Paste each item on its own.`,
  ],
  [
    /^No se reconoció una cabecera de objeto de PoE2 en el texto pegado\.$/,
    () => "That doesn't look like a PoE2 item. Hover the item, press Ctrl+Alt+C and paste all the text.",
  ],
  [
    /^No sé en qué hueco va esta pieza \(«(.*)»\)\. La guardo en «Otros»\.$/,
    (m) => `I can't tell which slot this item goes in (“${m[1]}”). I saved it under “Other”.`,
  ],

  // --- Código de Path of Building 2 (server/adapters/pobXml.ts) ---
  [
    /^No verificado — el código PoB supera el límite de entrada \((\d+) caracteres\); rechazado por seguridad\.$/,
    (m) => `The PoB code is too long (over ${m[1]} characters): rejected for safety.`,
  ],
  [/^No verificado — el código PoB no es base64 válido$/, () => "That isn't a valid PoB code."],
  [
    /^No verificado — no se pudo descomprimir el código PoB \(zlib\) o supera el límite de descompresión de 2 MB$/,
    () => "The PoB code couldn't be unpacked, or it is larger than 2 MB once unpacked.",
  ],
  [
    /^No verificado — el código PoB no trae un XML bien formado; rechazado por seguridad\.$/,
    () => "The PoB code is damaged: rejected for safety.",
  ],
  [
    /^No verificado — PoB referencia el objeto (\S+) en (.+), pero no incluye su texto\.$/,
    (m) => `PoB lists item ${m[1]} in ${m[2]}, but doesn't include its text.`,
  ],
  [
    /^No verificado — (\d+) detalle\(s\) del texto de objetos de PoB2 no pudieron clasificarse; se conservaron como texto\.$/,
    (m) => `${m[1]} item detail(s) from PoB2 couldn't be classified; they were kept as text.`,
  ],
  [
    /^Rechazado — el código pertenece a Path of Building para PoE1\. Exile Copilot solo acepta PathOfBuilding2\.$/,
    () => "Rejected: that code is from Path of Building for PoE1. Exile Copilot only takes Path of Building 2.",
  ],
  [
    /^No verificado — el contenido inflado no declara la raíz PathOfBuilding2 de PoE2$/,
    () => "That isn't a Path of Building 2 export for PoE2.",
  ],
  [
    /^No verificado — instantánea leída de PoB2: (\d+) objeto\(s\), (\d+) grupo\(s\) de habilidad y (\d+) pasiva\(s\)\.$/,
    (m) => `Read from PoB2: ${m[1]} item(s), ${m[2]} skill group(s) and ${m[3]} passive(s). Not checked against the game.`,
  ],
  [/^El código PoB2 no contiene equipo activo\.$/, () => "The PoB2 code has no active gear."],
  [
    /^El código PoB2 no contiene grupos de habilidades activos\.$/,
    () => "The PoB2 code has no active skill groups.",
  ],
  [
    /^No verificado — error inesperado decodificando PoB: ([\s\S]*)$/,
    (m) => `Unexpected error reading the PoB code: ${m[1]}`,
  ],

  // --- Personaje a partir de PoB2 (server/importers/pobProfile.ts) ---
  [
    /^Incompatibilidad de versión — el árbol pasivo de PoB2 declara (\S+) \(familia (\S+)\), pero Exile Copilot está analizando con (.+)\. Actualiza o convierte la build en PoB2 antes de aceptar recomendaciones\.$/,
    (m) =>
      `Version mismatch: the PoB2 passive tree is ${m[1]} (family ${m[2]}), but Exile Copilot is working with ${m[3]}. Update or convert the build in PoB2 before taking any advice.`,
  ],
  [
    /^Versión parcial — PoB2 declara el árbol pasivo (\S+), compatible con la familia (\S+); la liga y el parche exactos "(.*)" siguen sin verificarse\.$/,
    (m) =>
      `PoB2 says the passive tree is ${m[1]}, which fits the ${m[2]} family; the exact league and patch “${m[3]}” aren't verified.`,
  ],
  [
    /^No verificado — se asume liga "(.*)" y parche "(.*)" por defecto\.$/,
    (m) => `League “${m[1]}” and patch “${m[2]}” are assumed by default.`,
  ],
  [
    /^Completa el equipo manualmente o exporta desde PoB2 un personaje que tenga el set de objetos activo\.$/,
    () => "Add your gear by hand, or export from PoB2 a character with its item set active.",
  ],

  // --- Archivo .build (server/importers/buildImporter.ts y gggBuildImporter.ts) ---
  [
    /^Personaje importado como borrador parcial: /,
    () =>
      "Imported as a partial draft: the .build file gives a name, ascendancy, skills and passives, but it isn't a full snapshot of your character.",
  ],
  [
    /^Para analizarlo como tu personaje, completa nivel y clase /,
    () =>
      "To analyse it as your character, fill in level and class and add gear copied from PoE2. The .build format doesn't hold that data reliably.",
  ],
  [
    /^Las pistas de inventario del plan no se han presentado /,
    () => "The plan's inventory hints aren't shown as equipped items or as real stats.",
  ],
  [
    /^El archivo \.build oficial es un PLAN de build objetivo /,
    () =>
      "The official .build file is a target build PLAN, not a snapshot of your character: it was saved as a reference build. Your current character isn't changed.",
  ],
  [
    /^Las pasivas se resuelven a su nombre inglés oficial /,
    () =>
      "Passives are resolved to their official English name with the registry built from GGG's export when the id is in it; an unknown id stays visible and is marked as not verified. Skill and support names aren't resolved yet: there is no built-in source for them.",
  ],
  [
    /^Los inventory_slots del plan son pistas de texto, /,
    () => "The plan's inventory_slots are text hints, not equipped items: no mods, bases or stats are taken from them.",
  ],
  [
    /^El archivo contiene (\d+) campo\(s\) no documentado\(s\) en el esquema GGG Build Planner v1; se conservan tal cual y se reexportan sin cambios: ([\s\S]*)\.$/,
    (m) =>
      `The file has ${m[1]} field(s) that aren't documented in the GGG Build Planner v1 schema; they are kept as they are and re-exported unchanged: ${m[2]}.`,
  ],
  [
    /^El plan se importó sin resolver nombres de pasivas: el árbol disponible no está verificado para el parche (.+)\. Los ids originales se conservan intactos\.$/,
    (m) =>
      `The plan was imported without resolving passive names: the tree we have isn't verified for patch ${m[1]}. The original ids are kept intact.`,
  ],
];

/** El aviso tal como lo ve quien lee la web en ese idioma. */
export function importWarningText(warning: string, lang: "es" | "en"): string {
  if (lang !== "en") return warning;
  for (const [pattern, write] of ENGLISH) {
    const match = pattern.exec(warning);
    if (match) return write(match);
  }
  return warning;
}

/** ¿Hay traducción para este aviso? Lo usan las pruebas. */
export function hasEnglishImportWarning(warning: string): boolean {
  return ENGLISH.some(([pattern]) => pattern.test(warning));
}
