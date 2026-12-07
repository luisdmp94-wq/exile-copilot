import { describe, expect, it } from "vitest";
import { bossDamage, skillShares, type SkillFacts } from "../../overlay/scripts/lib/bossDamage";
import { ATLAS_QUESTS } from "../../overlay/src/atlasTexts";
import { EMPTY_ROSTER, onHand, onLog, type Roster } from "../../overlay/src/characters";
import { parseLine } from "../../overlay/src/clientLog";
import { ATLAS_DATA } from "../../overlay/src/data/atlas";
import { MAP_DATA } from "../../overlay/src/data/mapas";
import {
  ATLAS_IDS,
  ONE_TRY_MAPS,
  ONE_TRY_SHORT,
  ONE_TRY_TEXT,
  ailmentText,
  atlasGuide,
  bossCardOf,
  levelUpLine,
  markTodo,
  relink,
  sanitizeLinks,
  sinceLast,
  sinceLine,
  todoRows,
  unmarkTodo,
  verdictOf,
  type Linked,
} from "../../overlay/src/endgame";
import type { MapData } from "../../overlay/src/gameData";
import { onToggleAtlas, sanitizeRun, viewOf } from "../../overlay/src/run";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../../overlay/src/settings";
import { decodeOverlayLink, encodeOverlayLink, type OverlayLink } from "../../shared/overlayLink";

/**
 * El final del juego en el overlay (3-12-2026): la ficha del jefe al entrar a
 * un mapa, los pendientes del Mentor y la pasiva al subir de nivel con el
 * personaje pegado desde la web, y la guía del atlas en pequeño. Los datos de
 * mapas y misiones salen de los archivos del juego (`npm run datos`).
 */

const info = (text: string) => `2026/12/03 15:00:00 119139500 3ef23348 [INFO Client 35132] ${text}`;
const area = (code: string) => `2026/12/03 15:00:05 119139600 2caa22f9 [DEBUG Client 35132] Generating level 76 area "${code}" with seed 1`;
const level = (name: string, n: number) => info(`: ${name} (Rastreadora) es ahora nivel ${n}`);
const feed = (lines: string[], from: Roster = EMPTY_ROSTER) =>
  lines.reduce((roster, line) => {
    const event = parseLine(line);
    return event ? onLog(roster, event) : roster;
  }, from);

/** La arquera de Luis: nivel 76, mapas tier 6-7, 75 % de fuego, hielo y rayo, 25 % de caos, 1872 de vida. */
const ARCHER: OverlayLink = {
  v: 1,
  name: "Arquera",
  level: 76,
  day: "2026-12-03",
  res: { fire: 75, cold: 75, lightning: 75, chaos: 25 },
  life: 1872,
  lifeTarget: 2280,
  todo: [
    { id: "equipo:amulet:vida", kind: "equipo", text: "Amuleto: vida" },
    { id: "runa:boots:vacio", kind: "runa", text: "Hueco de runa vacío en las botas" },
    { id: "arbol:Chacra de vida", kind: "arbol", text: "Árbol: Chacra de vida (3 puntos)" },
    { id: "equipo:gloves:vida", kind: "equipo", text: "Guantes: vida" },
  ],
  passives: [
    { name: "Chacra de vida", points: 3 },
    { name: "Disparo limpio", points: 2 },
  ],
};
const linked: Linked = { link: ARCHER, done: [], muted: [] };

const skill = (activeSkill: string, types: string[], stats: Record<string, number | null> = {}): SkillFacts => ({
  activeSkill,
  types,
  stats: new Map(Object.entries(stats)),
});
const melee = (stats: Record<string, number | null> = {}) => skill("melee", ["Attack", "Melee"], stats);
const spell = (kind: string) => skill("geometry_spell", ["Spell", "Damage"], { [`spell_minimum_base_${kind}_damage`]: null });

describe("con qué pega un jefe, según sus habilidades en los archivos del juego", () => {
  it("un ataque pega con físico; un hechizo, con lo que dice su daño base", () => {
    expect(bossDamage([melee(), melee()]).kinds).toEqual(["fisico"]);
    expect(bossDamage([spell("fire"), spell("fire"), melee()]).kinds).toEqual(["fuego", "fisico"]);
  });

  it("una conversión pasa esa parte del golpe a otro tipo", () => {
    expect(skillShares(melee({ "active_skill_base_physical_damage_%_to_convert_to_cold": 30 }))).toEqual({ physical: 0.7, cold: 0.3 });
    // El yeti: dos golpes de ocho pasan un 30 % a hielo. Pega con físico y hielo.
    const yeti = [...Array.from({ length: 6 }, () => melee()), melee({ "active_skill_base_physical_damage_%_to_convert_to_cold": 30 }), melee({ "physical_damage_%_to_convert_to_cold": 30 })];
    expect(bossDamage(yeti).kinds).toEqual(["fisico", "hielo"]);
  });

  it("un tipo suelto entre muchas habilidades no se nombra, y lo que no pega no cuenta", () => {
    const elzarah = [...Array.from({ length: 10 }, () => melee()), spell("lightning"), skill("ground", ["Spell"], { base_fire_damage_to_deal_per_minute: null })];
    expect(bossDamage(elzarah)).toMatchObject({ kinds: ["fisico"], hits: 12 });
    const quiet = [skill("empty_action_attack", ["Attack"]), melee({ base_deal_no_damage: null }), skill("summon", ["Spell"])];
    expect(bossDamage(quiet)).toEqual({ kinds: [], ailments: [], hits: 0 });
  });

  it("dice si envenena o hace sangrar", () => {
    expect(bossDamage([melee({ global_poison_on_hit: null }), melee({ "base_chance_to_inflict_bleeding_%": 100 })]).ailments).toEqual(["veneno", "sangrado"]);
    expect(ailmentText(["veneno", "sangrado"])).toBe("envenena y hace sangrar");
  });
});

describe("los datos de mapas que lleva el overlay", () => {
  it("salen de los archivos del juego y ningún jefe va sin tipo de daño", () => {
    expect(MAP_DATA.source).toContain("Archivos del juego");
    const entries = Object.entries(MAP_DATA.maps);
    expect(entries.length).toBeGreaterThan(100);
    for (const [code, entry] of entries) {
      expect(entry.name, code).not.toBe("");
      expect(entry.bosses.length, code).toBeGreaterThan(0);
      for (const boss of entry.bosses) {
        expect(boss.name, code).not.toMatch(/\[DNT|<|\{/);
        expect(boss.damage.length, `${code}: ${boss.name}`).toBeGreaterThan(0);
      }
    }
    expect(MAP_DATA.maps.MapCreek).toEqual({ name: "Arroyo", bosses: [{ name: "Tierney, el Odioso", damage: ["fisico"], ailments: [] }] });
  });
});

describe("la ficha del jefe al entrar a un mapa", () => {
  it("dice quién es, con qué pega y, con el personaje pegado, cómo vas", () => {
    const card = bossCardOf("MapCreek", ARCHER)!;
    expect(card).toMatchObject({ map: "Arroyo", damage: ["fisico"], more: 0 });
    expect(card.bosses).toEqual([{ name: "Tierney, el Odioso", damage: ["fisico"], ailments: [] }]);
    // La arquera de Luis: contra el físico cuenta la vida, y va por debajo de lo orientativo.
    expect(card.verdict).toEqual({ tone: "ojo", text: "Vida 1872 de 2280." });
  });

  it("sin personaje pegado no opina; y si no se sabe el jefe, no hay ficha", () => {
    expect(bossCardOf("MapCreek", null)!.verdict).toBeNull();
    expect(bossCardOf("HideoutShoreline", ARCHER)).toBeNull();
    expect(bossCardOf("MapQueNoExiste", ARCHER)).toBeNull();
    expect(bossCardOf(null, ARCHER)).toBeNull();
    expect(bossCardOf("G1_1", ARCHER)).toBeNull();
  });

  it("como mucho dos jefes en la ficha; el resto se cuenta", () => {
    const data: MapData = {
      source: "prueba",
      patch: "0",
      maps: {
        MapTres: {
          name: "Tres",
          bosses: [
            { name: "Uno", damage: ["fisico"], ailments: [] },
            { name: "Dos", damage: ["fisico", "fuego"], ailments: ["veneno"] },
            { name: "Tres", damage: ["rayo"], ailments: [] },
          ],
        },
      },
    };
    const card = bossCardOf("MapTres", null, data)!;
    expect(card.bosses.map((boss) => boss.name)).toEqual(["Uno", "Dos"]);
    expect(card.more).toBe(1);
    expect(card.damage).toEqual(["fisico", "fuego", "rayo"]);
    expect(card.ailments).toEqual(["veneno"]);
  });
});

describe("los mapas que se pueden fallar (1.0)", () => {
  // Los seis de las notas del parche 1.0.0, con el nombre que enseña el juego en español.
  const SIX: Record<string, string> = {
    MapUberBoss_JadeCitadel: "Las islas de jade",
    MapCavernCity: "Reservorio sagrado",
    MapDerelictMansion: "Mansión ruinosa",
    MapVaalVault: "Cámara sellada",
    MapMothersoul_Male: "Los salones del patriarca",
    MapMothersoul_Male_Quest: "Los salones del patriarca",
    MapMothersoul_Female: "Los salones de la matriarca",
    MapMothersoul_Female_Quest: "Los salones de la matriarca",
  };

  it("son esos seis, con sus códigos del juego: si un parche los cambia, esto salta", () => {
    expect([...ONE_TRY_MAPS].sort()).toEqual(Object.keys(SIX).sort());
    for (const [code, name] of Object.entries(SIX)) {
      // Todos tienen jefe conocido: sin ficha no habría dónde avisar.
      expect(MAP_DATA.maps[code]?.name, code).toBe(name);
      expect(bossCardOf(code, null)?.oneTry, code).toBe(true);
      expect(bossCardOf(code, ARCHER)?.oneTry, code).toBe(true);
    }
  });

  it("en los demás mapas no se dice nada", () => {
    const flagged = Object.keys(MAP_DATA.maps).filter((code) => bossCardOf(code, null)?.oneTry);
    expect(flagged.sort()).toEqual(Object.keys(SIX).sort());
    expect(bossCardOf("MapCreek", ARCHER)!.oneTry).toBe(false);
    // Se parecen de nombre y no lo son: «Embalse» no es el «Reservorio sagrado», ni la «Cámara fundida» la «sellada».
    expect(MAP_DATA.maps.MapReservoir?.name).toBe("Embalse");
    expect(bossCardOf("MapReservoir", null)!.oneTry).toBe(false);
    expect(MAP_DATA.maps.MapVaalFoundry?.name).toBe("Cámara fundida");
    expect(bossCardOf("MapVaalFoundry", null)!.oneTry).toBe(false);
  });

  it("el aviso es una línea corta, sin gritar", () => {
    expect(ONE_TRY_TEXT).toBe("Ojo: si mueres aquí, pierdes el mapa.");
    // Lo que cabe en un renglón de la ficha, y en la línea minimizada un par de palabras.
    expect(ONE_TRY_TEXT.length).toBeLessThanOrEqual(52);
    expect(ONE_TRY_SHORT.length).toBeLessThanOrEqual(12);
    expect(`${ONE_TRY_TEXT}${ONE_TRY_SHORT}`).not.toMatch(/[!¡]|[A-ZÁÉÍÓÚ]{3,}/);
  });
});

describe("cómo vas contra lo que pega el jefe", () => {
  it("solo mira las resistencias de los tipos con los que pega", () => {
    expect(verdictOf(["rayo"], ARCHER)).toEqual({ tone: "ojo", text: "Vida 1872 de 2280." });
    expect(verdictOf(["rayo"], { ...ARCHER, life: 2400 })).toEqual({ tone: "bien", text: "Vas bien: rayo 75 %." });
    expect(verdictOf(["fisico"], { ...ARCHER, life: 2400 })).toEqual({ tone: "bien", text: "Vas bien: vida 2400." });
    expect(verdictOf(["fuego"], { ...ARCHER, life: 2400, res: { ...ARCHER.res, fire: 67 } })).toEqual({ tone: "ojo", text: "Fuego 67 %: te faltan 8." });
    expect(verdictOf(["fuego"], { ...ARCHER, life: 2400, res: { ...ARCHER.res, fire: 40 } })!.tone).toBe("mal");
  });

  it("del caos dice cuánto más entra, y lo de detrás va en corto si no cabe en un renglón", () => {
    // 25 % de caos: entra el triple que con el 75 %.
    expect(verdictOf(["fisico", "caos"], ARCHER)).toEqual({ tone: "ojo", text: "Caos 25 %: te entra el triple · vida 1872 de 2280." });
    expect(verdictOf(["caos"], { ...ARCHER, life: 2400, res: { ...ARCHER.res, chaos: 50 } })!.text).toBe("Caos 50 %: te entra el doble.");
    expect(verdictOf(["caos"], { ...ARCHER, life: 2400, res: { ...ARCHER.res, chaos: -10 } })).toEqual({ tone: "mal", text: "Caos -10 %: te entra 4,4 veces más." });
    const weak = { ...ARCHER, res: { fire: 40, cold: 50, lightning: 75, chaos: 25 } };
    const verdict = verdictOf(["fuego", "hielo", "caos"], weak)!;
    expect(verdict.text).toBe("Fuego 40 %: te faltan 35 · hielo 50 % · caos 25 % · vida baja.");
    expect(verdict.tone).toBe("mal");
  });

  it("de lo que no se sabe no dice nada", () => {
    const unknown = { ...ARCHER, life: null, lifeTarget: null, res: { fire: null, cold: null, lightning: null, chaos: null } };
    expect(verdictOf(["fisico", "fuego", "caos"], unknown)).toBeNull();
  });
});

describe("los pendientes del Mentor", () => {
  it("enseña hasta tres, en el orden de la web", () => {
    expect(todoRows(linked).map((row) => row.text)).toEqual(["Amuleto: vida", "Hueco de runa vacío en las botas", "Árbol: Chacra de vida (3 puntos)"]);
    expect(todoRows(null)).toEqual([]);
  });

  it("lo hecho y lo apagado dejan sitio a lo siguiente, y se puede deshacer", () => {
    const done = markTodo(linked, "equipo:amulet:vida", "done");
    const muted = markTodo(done, "runa:boots:vacio", "muted");
    expect(todoRows(muted).map((row) => row.text)).toEqual(["Árbol: Chacra de vida (3 puntos)", "Guantes: vida"]);
    expect(todoRows(unmarkTodo(muted, "runa:boots:vacio")).map((row) => row.id)).toEqual(["runa:boots:vacio", "arbol:Chacra de vida", "equipo:gloves:vida"]);
    // Un id que no es de la lista no entra.
    expect(markTodo(linked, "inventado", "done")).toBe(linked);
  });

  it("al pegar otra vez se conserva lo marcado de los consejos que siguen siendo los mismos", () => {
    const marked = markTodo(markTodo(linked, "equipo:amulet:vida", "done"), "equipo:gloves:vida", "muted");
    const again = relink(marked, { ...ARCHER, todo: ARCHER.todo.filter((item) => item.id !== "equipo:gloves:vida") });
    expect(again.done).toEqual(["equipo:amulet:vida"]);
    expect(again.muted).toEqual([]);
  });

  it("lo guardado que no tiene forma de personaje se tira", () => {
    const links = sanitizeLinks({ Arquera: { link: ARCHER, done: ["equipo:amulet:vida", "otro"], muted: "no" }, Rota: { link: { v: 3 } }, Nada: null });
    expect(Object.keys(links)).toEqual(["Arquera"]);
    expect(links.Arquera).toEqual({ link: ARCHER, done: ["equipo:amulet:vida"], muted: [] });
    expect(sanitizeLinks("x")).toEqual({});
  });

  it("el código de la web se lee igual en el overlay", () => {
    expect(decodeOverlayLink(`copiado: ${encodeOverlayLink(ARCHER)}`)).toEqual(ARCHER);
  });
});

describe("desde la última vez: qué ha cambiado al llegar una versión nueva del personaje", () => {
  const line = (next: OverlayLink, previous: OverlayLink = ARCHER) => {
    const since = sinceLast(previous, next);
    return since ? sinceLine(since) : null;
  };
  const weak: OverlayLink = { ...ARCHER, res: { fire: 60, cold: 75, lightning: 75, chaos: 25 } };

  it("dice lo que ha subido, con ✓ cuando la resistencia llega al 75 %", () => {
    expect(line({ ...weak, res: { ...weak.res, fire: 75 }, life: 2050 }, weak)).toBe("Desde la última vez: fuego 60 → 75 % ✓, vida 1872 → 2050.");
    // Sube, pero aún no llega: sin ✓.
    expect(line({ ...weak, res: { ...weak.res, fire: 68, chaos: 31 } }, weak)).toBe("Desde la última vez: fuego 60 → 68 %, caos 25 → 31 %.");
  });

  it("la vida lleva ✓ cuando llega a la cifra orientativa de su nivel", () => {
    expect(line({ ...ARCHER, life: 2280 })).toBe("Desde la última vez: vida 1872 → 2280 ✓.");
    expect(line({ ...ARCHER, life: 2279 })).toBe("Desde la última vez: vida 1872 → 2279.");
    // La cifra es la de la versión nueva: al subir de nivel pide más vida.
    expect(line({ ...ARCHER, level: 80, life: 2300, lifeTarget: 2400 })).toBe("Desde la última vez: vida 1872 → 2300.");
    // Sin cifra orientativa no hay ✓ que poner.
    expect(line({ ...ARCHER, life: 2500, lifeTarget: null })).toBe("Desde la última vez: vida 1872 → 2500.");
  });

  it("lo que baja se dice aparte, sin alarma", () => {
    expect(line({ ...ARCHER, res: { ...ARCHER.res, lightning: 62 }, life: 2050 })).toBe("Desde la última vez: vida 1872 → 2050. Ha bajado: rayo 75 → 62 %.");
    expect(line({ ...ARCHER, res: { ...ARCHER.res, lightning: 62, chaos: -5 } })).toBe("Desde la última vez: ha bajado rayo 75 → 62 %, caos 25 → -5 %.");
    // Baja, pero sigue por encima de la cifra orientativa: el ✓ dice que ahí sigue bien.
    expect(line({ ...ARCHER, life: 2300 }, { ...ARCHER, life: 2500 })).toBe("Desde la última vez: ha bajado vida 2500 → 2300 ✓.");
  });

  it("si no cambia ningún número no dice nada, aunque cambien el nivel o los consejos", () => {
    expect(sinceLast(ARCHER, { ...ARCHER })).toBeNull();
    expect(sinceLast(ARCHER, { ...ARCHER, level: 79, day: "2026-12-07", lifeTarget: 2400, todo: [], passives: [] })).toBeNull();
  });

  it("no compara lo que no se sabe ni un personaje con otro", () => {
    const unknown = { ...ARCHER, life: null, res: { fire: null, cold: 75, lightning: 75, chaos: 25 } };
    expect(sinceLast(unknown, ARCHER)).toBeNull();
    expect(sinceLast(ARCHER, unknown)).toBeNull();
    expect(sinceLast(null, ARCHER)).toBeNull();
    expect(sinceLast(ARCHER, { ...ARCHER, name: "Bruja", life: 900 })).toBeNull();
  });

  it("al pegar o traer la versión nueva se apunta el cambio, con su día, y se guarda", () => {
    const better = { ...ARCHER, day: "2026-12-07", res: { ...ARCHER.res, chaos: 40 } };
    const again = relink(linked, better);
    expect(again.since).toEqual({ day: "2026-12-07", better: ["caos 25 → 40 %"], worse: [] });
    expect(sinceLine(again.since!, "Último cambio (7-12)")).toBe("Último cambio (7-12): caos 25 → 40 %.");
    expect(sanitizeLinks({ Arquera: again }).Arquera).toEqual(again);
    // La primera vez no hay con qué comparar.
    expect(relink(null, ARCHER).since).toBeUndefined();
    // Otra versión sin números nuevos: se queda el último cambio apuntado.
    expect(relink(again, { ...better, day: "2026-12-08", level: 77 }).since).toEqual(again.since);
    // Otro personaje pegado encima: lo apuntado era del anterior.
    expect(relink(again, { ...better, name: "Bruja" }).since).toBeUndefined();
  });

  it("un cambio guardado sin forma se tira", () => {
    const broken = sanitizeLinks({ Arquera: { ...linked, since: { day: "ayer", better: ["x"], worse: [] } }, Otra: { ...linked, since: { day: "2026-12-07", better: [3, ""], worse: "no" } } });
    expect(broken.Arquera!.since).toBeUndefined();
    expect(broken.Otra!.since).toBeUndefined();
  });
});

describe("la línea al subir de nivel", () => {
  it("dice la pasiva siguiente del consejero del árbol", () => {
    expect(levelUpLine(linked, 77)).toBe("Nivel 77: un punto. Siguiente: Chacra de vida (a 3 puntos).");
    expect(levelUpLine(linked, 79)).toBe("Nivel 79: un punto. Siguiente: Chacra de vida.");
  });

  it("los puntos ganados desde que se copió se descuentan en orden", () => {
    expect(levelUpLine(linked, 80)).toBe("Nivel 80: un punto. Siguiente: Disparo limpio (a 2 puntos).");
    expect(levelUpLine(linked, 82)).toBe("Nivel 82: un punto. Lo que te aconsejé ya lo tendrás: copia otra vez tu personaje en la web.");
  });

  it("sin personaje pegado o sin consejo de árbol no dice nada", () => {
    expect(levelUpLine(null, 77)).toBeNull();
    expect(levelUpLine({ ...linked, link: { ...ARCHER, passives: [] } }, 77)).toBeNull();
  });
});

describe("la guía del atlas, en pequeño", () => {
  it("las misiones de la lista existen en los archivos del juego, con su nombre en español", () => {
    expect(ATLAS_DATA.quests.map((quest) => quest.id)).toEqual(ATLAS_QUESTS.map((quest) => quest.id));
    // Las siete que tenía Luis en pantalla el 3-12-2026, en ese orden.
    expect(ATLAS_DATA.quests.map((quest) => quest.name)).toEqual([
      "Legado de los precursores",
      "Poder abisal",
      "Protectores de la llama",
      "Reflejo extraño",
      "Legado de los maji",
      "La gran expedición",
      "Caza de Hilda",
    ]);
    expect(ATLAS_DATA.quests[0]!.place?.name).toBe("Entrada antigua");
    expect(ATLAS_IDS).toHaveLength(7);
  });

  it("una frase por misión: lo escrito a mano o, si no consta, el final con las palabras del juego", () => {
    const guide = atlasGuide([], null);
    expect(guide.rows).toHaveLength(7);
    expect(guide.rows[1]).toEqual({ id: "EndgameLeagueAbyss", name: "Poder abisal", place: "El pozo de las almas", gives: "Puntos del árbol del atlas de abismo.", done: false });
    expect(guide.rows[0]!.gives).toBe("Final: Derrota al Árbitro de divinidad.");
    expect(guide.rows.every((row) => row.gives !== null && row.gives.length <= 60)).toBe(true);
  });

  it("el siguiente paso es la primera misión sin marcar", () => {
    expect(atlasGuide([], null)).toMatchObject({ next: "«Legado de los precursores», en Entrada antigua.", nextShort: "Legado de los precursores", shortLabel: "Atlas:", doneCount: 0 });
    expect(atlasGuide(["EndgameQuestInvestigateTower"], linked)).toMatchObject({ next: "«Poder abisal», en El pozo de las almas.", doneCount: 1 });
    expect(atlasGuide([...ATLAS_IDS], null)).toMatchObject({ next: "Las misiones de la lista, hechas.", nextShort: null, doneCount: 7 });
  });

  it("con resistencias por llenar, lo primero es eso", () => {
    const short = { ...linked, link: { ...ARCHER, res: { fire: 60, cold: 75, lightning: 40, chaos: 0 } } };
    expect(atlasGuide([], short)).toMatchObject({ next: "Sube fuego y rayo al 75 %: en mapas es lo primero.", nextShort: "sube fuego y rayo al 75 %", shortLabel: "Mapas:" });
  });

  it("se marcan a mano, por personaje, y no se pierden al guardar", () => {
    const arrived = feed([level("Arquera", 76), area("MapCreek"), area("HideoutShoreline")]);
    const marked = onHand(arrived, { do: "atlas", id: "EndgameLeagueAbyss" });
    expect(marked.run.atlas).toEqual(["EndgameLeagueAbyss"]);
    expect(viewOf(marked.run, "completa").atlasDone).toEqual(["EndgameLeagueAbyss"]);
    expect(sanitizeRun(JSON.parse(JSON.stringify(marked.run))).atlas).toEqual(["EndgameLeagueAbyss"]);
    expect(onToggleAtlas(marked.run, "EndgameLeagueAbyss").atlas).toEqual([]);
    expect(sanitizeRun({ atlas: "no" }).atlas).toBeUndefined();
  });
});

describe("dónde sale cada cosa", () => {
  const mapper = feed([level("Arquera", 76), area("G_Endgame_Town"), area("HideoutShoreline")]);

  it("la guía del atlas, en la guarida de quien ya juega mapas", () => {
    expect(viewOf(mapper.run, "completa")).toMatchObject({ atlasPlace: true, endgame: true, area: "HideoutShoreline" });
    expect(viewOf(feed([area("MapCreek")], mapper).run, "completa")).toMatchObject({ atlasPlace: false, endgame: true, area: "MapCreek" });
  });

  it("a mitad de campaña, en la guarida, no", () => {
    const novice = feed([area("G1_1"), level("Nueva", 2), area("G2_1"), area("HideoutShoreline")]);
    expect(viewOf(novice.run, "completa")).toMatchObject({ atlasPlace: false, endgame: false });
  });

  it("los avisos nuevos van encendidos de serie y se pueden apagar", () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ bossCard: true, mentorTodo: true, levelLine: true, atlasGuide: true, linkHint: true });
    expect(sanitizeSettings({ bossCard: false, atlasGuide: false })).toMatchObject({ bossCard: false, mentorTodo: true, levelLine: true, atlasGuide: false });
  });
});
