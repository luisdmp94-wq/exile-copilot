import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isPlaceholderGemName, isRealGem } from "../../shared/gemCatalog";
import {
  GemDataSchema,
  findSkill,
  supportCandidates,
  supportDamageGain,
  type GemAttribute,
} from "../../shared/supportGemAdvice.js";

// Datos reales del cliente en español (se regeneran con `npm run data:gems`).
// Si un parche cambia estas gemas, estas pruebas avisan de que hay que revisarlas.
const data = GemDataSchema.parse(
  JSON.parse(readFileSync(fileURLToPath(new URL("../../server/data/gems.es.json", import.meta.url)), "utf8")),
);

const ALL: GemAttribute[] = ["Fue", "Des", "Int"];

function names(
  skillName: string,
  options: { maxGrade?: number; attributes?: GemAttribute[]; socketed?: string[]; note?: string } = {},
) {
  const skill = findSkill(data, skillName);
  if (!skill) throw new Error(`No existe la habilidad ${skillName}`);
  return supportCandidates(data, {
    skill,
    maxGrade: options.maxGrade ?? 1,
    attributes: options.attributes ?? ALL,
    socketed: options.socketed,
    note: options.note,
  }).map((candidate) => candidate.support.name);
}

describe("datos de gemas", () => {
  it("trae habilidades y asistencias con nombre, grado y descripción", () => {
    // 399 desde el 19-11-2026: antes el script se saltaba las gemas de dos
    // atributos (ballesta, bastón, formas del druida) y solo traía 184.
    expect(data.skills.length).toBeGreaterThan(380);
    // «Esquirlas galvánicas» se llama «Esquirlas de estallido eléctrico» desde la 1.0 (notas oficiales).
    for (const name of ["Esquirlas de estallido eléctrico", "Granada explosiva", "Arrebato de tempestad", "Zarpazo", "Golpe de hielo"]) {
      expect(findSkill(data, name)?.name).toBe(name);
    }
    expect(data.supports.length).toBeGreaterThan(400);
    const usable = data.supports.filter((support) => !support.lineage);
    expect(usable.every((support) => support.grade !== null)).toBe(true);
    // En la 1.0 el juego deja dos sin familia («Decay» y «Escalating Totems»): cuentan como familia propia.
    expect(usable.filter((support) => support.category === null).length).toBeLessThanOrEqual(2);
    expect(usable.filter((support) => support.description === "").length).toBeLessThanOrEqual(2);
  });

  it("encuentra una habilidad sin tildes ni mayúsculas", () => {
    expect(findSkill(data, "drenar esencia")?.name).toBe("Drenar esencia");
    expect(findSkill(data, "  CONTAGIO ")?.name).toBe("Contagio");
    expect(findSkill(data, "no existe")).toBeNull();
  });
});

describe("supportCandidates — casos de la partida del 11-11-2026", () => {
  it("Descarga de caos (hechizo de caos que impacta) admite Lanzamiento rápido y Obscenidad", () => {
    const found = names("Descarga de caos", { attributes: ["Int"] });
    expect(found).toContain("Lanzamiento rápido I");
    // En la 1.0 «Obscenidad I» se llama «Obscenidad» (y la II, «Obscenidad penetrante»).
    expect(found).toContain("Obscenidad");
    expect(found).toContain("Toque marchitante");
  });

  it("Guerrero esqueleto solo admite asistencias de esbirros: Obscenidad no vale", () => {
    const found = names("Guerrero esqueleto", { attributes: ["Int"] });
    expect(found).toContain("Último aliento");
    expect(found).toContain("Ejército elemental");
    expect(found).not.toContain("Obscenidad");
    expect(found).not.toContain("Lanzamiento rápido I");
  });

  it("Contagio no golpea: se descartan las asistencias que piden impactar", () => {
    const found = names("Contagio");
    expect(found).not.toContain("Toque marchitante");
    expect(found).toContain("Aflicción veloz I");
    expect(found).toContain("Lanzamiento rápido I");
    // «Área magnificada» dice en español «asiste embates que tengan un área de
    // efecto», pero el juego en inglés dice «Supports any skill with an area of
    // effect»: vale para Contagio, que tiene área (5-12-2026).
    expect(found).toContain("Área magnificada I");
  });

  it("respeta el tope por atributo", () => {
    const onlyDex = names("Drenar esencia", { attributes: ["Des"] });
    expect(onlyDex).toContain("Aflicción veloz I");
    expect(onlyDex).not.toContain("Lanzamiento rápido I");
  });

  it("no repite una asistencia ya puesta ni otra de su misma familia", () => {
    const found = names("Descarga de caos", { maxGrade: 5, socketed: ["Lanzamiento rápido I"] });
    expect(found.some((name) => name.startsWith("Lanzamiento rápido"))).toBe(false);
  });

  it("de cada familia ofrece solo la versión más alta que permite la gema", () => {
    const grade1 = names("Descarga de caos", { maxGrade: 1 });
    expect(grade1).toContain("Lanzamiento rápido I");
    const grade5 = names("Descarga de caos", { maxGrade: 5 });
    expect(grade5).not.toContain("Lanzamiento rápido I");
    // En la 1.0 la de grado 5 de la familia es «Lanzamiento rápido cambiante» (antes «III»).
    expect(grade5).toContain("Lanzamiento rápido cambiante");
  });

  it("nunca ofrece gemas de linaje ni de grado mayor al pedido", () => {
    for (const skillName of ["Contagio", "Guerrero esqueleto", "Drenar esencia"]) {
      const skill = findSkill(data, skillName)!;
      for (const { support } of supportCandidates(data, { skill, maxGrade: 2, attributes: ALL })) {
        expect(support.lineage).toBe(false);
        expect(support.grade).toBeLessThanOrEqual(2);
      }
    }
  });

  it("una eficiencia de coste no se ofrece a una habilidad que reserva espíritu", () => {
    expect(names("Presencia marchitante", { maxGrade: 5 })).not.toContain("Eficiencia I");
  });
});

// Auditoría del 18-11-2026: unas veinte asistencias se ofrecían a casi todas
// las habilidades porque su primera frase pide un tipo que ninguna regla miraba.
describe("supportCandidates — asistencias que piden un tipo concreto de habilidad", () => {
  // Una sola pasada por todas las habilidades: a cuáles se ofrece cada asistencia.
  const offered = new Map<string, string[]>();
  for (const skill of data.skills) {
    for (const candidate of supportCandidates(data, { skill, maxGrade: 5, attributes: ALL })) {
      offered.set(candidate.support.name, [...(offered.get(candidate.support.name) ?? []), skill.name]);
    }
  }
  const offeredTo = (supportName: string) => offered.get(supportName) ?? [];

  it("las de ofrendas, cadáveres, detonación y momento perfecto solo van a esas habilidades", () => {
    expect(offeredTo("Ofrenda sacrificial")).toEqual(["Ofrenda de dolor", "Ofrenda de hueso", "Ofrenda de almas"]);
    expect(offeredTo("Atracón").sort()).toEqual(
      ["Descomposición", "Devorar", "Festín de carne", "Muertos volátiles", "Levantar zombi", "Ritual profano"].sort(),
    );
    // Las de antes. Desde la 1.0 las granadas reciben la de su misma familia
    // hecha para ellas, «Detonación planificada» (ver «una granada recibe…»).
    expect(offeredTo("Mecha larga II")).toEqual(
      expect.arrayContaining(["Lanza explosiva", "Flechas de punta helada", "Crecimiento tóxico", "Bomba de escarcha"]),
    );
    expect(offeredTo("Mecha corta II")).toEqual(expect.arrayContaining(["Bomba de escarcha", "Granada explosiva", "Granada de gas"]));
    expect(offeredTo("Mecha corta II")).not.toContain("Contagio");
    expect(offeredTo("Mecha larga II").length).toBeLessThan(15);
    expect(offeredTo("Mecha larga II")).not.toContain("Contagio");
    expect(offeredTo("Perfección").sort()).toEqual(["Disparo certero", "Golpe perfecto", "Tormenta inminente"].sort());
    // Desde la 1.0 hay «Durabilidad I» y «II»: a grado 5 se ofrece la II.
    expect(offeredTo("Durabilidad II").sort()).toEqual(
      // «Campo de lanzas de hueso» la da un único de la 1.0: también crea lanzas que se rompen.
      ["Campo de lanzas", "Campo de lanzas de hueso", "Muro de hielo", "Muro protector", "Pilares sombríos", "Saeta glacial"].sort(),
    );
  });

  it("las que miran etiquetas del juego las respetan: nova, condición, activación", () => {
    const tagged = (tag: string) => data.skills.filter((skill) => skill.tags.includes(tag)).map((skill) => skill.name);
    expect(offeredTo("Proyección astral")).toEqual(tagged("Nova"));
    expect(offeredTo("Gratificación demorada")).toEqual(tagged("Condicional"));
    // Las conjuraciones que acumulan energía: Lanzahechizos y las tres que activan hechizos.
    expect(offeredTo("Condensador de energía").sort()).toEqual(
      ["Conjuración de barrera", "Conjuración de la parca", "Conjuración elemental", "Lanzahechizos"].sort(),
    );
    for (const name of offeredTo("Casualidad")) expect(tagged("Activación")).toContain(name);
  });

  it("las de cargas piden cargas de poder, frenesí o aguante, no «recarga»", () => {
    expect(offeredTo("Cargas potenciadas")).toContain("Tormenta de huesos");
    expect(offeredTo("Cargas potenciadas")).not.toContain("Contagio");
    // Con las 399 habilidades son 33 las que gastan cargas; lo raro sería medio juego.
    expect(offeredTo("Cargas potenciadas").length).toBeLessThan(45);
    expect(offeredTo("Profusión de cargas II")).toContain("Robo de poder");
    // 20 con las habilidades de Duelista y Sombra (1.0); lo raro sería medio juego.
    expect(offeredTo("Profusión de cargas II").length).toBeLessThan(30);
  });

  it("lo que no se sabe por los datos no se propone: usar andando", () => {
    expect(offeredTo("Movilidad")).toEqual([]);
    expect(offeredTo("Deliberación")).toEqual([]);
  });

  it("«de escudo» es la que se usa con escudo, no la que crea uno ni la de escudo de energía", () => {
    expect(offeredTo("Vanguardia II").sort()).toEqual(
      // «Parada» es de la 1.0: se hace con el escudo.
      ["Barrera de magma", "Carga con escudo", "Escudo resonante", "Grito fortificador", "Levantar escudo", "Muro protector", "Parada", "Vuelo de medianoche"].sort(),
    );
  });

  it("potenciar otra habilidad no es potenciar una resistencia", () => {
    expect(offeredTo("Intención asesina")).toEqual(
      expect.arrayContaining(["Grito infernal", "Descarga", "Tempestad de maná"]),
    );
    expect(offeredTo("Intención asesina")).not.toContain("Pureza de fuego");
  });

  it("una maldición no hace daño: no recibe lo que solo da daño", () => {
    const curse = names("Desesperación", { maxGrade: 5 });
    for (const wrong of ["Área concentrada", "Tempestad creciente", "Acritud", "Enloquecer", "Impulso", "Agonía intensa", "Exposición potente"]) {
      expect(curse).not.toContain(wrong);
    }
    // Lo suyo sigue estando.
    expect(curse).toEqual(expect.arrayContaining(["Maldición mejorada", "Maldición ritualística", "Lanzamiento rápido cambiante"]));
  });

  it("el daño degenerativo propio solo se mejora en habilidades que lo tienen", () => {
    expect(offeredTo("Agonía intensa")).toEqual(expect.arrayContaining(["Contagio", "Drenar esencia"]));
    expect(offeredTo("Agonía intensa").length).toBeLessThan(10);
    // Contagio dura 5 segundos: la III solo paga por debajo de uno. Le toca la II.
    expect(names("Contagio", { maxGrade: 5 })).toContain("Aflicción veloz II");
    expect(names("Contagio", { maxGrade: 5 })).not.toContain("Aflicción veloz III");
  });

  it("lo que se deja activo no «se usa»: un aura no recibe Ferocidad", () => {
    expect(offeredTo("Ferocidad")).not.toContain("Pureza de fuego");
    expect(offeredTo("Ferocidad")).not.toContain("Guerrero esqueleto");
    expect(offeredTo("Ferocidad")).toContain("Destrozahuesos");
  });

  it("ninguna asistencia sin etiquetas propias se ofrece ya a casi todo sin motivo", () => {
    // Las que de verdad valen para cualquiera («cualquier habilidad», «que usas tú mismo», «que hace daño»).
    // «Asiste ataques que usas tú mismo y que impactan» («Estoicismo», 1.0) vale para cualquier ataque.
    const universal =
      /^asiste (?:cualquier habilidad|habilidades de ataque|ataques que usas|habilidades que (?:usas|pueden infligir|infligen dano|impactan|pueden provocar))/;
    const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const suspicious = data.supports
      .filter((support) => !support.lineage && support.tags.length === 0 && !universal.test(normalize(support.description)))
      .filter((support) => offeredTo(support.name).length > 60)
      .map((support) => support.name);
    expect(suspicious).toEqual([]);
  });
});

// Visto en la web publicada el 18-11-2026: a «Ofrenda de dolor» se le
// recomendaba «Frenesí voraz», que mejora a los esbirros que crea una habilidad.
describe("supportCandidates — llevar la etiqueta de esbirro no es crear esbirros", () => {
  it("una ofrenda recibe lo de ofrendas, no lo de esbirros que pelean", () => {
    const offering = names("Ofrenda de dolor", { maxGrade: 5 });
    expect(offering.slice(0, 2).sort()).toEqual(["Danza macabra", "Ofrenda sacrificial"]);
    for (const wrong of ["Frenesí voraz II", "Congregación", "Pacto de esbirros II", "Ejército elemental", "Área concentrada", "Enloquecer"]) {
      expect(offering).not.toContain(wrong);
    }
  });

  it("una asistencia que te quita vida cada vez que usas la habilidad nunca es la primera", () => {
    // Caso real (20-11-2026): la web recomendó «Extracción» la primera para
    // Descarga de caos y el jugador, con 723 de vida, se mataba al lanzarla.
    for (const skill of ["Descarga de caos", "Contagio", "Drenar esencia", "Chispa"]) {
      const offered = names(skill, { maxGrade: 3 });
      expect(offered.slice(0, 3), skill).not.toContain("Extracción");
    }
    // Sigue entre las que valen: el jugador que sepa sostenerla la encuentra.
    expect(names("Descarga de caos", { maxGrade: 3 })).toContain("Extracción");
    // Las que cambian el coste de maná por vida tampoco van las primeras.
    expect(names("Descarga de caos", { maxGrade: 3 }).slice(0, 3)).not.toContain("Transfusión de vida");
  });

  it("una asistencia que solo da daño si llevas cargas o infusiones no es la primera para quien no las usa", () => {
    // Caso real (20-11-2026): «Inhibidor» salía la primera para Descarga de caos.
    // En la 1.0 se parte en «Inhibidor de cargas» y los de infusiones.
    const inhibitors = ["Inhibidor de cargas", "Inhibidor de infusiones", "Inhibidor de fuego", "Inhibidor de hielo", "Inhibidor de rayo"];
    for (const skill of ["Descarga de caos", "Cometa", "Descarga de escarcha", "Chispa", "Bola de fuego"]) {
      for (const inhibitor of inhibitors) expect(names(skill, { maxGrade: 5 }).slice(0, 3), skill).not.toContain(inhibitor);
    }
    // No desaparece: sigue entre las que valen.
    expect(names("Descarga de caos", { maxGrade: 3 })).toContain("Inhibidor de cargas");
    // Los de infusiones, solo a los hechizos que las usan.
    expect(names("Chispa", { maxGrade: 5 }).some((name) => /^Inhibidor de (?:fuego|hielo|rayo|infusiones)$/.test(name))).toBe(true);
    expect(names("Descarga de caos", { maxGrade: 5 }).some((name) => /infusiones|de (?:fuego|hielo|rayo)$/.test(name) && name.startsWith("Inhibidor"))).toBe(false);
  });

  it("una asistencia que encoge el área de la habilidad no es la respuesta automática", () => {
    // Caso real (20-11-2026): «Área concentrada» (un 50% menos de área) salía
    // la primera en casi tres de cada diez habilidades.
    for (const skill of ["Cometa", "Bola de fuego", "Nova de hielo", "Contagio", "Tormenta de huesos"]) {
      expect(names(skill, { maxGrade: 3 })[0], skill).not.toBe("Área concentrada");
    }
    // Quien pide daño contra jefes la vuelve a ver arriba: ahí sí compensa.
    expect(names("Cometa", { maxGrade: 1, note: "pega poco a los jefes" }).slice(0, 3)).toContain("Área concentrada");
    // Quien pide limpiar grupos no la ve entre las primeras.
    expect(names("Cometa", { maxGrade: 3, note: "quiero limpiar grupos" }).slice(0, 5)).not.toContain("Área concentrada");
    // Sigue entre las que valen.
    expect(names("Cometa", { maxGrade: 3 })).toContain("Área concentrada");
  });

  it("los efectos que solo tocan a los esbirros que ya tienes tampoco", () => {
    for (const skill of ["Sacrificio", "Festín sombrío", "Pacto oscuro"]) {
      const offered = names(skill, { maxGrade: 5 });
      expect(offered).not.toContain("Frenesí voraz II");
      expect(offered).not.toContain("Congregación");
    }
  });

  it("las que sí crean esbirros las conservan", () => {
    for (const skill of ["Guerrero esqueleto", "Levantar zombi", "Exhumar", "Espíritus encolerizados", "Vincular espectro"]) {
      expect(names(skill, { maxGrade: 5 })).toContain("Frenesí voraz II");
    }
    // Desde la 1.0 «Congregación» dice «esbirros no muertos»: un espectro no lo es.
    for (const skill of ["Guerrero esqueleto", "Levantar zombi", "Exhumar", "Espíritus encolerizados"]) {
      expect(names(skill, { maxGrade: 5 })).toContain("Congregación");
    }
    expect(names("Vincular espectro", { maxGrade: 5 })).not.toContain("Congregación");
  });

  // Con los datos de poe2db ninguna de las dos decía a qué asistía. Los archivos del juego sí lo dicen:
  // «Inscripción ardiente» pide inscripciones rúnicas y «Metralla de hueso», habilidades que impactan.
  // Desde la 1.0 el juego le pone a «Metralla de hueso» la etiqueta «Hechizo»: solo va a hechizos.
  it("una asistencia que pide algo que la habilidad no hace no se le propone", () => {
    // Las candidatas de cada habilidad se calculan una sola vez: con todas
    // las habilidades dos veces, la prueba rozaba el tiempo máximo.
    const offered = data.skills.map((skill) => ({
      name: skill.name,
      supports: new Set(supportCandidates(data, { skill, maxGrade: 5, attributes: ALL }).map((candidate) => candidate.support.name)),
    }));
    const offeredTo = (support: string) => offered.filter((entry) => entry.supports.has(support)).map((entry) => entry.name);
    expect(offeredTo("Inscripción ardiente")).toEqual([]);
    const shrapnel = offeredTo("Metralla de hueso");
    expect(shrapnel).toEqual(expect.arrayContaining(["Explosión de huesos", "Tormenta de huesos"]));
    expect(shrapnel.length).toBeLessThan(60);
    for (const skill of ["Guerrero esqueleto", "Contagio", "Heraldo de ceniza", "Chispa"]) expect(shrapnel).not.toContain(skill);
  });

  it("«objetos de tierra» no se cuela a los esqueletos", () => {
    expect(names("Guerrero esqueleto", { maxGrade: 5 })).not.toContain("Roca escurridiza II");
  });
});

// Repaso a mano de las habilidades de arco, las señales y «Aluvión» (18-11-2026).
describe("supportCandidates — repaso de la arquera", () => {
  it("hace caso a lo que la asistencia dice que no asiste", () => {
    // «Alineación» y «Salva espectral»: no asisten habilidades de canalización.
    for (const skill of ["Disparo certero", "Flecha detonadora"]) {
      const offered = names(skill, { maxGrade: 5 });
      expect(offered).not.toContain("Alineación II");
      expect(offered).not.toContain("Alineación III");
      expect(offered).not.toContain("Salva espectral");
    }
    // «Proyectiles de nova» y «Disparo de azar»: no valen si los proyectiles caen desde arriba.
    for (const skill of ["Lluvia de flechas", "Pararrayos", "Disparo de tornado"]) {
      const offered = names(skill, { maxGrade: 5 });
      expect(offered).not.toContain("Proyectiles de nova");
      expect(offered).not.toContain("Disparo de azar");
    }
    // «Ferocidad»: no asiste habilidades que consuman cargas de frenesí.
    expect(names("Lluvia de flechas", { maxGrade: 5 })).not.toContain("Ferocidad");
    expect(names("Salva espiralada", { maxGrade: 5 })).not.toContain("Ferocidad");
    // «Escarcha cortante»: no asiste habilidades que consuman el congelamiento.
    expect(names("Disparo certero", { maxGrade: 5 })).not.toContain("Escarcha cortante II");
    // Las que sí encajan siguen ahí.
    // En la 1.0 «Proyectiles de nova» es una sola, sin I ni II.
    expect(names("Flecha de rayo", { maxGrade: 5 })).toEqual(expect.arrayContaining(["Proyectiles de nova", "Ferocidad"]));
    // «Alineación» ya no se consigue desde la 1.0 (notas oficiales, 8-12-2026): no se aconseja a nadie.
    expect(names("Flecha de rayo", { maxGrade: 5 })).not.toContain("Alineación II");
  });

  it("hace caso a lo que la propia habilidad no admite", () => {
    // «La cantidad de proyectiles no se puede modificar».
    const escape = names("Disparo de huida", { maxGrade: 5 });
    for (const wrong of ["Disparo múltiple II", "Salva", "Alineación III", "Proyectiles de nova II"]) expect(escape).not.toContain(wrong);
    // «No puedes perforar» y «No puede encadenarse».
    const paralysing = names("Flecha paralizante", { maxGrade: 5 });
    for (const wrong of ["Perforar III", "Rebote II", "Disparo de azar"]) expect(paralysing).not.toContain(wrong);
    // «No impacta, pero envenena»: fuera críticos, cegar y empujar; el veneno se queda.
    const poison = names("Flecha de estallido venenoso", { maxGrade: 5 });
    for (const wrong of ["Supercrítico", "Cegar II", "Empuje", "Detectar punto crítico"]) expect(poison).not.toContain(wrong);
    expect(poison).toEqual(expect.arrayContaining(["Veneno intensificado", "Veneno mortífero II"]));
    // «Veneno III» ya no se consigue desde la 1.0 (`shared/retiredSupports.ts`).
    expect(poison).not.toContain("Veneno III");
  });

  it("no propone a un arco lo que solo sirve cuerpo a cuerpo, con ballesta o con daño por segundo", () => {
    const tornado = names("Disparo de tornado", { maxGrade: 5 });
    expect(tornado).not.toContain("Sangrado IV");
    expect(tornado).not.toContain("Peine recargado II");
    // Dura 15 segundos: «Aflicción veloz III» pide menos de uno. Se queda la II.
    expect(tornado).not.toContain("Aflicción veloz III");
    expect(tornado).toContain("Aflicción veloz II");
    // «Enloquecer» y «Acritud» solo dan daño por segundo.
    for (const skill of ["Disparo de hielo", "Lluvia de flechas", "Flecha de rayo"]) {
      const offered = names(skill, { maxGrade: 5 });
      expect(offered).not.toContain("Enloquecer");
      expect(offered).not.toContain("Acritud");
    }
    expect(names("Contagio", { maxGrade: 5 })).toContain("Acritud");
  });

  it("no pone arriba lo que premia pegar de cerca ni lo que apaga lo que la habilidad hace", () => {
    const ice = names("Disparo de hielo", { maxGrade: 5 });
    const top = ice.slice(0, 10);
    // «Armamento elemental III» se llama «Confluencia elemental» en la 1.0.
    for (const low of ["Combate cercano II", "Forjado con furia II", "Escarcha cortante II", "Confluencia elemental"]) {
      expect(ice).toContain(low);
      expect(top).not.toContain(low);
    }
    expect(top).toContain("Tiro largo II");
  });

  it("en una señal van primero las asistencias de señales", () => {
    for (const mark of ["Señal del tirador", "Señal voltaica", "Señal del sabueso"]) {
      const offered = names(mark, { maxGrade: 5 });
      expect(offered.slice(0, 4).sort()).toEqual(["Señal cargada", "Señal de absorción II", "Señal de muerte II", "Señal eterna"]);
    }
    // «Ferocidad» le quitaría a la señal la carga de frenesí que da.
    expect(names("Señal del tirador", { maxGrade: 5 })).not.toContain("Ferocidad");
    // Lo que «usas tú mismo» no vale para la explosión que desencadena la señal.
    const hound = names("Señal del sabueso", { maxGrade: 5 });
    for (const wrong of ["Hemocristales", "Sangrado IV", "Cadencia", "Estoicismo II"]) expect(hound).not.toContain(wrong);
  });

  it("«Aluvión» no hace daño: recibe lo de sus cargas y su enfriamiento", () => {
    const barrage = names("Aluvión", { maxGrade: 5 });
    // «Inhibidor de cargas» le impediría gastar las cargas de frenesí de las que vive.
    for (const wrong of ["Reloj de arena", "Forjado con furia II", "Inhibidor de cargas", "Impulso", "Enloquecer"]) expect(barrage).not.toContain(wrong);
    expect(barrage.slice(0, 5).sort()).toEqual(
      ["Carga perpetua", "Cargas potenciadas", "Intención asesina", "Recuperación de enfriamiento II", "Segundo aliento III"].sort(),
    );
  });

  it("un efecto que solo nombra el enfriamiento no tiene enfriamiento", () => {
    expect(names("Momento de necesidad", { maxGrade: 5 })).not.toContain("Segundo aliento III");
    // Desde la 1.0 pide habilidades «que usas tú mismo que no sean instantáneas»:
    // Convalecencia se deja activa y ya no le vale. Un grito sí tiene enfriamiento.
    expect(names("Convalecencia", { maxGrade: 5 })).not.toContain("Segundo aliento III");
    expect(names("Grito fortificador", { maxGrade: 5 })).toContain("Segundo aliento III");
  });
});

// El listado en español de poe2db seguía enseñando gemas que el juego retiró
// en el parche 0.3.0 y alguna entrada que no es una gema (18-11-2026).
describe("datos de gemas — solo gemas que existen en el juego", () => {
  const english = JSON.parse(
    readFileSync(fileURLToPath(new URL("../../server/data/gems.en.json", import.meta.url)), "utf8"),
  ) as { skills: Array<{ slug: string; name: string }>; supports: Array<{ slug: string; name: string }> };
  const spanish = [...data.skills, ...data.supports];

  it("no trae gemas retiradas ni entradas de plantilla", () => {
    expect(spanish.filter((gem) => !isRealGem(gem)).map((gem) => gem.name)).toEqual([]);
    expect([...english.skills, ...english.supports].filter((gem) => !isRealGem(gem)).map((gem) => gem.name)).toEqual([]);
    expect(isPlaceholderGemName("Compañero: {0}")).toBe(true);
    expect(isPlaceholderGemName("[DNT] Crushing Earth")).toBe(true);
    expect(isPlaceholderGemName("Compañero rhoa")).toBe(false);
    for (const gone of ["Conductividad", "Inflamabilidad", "Hipotermia", "Lanzar al congelar"]) expect(findSkill(data, gone)).toBeNull();
    // Las que las sustituyen siguen ahí.
    expect(findSkill(data, "Debilidad elemental")).not.toBeNull();
    expect(findSkill(data, "Lanzar al infligir estado alterado elemental")).not.toBeNull();
  });

  it("cada gema en español tiene su versión en inglés", () => {
    // El listado inglés es el que sigue al juego: una gema solo en español es
    // una gema retirada (y además saldría sin traducir en la versión inglesa).
    const translated = new Set([...english.skills, ...english.supports].map((gem) => gem.slug));
    expect(spanish.filter((gem) => !translated.has(gem.slug)).map((gem) => gem.name)).toEqual([]);
  });
});

// Hasta el 19-11-2026 el script de datos se saltaba las gemas de dos atributos:
// ni ballestas, ni bastón del monje, ni formas del druida estaban en la web.
describe("supportCandidates — habilidades de dos atributos (ballesta, bastón, formas)", () => {
  it("una habilidad de ballesta recibe las asistencias de ballesta, y una de arco no", () => {
    const crossbow = names("Esquirlas de estallido eléctrico", { maxGrade: 5 });
    // Nombres de la 1.0: la III es «Conservación de munición medida» y la II de «Peine recargado», «Peine rápido».
    const ammo = ["Conservación de munición medida", "Peine rápido", "Recarga veloz"];
    expect(crossbow).toEqual(expect.arrayContaining(ammo));
    const bow = names("Flecha de rayo", { maxGrade: 5 });
    for (const wrong of ammo) expect(bow).not.toContain(wrong);
  });

  it("una granada recibe lo de granadas y lo de tiempo de detonación", () => {
    const grenade = names("Granada explosiva", { maxGrade: 5 });
    // Desde la 1.0, «Detonación planificada» (solo granadas) va en el hueco de «Mecha larga».
    expect(grenade).toEqual(expect.arrayContaining(["Granadas adhesivas II", "Detonación planificada", "Mecha corta II"]));
    expect(names("Flecha de rayo", { maxGrade: 5 })).not.toContain("Granadas adhesivas II");
  });

  it("las habilidades del monje y del druida existen y reciben asistencias", () => {
    for (const name of ["Arrebato de tempestad", "Golpe de hielo", "Palma mortal", "Zarpazo", "Embate furioso", "Despedazar"]) {
      expect(names(name, { maxGrade: 5 }).length).toBeGreaterThan(20);
    }
  });

  it("un golpe cuerpo a cuerpo no recibe primero una asistencia que lo deja sin poder usarse", () => {
    for (const name of ["Zarpazo", "Golpe de hielo", "Destrozahuesos", "Arrebato de tempestad"]) {
      const offered = names(name, { maxGrade: 5 });
      // «Finalizador de combo» exige 5 de combo para usar la habilidad: vale, pero no arriba.
      expect(offered).toContain("Finalizador de combo II");
      expect(offered.slice(0, 10)).not.toContain("Finalizador de combo II");
      expect(offered.slice(0, 10)).not.toContain("Culminación II");
    }
  });

  it("una asistencia de lanza no va a una ballesta ni a un efecto que no ataca", () => {
    expect(names("Esquirlas de hielo", { maxGrade: 5 })).not.toContain("Abrojos");
    expect(names("Rastro de abrojos", { maxGrade: 5 })).not.toContain("Abrojos");
  });
});

describe("supportCandidates — casos de la medición del 24-11-2026", () => {
  it("a una habilidad que no envenena ni hace sangrar no se le propone mejorar su veneno o su sangrado", () => {
    const bolt = names("Descarga de caos", { maxGrade: 5 });
    for (const wrong of ["Veneno intensificado", "Corrosion", "Veneno mortífero II", "Mixtura", "Padecimiento", "Plaga pustulosa"]) {
      expect(bolt, wrong).not.toContain(wrong);
    }
    const slam = names("Embate rodante", { maxGrade: 5 });
    for (const wrong of ["Cortes profundos II", "Elaboración de sustancias II", "Padecimiento"]) expect(slam, wrong).not.toContain(wrong);
    // La que daba la probabilidad (Veneno I) ya no se consigue desde la 1.0: tampoco sale.
    expect(names("Descarga de caos")).not.toContain("Veneno I");
  });

  it("si ya lleva la asistencia que envenena, las que mejoran el veneno vuelven a valer", () => {
    // «Veneno I» ya no está en los datos de la 1.0; «Esporas venenosas» siempre envenena.
    expect(names("Descarga de caos", { maxGrade: 5, socketed: ["Esporas venenosas"] })).toContain("Veneno intensificado");
    expect(names("Descarga de caos", { socketed: ["Lanzamiento rápido I"] })).not.toContain("Veneno intensificado");
  });

  it("un embate con mazo no recibe primero daño elemental ni lo que le quita el aturdimiento", () => {
    const top = names("Embate rodante").slice(0, 3);
    expect(top).not.toContain("Armamento elemental I");
    expect(top).not.toContain("Brío I");
    // Siguen entre las que valen.
    expect(names("Embate rodante")).toEqual(expect.arrayContaining(["Armamento elemental I", "Brío I"]));
  });
});

describe("supportCandidates — primero lo que sube el daño (caso de Luis del 2-12-2026)", () => {
  const skill = (name: string) => {
    const found = findSkill(data, name);
    if (!found) throw new Error(`No existe la habilidad ${name}`);
    return found;
  };
  const support = (name: string) => {
    const found = data.supports.find((entry) => entry.name === name);
    if (!found) throw new Error(`No existe la asistencia ${name}`);
    return found;
  };

  it("en Drenar esencia y Contagio van primero las que suben el daño siempre, no la que solo ayuda a congelar", () => {
    for (const name of ["Drenar esencia", "Contagio"]) {
      const top = names(name, { maxGrade: 5 }).slice(0, 3);
      // Las tres primeras suben el daño siempre (en la 1.0 entra «Acritud» delante de «Maestría de caos»).
      for (const first of top) expect(supportDamageGain(support(first), skill(name)), `${name}: ${first}`).toBe("always");
      expect(top, name).toEqual(expect.arrayContaining(["Aflicción veloz II", "Enloquecer"]));
      // Sigue entre las que valen, por debajo.
      expect(names(name, { maxGrade: 5 }), name).toContain("Congelamiento caótico");
    }
  });

  it("distingue «siempre», «a veces» y «da otra cosa» con el texto de la gema", () => {
    const drain = skill("Drenar esencia");
    expect(supportDamageGain(support("Aflicción veloz II"), drain)).toBe("always");
    expect(supportDamageGain(support("Maestría de caos"), drain)).toBe("always");
    // «Por cada 100 de inteligencia» es fijo en una gema de inteligencia.
    expect(supportDamageGain(support("Enloquecer"), drain)).toBe("always");
    // Solo contra enemigos con la vida llena.
    expect(supportDamageGain(support("Agonía intensa"), drain)).toBe("sometimes");
    // Solo ayuda a congelar.
    expect(supportDamageGain(support("Congelamiento caótico"), drain)).toBe("none");
    // Consume estados alterados que un hechizo de caos no pone: no llega nunca.
    expect(supportDamageGain(support("Drenaje de estados alterados"), drain)).toBe("none");
    // …pero a un hechizo de fuego, que quema, sí le puede llegar.
    expect(supportDamageGain(support("Drenaje de estados alterados"), skill("Incinerar"))).toBe("sometimes");
  });

  it("lo que solo mejora el golpe cuenta a medias en una habilidad que vive de su daño por segundo", () => {
    expect(supportDamageGain(support("Destrucción controlada"), skill("Drenar esencia"))).toBe("sometimes");
    expect(supportDamageGain(support("Destrucción controlada"), skill("Descarga de caos"))).toBe("always");
    // Contagio ni golpea: el daño extra no se le cuenta.
    expect(supportDamageGain(support("Adaptación al caos"), skill("Contagio"))).toBe("none");
  });

  it("quitar un tipo de daño que la habilidad no hace no cuenta como pega", () => {
    // Bola de fuego solo hace fuego: «menos de daño de hielo y de rayo» no le quita nada.
    expect(supportDamageGain(support("Adaptación al fuego"), skill("Bola de fuego"))).toBe("always");
    expect(names("Bola de fuego", { maxGrade: 5 })[0]).toBe("Adaptación al fuego");
    // Chispa es de rayo y hielo: darle hielo a cambio de la mitad del rayo no es subirle el daño.
    expect(supportDamageGain(support("Adaptación al hielo"), skill("Chispa"))).toBe("none");
    expect(names("Chispa", { maxGrade: 5 }).slice(0, 3)).not.toContain("Adaptación al hielo");
  });

  it("una mejora a cambio de un enfriamiento largo o de encoger el área no es «siempre»", () => {
    expect(supportDamageGain(support("Reloj de arena"), skill("Drenar esencia"))).toBe("sometimes");
    expect(supportDamageGain(support("Área concentrada"), skill("Bola de fuego"))).toBe("sometimes");
    expect(names("Drenar esencia").slice(0, 3)).not.toContain("Reloj de arena");
  });

  it("en otras habilidades también manda el daño: fuego, esbirros y un embate", () => {
    // «Penetración de fuego» ya no se consigue desde la 1.0; la nueva «Elemental Penetration» llega con las gemas de la 1.0.
    expect(names("Bola de fuego", { maxGrade: 5 }).slice(0, 2)).toEqual(["Adaptación al fuego", "Maestría de fuego"]);
    expect(names("Bola de fuego", { maxGrade: 5 })).not.toContain("Penetración de fuego II");
    expect(names("Bola de fuego", { maxGrade: 5 }).slice(0, 3)).not.toContain("Destello de maná");
    expect(names("Guerrero esqueleto", { maxGrade: 5 }).slice(0, 2)).toEqual(["Frenesí voraz II", "Maestría de esbirros"]);
    // «Suelo irregular» mejora unas réplicas que Embate rodante no hace él solo…
    // (desde la 1.0 la de grado 5 de esa familia se llama «Suelo tectónico»).
    expect(names("Embate rodante", { maxGrade: 5 })[0]).toBe("Réplica II");
    expect(names("Embate rodante", { maxGrade: 5 }).slice(0, 3)).not.toContain("Suelo tectónico");
    // …salvo que ya lleve la asistencia que las da, o que la habilidad las haga (Terremoto).
    expect(names("Embate rodante", { maxGrade: 5, socketed: ["Réplica II"] }).slice(0, 3)).toContain("Suelo tectónico");
    expect(names("Terremoto", { maxGrade: 5 }).slice(0, 3)).toContain("Suelo tectónico");
  });

  it("entre «Maestrías» toca la del tipo que la habilidad nombra antes", () => {
    expect(names("Chispa", { maxGrade: 5 })).toContain("Maestría de rayo");
    expect(names("Chispa", { maxGrade: 5 })).not.toContain("Maestría de hielo");
  });

  it("en lo que no hace daño nada cambia: una señal sigue recibiendo primero lo de señales y un aura su Maestría", () => {
    expect(names("Señal voltaica", { maxGrade: 5 })[0]).toBe("Señal cargada");
    expect(names("Señal voltaica", { maxGrade: 5 }).slice(0, 3)).not.toContain("Maestría de rayo");
    expect(names("Pureza de fuego", { maxGrade: 5 })[0]).toBe("Maestría de fuego");
  });

  it("un golpe cuerpo a cuerpo no recibe arriba lo que premia pegar de lejos", () => {
    expect(names("Embate rodante", { maxGrade: 5 }).slice(0, 5)).not.toContain("Tiro largo II");
  });
});

// Caso real (14-12-2026): la Exploradora de veneno de Luis, sin build guardada,
// pedía una asistencia para «Flecha de gas» y la web le daba «Adaptación al
// fuego» y, de alternativas, «Potenciación infernal» (cuerpo a cuerpo) y
// ninguna de veneno. El daño de la habilidad es su veneno, no el golpe.
describe("supportCandidates — habilidades que viven de su veneno", () => {
  const POISON = ["Veneno intensificado", "Veneno mortífero", "Aflicción veloz", "Corrosión", "Duración prolongada"];
  const isPoisonPick = (name: string) => POISON.some((poison) => name.startsWith(poison));

  it("a Flecha de gas le van primero las de veneno y duración, no las de fuego", () => {
    const low = names("Flecha de gas");
    expect(isPoisonPick(low[0]!)).toBe(true);
    expect(low.slice(0, 4)).toEqual(expect.arrayContaining(["Aflicción veloz I", "Veneno intensificado", "Duración prolongada I"]));
    expect(low).toContain("Corrosión");
    expect(low.slice(0, 6)).not.toContain("Adaptación al fuego");
    expect(low.slice(0, 6)).not.toContain("Armamento elemental I");

    const high = names("Flecha de gas", { maxGrade: 5 });
    expect(high.slice(0, 4)).toContain("Veneno mortífero II");
    expect(high.slice(0, 6)).not.toContain("Adaptación al fuego");
    expect(high.slice(0, 6)).not.toContain("Maestría de fuego");
  });

  it("Flecha de estallido venenoso y Granada de gas, igual", () => {
    for (const skill of ["Flecha de estallido venenoso", "Granada de gas"]) {
      const offered = names(skill);
      expect(isPoisonPick(offered[0]!)).toBe(true);
      expect(offered.slice(0, 4).filter(isPoisonPick).length).toBeGreaterThanOrEqual(3);
      expect(isPoisonPick(names(skill, { maxGrade: 5 })[0]!)).toBe(true);
    }
  });

  it("un veneno más fuerte sube siempre el daño de la habilidad que vive de él", () => {
    const skill = findSkill(data, "Flecha de gas")!;
    const deadly = data.supports.find((support) => support.name === "Veneno mortífero II")!;
    const affliction = data.supports.find((support) => support.name === "Aflicción veloz I")!;
    expect(supportDamageGain(deadly, skill)).not.toBe("none");
    expect(supportDamageGain(affliction, skill)).toBe("always");
    const fire = data.supports.find((support) => support.name === "Adaptación al fuego")!;
    expect(supportDamageGain(fire, skill)).not.toBe("always");
  });

  it("«Potenciación infernal» (ataques cuerpo a cuerpo potenciados) no va a los arcos", () => {
    for (const skill of ["Flecha de gas", "Flecha de estallido venenoso", "Flecha fantasmal", "Bola de magma"]) {
      expect(names(skill, { maxGrade: 5 })).not.toContain("Potenciación infernal");
    }
    // Sí a lo que potencia ataques cuerpo a cuerpo.
    expect(names("Grito infernal", { maxGrade: 5 })).toContain("Potenciación infernal");
  });

  it("lo que no vive del veneno sigue igual", () => {
    expect(names("Contagio")[0]).toBe("Aflicción veloz I");
    expect(names("Flecha fantasmal")[0]).toBe("Adaptación al fuego");
    expect(names("Disparo incendiario")[0]).toBe("Adaptación al fuego");
    // Un 40% de probabilidad de sangrado no la convierte en una habilidad de sangrado.
    expect(names("Explosión de huesos")[0]).toBe("Destrucción controlada");
  });
});
