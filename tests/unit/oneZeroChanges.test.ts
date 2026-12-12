import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadEnglishGemLocale } from "../../server/advice/gemLocale.js";
import { loadPassiveTree } from "../../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../../server/config.js";
import { createDatabase } from "../../server/db/database.js";
import { answerFirstDayQuestion } from "../../server/mentor/firstDayQuestions.js";
import { loadGuideKnowledge } from "../../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../../server/mentor/mentorService.js";
import { PATCH_NOTES_1_0 } from "../../server/mentor/officialOneZero.js";
import { RENAMED_SKILLS_1_0, RENAMED_SUPPORTS_1_0, answerOneZeroChanges } from "../../server/mentor/oneZeroChanges.js";
import { PoeNinjaClient, PriceService } from "../../server/services/poeninja.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../../shared/domain.js";
import { splitMentorAnswer } from "../../shared/mentorAnswerText.js";
import { normalizeQuestion } from "../../shared/mentorIntent.js";
import { normalizeGemText } from "../../shared/supportGemAdvice.js";
import { visitorProfile } from "../../shared/visitorProfile.js";

/**
 * Lo que cambia con la 1.0 y le importa al novato (8-12-2026): escudos,
 * frascos, crítico, sangrado y quemadura, compañeros, nombres nuevos, macOS y
 * los nombres de objeto en inglés. Todo, de las notas oficiales del parche.
 */

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const before = new Date("2026-12-08T12:00:00Z");
const after = new Date("2026-12-12T12:00:00Z");
const direct = (question: string, lang: "es" | "en" = "es", now = before) =>
  answerOneZeroChanges(` ${normalizeQuestion(question)} `, { lang, patch: "0.5.5", gems, now });
const parts = (question: string, lang: "es" | "en" = "es", now = before) => splitMentorAnswer(direct(question, lang, now) ?? "");
const NOTES = PATCH_NOTES_1_0.quotes;

describe("lo que cambia con la 1.0: cada tema, con su cita", () => {
  it("escudos: tres clases, y los Targes dan Parada", () => {
    for (const question of ["¿Qué cambia con los escudos en la 1.0?", "¿Qué es un Targe?", "¿Qué tipos de escudo hay?", "¿Qué escudo da parada?"]) {
      const { main, detail } = parts(question);
      expect(main, question).toContain("«Tower Shields», «Crest Shields» y «Targes»");
      expect(main, question).toContain("Los Targes dan «Parada» en vez de «Levantar escudo»");
      expect(detail, question).toContain(`«${NOTES.shields}»`);
      expect(detail, question).toContain(`«${NOTES.targesParry}»`);
      expect(detail, question).toContain("pathofexile2.com/community/post/683");
      expect(detail, question).toContain("Sin IA.");
    }
    expect(direct("What changes for shields in 1.0?", "en")).toContain("Targes now grant “Parry” instead of “Raise Shield”");
  });

  it("frascos: lo que sube es lo que das en el árbol y el cinturón, no el frasco", () => {
    for (const question of ["¿Qué cambia con los frascos en la 1.0?", "¿Han cambiado los frascos?", "¿Han tocado las pociones en el parche?"]) {
      const { main, detail } = parts(question);
      expect(main, question).toContain("invertir en frascos rinde mucho más");
      expect(main, question).toContain("la mayoría 20 % (antes 10 %)");
      expect(main, question).toContain("cargas por segundo, 0,25 (antes 0,1)");
      expect(detail, question).toContain("las notas no listan ningún cambio");
      expect(detail, question).toContain(`«${NOTES.flasksGoal}»`);
      expect(detail, question).toContain(`«${NOTES.flaskChargePassives}»`);
    }
  });

  it("crítico: casi todo fuera del árbol, y se dice qué árbol tiene la web", () => {
    const ask = (question: string, treeVersion: string, patch = "0.5.5") =>
      answerOneZeroChanges(` ${normalizeQuestion(question)} `, { lang: "es", patch, treeVersion, gems, now: patch === "0.5.5" ? before : after }) ?? "";
    for (const question of ["¿Qué pasa con el crítico en la 1.0?", "¿Sigue habiendo crítico en el árbol?", "¿Han quitado el crítico de las pasivas?"]) {
      const answer = ask(question, "0.5.5");
      expect(answer, question).toContain("casi toda la probabilidad de golpe crítico desaparece del árbol de pasivas");
      expect(answer, question).toContain(`«${NOTES.critTree}»`);
      expect(answer, question).toContain("El árbol de esta web sigue siendo el de antes");
    }
    // GGG publica el árbol antes que el parche: la web puede tener ya el de la 1.0 con los demás datos en 0.5.5.
    const preview = ask("¿Sigue habiendo crítico en el árbol?", "1.0.0 preview");
    expect(preview).not.toContain("El árbol de esta web sigue siendo el de antes");
    expect(preview).toContain("El árbol de esta web ya es el de la 1.0, en vista previa");
    // Con el árbol definitivo no hace falta ningún aviso.
    const fresh = ask("¿Sigue habiendo crítico en el árbol?", "1.0.0", "1.0.0");
    expect(fresh).toContain("Desde la 1.0 casi toda");
    expect(fresh).not.toContain("El árbol de esta web");
  });

  it("sangrado y quemadura: las cifras de antes y de ahora", () => {
    const bleed = parts("¿Cambia el sangrado?");
    expect(bleed.main).toContain("el sangrado pega el doble de base");
    expect(bleed.main).toContain("30 % del daño físico del golpe");
    expect(bleed.main).toContain("dura 8 segundos (antes 5)");
    expect(bleed.main).toContain("dura 5 segundos (antes 4)");
    expect(bleed.detail).toContain(`«${NOTES.bleedMagnitude}»`);
    // Preguntan solo por la quemadura: eso primero. «Ignición» es como lo dice Luis; el juego dice «quemadura».
    for (const question of ["¿Cuánto dura la ignición?", "¿Cuánto dura la quemadura?", "how long does ignite last?"]) {
      const lang = /how/.test(question) ? "en" : "es";
      const first = (direct(question, lang) ?? "").split("\n")[0]!;
      expect(first, question).toMatch(lang === "en" ? /ignite lasts 5 seconds by default; it was 4/ : /dura 5 segundos de base; antes, 4/);
    }
    expect(parts("¿Cuánto dura la ignición?").detail).toContain(`«${NOTES.igniteDuration}»`);
  });

  it("báculos y varitas: menos niveles de gema de hechizo, con las cifras de antes", () => {
    for (const question of [
      "¿Han cambiado los bastones en la 1.0?",
      "¿Qué pasa con las varitas en el parche?",
      "¿Cuántos niveles de gema de hechizo da un báculo?",
      "¿Han recortado los niveles de gema de hechizo?",
      "¿Cuántos niveles a los hechizos puede dar una varita?",
    ]) {
      const { main, detail } = parts(question);
      expect(main, question).toContain("los báculos y las varitas dan menos niveles a las gemas de hechizo");
      expect(main, question).toContain("hasta +4 a todas las gemas de hechizo (antes +6)");
      expect(main, question).toContain("Varita: hasta +3 a todas (antes +4)");
      expect(main, question).toContain("Foco: +1 a todas (antes hasta +2)");
      expect(main.split("\n"), question).toHaveLength(4);
      expect(detail, question).toContain(`«${NOTES.staffAllSpells}»`);
      expect(detail, question).toContain(`«${NOTES.wandTagSpells}»`);
      expect(detail, question).toContain("«Báculo» es el «Staff» de hechizos y «Bastón» es el «Quarterstaff»");
      expect(detail, question).toContain("pathofexile2.com/community/post/683");
    }
    // Quien dice «bastón» puede hablar del de golpear: se le cuenta también lo suyo, con su cita.
    expect(parts("¿Han cambiado los bastones en la 1.0?").detail).toContain(`«${NOTES.twoHandDamage}»`);
    expect(parts("¿Qué pasa con las varitas en el parche?").detail).not.toContain("bastones de golpear");
    expect(direct("did staves change in 1.0?", "en")).toContain("Staff: up to +4 to all spell gems (was +6)");
    expect(direct("how many spell gem levels can a wand give?", "en")).toContain("Wand: up to +3 to all (was +4)");
    // Elegir pieza es otra pregunta.
    for (const question of [
      "¿Qué varita me compro?",
      "¿Me conviene una varita con +3 a nivel de hechizos de frío?",
      "¿Cambio la varita por un báculo?",
      "¿A qué nivel puedo usar este bastón?",
      "¿Cuándo cambio de foco?",
      "¿Cómo subo el nivel de mis gemas?",
    ]) {
      expect(direct(question), question).toBeNull();
    }
  });

  it("compañeros: 15 segundos, y los demás esbirros 7,5", () => {
    for (const question of ["¿Cuánto tarda en revivir mi compañero?", "¿Cuándo revive mi compañero?", "¿Qué cambia con los compañeros?"]) {
      const { main, detail } = parts(question);
      expect(main, question).toContain("un compañero caído vuelve solo a los 15 segundos");
      expect(main, question).toContain("7,5 segundos");
      expect(detail, question).toContain(`«${NOTES.companions}»`);
    }
    // Revivir a un amigo con el que juegas es otra pregunta.
    expect(direct("¿Cómo revivo a mi compañero?")).toBeNull();
    expect(direct("¿Puedo revivir a mi compañero de grupo?")).toBeNull();
  });

  it("las tres habilidades con nombre nuevo, por el nombre de antes, por el nuevo y todas juntas", () => {
    const shards = parts("¿Qué ha pasado con Esquirlas galvánicas?");
    // Con las gemas de la 1.0, el nombre nuevo va también en español.
    expect(shards.main).toContain("«Esquirlas galvánicas» («Galvanic Shards») pasa a llamarse «Esquirlas de estallido eléctrico» («Shockburst Shards»)");
    expect(shards.main).not.toContain("la ficha de esta web sigue siendo la de antes");
    expect(shards.main).not.toContain("aún no lo tengo");
    expect(shards.main).toContain("sin tallar de nivel 9 (antes 5)");
    expect(shards.main).toContain("dos se cruzan");
    expect(shards.detail).toContain(`«${NOTES.galvanicShards}»`);
    expect(direct("¿Dónde está Arquero ilusorio?")).toContain("pasa a llamarse «Ilusión proyectada» («Projected Mirage»)");
    // Ya es una gema de los datos: «¿Qué es…?» a secas va a su ficha; con «nombre», aquí.
    expect(direct("¿Projected Mirage es un nombre nuevo?")).toContain("«Arquero ilusorio» («Mirage Archer») pasa a llamarse «Ilusión proyectada» («Projected Mirage»)");
    expect(direct("what happened to shockburst rounds?", "en")).toContain("“Shockburst Rounds” is called “Galvanic Rounds”");
    const all = parts("¿Qué habilidades cambian de nombre?");
    const spanishNow: Record<string, string> = {
      "Shockburst Shards": "Esquirlas de estallido eléctrico",
      "Galvanic Rounds": "Saetas galvánicas",
      "Projected Mirage": "Ilusión proyectada",
    };
    for (const skill of RENAMED_SKILLS_1_0) {
      expect(all.main).toContain(`«${skill.es}» («${skill.from}») pasa a llamarse «${spanishNow[skill.to]}» («${skill.to}»)`);
    }
    expect(all.detail).toContain(`También cambian de nombre ${RENAMED_SUPPORTS_1_0.length} asistencias`);
    expect(all.detail).toContain("Emboscada → Encontrar debilidad (Find Weakness)");
  });

  it("una asistencia con nombre nuevo, en español o en inglés", () => {
    expect(direct("¿Qué ha pasado con Emboscada?")).toContain("la asistencia «Emboscada» («Ambush») pasa a llamarse «Encontrar debilidad» («Find Weakness»)");
    expect(direct("¿Qué ha pasado con Emboscada?")).toContain("«¿Qué hace Encontrar debilidad?»");
    expect(direct("No encuentro Projectile Deceleration II")).toContain("pasa a llamarse «Proyectiles pesados II» («Heavy Projectiles II»)");
    expect(direct("No encuentro Projectile Deceleration I")).toContain("pasa a llamarse «Proyectiles pesados I» («Heavy Projectiles I»)");
  });

  it("macOS, los nombres en inglés y la pantalla de muerte", () => {
    for (const question of ["¿Sale en Mac?", "¿Puedo jugar en macOS?", "¿Funciona en un MacBook?"]) {
      const { main, detail } = parts(question);
      expect(main, question).toContain("Sí: con la 1.0, el 11 de diciembre, el juego llega a macOS");
      expect(detail, question).toContain(`«${NOTES.macos}»`);
    }
    expect(direct("¿Sale en Mac?", "es", after)).toContain("Sí: desde la 1.0 el juego funciona en macOS");
    const names = parts("¿Puedo ver los nombres de los objetos en inglés?");
    expect(names.main).toContain("una opción para ver los nombres de los objetos en inglés");
    expect(names.main).toContain("las notas no lo dicen");
    expect(names.detail).toContain(`«${NOTES.englishNames}»`);
    expect(direct("can I show item names in English?", "en")).toContain("an option to show item names in English");
    expect(direct("¿Qué es el resumen de muerte?")).toContain("«Death Recap»");
  });
});

describe("lo que cambia con la 1.0: no se queda con lo que no es suyo", () => {
  it("cambiar de pieza no es un cambio del juego", () => {
    for (const question of [
      "¿Qué frasco me pongo?",
      "¿Cuándo cambio de frasco?",
      "¿Cómo funcionan los frascos?",
      "¿Cambio el escudo por un foco?",
      "¿Me compro un escudo nuevo?",
      "¿Escudo o dos manos?",
      "¿Cambia algo si pongo Quemadura I?",
      "¿Qué es el escudo de energía?",
      "¿Cómo subo el escudo de energía en la 1.0?",
    ]) {
      expect(direct(question), question).toBeNull();
    }
  });

  it("ni con las preguntas de siempre sobre crítico, sangrado, gemas o el idioma de la web", () => {
    for (const question of [
      "¿Qué nodos de crítico cojo?",
      "¿Qué es el sangrado?",
      "¿Qué asistencia le pongo a Esquirlas galvánicas?",
      "¿Qué hace Emboscada?",
      "¿Qué asistencia le pongo a Arquero ilusorio?",
      "¿Por qué los objetos salen en inglés?",
      "¿Por qué me matan tanto?",
      "¿Qué compañero me pongo?",
    ]) {
      expect(direct(question), question).toBeNull();
    }
  });
});

describe("lo que cambia con la 1.0: dentro del Mentor", () => {
  const config = { ...loadConfig({}), poeNinjaOffline: true };
  const deps = {
    priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
    selector: null,
    gems,
    tree: { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale },
    guides: loadGuideKnowledge(),
  };
  const memory = RecommendationMemorySchema.parse({ revision: "journal-memory-v1:0000000000000000", primaryEntry: null, recentCompleted: [] });
  const example = CharacterProfileSchema.parse(JSON.parse(readFileSync(new URL("../../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")));
  const asVisitor = (question: string) =>
    answerMentorQuery(
      { question, profile: visitorProfile("0.5.5", ""), budget: null, goal: { kind: "balanced" }, league: "", patch: "0.5.5", memory, gameOnly: true, lang: "es" },
      deps,
    );
  const withExample = (question: string) =>
    answerMentorQuery({ question, profile: example, budget: null, goal: { kind: "balanced" }, league: example.league, patch: example.patch, memory, lang: "es" }, deps);

  it("va antes que el árbol y que elegir habilidad, sin personaje y con él", async () => {
    for (const ask of [asVisitor, withExample]) {
      const crit = await ask("¿Sigue habiendo crítico en el árbol?");
      expect(crit.answer).toContain("desaparece del árbol de pasivas");
      expect(crit.responseMode).toBe("rules");
      const renamed = await ask("¿Qué habilidades cambian de nombre?");
      expect(renamed.answer).toContain("tres habilidades cambian de nombre");
      // Cita las notas oficiales: no lleva el aviso del avance de poe2db.
      expect(renamed.answer).not.toContain("Avance de la 1.0");
    }
  });

  it("«¿qué cambia con los frascos en la 1.0?» ya no es el resumen entero", async () => {
    const flasks = await asVisitor("¿Qué cambia con los frascos en la 1.0?");
    expect(flasks.answer.split("\n")[0]).toContain("invertir en frascos rinde mucho más");
    // Y el resumen dice que de estos cambios se puede preguntar.
    const summary = answerFirstDayQuestion(normalizeQuestion("¿Qué trae la 1.0?"), { guides: null, profile: null, lang: "es", patch: "0.5.5", texts: null, now: before });
    expect(summary).toContain("Más cambios que te puedo contar: escudos, frascos, crítico en el árbol");
  });

  it("lo de siempre sigue donde estaba", async () => {
    expect((await asVisitor("¿Cómo funcionan los frascos?")).answer).toContain("Con las palabras del juego");
    expect((await withExample("¿Qué asistencia le pongo a Esquirlas galvánicas?")).answer).not.toContain("pasa a llamarse");
  });
});

describe("lo que cambia con la 1.0: los datos", () => {
  // Desde el 12-12-2026 las gemas de la web son las de la 1.0: el nombre nuevo tiene que estar, con su español.
  it("las tres habilidades y las asistencias renombradas están en los datos con el nombre nuevo", () => {
    for (const { to } of RENAMED_SKILLS_1_0) {
      const slug = gems.locale.slugByName.get(normalizeGemText(to));
      expect(slug, to).toBeTruthy();
      expect(gems.data.skills.find((gem) => gem.slug === slug)?.name, to).toBeTruthy();
    }
    for (const [from, to, spanishBefore] of RENAMED_SUPPORTS_1_0) {
      expect(gems.locale.slugByName.has(normalizeGemText(to)), to).toBe(true);
      expect(spanishBefore, from).not.toBe("");
    }
  });

  // Solo mientras las gemas de la web son las de antes del parche: después, los nombres de antes ya no están.
  const gemPatch = (JSON.parse(readFileSync(new URL("../../server/data/gems.en.json", import.meta.url), "utf8")) as { patch?: string }).patch ?? "";
  it.skipIf(!/^0[.]/.test(gemPatch))("cada asistencia de la lista existe hoy con ese nombre", () => {
    for (const [from, to] of RENAMED_SUPPORTS_1_0) {
      expect(gems.locale.slugByName.has(normalizeGemText(from)), from).toBe(true);
      expect(to, from).not.toBe(from);
    }
  });

  // La copia de las notas está fuera de git (`.tmp/dia-1.0/notas-1.0.txt`): donde exista, cada cita debe estar tal cual.
  const notesPath = new URL("../../.tmp/dia-1.0/notas-1.0.txt", import.meta.url);
  it.skipIf(!existsSync(notesPath))("cada cita y cada cambio de nombre está en las notas, tal cual", () => {
    const notes = readFileSync(notesPath, "utf8");
    for (const [key, quote] of Object.entries(NOTES)) expect(notes.includes(quote), key).toBe(true);
    for (const [from, to] of RENAMED_SUPPORTS_1_0) {
      const line = notes.split(/\r?\n/).find((one) => one.startsWith(`${from}: `) || one.startsWith(`${from} Support: `)) ?? "";
      expect(line, from).toMatch(/renamed/);
      expect(line, from).toContain(to);
    }
  });
});
