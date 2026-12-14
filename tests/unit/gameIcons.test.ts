import { describe, expect, it } from "vitest";
import type { ServerConfig } from "../../server/config";
import { loadGameIcons } from "../../server/gameIcons";
import { securityHeaders } from "../../server/security";
import { artUrl, buildIconFinder, GAME_ART_HOST, GAME_IMAGE_HOST, GAME_IMAGE_PATH, GameIconsResponseSchema, type TextPiece } from "../../shared/gameIcons";

const EXALTED = "/gen/image/abc/0123456789/CurrencyAddModToRare.png";
const PERFECT = "/gen/image/abd/0123456789/CurrencyAddModToRarePerfect.png";
const ARTIFICER = "/gen/image/abe/0123456789/CurrencyAddEquipmentSocket.png";
const ALCHEMY = "/gen/image/abf/0123456789/CurrencyUpgradeToRare.png";

const LIST: Array<[string, string | null, string]> = [
  ["Exalted Orb", "Orbe exaltado", EXALTED],
  ["Perfect Exalted Orb", "Orbe exaltado perfecto", PERFECT],
  ["Artificer's Orb", "Orbe de artífice", ARTIFICER],
  ["Orb of Alchemy", "Orbe de alquimia", ALCHEMY],
  ["Thaumaturgic Flux", null, "/gen/image/abg/0123456789/Flux.png"],
];

const ART: Array<[string, string | null, string, "gem" | "unique" | "base"]> = [
  ["Lightning Arrow", "Flecha de rayo", "Gems/New/LightningArrowSkillGem", "gem"],
  ["Brutality", "Brutalidad", "Gems/New/NewSupport/BrutalitySupportGem", "gem"],
  ["Bramblejack", null, "Armours/BodyArmours/Uniques/Bramblejack", "unique"],
  ["Greed's Embrace", "Abrazo de avaricia", "Armours/BodyArmours/Uniques/Greeds Embrace", "unique"],
  ["Withered Wand", "Varita marchita", "Weapons/OneHandWeapons/Wands/Basetypes/Wand01", "base"],
];

const finder = buildIconFinder({ icons: LIST, art: ART });
const match = finder.split;
const icons = (pieces: TextPiece[]) => pieces.filter((piece): piece is { icon: string; text: string } => typeof piece !== "string");
const joined = (pieces: TextPiece[]) => pieces.map((piece) => (typeof piece === "string" ? piece : piece.text)).join("");

describe("iconos del juego junto al nombre", () => {
  it("pone el icono delante del nombre en español y no toca el texto", () => {
    const text = "Gasta un Orbe exaltado en el arma.";
    const pieces = match(text);
    expect(joined(pieces)).toBe(text);
    expect(icons(pieces)).toEqual([{ icon: `${GAME_IMAGE_HOST}${EXALTED}`, text: "Orbe exaltado" }]);
  });

  it("entiende el nombre en inglés, en minúsculas y en plural", () => {
    expect(icons(match("Use two exalted orbs here."))[0]).toEqual({ icon: `${GAME_IMAGE_HOST}${EXALTED}`, text: "exalted orbs" });
    expect(icons(match("Guarda los Orbes exaltados."))[0]?.text).toBe("Orbes exaltados");
    expect(icons(match("Con tres Orbes de alquimia basta."))[0]?.icon).toBe(`${GAME_IMAGE_HOST}${ALCHEMY}`);
  });

  it("el nombre largo gana al corto que lleva dentro", () => {
    expect(icons(match("Un Orbe exaltado perfecto vale más."))).toEqual([{ icon: `${GAME_IMAGE_HOST}${PERFECT}`, text: "Orbe exaltado perfecto" }]);
    expect(icons(match("A Perfect Exalted Orb is rare."))[0]?.icon).toBe(`${GAME_IMAGE_HOST}${PERFECT}`);
  });

  it("un objeto repetido lleva icono solo la primera vez", () => {
    const text = "El Orbe exaltado añade una línea. Otro Orbe exaltado añade otra.";
    const pieces = match(text);
    expect(icons(pieces)).toHaveLength(1);
    expect(joined(pieces)).toBe(text);
  });

  it("acepta la comilla recta y la tipográfica", () => {
    expect(icons(match("An Artificer's Orb adds a socket."))).toHaveLength(1);
    expect(icons(match("An Artificer’s Orb adds a socket."))).toHaveLength(1);
  });

  it("no casa dentro de otra palabra ni inventa iconos", () => {
    expect(match("Los superOrbe exaltadores no existen.")).toEqual(["Los superOrbe exaltadores no existen."]);
    expect(match("Sube la vida y las resistencias.")).toEqual(["Sube la vida y las resistencias."]);
  });

  it("un objeto sin nombre en español se reconoce por el inglés", () => {
    expect(icons(match("El Thaumaturgic Flux sale en expediciones."))).toHaveLength(1);
  });

  it("sin lista devuelve el texto tal cual", () => {
    expect(buildIconFinder({ icons: [] }).split("Orbe exaltado")).toEqual(["Orbe exaltado"]);
  });
});

describe("iconos de gemas, únicos y equipo", () => {
  it("pone el dibujo del juego a una gema y a un único con nombre de varias palabras", () => {
    const pieces = match("Usa Flecha de rayo y ponte «Abrazo de avaricia».");
    expect(icons(pieces)).toEqual([
      { icon: `${GAME_ART_HOST}/poe2/Art/2DItems/Gems/New/LightningArrowSkillGem.dds?format=webp`, text: "Flecha de rayo" },
      { icon: `${GAME_ART_HOST}/poe2/Art/2DItems/Armours/BodyArmours/Uniques/Greeds%20Embrace.dds?format=webp`, text: "Abrazo de avaricia" },
    ]);
    expect(joined(pieces)).toBe("Usa Flecha de rayo y ponte «Abrazo de avaricia».");
  });

  it("solo los reconoce como los escribe el juego, con su mayúscula", () => {
    expect(icons(match("una flecha de rayo cualquiera"))).toHaveLength(0);
    expect(icons(match("Varitas marchitas"))).toHaveLength(0);
  });

  it("un nombre de una sola palabra solo cuenta entre comillas: «Brutalidad» sí, la brutalidad no", () => {
    expect(icons(match("Brutalidad sube el daño físico."))).toHaveLength(0);
    expect(icons(match("Pon «Brutalidad» en la habilidad."))).toEqual([{ icon: artUrl("Gems/New/NewSupport/BrutalitySupportGem"), text: "Brutalidad" }]);
    expect(icons(match("Bramblejack es un único."))).toHaveLength(0);
    expect(icons(match('The "Bramblejack" unique.'))).toHaveLength(1);
  });

  it("da el icono de un nombre exacto, de una palabra o de varias, sin mirar mayúsculas", () => {
    expect(finder.of("Brutalidad")).toBe(artUrl("Gems/New/NewSupport/BrutalitySupportGem"));
    expect(finder.of("lightning arrow")).toBe(artUrl("Gems/New/LightningArrowSkillGem"));
    expect(finder.of("Orbe exaltado")).toBe(`${GAME_IMAGE_HOST}${EXALTED}`);
    expect(finder.of("Algo que no existe")).toBeNull();
  });

  it("una moneda y una gema seguidas llevan cada una su icono, sin pisarse", () => {
    const pieces = match("Gasta un Orbe exaltado y talla Flecha de rayo.");
    expect(icons(pieces).map((piece) => piece.text)).toEqual(["Orbe exaltado", "Flecha de rayo"]);
  });
});

describe("los dos nombres de lo que tiene precio", () => {
  it("da el inglés y el español, se escriba como se escriba", () => {
    expect(finder.names("Orbe exaltado")).toEqual({ en: "Exalted Orb", es: "Orbe exaltado" });
    expect(finder.names("  orbes de ALQUIMIA ")?.en).toBe("Orb of Alchemy");
    expect(finder.names("orbe de artifice")?.en).toBe("Artificer's Orb");
    expect(finder.names("Exalted Orbs")?.es).toBe("Orbe exaltado");
    expect(finder.names("Abrazo de avaricia")?.en).toBe("Greed's Embrace");
  });

  it("no inventa: una gema, una base o un nombre desconocido no tienen precio", () => {
    expect(finder.names("Flecha de rayo")).toBeNull();
    expect(finder.names("Varita marchita")).toBeNull();
    expect(finder.names("Orbe inventado")).toBeNull();
  });

  it("los únicos de la lista del servidor traen su nombre del juego en español", () => {
    const real = buildIconFinder(loadGameIcons());
    expect(real.names("Abrazo de avaricia")).toEqual({ en: "Greed's Embrace", es: "Abrazo de avaricia" });
    const uniques = loadGameIcons().art.filter(([, , , kind]) => kind === "unique");
    expect(uniques.filter(([en, es]) => es !== null && es !== en).length).toBeGreaterThan(300);
  });
});

describe("un único en español dentro de una frase", () => {
  it("solo lleva dibujo entre comillas: su nombre puede ser una frase corriente", () => {
    const art = artUrl("Armours/BodyArmours/Uniques/Greeds Embrace");
    expect(icons(match("Llevas «Abrazo de avaricia» en el pecho."))).toEqual([{ icon: art, text: "Abrazo de avaricia" }]);
    expect(icons(match("Abrazo de avaricia es lo que te da el oro."))).toEqual([]);
    // En inglés sigue como estaba, y pedir el dibujo por su nombre exacto también.
    expect(icons(match("Greed's Embrace is a body armour."))).toHaveLength(1);
    expect(finder.of("Abrazo de avaricia")).toBe(art);
    expect(finder.item({ name: "Abrazo de avaricia", baseType: "Coraza", unique: true })).toBe(art);
  });

  it("con la lista del servidor, «De la nada» y «El pacto» no ponen icono en una frase normal", () => {
    const real = buildIconFinder(loadGameIcons());
    for (const text of ["De la nada te sale un jefe.", "El pacto con el Encapuchado es gratis.", "Golpe mortal es una asistencia."]) {
      expect(icons(real.split(text)), text).toEqual([]);
    }
  });
});

describe("el plural de un nombre de varias palabras", () => {
  it("«Withered Wands» lleva el dibujo de la base, entero", () => {
    expect(icons(match("Two Withered Wands dropped."))).toEqual([
      { icon: artUrl("Weapons/OneHandWeapons/Wands/Basetypes/Wand01"), text: "Withered Wands" },
    ]);
  });
});

describe("el dibujo de una pieza de equipo", () => {
  const WAND = artUrl("Weapons/OneHandWeapons/Wands/Basetypes/Wand01");

  it("un único lleva su propio dibujo, no el de su base", () => {
    expect(finder.item({ name: "Bramblejack", baseType: "Withered Wand", unique: true })).toBe(artUrl("Armours/BodyArmours/Uniques/Bramblejack"));
  });

  it("una pieza rara lleva el dibujo de su base, en inglés o en español", () => {
    expect(finder.item({ name: "Doom Song", baseType: "Withered Wand", unique: false })).toBe(WAND);
    expect(finder.item({ name: "Canto funesto", baseType: "Varita marchita", unique: false })).toBe(WAND);
  });

  it("un objeto mágico trae la base dentro del nombre", () => {
    expect(finder.item({ name: "Varita marchita del lobo", baseType: "Varita marchita del lobo", unique: false })).toBe(WAND);
    expect(finder.item({ name: "Sturdy Withered Wand of Sparks", baseType: "Sturdy Withered Wand of Sparks", unique: false })).toBe(WAND);
  });

  it("una pieza rara que se llama como una gema o un único no coge ese dibujo", () => {
    expect(finder.item({ name: "Lightning Arrow", baseType: "Withered Wand", unique: false })).toBe(WAND);
    expect(finder.item({ name: "Bramblejack", baseType: "Soldier Helmet", unique: false })).toBeNull();
  });

  it("un único que la web no conoce se queda con el dibujo de su base", () => {
    expect(finder.item({ name: "Único sin ficha", baseType: "Withered Wand", unique: true })).toBe(WAND);
  });

  it("una base que la web no conoce no lleva dibujo", () => {
    expect(finder.item({ name: "Gale Crown", baseType: "Soldier Helmet", unique: false })).toBeNull();
    expect(finder.item({ name: "x", baseType: "Withered Wandering", unique: false })).toBeNull();
  });

  it("las piezas del ejemplo tienen dibujo en la lista del servidor", () => {
    const real = buildIconFinder(loadGameIcons());
    for (const baseType of ["Varnished Crossbow", "Soldier Helm", "Yelmo de soldado", "Pilgrim Vestments", "Laced Boots", "Rawhide Belt", "Jade Amulet", "Iron Ring"]) {
      expect(real.item({ name: "x", baseType, unique: false }), baseType).toContain(GAME_ART_HOST);
    }
  });
});

describe("la lista de iconos que manda el servidor", () => {
  const response = loadGameIcons();

  it("trae las monedas que se encuentra un novato, con su nombre del juego en español", () => {
    expect(() => GameIconsResponseSchema.parse(response)).not.toThrow();
    expect(response.icons.length).toBeGreaterThan(150);
    const spanish = new Map(response.icons.map(([en, es]) => [en, es]));
    expect(spanish.get("Exalted Orb")).toBe("Orbe exaltado");
    expect(spanish.get("Scroll of Wisdom")).toBe("Pergamino de sabiduría");
    expect(spanish.get("Uncut Skill Gem")).toBe("Gema de habilidad sin tallar");
  });

  it("solo lleva rutas del generador de imágenes de GGG, nunca una dirección completa", () => {
    for (const [, , image] of response.icons) expect(image).toMatch(GAME_IMAGE_PATH);
  });

  it("trae gemas, únicos y equipo con el dibujo del juego, y ninguna gema con el hueco «BlankGem»", () => {
    const kinds = new Map<string, number>();
    for (const [, , short, kind] of response.art) {
      kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
      expect(short.endsWith("BlankGem")).toBe(false);
    }
    expect(kinds.get("gem")).toBeGreaterThan(300);
    expect(kinds.get("unique")).toBeGreaterThan(200);
    expect(kinds.get("base")).toBeGreaterThan(500);
    const real = buildIconFinder(response);
    expect(real.of("Flecha de rayo")).toContain("LightningArrowSkillGem");
    expect(real.of("Varita marchita")).toContain("Wand01");
  });

  it("el buscador se construye con la lista entera y reconoce una respuesta real", () => {
    const real = buildIconFinder(response);
    const pieces = real.split("Usa un Orbe de transmutación y después un Orbe de aumento. El Orbe regio lo vuelve raro.");
    expect(icons(pieces).map((piece) => piece.text)).toEqual(["Orbe de transmutación", "Orbe de aumento", "Orbe regio"]);
  });

  it("reconoce en español para Mercado los objetos nuevos de intercambio de la 1.0 (runas, sellos y llaves sin icono de GGG)", () => {
    const real = buildIconFinder(response);
    expect(real.names("Runa de inspiración")).toEqual({ en: "Inspiration Rune", es: "Runa de inspiración" });
    expect(real.names("Primer sello de Sevira")).toEqual({ en: "Sevira's First Signet", es: "Primer sello de Sevira" });
  });
});

describe("la política de seguridad de la web publicada", () => {
  it("deja cargar imágenes solo de la propia web y de los dos sitios de iconos", () => {
    const headers = new Map<string, string>();
    const handler = securityHeaders({ nodeEnv: "production" } as ServerConfig);
    handler({} as never, { setHeader: (name: string, value: string) => headers.set(name, value) } as never, () => undefined);
    const policy = headers.get("Content-Security-Policy") ?? "";
    expect(policy).toContain(`img-src 'self' data: ${GAME_IMAGE_HOST} ${GAME_ART_HOST};`);
  });
});

/*
 * 8-12-2026: el buscador probaba miles de nombres en cada letra del texto y al
 * abrir «Actos» la página se quedaba parada varios segundos. Ahora solo prueba
 * los nombres que empiezan por las letras que hay en ese sitio; debe trocear
 * exactamente igual.
 */
describe("el buscador busca por cómo empieza cada nombre", () => {
  const GOLD = "/gen/image/abh/0123456789/Gold.png";
  const short = buildIconFinder({
    icons: [...LIST, ["Gold", "Oro", GOLD]],
    art: [...ART, ["Ire", "Ira", "Gems/New/IreSkillGem", "gem"]],
  });

  it("vale un nombre más corto que la clave, con plural y sin mirar mayúsculas", () => {
    expect(icons(short.split("Guarda el oro."))).toEqual([{ icon: `${GAME_IMAGE_HOST}${GOLD}`, text: "oro" }]);
    expect(icons(short.split("ORO y más oros."))[0]?.text).toBe("ORO");
    expect(icons(short.split("El tesoro no es una moneda."))).toEqual([]);
    expect(icons(short.split("Talla «Ira» cuando puedas."))).toEqual([{ icon: artUrl("Gems/New/IreSkillGem"), text: "Ira" }]);
    expect(icons(short.split("La ira no es una gema."))).toEqual([]);
  });

  it("vale el plural en una primera palabra corta: «Orbs of Alchemy»", () => {
    expect(icons(short.split("Two Orbs of Alchemy, please."))).toEqual([{ icon: `${GAME_IMAGE_HOST}${ALCHEMY}`, text: "Orbs of Alchemy" }]);
  });

  it("el nombre puede empezar con espacio duro o comilla tipográfica dentro de la clave", () => {
    const nbsp = String.fromCharCode(160);
    expect(icons(short.split(`Usa un Orb${nbsp}of${nbsp}Alchemy.`))).toHaveLength(1);
    expect(icons(short.split("«Greed’s Embrace» da oro."))[0]?.text).toBe("Greed’s Embrace");
  });

  it("con la lista entera del juego, una guía larga se trocea sin parar la página", () => {
    const real = buildIconFinder(loadGameIcons());
    const lines = Array.from(
      { length: 300 },
      (_, index) =>
        `Paso ${index}: gasta un Orbe exaltado en la Ballesta barnizada, talla Flecha de rayo y guarda los Orbes de alquimia para «Abrazo de avaricia» después del jefe del acto.`,
    );
    const started = performance.now();
    const found = lines.map((line) => icons(real.split(line)).map((piece) => piece.text));
    const elapsed = performance.now() - started;
    expect(found[0]).toEqual(["Orbe exaltado", "Ballesta barnizada", "Flecha de rayo", "Orbes de alquimia", "Abrazo de avaricia"]);
    // Con la expresión única de antes esto tardaba varios segundos.
    expect(elapsed).toBeLessThan(1500);
  });
});
