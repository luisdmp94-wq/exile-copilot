import { describe, expect, it } from "vitest";
import { shouldReadClipboard } from "../../overlay/src/clipboardWatch";
import {
  copyOutcome,
  DOUBLE_COPY_MS,
  looksLikeItem,
  readAndCompare,
  readCopied,
  sanitizeWorn,
  styleFor,
  wear,
  weaponDps,
  type Worn,
} from "../../overlay/src/itemTip";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings";

/**
 * Comparar en el juego la pieza que el jugador copia con Ctrl+C con la que
 * lleva puesta (30-11-2026). Aquí se prueba la cuenta; las ventanas, con una
 * captura aislada (overlay/README.md).
 */

const HELMET_WORN = `Clase de objeto: Yelmos
Rareza: Mágico
Yelmo de hierro de la salamandra
--------
Armadura: 40
--------
Requiere: Nivel 8
--------
Nivel de objeto: 12
--------
+12% a la resistencia al fuego
+9% a la resistencia al hielo
`;
const HELMET_FOUND = `Clase de objeto: Yelmos
Rareza: Raro
Corona del alba
Yelmo de placas
--------
Armadura: 62 (augmented)
--------
Requiere: Nivel 16, 30 Fue
--------
Nivel de objeto: 18
--------
+35 a la vida máxima
+14% a la resistencia al rayo
18% de armadura aumentada
`;
const BOW_WORN = `Clase de objeto: Arcos
Rareza: Mágico
Arco corto afilado
--------
Daño físico: 10-18 (augmented)
Probabilidad de impacto crítico: 5.00%
Ataques por segundo: 1.25
--------
Requiere: Nivel 5, 14 Des
--------
Nivel de objeto: 8
--------
Agrega de 2 a 5 de daño físico
`;
const BOW_FOUND = `Clase de objeto: Arcos
Rareza: Raro
Aullido del cuervo
Arco recurvo
--------
Daño físico: 16-29 (augmented)
Daño de fuego: 4-9 (augmented)
Probabilidad de impacto crítico: 5.00%
Ataques por segundo: 1.20
--------
Requiere: Nivel 16, 38 Des
--------
Nivel de objeto: 18
--------
40% de daño físico aumentado
Agrega de 4 a 9 de daño de fuego
`;
const ring = (name: string, mod: string) => `Clase de objeto: Anillos
Rareza: Mágico
${name}
--------
Nivel de objeto: 10
--------
${mod}
`;
const GEM = `Clase de objeto: Gemas de habilidad
Rareza: Gema
Bola de fuego
--------
Nivel: 5
`;

describe("qué es una pieza copiada del juego", () => {
  it("reconoce el texto de un objeto, en español y en inglés", () => {
    expect(looksLikeItem(HELMET_WORN)).toBe(true);
    expect(looksLikeItem("Item Class: Boots\r\nRarity: Rare\r\nGale Stride\r\nLeather Boots")).toBe(true);
    expect(looksLikeItem("hola, ¿alguien vende un arco?")).toBe(false);
    expect(looksLikeItem("")).toBe(false);
    // Un texto enorme no es una pieza: ni se intenta leer.
    expect(looksLikeItem(`Clase de objeto: Yelmos\n${"x".repeat(20_000)}`)).toBe(false);
  });

  it("solo cuentan las piezas que se llevan puestas", () => {
    expect(readCopied(HELMET_WORN)?.slot).toBe("helmet");
    expect(readCopied(GEM)).toBeNull();
    expect(readAndCompare(GEM, {}, "auto")).toBeNull();
    expect(readAndCompare("un mensaje del chat", {}, "auto")).toBeNull();
  });
});

describe("el daño por segundo del arma sale de su propio texto", () => {
  it("media de cada línea de daño por los ataques por segundo", () => {
    // (10+18)/2 × 1,25
    expect(weaponDps(BOW_WORN)).toBeCloseTo(17.5, 5);
    // ((16+29)/2 + (4+9)/2) × 1,20
    expect(weaponDps(BOW_FOUND)).toBeCloseTo(34.8, 5);
  });

  it("los modificadores no se cuentan dos veces y una pieza sin daño no tiene", () => {
    // «Agrega de 4 a 9 de daño de fuego» es un modificador: ya está dentro de «Daño de fuego: 4-9».
    expect(weaponDps("Clase de objeto: Arcos\nDaño físico: 10-20\nAtaques por segundo: 1.00\n--------\nAgrega de 50 a 90 de daño de fuego")).toBe(15);
    expect(weaponDps(HELMET_WORN)).toBeNull();
    expect(weaponDps(undefined)).toBeNull();
  });

  it("en inglés y con varios tramos en una línea", () => {
    expect(weaponDps("Item Class: Bows\nPhysical Damage: 10-20\nElemental Damage: 2-4 (fire), 6-8 (cold)\nAttacks per Second: 2.00")).toBe(50);
  });
});

describe("el cartelito", () => {
  it("sin nada apuntado en ese hueco, lo dice", () => {
    const read = readAndCompare(HELMET_FOUND, {}, "auto")!;
    expect(read.kind).toBe("sin-apuntar");
    expect(read.tip.tone).toBe("aviso");
    expect(read.tip.title).toBe("Aún no sé qué llevas de casco");
    expect(read.target).toBe("helmet");
  });

  it("ningún cartelito nombra la tecla Inicio: todo se hace con Ctrl+C", () => {
    const tips = [
      readAndCompare(HELMET_FOUND, {}, "auto")!.tip,
      readAndCompare(HELMET_FOUND, { helmet: HELMET_WORN }, "auto")!.tip,
      readAndCompare(HELMET_WORN, { helmet: HELMET_WORN }, "auto")!.tip,
      copyOutcome(HELMET_WORN, {}, "auto", null, null, 0)!.tip,
    ];
    for (const tip of tips) expect(`${tip.title} ${tip.hint ?? ""}`).not.toMatch(/Inicio|Home/);
  });

  it("con el casco apuntado: mejor, con los números de las dos piezas", () => {
    const read = readAndCompare(HELMET_FOUND, { helmet: HELMET_WORN }, "melee")!;
    expect(read.tip.tone).toBe("mejor");
    expect(read.tip.title).toBe("▲ Mejor que tu casco");
    expect(read.tip.subtitle).toBe("«Corona del alba» frente a «Yelmo de hierro de la salamandra»");
    expect(read.tip.lines).toContainEqual({ text: "Armadura: 40 → 62 (+55 %)", tone: "sube" });
    expect(read.tip.lines).toContainEqual({ text: "Vida máxima: nada → +35", tone: "sube" });
    // Lo que pierde también se dice.
    expect(read.tip.lines.some((line) => line.tone === "baja" && line.text.startsWith("Resistencias:"))).toBe(true);
    expect(read.tip.lines.length).toBeLessThanOrEqual(5);
  });

  it("al revés es peor", () => {
    const read = readAndCompare(HELMET_WORN, { helmet: HELMET_FOUND }, "melee")!;
    expect(read.tip.tone).toBe("peor");
    expect(read.tip.title).toBe("▼ Peor que tu casco");
    expect(read.tip.lines).toContainEqual({ text: "Armadura: 62 → 40 (−35 %)", tone: "baja" });
  });

  it("un arma de pegar se decide por su daño por segundo, con el tanto por ciento", () => {
    const read = readAndCompare(BOW_FOUND, { weapon: BOW_WORN }, "auto")!;
    expect(read.tip.tone).toBe("mejor");
    expect(read.tip.title).toBe("▲ Mejor que tu arma: +99 % de daño");
    expect(read.tip.lines[0]).toEqual({ text: "Daño por segundo del arma: 17,5 → 34,8 (+99 %)", tone: "sube" });
    const worse = readAndCompare(BOW_WORN, { weapon: BOW_FOUND }, "auto")!;
    expect(worse.tip.title).toBe("▼ Peor que tu arma: −50 % de daño");
  });

  it("si la pieza pide más nivel del que tiene, es lo primero que dice", () => {
    const read = readAndCompare(HELMET_FOUND, { helmet: HELMET_WORN }, "melee", 12)!;
    expect(read.tip.lines[0]).toEqual({ text: "Pide nivel 16 y eres 12: aún no puedes ponértela.", tone: "baja" });
    expect(readAndCompare(HELMET_FOUND, { helmet: HELMET_WORN }, "melee", 20)!.tip.lines[0]!.text).not.toContain("Pide nivel");
  });

  it("la misma pieza que ya está apuntada no se compara consigo misma", () => {
    const read = readAndCompare(HELMET_WORN, { helmet: HELMET_WORN }, "auto")!;
    expect(read.tip.title).toBe("Es la que tengo apuntada como tu casco");
  });

  it("nunca da un tanto por ciento de la pieza entera", () => {
    const read = readAndCompare(HELMET_FOUND, { helmet: HELMET_WORN }, "melee")!;
    expect(read.tip.title).not.toMatch(/%/);
  });
});

describe("solo con Ctrl+C: la primera es la tuya, las demás se comparan, dos veces seguidas la cambia", () => {
  it("la primera pieza copiada de un hueco queda apuntada sola", () => {
    const first = copyOutcome(HELMET_WORN, {}, "auto", null, null, 1000)!;
    expect(first.changed).toBe(true);
    expect(first.worn.helmet).toBe(HELMET_WORN);
    expect(first.tip.title).toBe("Apuntada como tu casco");
    expect(first.tip.hint).toContain("copia otra del mismo tipo");
    // Y por si no era la que lleva, dice cómo corregirlo.
    expect(first.tip.hint).toContain("dos veces seguidas");
  });

  it("la siguiente se compara y no cambia lo apuntado", () => {
    const worn: Worn = { helmet: HELMET_WORN };
    const second = copyOutcome(HELMET_FOUND, worn, "auto", null, { text: HELMET_WORN, at: 1000 }, 3000)!;
    expect(second.changed).toBe(false);
    expect(second.worn).toBe(worn);
    expect(second.tip.tone).toBe("mejor");
    expect(second.tip.hint).toContain("cópiala otra vez");
  });

  it("copiar la misma dos veces seguidas la apunta como la que lleva", () => {
    const worn: Worn = { helmet: HELMET_WORN };
    const again = copyOutcome(HELMET_FOUND, worn, "auto", null, { text: HELMET_FOUND, at: 3000 }, 5000)!;
    expect(again.changed).toBe(true);
    expect(again.worn.helmet).toBe(HELMET_FOUND);
    expect(again.tip.title).toBe("Apuntada como tu casco");
  });

  it("si la segunda copia llega tarde, o entre medias copió otra cosa, solo compara", () => {
    const worn: Worn = { helmet: HELMET_WORN };
    const late = copyOutcome(HELMET_FOUND, worn, "auto", null, { text: HELMET_FOUND, at: 0 }, DOUBLE_COPY_MS + 1)!;
    expect(late.changed).toBe(false);
    const other = copyOutcome(HELMET_FOUND, worn, "auto", null, { text: BOW_FOUND, at: 3000 }, 4000)!;
    expect(other.changed).toBe(false);
  });

  it("copiar otra vez la que ya está apuntada no cambia nada, y una gema no saca cartelito", () => {
    const worn: Worn = { helmet: HELMET_WORN };
    const same = copyOutcome(HELMET_WORN, worn, "auto", null, { text: HELMET_WORN, at: 1000 }, 2000)!;
    expect(same.changed).toBe(false);
    expect(same.tip.title).toContain("Es la que tengo apuntada");
    expect(copyOutcome(GEM, worn, "auto", null, null, 0)).toBeNull();
  });
});

describe("apuntar lo que llevas", () => {
  it("la primera pieza de un hueco se apunta en ese hueco", () => {
    const read = readAndCompare(HELMET_WORN, {}, "auto")!;
    const { worn, slot } = wear({}, read, HELMET_WORN);
    expect(slot).toBe("helmet");
    expect(worn.helmet).toBe(HELMET_WORN);
  });

  it("los anillos llenan primero el hueco libre y después sustituyen al comparado", () => {
    const fire = ring("Anillo de rubí", "+20% a la resistencia al fuego");
    const cold = ring("Anillo de zafiro", "+8% a la resistencia al hielo");
    const better = ring("Anillo de topacio", "+25% a la resistencia al rayo\n+30 a la vida máxima");
    let worn: Worn = {};
    worn = wear(worn, readAndCompare(fire, worn, "auto")!, fire).worn;
    expect(worn.ring1).toBe(fire);
    const second = readAndCompare(cold, worn, "auto")!;
    expect(second.tip.hint).toContain("Solo tengo apuntado uno de tus anillos");
    worn = wear(worn, second, cold).worn;
    expect(worn.ring2).toBe(cold);
    // Con los dos apuntados se compara con el que sale peor parado: el de zafiro.
    const third = readAndCompare(better, worn, "melee")!;
    expect(third.tip.tone).toBe("mejor");
    expect(third.target).toBe("ring2");
    expect(wear(worn, third, better).worn).toEqual({ ring1: fire, ring2: better });
  });

  it("lo guardado que no es una pieza se descarta al cargar", () => {
    expect(sanitizeWorn({ helmet: HELMET_WORN, weapon: "basura", otro: HELMET_WORN, body: 7 })).toEqual({ helmet: HELMET_WORN });
    expect(sanitizeWorn(null)).toEqual({});
  });
});

describe("para qué se mira la pieza", () => {
  it("lo dice el arma apuntada, salvo que el jugador elija", () => {
    expect(styleFor({ weapon: BOW_WORN }, "auto")).toBe("ranged");
    expect(styleFor({}, "auto")).toBe("caster");
    expect(styleFor({ weapon: BOW_WORN }, "caster")).toBe("caster");
    const mace = "Clase de objeto: Mazas a una mano\nRareza: Normal\nGarrote de madera\n--------\nDaño físico: 6-10\nAtaques por segundo: 1.45\n--------\nNivel de objeto: 2\n";
    expect(styleFor({ weapon: mace }, "auto")).toBe("melee");
    const wand = "Clase de objeto: Varitas\nRareza: Normal\nVarita marchita\n--------\nNivel de objeto: 2\n";
    expect(styleFor({ weapon: wand }, "auto")).toBe("caster");
  });
});

describe("cuándo se lee el portapapeles", () => {
  const base = { previous: 10, current: 11, enabled: true, gameInFront: true, busy: false };
  it("solo cuando ha cambiado, con la opción puesta y el juego delante", () => {
    expect(shouldReadClipboard(base)).toBe(true);
    // Sin copia nueva no se lee nunca: no hay lecturas por temporizador.
    expect(shouldReadClipboard({ ...base, current: 10 })).toBe(false);
    expect(shouldReadClipboard({ ...base, enabled: false })).toBe(false);
    // Lo que se copia en otra ventana (una contraseña, un mensaje) no se lee.
    expect(shouldReadClipboard({ ...base, gameInFront: false })).toBe(false);
    expect(shouldReadClipboard({ ...base, busy: true })).toBe(false);
  });
});

describe("el ajuste", () => {
  it("viene apagado y se conserva al cargar", () => {
    expect(DEFAULT_SETTINGS.compare).toBe(false);
    expect(sanitizeSettings({}).compare).toBe(false);
    expect(sanitizeSettings({ compare: true, compareStyle: "ranged" })).toMatchObject({ compare: true, compareStyle: "ranged" });
    expect(sanitizeSettings({ compareStyle: "otra cosa" }).compareStyle).toBe("auto");
  });
});
