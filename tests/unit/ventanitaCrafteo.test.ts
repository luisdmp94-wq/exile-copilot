import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { CraftingInspectorCatalog } from "../../shared/craftingInspectorCatalog";
import { detectCopiedItemLanguage } from "../../overlay/src/craftCopy";
import { renderOverlayCraftInnerHtml } from "../../overlay/src/craftRenderHtml";
import {
  INITIAL_CRAFT_SESSION,
  applyCraftSessionAction,
  buildOverlayCraftView,
  openCraftSessionWithText,
} from "../../overlay/src/craftState";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings";

const catalog = JSON.parse(
  readFileSync(resolve(process.cwd(), "server/data/craftingInspector.json"), "utf8"),
) as CraftingInspectorCatalog;

const CROSSBOW_ES = `Clase de objeto: Ballestas
Rareza: Raro
Aguijón de trueno
Ballesta tensa
--------
Ballesta
Calidad: +10% (augmented)
Daño físico: 22-88 (augmented)
Daño de rayo: 4-65 (augmented)
Probabilidad de impacto crítico: 5.00%
Ataques por segundo: 1.65 (augmented)
--------
Nivel de objeto: 75
--------
{ Mod. de prefijo "de destello" (Grado: 7) — Daño, Elemental, Rayo, Ataque }
Añade de 4 a 65 de daño de rayo
{ Mod. de prefijo "pesada" (Grado: 7) — Daño, Físico, Ataque }
52% de daño físico aumentado
{ Mod. de sufijo "de presteza" (Grado: 4) — Ataque, Velocidad }
10% de velocidad de ataque aumentada`;

const RING_EN = `Item Class: Rings
Rarity: Rare
Storm Loop
Ruby Ring
--------
Item Level: 78
--------
+28% to Fire Resistance (implicit)
--------
+85 to maximum Life
+31% to Lightning Resistance
+24 to Intelligence`;

describe("overlay 0.1.29: inspector flotante de crafteo (ES y EN)", () => {
  it("sanea los ajustes nuevos de crafteo conservando valores seguros por defecto", () => {
    expect(DEFAULT_SETTINGS.craftInspector).toBe(true);
    expect(DEFAULT_SETTINGS.craftKey).toBe("Alt+V");
    expect(DEFAULT_SETTINGS.craftLang).toBe("auto");

    const custom = sanitizeSettings({
      craftInspector: false,
      craftKey: "Control+Alt+D",
      craftLang: "en",
    });
    expect(custom.craftInspector).toBe(false);
    expect(custom.craftKey).toBe("Control+Alt+D");
    expect(custom.craftLang).toBe("en");

    const invalid = sanitizeSettings({
      craftKey: "Escape",
      craftLang: "fr",
    });
    expect(invalid.craftKey).toBe("Alt+V");
    expect(invalid.craftLang).toBe("auto");
  });

  it("detecta automáticamente el idioma del objeto copiado (ES y EN) y permite alternar o fijar", () => {
    expect(detectCopiedItemLanguage(CROSSBOW_ES)).toBe("es");
    expect(detectCopiedItemLanguage(RING_EN)).toBe("en");

    let session = openCraftSessionWithText(INITIAL_CRAFT_SESSION, RING_EN, true);
    expect(session.open).toBe(true);
    expect(session.detectedLang).toBe("en");

    // Volver a pulsar el atajo sobre el mismo objeto sin fijar cierra la ventana.
    session = openCraftSessionWithText(session, RING_EN, true);
    expect(session.open).toBe(false);

    // Con la chincheta activa permanece abierta aunque se repita el atajo.
    session = openCraftSessionWithText(session, CROSSBOW_ES, true);
    session = applyCraftSessionAction(session, "fijar", undefined, catalog, "auto");
    expect(session.pinned).toBe(true);
    session = openCraftSessionWithText(session, CROSSBOW_ES, true);
    expect(session.open).toBe(true);
  });

  it("renderiza en español e inglés grados, huecos libres, DPS a +20 % de calidad y candidatos con %", () => {
    let session = openCraftSessionWithText(INITIAL_CRAFT_SESSION, CROSSBOW_ES, false);
    const esView = buildOverlayCraftView(session, catalog, DEFAULT_SETTINGS);
    const esHtml = renderOverlayCraftInnerHtml(esView);

    expect(esHtml).toContain("Inspector de crafteo");
    expect(esHtml).toContain("Prefijos 2/3 (1 libre)");
    expect(esHtml).toContain("Sufijos 1/3 (2 libres)");
    expect(esHtml).toContain("+20 % calidad:");
    expect(esHtml).toContain("G7/10");
    expect(esHtml).toContain("Prefijos posibles (");
    expect(esHtml).toContain(" %</span>");

    // Desplegar grados de un afijo actual y cambiar al vuelo a inglés (ES ⇄ EN)
    const firstPrefixId = esView.report!.prefixes[0]!.id;
    session = applyCraftSessionAction(session, "plegar-actual", firstPrefixId, catalog, "auto");
    session = applyCraftSessionAction(session, "idioma", "en", catalog, "auto");

    const enView = buildOverlayCraftView(session, catalog, DEFAULT_SETTINGS);
    const enHtml = renderOverlayCraftInnerHtml(enView);
    expect(enHtml).toContain("Crafting Inspector");
    expect(enHtml).toContain("Prefixes 2/3 (1 free)");
    expect(enHtml).toContain("Suffixes 1/3 (2 free)");
    expect(enHtml).toContain("+20% qual:");
    expect(enHtml).toContain("T7/10");
    expect(enHtml).toContain("T1 · ilvl ");
    expect(enHtml).toContain("Rollable prefixes (");
  });

  it("pinta alerta roja, cabeceras en rojo, riesgo 100 % de tallado, precios poe.ninja y huesos abisales con ◆", () => {
    let session = openCraftSessionWithText(INITIAL_CRAFT_SESSION, CROSSBOW_ES, false);
    session = applyCraftSessionAction(session, "orbe", "chaos", catalog, "auto");
    session = applyCraftSessionAction(session, "augurio", "omen-of-whittling", catalog, "auto");
    session = {
      ...session,
      quotes: {
        "Chaos Orb": { value: 2.4, currency: "exalted" },
        "Omen of Whittling": { value: 185, currency: "exalted" },
      },
    };

    const chaosView = buildOverlayCraftView(session, catalog, DEFAULT_SETTINGS);
    const chaosHtml = renderOverlayCraftInnerHtml(chaosView);
    expect(chaosHtml).toContain("id=\"craft-alerta-roja\"");
    expect(chaosHtml).toContain("col-cab-roja");
    expect(chaosHtml).toContain("afijo-riesgo");
    expect(chaosHtml).toContain("Riesgo: 100 %");
    expect(chaosHtml).toContain("Orbe de caos: <b>2.4</b> exaltados");
    expect(chaosHtml).toContain("Augurio de tallado: <b>185</b> exaltados");

    // Y al cambiar a inglés traduce también precios y líneas actuales de la pieza.
    const enSession = applyCraftSessionAction(session, "idioma", "en", catalog, "auto");
    const enChaosHtml = renderOverlayCraftInnerHtml(buildOverlayCraftView(enSession, catalog, DEFAULT_SETTINGS));
    expect(enChaosHtml).toContain("Chaos Orb: <b>2.4</b> exalted");
    expect(enChaosHtml).toContain("Omen of Whittling: <b>185</b> exalted");
    expect(enChaosHtml).toContain("Adds 4 to 65 Lightning Damage");

    // Un anillo copiado en inglés visto en español traduce sus líneas actuales e implícito al español.
    let ringEsSession = openCraftSessionWithText(INITIAL_CRAFT_SESSION, RING_EN, false);
    ringEsSession = applyCraftSessionAction(ringEsSession, "idioma", "es", catalog, "auto");
    const ringEsHtml = renderOverlayCraftInnerHtml(buildOverlayCraftView(ringEsSession, catalog, DEFAULT_SETTINGS));
    expect(ringEsHtml).toContain("+28% a la resistencia al fuego");
    expect(ringEsHtml).toContain("+85 a la vida máxima");
    expect(ringEsHtml).toContain("+31% a la resistencia al rayo");

    // Hueso abisal en arma nv. 75: enseña ◆ Abisal sin inventar porcentajes.
    session = applyCraftSessionAction(
      session,
      "hueso",
      "Metadata/Items/Currency/AbyssalBenchTicketWeapon",
      catalog,
      "auto",
    );
    const boneView = buildOverlayCraftView(session, catalog, DEFAULT_SETTINGS);
    const boneHtml = renderOverlayCraftInnerHtml(boneView);
    expect(boneHtml).toContain("◆ Abisal");
    expect(boneHtml).toContain("id=\"craft-nota-pesos\"");
  });

  it("escapa cualquier etiqueta HTML maliciosa del portapapeles sin inyectar nodos", () => {
    const malicious = `${RING_EN}\n<script>alert("xss")</script>`;
    const session = openCraftSessionWithText(INITIAL_CRAFT_SESSION, malicious, false);
    const view = buildOverlayCraftView(session, catalog, DEFAULT_SETTINGS);
    const html = renderOverlayCraftInnerHtml(view);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
