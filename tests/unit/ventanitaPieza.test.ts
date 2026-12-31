import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { notablesOf, readPiece, tipFor, wornName, xmlFor, type TipContext } from "../../overlay/src/gearTry.js";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings.js";
import type { Item } from "../../shared/domain.js";
import type { ItemTranslations } from "../../shared/itemTranslation.js";
import type { PobGearSlot, PobGearSummary } from "../../src/pob/pobTypes.js";

/**
 * «¿Me lo pongo?» (31-12-2026): Alt+A con el cursor sobre una pieza. Luis: «no uses
 * Alt+V porque ese botón está ocupado».
 */
const translations = JSON.parse(readFileSync("server/data/pob/item-translations.json", "utf8")) as ItemTranslations;
const { spanish } = JSON.parse(readFileSync("server/data/pob/gems.json", "utf8")) as { spanish: Record<string, string> };
const { recipes } = JSON.parse(readFileSync("server/data/instilRecipes.json", "utf8")) as { recipes: Array<{ es: string; en: string }> };
const tables = { translations, spanishGems: spanish, notables: notablesOf(recipes) };

const RING = `Clase de objeto: Anillos
Rareza: Raro
Lazo de prueba
Anillo de rubí
--------
Requiere: Nivel 30
--------
Nivel de objeto: 70
--------
+25% a la resistencia al fuego (implicit)
--------
+90 a la vida máxima
+30% a la resistencia al hielo`;

const summary = (patch: Partial<PobGearSummary> = {}): PobGearSummary => ({
  dps: 1000,
  hitDps: 1000,
  dotDps: 0,
  minionDps: 0,
  averageHit: 0,
  speed: 1,
  critChance: 5,
  life: 1500,
  energyShield: 0,
  mana: 400,
  spirit: 0,
  armour: 1000,
  evasion: 0,
  ehp: 4000,
  blockChance: 0,
  movementSpeed: 1,
  resists: {
    fire: { value: 75, max: 75, total: 80 },
    cold: { value: 60, max: 75, total: 60 },
    lightning: { value: 75, max: 75, total: 75 },
    chaos: { value: 0, max: 75, total: 0 },
  },
  maxHit: { physical: 2000, fire: 6000, cold: 5000, lightning: 6000, chaos: 1500 },
  lacks: { str: 0, dex: 0, int: 0 },
  ...patch,
});
const slot = (name: string, after: Partial<PobGearSummary>, worn: PobGearSlot["worn"] | null = { name: "Beast Finger", base: "Unset Ring", runes: 0 }): PobGearSlot => ({
  slot: name,
  ...(worn ? { worn } : {}),
  after: summary(after),
});
const item = { requirements: { level: 30 } } as Item;
const context: TipContext = { item, untranslated: 0, skill: "Desgarro terrestre", level: 62, day: "2026-12-30", translations };
const tried = (slots: PobGearSlot[], patch = {}) => ({ main: summary(), base: "Ruby Ring", type: "Ring", runes: 0, unsupported: [], slots, ...patch });

describe("leer la pieza bajo el cursor", () => {
  it("un anillo del cliente en español pasa al inglés de PoB2 entero", () => {
    const read = readPiece(RING, tables);
    if ("tip" in read) throw new Error(read.tip.title);
    expect(read.untranslated).toBe(0);
    expect(read.english).toContain("Ruby Ring");
    expect(read.english).toContain("+90 to maximum Life");
    expect(read.english).toContain("+30% to Cold Resistance");
    expect(read.item.requirements?.level).toBe(30);
  });

  it("las piezas reales copiadas con Ctrl+Alt+C también, sin perder ninguna línea", () => {
    for (const file of ["distortedAmuletAdvanced.es.txt", "phoenixCoreCrossbowAdvanced.es.txt"]) {
      const read = readPiece(readFileSync(`server/fixtures/${file}`, "utf8"), tables);
      if ("tip" in read) throw new Error(`${file}: ${read.tip.title}`);
      expect(read.untranslated, `${file}\n${read.english}`).toBe(0);
    }
  });

  it("lo que da un amuleto ungido va con el nombre inglés de la pasiva", () => {
    const read = readPiece(readFileSync("server/fixtures/distortedAmuletAdvanced.es.txt", "utf8"), tables);
    expect("tip" in read ? read.tip.title : read.english).toContain("{enchant}Allocates Shadow Dancing\n");
  });

  it("en inglés va tal cual", () => {
    const text = "Item Class: Rings\nRarity: Rare\nTest\nRuby Ring\n--------\nItem Level: 70\n--------\n+90 to maximum Life";
    expect(readPiece(text, tables)).toMatchObject({ english: text, untranslated: 0 });
  });

  it("lo que no se puede medir lo dice, sin adivinar", () => {
    const title = (text: string) => {
      const read = readPiece(text, tables);
      return "tip" in read ? read.tip.title : null;
    };
    expect(title("")).toBe("No veo ninguna pieza");
    expect(title("hola, esto es un mensaje del chat")).toBe("No veo ninguna pieza");
    expect(title("Clase de objeto: Monedas apilables\nRareza: Moneda\nOrbe de caos\n--------\nTamaño de la pila: 1/20")).toBe("Eso no lo sé medir");
    expect(title("Clase de objeto: Anillos\nRareza: Raro\nAnillo de rubí\n--------\nNivel de objeto: 70\n--------\nSin identificar")).toBe("Está sin identificar");
    expect(title("Clase de objeto: Anillos\nRareza: Raro\nLazo\nAnillo que no existe\n--------\nNivel de objeto: 70\n--------\n+90 a la vida máxima")).toBe("No conozco esa base");
  });

  it("una joya sí se mide", () => {
    const read = readPiece("Clase de objeto: Joyas\nRareza: Raro\nBrillo de prueba\nRubí\n--------\nNivel de objeto: 70\n--------\n+10% a la resistencia al fuego", tables);
    expect("tip" in read ? read.tip.title : read.english).toContain("Ruby");
  });
});

describe("lo que dice el cartelito", () => {
  it("mejor en todo", () => {
    const tip = tipFor(tried([slot("Ring 1", { dps: 1120, ehp: 4400, life: 1590 })]), context);
    expect(tip).toMatchObject({ tone: "mejor", title: "▲ Mejor que la tuya" });
    expect(tip.lines).toContainEqual({ text: "Daño: +12 %", tone: "sube" });
    expect(tip.lines).toContainEqual({ text: "Aguante: +10 %", tone: "sube" });
    expect(tip.lines.map((line) => line.text)).toContain("Vida: 1500 → 1590");
    expect(tip.hint).toBe("Daño de Desgarro terrestre · tu equipo del 30-12");
  });

  it("si se gana una cosa y se pierde otra, no elige por él", () => {
    expect(tipFor(tried([slot("Ring 1", { dps: 1100, ehp: 3600 })]), context).title).toBe("⇄ Ganas daño, pierdes aguante");
    expect(tipFor(tried([slot("Ring 1", { dps: 900, ehp: 4400 })]), context).title).toBe("⇄ Ganas aguante, pierdes daño");
    expect(tipFor(tried([slot("Ring 1", { dps: 900, ehp: 4000 })]), context)).toMatchObject({ tone: "peor", title: "▼ Peor que la tuya" });
    expect(tipFor(tried([slot("Ring 1", {})]), context).title).toBe("≈ Te da lo mismo");
  });

  it("con dos anillos propone cambiar el que menos duele y cuenta el otro", () => {
    const tip = tipFor(
      tried([
        slot("Ring 1", { dps: 800, ehp: 3200 }),
        slot("Ring 2", { dps: 1060, ehp: 4080 }, { name: "Mind Turn", base: "Sapphire Ring", runes: 0 }),
      ]),
      context,
    );
    expect(tip.title).toBe("▲ Mejor que la tuya");
    expect(tip.subtitle).toContain("En vez de «");
    expect(tip.lines.at(-1)!.text).toMatch(/^Si cambias «.+»: daño −20 %, aguante −20 %$/);
  });

  it("avisa del nivel, de los atributos, de las resistencias, de las runas y de lo que no cuenta", () => {
    const tip = tipFor(
      tried(
        [slot("Body Armour", { resists: { ...summary().resists, cold: { value: 48, max: 75, total: 48 } }, lacks: { str: 12, dex: 0, int: 0 } }, { name: "Woe Curtain", base: "Champion Cuirass", runes: 2 })],
        { unsupported: ["Algo raro"] },
      ),
      { ...context, item: { requirements: { level: 65 } } as Item, untranslated: 1 },
    );
    expect(tip.lines.map((line) => line.text)).toEqual([
      "Pide nivel 65 y eres 62: aún no puedes ponértela.",
      "Te faltaría: 12 de fuerza.",
      "Daño: igual",
      "Aguante: igual",
      "Hielo: 60 → 48 %",
      "La tuya lleva 2 runas; esta, ninguna. Con runas subiría.",
      "2 de sus líneas no cuentan: Path of Building no las entiende.",
    ]);
  });

  it("sin habilidad de daño solo habla del aguante", () => {
    const base = { ...tried([slot("Ring 1", { dps: 0, ehp: 4400 })]), main: summary({ dps: 0 }) };
    const tip = tipFor(base, { ...context, skill: null });
    expect(tip.lines.some((line) => line.text.startsWith("Daño"))).toBe(false);
    expect(tip.hint).toBe("Tu equipo del 30-12");
  });

  it("un hueco vacío, y una pieza sin hueco", () => {
    expect(tipFor(tried([slot("Ring 2", { ehp: 4400 }, null)]), context)).toMatchObject({ title: "▲ Ese hueco lo tienes vacío", subtitle: null });
    expect(tipFor(tried([]), context).title).toBe("No cabe en tu personaje");
  });

  it("la pieza que lleva se nombra en español", () => {
    expect(wornName({ name: "Beast Finger", base: "Unset Ring", runes: 0 }, translations)).not.toBe("Beast Finger");
    expect(wornName({ name: "Glinting Ruby Ring of the Fox", base: "Ruby Ring", runes: 0 }, translations)).toBe("Anillo de rubí");
  });
});

describe("la build que se abre", () => {
  it("cambia la habilidad y la penalización del acto, y nada más", () => {
    const xml = '<PathOfBuilding2><Build level="62" mainSocketGroup="1"/><Config><ConfigSet id="1"><Input name="resistancePenalty" number="-40"/></ConfigSet></Config></PathOfBuilding2>';
    expect(xmlFor(xml, 7, 50)).toBe(xml.replace('mainSocketGroup="1"', 'mainSocketGroup="7"').replace("-40", "-50"));
    expect(xmlFor(xml, 7, 0)).toContain('number="0"');
    expect(xmlFor(xml, 1, null)).toBe(xml);
  });

  it("la tecla de serie es Alt+A y nunca la del inspector", () => {
    expect(DEFAULT_SETTINGS.gearKey).toBe("Alt+A");
    expect(sanitizeSettings({}).gearKey).toBe("Alt+A");
    expect(sanitizeSettings({ gearKey: "Alt+V" }).gearKey).toBe("Alt+A");
    expect(sanitizeSettings({ gearKey: "ninguna" }).gearKey).toBe("ninguna");
  });
});
