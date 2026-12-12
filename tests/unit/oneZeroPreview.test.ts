import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseUniquePreview } from "../../scripts/refresh-unique-preview.poe2db.js";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { FULL_RELEASE_FAQ, FULL_RELEASE_TEXTS } from "../../server/mentor/officialOneZero.js";
import {
  CHANGED_UNIQUES,
  NEW_CURRENCIES,
  POE2DB_WIKI,
  answerGemReshaping,
  answerOneZeroMechanics,
  answerOneZeroPreview,
  launchTimeLine,
  loadUniquePreview,
} from "../../server/mentor/oneZeroPreview.js";
import { CharacterProfileSchema } from "../../shared/domain.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";

const before = new Date("2026-12-08T12:00:00Z");
const after = new Date("2026-12-12T12:00:00Z");
const ask = (question: string, lang: "es" | "en" = "es", now = before) =>
  answerFirstDayQuestion(normalizeQuestion(question), { guides: null, profile: null, lang, patch: "0.5.5", texts: null, now });
const direct = (question: string, lang: "es" | "en" = "es") => answerOneZeroPreview(` ${normalizeQuestion(question)} `, { lang, now: before });
const late = (question: string, lang: "es" | "en" = "es") => answerOneZeroMechanics(` ${normalizeQuestion(question)} `, { lang, now: before });

const demo = JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")) as { profile?: unknown };
const profileOf = (characterClass: string) =>
  CharacterProfileSchema.parse({ ...((demo.profile ?? demo) as object), characterClass, ascendancy: null, skills: [], items: [] });

describe("lo nuevo de la 1.0: las cuatro ascendencias", () => {
  it("«¿qué ascendencias tiene el Duelista?»: las dos, con las palabras de GGG en español", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué ascendencias tiene el duelista?") ?? "");
    expect(main).toContain("Duelista elige entre Caballero y Maestro de armas");
    expect(main).toContain(`«${FULL_RELEASE_TEXTS.ascendancies.Knight.es}»`);
    expect(main).toContain(`«${FULL_RELEASE_TEXTS.ascendancies["Master-at-Arms"].es}»`);
    expect(main).toContain("no lo decido yo");
    // Lo de la wiki va plegado y con su aviso; la fuente, al final.
    expect(main).not.toContain("wiki");
    expect(detail).toContain("sin confirmar por GGG");
    expect(detail).toContain("no son oficiales y pueden ser falsas");
    expect(detail).toContain("pathofexile2.com/es/fullrelease");
    expect(detail).toContain("Sin IA.");
  });

  it("«e Infiltrado», no «y Infiltrado», y en inglés con el texto en inglés", () => {
    expect(ask("¿Qué ascendencia me cojo con la sombra?")).toContain("Sombra elige entre Asesino e Infiltrado");
    expect(ask("¿Asesino o Infiltrado?")).toContain("Sombra elige entre Asesino e Infiltrado");
    const english = ask("Which ascendancies does the Shadow have?", "en") ?? "";
    expect(english).toContain("The Shadow chooses between Assassin and Infiltrator");
    expect(english).toContain(FULL_RELEASE_TEXTS.ascendancies.Infiltrator.en);
    expect(english).not.toContain("Asesino");
  });

  it("«¿qué hace el Caballero?»: esa sola, con la otra nombrada", () => {
    const { main } = splitMentorAnswer(ask("¿Qué hace el Caballero?") ?? "");
    expect(main).toContain("Caballero es una de las dos ascendencias nuevas de Duelista (la otra es Maestro de armas)");
    expect(main).toContain(FULL_RELEASE_TEXTS.ascendancies.Knight.es);
    expect(main).toContain(`«${POE2DB_WIKI.knight.squire}»`);
    expect(main).toContain("Ezomyte o Kalguuran");
    expect(ask("what does the master-at-arms do?", "en")).toContain(FULL_RELEASE_TEXTS.ascendancies["Master-at-Arms"].en);
  });

  it("un Duelista con personaje ya no oye «no sé tu clase»", () => {
    const answer = answerFirstDayQuestion(normalizeQuestion("¿Qué ascendencia me cojo?"), {
      guides: null,
      profile: profileOf("Duelist"),
      lang: "es",
      patch: "0.5.5",
      texts: null,
      now: before,
    });
    expect(answer).toContain("Duelista elige entre Caballero y Maestro de armas");
  });

  it("no se queda con lo que no es suyo", () => {
    // Otra clase, cambiar de ascendencia, o un monstruo que se llame igual.
    expect(direct("¿Qué ascendencias tiene la bruja?")).toBeNull();
    expect(direct("¿Cómo cambio de ascendencia con el duelista?")).toBeNull();
    expect(direct("¿Cómo mato al caballero del acto 2?")).toBeNull();
    expect(direct("¿Qué ascendencia me cojo?")).toBeNull();
  });

  // 12-12-2026: el árbol ya las trae, pero la regla de siempre solo da los nombres en inglés.
  it("con el árbol de la 1.0 cargado, sigue contestando con las palabras de GGG", () => {
    const withTree = answerOneZeroPreview(` ${normalizeQuestion("¿Qué ascendencias tiene el duelista?")} `, { lang: "es", now: after });
    expect(withTree).toContain("Duelista elige entre Caballero y Maestro de armas");
  });
});

describe("lo nuevo de la 1.0: sigilo, trampas y posturas", () => {
  it("el sigilo, con el texto de GGG y cómo se entra", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué es el sigilo?") ?? "");
    expect(main).toContain(`«${FULL_RELEASE_TEXTS.stealth.what.es}»`);
    expect(main).toContain("«Shroud»");
    // Con las gemas de la 1.0, las trampas salen del juego y en español.
    expect(detail).toContain("Trampa helada");
    expect(ask("what is stealth?", "en")).toContain(FULL_RELEASE_TEXTS.stealth.what.en);
  });

  it("las trampas: cómo funcionan, no la lista de habilidades", () => {
    expect(late("¿Cómo funcionan las trampas?")).toContain(FULL_RELEASE_TEXTS.traps.how.es);
    expect(late("¿Qué habilidades de trampa hay?")).toBeNull();
    expect(late("¿Qué asistencias le pongo a Freezing Trap?")).toBeNull();
  });

  it("las posturas, con las tres de GGG", () => {
    const answer = ask("¿Qué son las posturas del duelista?") ?? "";
    for (const stance of ["Postura preparada", "Postura de arena", "Postura de sangre"]) expect(answer).toContain(stance);
    expect(answer).toContain("«Bloodied Blade»");
    expect(ask("how do stances work?", "en")).toContain("Ready Stance");
  });

  it("los actos 5 y 6: lo que dice GGG delante y que la web ya tiene su guía", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué hay en los actos 5 y 6?") ?? "");
    expect(main).toContain("24 zonas, 18 jefes nuevos");
    expect(main).toContain("el Distrito del templo y la Gran arena");
    expect(main).not.toContain("Ursea");
    expect(main).toContain("La web tiene guía de los dos");
    expect(main).toContain("Lumerius, el Salvador");
    // 12-12-2026: los nombres sin confirmar de la wiki de poe2db ya no salen.
    expect(detail).not.toContain("sin confirmar");
    expect(detail).not.toContain("wiki de poe2db");
    // Un acto solo lo contesta su guía, no esta regla.
    expect(ask("¿Qué hay en el acto 5?")).toBeNull();
    expect(ask("¿Cómo mato al jefe del acto 6?")).toBeNull();
  });
});

describe("lo nuevo de la 1.0: clases que cambian", () => {
  it("una clase: la cita de GGG en español", () => {
    const answer = ask("¿Qué cambia en el mercenario?") ?? "";
    expect(answer).toContain("El Mercenario cambia en la 1.0");
    expect(answer).toContain(FULL_RELEASE_TEXTS.reworks.Mercenary.es);
    expect(answer).toContain("Infernalista, Maga de sangre y Acólito de Chayula");
    expect(ask("what changes for the blood mage?", "en")).toContain(FULL_RELEASE_TEXTS.reworks["Blood Mage"].en);
  });

  it("todas: los cuatro ejemplos", () => {
    const { main } = splitMentorAnswer(ask("¿Qué clases cambian?") ?? "");
    expect(main.split("\n")).toHaveLength(5);
    for (const name of ["Mercenario", "Infernalista", "Maga de sangre", "Acólito de Chayula"]) expect(main).toContain(`• ${name}:`);
  });

  it("no se queda con preguntas de jugar esa clase", () => {
    expect(direct("¿Qué arma me cojo con el mercenario?")).toBeNull();
    expect(direct("¿Qué cambio en mi mercenario para tener más daño?")).toBeNull();
    expect(direct("soy infernalista, ¿qué habilidad me cojo?")).toBeNull();
  });
});

describe("lo nuevo de la 1.0: deshacer una gema de asistencia", () => {
  const reshaping = (question: string, lang: "es" | "en" = "es", now = before) => answerGemReshaping(` ${normalizeQuestion(question)} `, { lang, now });

  it("lo reconoce, con sus formas", () => {
    for (const question of [
      "¿Puedo deshacer una gema de asistencia?",
      "Tallé mal una gema de asistencia",
      "Me he equivocado al tallar la asistencia",
      "¿Puedo volver a tener la gema de asistencia sin tallar?",
      "gem reshaping",
    ]) {
      expect(reshaping(question), question).toContain("Gem Reshaping");
    }
    expect(reshaping("can I undo a support gem?", "en")).toContain("Gem Reshaping");
    expect(reshaping("I cut the wrong support gem", "en")).toContain("Gem Reshaping");
  });

  it("lo cuenta con las notas oficiales: habilidad y asistencia, y antes de la 1.0 no se puede", () => {
    const answer = reshaping("¿Puedo deshacer una gema de asistencia?") ?? "";
    expect(answer).toContain("En la 0.5.5 no se puede");
    expect(answer).toContain("el Encapuchado convierte una gema ya tallada en una gema sin tallar, a cambio de oro");
    expect(answer).toContain("Vale para gemas de habilidad y para gemas de asistencia");
    expect(answer).toContain("Al Encapuchado lo conoces en el acto");
    expect(answer).toContain("The Hooded One can now reshape your skill and support gems in exchange for gold");
    expect(answer).toContain("notas del parche 1.0.0 de Grinding Gear Games (pathofexile2.com/community/post/683");
    expect(answer).not.toContain("parece");
    expect(reshaping("¿Puedo deshacer una gema de asistencia?", "es", after)).not.toContain("0.5.5");
  });

  it("no se queda con las preguntas de qué asistencia poner", () => {
    for (const question of [
      "¿Qué gema de asistencia le pongo a Flecha de rayo?",
      "¿Qué gema de asistencia tallo si voy mal de daño?",
      "¿Qué asistencias le van a mi habilidad?",
      "¿Cuántas gemas de asistencia puedo poner?",
    ]) {
      expect(reshaping(question), question).toBeNull();
    }
  });
});

describe("lo nuevo de la 1.0: las seis monedas", () => {
  it("una moneda: qué pone y en qué pieza", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué hace Scarlet Hide?") ?? "");
    expect(main).toContain("«Scarlet Hide» es una moneda nueva de la 1.0");
    expect(main).toContain("«Forgemark»");
    expect(main).toContain("armadura o cinturón");
    expect(detail).toContain(`${NEW_CURRENCIES.forgemark.quote} on a Rare Armour or Belt`);
    expect(ask("what does Bloodvial of Rithva do?", "en")).toContain("amulet or ring");
  });

  it("todas: las dos familias, y los nombres en inglés", () => {
    const answer = ask("¿Qué monedas nuevas hay?") ?? "";
    for (const item of [...NEW_CURRENCIES.forgemark.items, ...NEW_CURRENCIES.bloodmark.items]) expect(answer).toContain(item.name);
    expect(answer).toContain("en español aún no los tengo");
    expect(ask("¿Qué es una marca de forja?")).toContain("«Forgemark»");
  });
});

describe("lo nuevo de la 1.0: los únicos", () => {
  const data = loadUniquePreview()!;

  // 12-12-2026: con la 1.0 fuera, poe2db lista ya 35 (antes, los 17 enseñados).
  it("el avance guarda los únicos nuevos que lista poe2db, con sus modificadores", () => {
    expect(data.uniques.length).toBeGreaterThanOrEqual(17);
    for (const unique of data.uniques) {
      expect(unique.itemClass, unique.name).not.toBe("");
      // 3: a cuatro les faltan las líneas que poe2db trae a medio escribir.
      expect(unique.mods.length, unique.name).toBeGreaterThanOrEqual(3);
      // Ni etiquetas ni corchetes de poe2db.
      const texts = [unique.name, unique.base, unique.itemClass, unique.requires ?? "", ...unique.grants, ...unique.properties, ...unique.implicits, ...unique.mods];
      expect(texts.join(" "), unique.name).not.toMatch(/[<>[\]|]/);
    }
  });

  it("«¿qué únicos nuevos hay?»: todos, por tipo", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué únicos nuevos hay?") ?? "");
    for (const unique of data.uniques) expect(main).toContain(unique.name);
    expect(main).toContain("más de 40 objetos únicos nuevos");
    expect(detail).toContain(CHANGED_UNIQUES[0]);
    // «¿Qué únicos nuevos trae la 1.0?» nombra la 1.0, pero pregunta por los únicos.
    expect(ask("¿Qué únicos nuevos trae la 1.0?")).toContain("Abyssus");
  });

  it("«¿qué hace Abyssus?»: sus modificadores, en inglés, y de dónde salen", () => {
    const { main, detail } = splitMentorAnswer(ask("¿Qué hace Abyssus?") ?? "");
    expect(main).toContain("Abyssus es un único nuevo de la 1.0: casco, base «Goliath Greathelm»");
    expect(main).toContain("nivel 58, 82 de fuerza");
    expect(main).toContain("• 250% increased Armour");
    expect(detail).toContain("poe2db.tw/us/Conquerors_of_Wraeclast_uniques");
    expect(ask("what does Kaom's Roots do?", "en")).toContain("Grants the skill “Mountain's Wake”");
  });

  it("el lector saca las dos formas de ficha de la página", () => {
    const html = [
      '<li><a class="UniqueItem" href="Abyssus">Abyssus</a></li>',
      '<div class="UniqueItem"><a class="UniqueItem" href="Abyssus">Abyssus</a> <span class="uniqueTypeLine">Goliath Greathelm</span></div>',
      '<div><div class="property">Helmet</div><div class="property"><span>Armour</span>: <span>1026</span></div>',
      '<div class="requirements">Requires:  <span>Level 58</span>, <span>82 <span>Str</span></span></div>',
      '<div class="implicitMod"><img src="x"> Grants Skill: Level 19 <a class="GemItem" href="X">Some Skill</a></div>',
      '<div class="explicitMod">250% increased <span>Armour</span></div><div class="explicitMod">[RallyAura|Rallies] for 11%</div></div>',
      '<div><a class="UniqueItem" href="/us/Molten_Tenet"><span class="uniqueName">Molten Tenet</span> <span class="uniqueTypeLine">Plate Belt</span></a></div><div>Belts</div>',
      '<div class="implicitMod">Has <span>(1<span class="ndash">—</span>3)</span> Charm Slots</div><div class="explicitMod">+14 to Strength</div>',
    ].join("");
    const [abyssus, tenet] = parseUniquePreview(html);
    expect(abyssus).toMatchObject({
      name: "Abyssus",
      base: "Goliath Greathelm",
      itemClass: "Helmet",
      requires: "Level 58, 82 Str",
      grants: ["Some Skill"],
      properties: ["Armour: 1026"],
      mods: ["250% increased Armour", "Rallies for 11%"],
    });
    expect(tenet).toMatchObject({ name: "Molten Tenet", itemClass: "Belt", implicits: ["Has (1-3) Charm Slots"], mods: ["+14 to Strength"] });
  });
});

describe("lo nuevo de la 1.0: el lanzamiento", () => {
  it("la hora, de la hora que da GGG en UTC", () => {
    expect(FULL_RELEASE_FAQ.launchAt).toBe("2026-12-11T19:00:00.000Z");
    expect(launchTimeLine("es", before)).toBe("La 1.0 sale el 11 de diciembre a las 20:00, hora peninsular española (19:00 UTC).");
    expect(launchTimeLine("en", before)).toBe("1.0 comes out on December 11 at 19:00 UTC (11:00 Pacific time).");
    expect(launchTimeLine("es", after)).toContain("La 1.0 salió");
  });

  it("«¿a qué hora sale?»: la hora y cuándo cierran los servidores", () => {
    const { main } = splitMentorAnswer(ask("¿A qué hora sale el juego?") ?? "");
    expect(main.split("\n")[0]).toContain("a las 20:00");
    expect(main).toContain("se cierran 12 horas antes, a las 08:00");
    expect(main).toContain("150 GB");
    // Ya fuera, lo de cerrar los servidores sobra.
    expect(ask("¿A qué hora sale el juego?", "es", after)).not.toContain("12 horas antes");
  });

  it("«¿se borran mis personajes?»: no, y adónde van", () => {
    const { main } = splitMentorAnswer(ask("¿Se borran mis personajes?") ?? "");
    expect(main.split("\n")[0]).toContain("no se borran");
    expect(main).toContain("Kingsmarch al final del acto 4");
    expect(main).toContain("puedes hacer los actos 5 y 6 desde el principio");
    expect(ask("what happens to my characters?", "en")).toContain("permanent Early Access leagues");
  });

  it("tamaño, Steam Deck y logros", () => {
    expect(ask("¿Cuánto ocupa el juego?")?.split("\n")[0]).toContain("150 GB");
    expect(ask("¿Funciona en Steam Deck?")?.split("\n")[0]).toContain("Steam Deck");
    expect(ask("¿Tiene logros?")?.split("\n")[0]).toContain("25 logros");
  });

  it("no se queda con un «cuándo» que no es del lanzamiento", () => {
    expect(direct("¿Cuándo consigo la ascendencia?")).toBeNull();
    expect(direct("¿Cuándo sale el jefe?")).toBeNull();
    expect(direct("¿Cuándo empiezo a subir resistencias?")).toBeNull();
  });
});

describe("lo nuevo de la 1.0: la liga y el resumen", () => {
  it("«¿cómo entro en la liga?»: lo primero, cómo se entra", () => {
    const first = (ask("¿Cómo entro en la liga?") ?? "").split("\n")[0];
    expect(first).toContain("crea un personaje y elige el estandarte");
    expect(ask("¿Cómo funciona la liga?")?.split("\n")[0]).toContain("La liga nueva se llama");
    expect(ask("how do i join the new league?", "en")?.split("\n")[0]).toContain("create a character");
  });

  it("el resumen ya no dice que de las clases nuevas no puede aconsejar", () => {
    const answer = ask("¿Qué trae la 1.0?") ?? "";
    expect(answer).not.toContain("todavía no puedo aconsejarte");
    expect(answer).toContain("a las 20:00, hora peninsular española");
    expect(answer).toContain("«¿Qué únicos nuevos hay?»");
    expect(answer).toContain("«¿Qué cambia en mi clase?»");
  });
});
