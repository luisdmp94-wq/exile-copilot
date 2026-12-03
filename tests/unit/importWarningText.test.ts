import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { decodePobCode, POB_MAX_INPUT_CHARS } from "../../server/adapters/pob.js";
import { importBuild } from "../../server/importers/buildImporter.js";
import { parseItemText } from "../../server/importers/itemTextParser.js";
import { hasEnglishImportWarning, importWarningText } from "../../shared/importWarningText.js";

/**
 * Los avisos de importación se escriben en español y se traducen al enseñarlos.
 * Aquí se sacan avisos DE VERDAD de cada importador: si alguien añade o cambia
 * uno y no lo pone en la tabla, esta prueba lo dice.
 */

const fixture = (path: string) =>
  readFileSync(fileURLToPath(new URL(`../../server/fixtures/${path}`, import.meta.url)), "utf8");

function makePobCode(xml: string): string {
  return deflateSync(Buffer.from(xml, "utf8"))
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const defaults = { league: "Runes of Aldur", patch: "0.5.4f" };

const WEAPON = [
  "Item Class: Two Hand Maces",
  "Rarity: Rare",
  "Doom Crusher",
  "Temple Maul",
  "--------",
  "Item Level: 60",
  "--------",
  "+40 to Strength",
].join("\n");

function realWarnings(): string[] {
  const out: string[] = [];
  const itemTexts = [
    "",
    "hola, esto no es una pieza",
    ["Rareza: Legendario inventado", "Objeto dudoso", "--------", "Nivel de objeto: 80"].join("\n"),
    ["Item Class: Two Hand Maces", "Doom Crusher", "Temple Maul", "--------", "Item Level: 60"].join("\n"),
    ["Item Class: Wobbly Things", "Rarity: Rare", "Odd Thing", "Strange Base", "--------", "Item Level: 60"].join("\n"),
    ["Item Class: Two Hand Maces", "Rarity: Rare", "--------", "Item Level: 60"].join("\n"),
    `${WEAPON}\n\n${WEAPON.replace("Doom Crusher", "Other Crusher")}`,
    fixture("distortedAmuletAdvanced.es.txt"),
  ];
  for (const text of itemTexts) out.push(...parseItemText(text).warnings);

  const pobXmls = [
    fixture("pob2/richCharacter.synthetic.xml"),
    `<PathOfBuilding2><Build level="90" className="Ranger" targetVersion="0_1"/></PathOfBuilding2>`,
    `<PathOfBuilding><Build level="90" className="Ranger"/></PathOfBuilding>`,
    `<Otra><Build level="90"/></Otra>`,
    `<PathOfBuilding2><Build level="90" className="Ranger" targetVersion="0_1"/>
      <Items activeItemSet="1"><ItemSet id="1"><Slot name="Gloves" itemId="77"/></ItemSet></Items>
    </PathOfBuilding2>`,
    `<PathOfBuilding2><Build level="90" className="Ranger"`,
  ];
  const pobCodes = [
    fixture("pob2/realBuildCode.txt").trim(),
    ...pobXmls.map(makePobCode),
    "x".repeat(POB_MAX_INPUT_CHARS + 1),
    "@@@@",
    Buffer.from("no es zlib, solo texto en base64 bastante largo").toString("base64"),
  ];
  for (const code of pobCodes) {
    out.push(...decodePobCode(code).warnings);
    for (const intent of ["character", "target"] as const) {
      try {
        out.push(...importBuild(code, defaults, intent).warnings);
      } catch {
        // Un código rechazado no deja avisos: sale como error con su propio texto.
      }
    }
  }

  // Árbol de otra familia y de la misma: los dos avisos de versión.
  for (const treeVersion of ["0_5", "9_9"]) {
    const xml = `<PathOfBuilding2>
      <Build level="90" className="Ranger" targetVersion="0_1"/>
      <Tree activeSpec="1"><Spec id="1" treeVersion="${treeVersion}" nodes="50459"/></Tree>
    </PathOfBuilding2>`;
    out.push(...importBuild(makePobCode(xml), defaults, "character").warnings);
  }

  for (const file of ["demoMercenary.build", "ggg/titanWarrior.build.json"]) {
    const content = fixture(file);
    for (const intent of ["character", "target"] as const) {
      out.push(...importBuild(content, defaults, intent).warnings);
    }
    // Un campo que el esquema no documenta.
    const withExtra = JSON.stringify({ ...JSON.parse(content), campo_raro: 1 });
    out.push(...importBuild(withExtra, defaults, "target").warnings);
  }
  return [...new Set(out)];
}

describe("avisos de importación en el idioma de la página", () => {
  const warnings = realWarnings();

  it("recoge avisos de verdad de los tres importadores", () => {
    expect(warnings.length).toBeGreaterThan(15);
  });

  it("en español se enseñan tal cual", () => {
    for (const warning of warnings) expect(importWarningText(warning, "es")).toBe(warning);
  });

  it("todos tienen su frase en inglés", () => {
    const missing = warnings.filter((warning) => !hasEnglishImportWarning(warning));
    expect(missing).toEqual([]);
  });

  it("la frase en inglés no arrastra español", () => {
    const spanish = /\b(?:no verificado|pieza|objeto|hueco|rareza|pegaste|código|árbol|pasiva|juntas)\b/i;
    for (const warning of warnings) {
      const english = importWarningText(warning, "en");
      expect(english, warning).not.toBe(warning);
      expect(english, warning).not.toMatch(spanish);
    }
  });

  it("conserva los datos del aviso", () => {
    expect(
      importWarningText(
        "Pegaste 3 piezas juntas: solo se guardó la primera. Pega cada pieza por separado.",
        "en",
      ),
    ).toBe("You pasted 3 items together: only the first one was saved. Paste each item on its own.");
    expect(importWarningText("No reconozco la rareza «Legendario inventado».", "en")).toBe(
      "I don't recognise the rarity “Legendario inventado”.",
    );
  });

  it("un aviso que no conoce se enseña tal cual, no se esconde", () => {
    expect(importWarningText("Aviso que nadie ha traducido todavía.", "en")).toBe(
      "Aviso que nadie ha traducido todavía.",
    );
  });
});
