import { describe, expect, it } from "vitest";
import type { ServerConfig } from "../../server/config";
import { loadGameIcons } from "../../server/gameIcons";
import { securityHeaders } from "../../server/security";
import { buildIconMatcher, GAME_IMAGE_HOST, GAME_IMAGE_PATH, GameIconsResponseSchema, type TextPiece } from "../../shared/gameIcons";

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

const match = buildIconMatcher(LIST);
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
    expect(buildIconMatcher([])("Orbe exaltado")).toEqual(["Orbe exaltado"]);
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

  it("el buscador se construye con la lista entera y reconoce una respuesta real", () => {
    const real = buildIconMatcher(response.icons);
    const pieces = real("Usa un Orbe de transmutación y después un Orbe de aumento. El Orbe regio lo vuelve raro.");
    expect(icons(pieces).map((piece) => piece.text)).toEqual(["Orbe de transmutación", "Orbe de aumento", "Orbe regio"]);
  });
});

describe("la política de seguridad de la web publicada", () => {
  it("deja cargar imágenes solo de la propia web y del servidor de imágenes de GGG", () => {
    const headers = new Map<string, string>();
    const handler = securityHeaders({ nodeEnv: "production" } as ServerConfig);
    handler({} as never, { setHeader: (name: string, value: string) => headers.set(name, value) } as never, () => undefined);
    const policy = headers.get("Content-Security-Policy") ?? "";
    expect(policy).toContain(`img-src 'self' data: ${GAME_IMAGE_HOST};`);
  });
});
