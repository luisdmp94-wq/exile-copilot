import type { ActGuide } from "./guide";

/**
 * Guía de supervivencia del acto 6, el último de la campaña (nuevo en la 1.0,
 * 11-12-2026).
 *
 * Redactada el 12-12-2026 igual que la del acto 5 (ver `actFive.ts`): archivos
 * del juego 1.0.0.2.7 contrastados con las páginas del acto en poe2db.
 *  - Orden: el Terreno corrupto lleva a los sueños de Asala, Doryani y Tavakai
 *    (una misión por sueño, sin orden fijo) y al de Oriana; los pasos de «El
 *    borde del olvido» llevan después al Dominio de la bestia y al Nexo.
 *  - Los dos libros de especialización (Oriana y la Bestia): objetos de misión
 *    del juego (`OrianaSkillBook`, `BeastKilledSkillBook`) con su premio
 *    (`…SkillBookUsed`). 2 puntos de pasiva de set de arma cada uno (poe2db).
 *  - Penalización: zonas de nivel 61-64, −50 % (`ResistancePenaltyPerAreaLevel`).
 *  - Jefes: como en el acto 5, sale de sus habilidades en el juego. Afinar jugando.
 */
export const ACT_SIX_GUIDE: ActGuide = {
  slug: "acto-6",
  act: 6,
  actLabel: "acto 6",
  title: "Acto 6: los sueños y la Bestia, hasta los mapas",
  description:
    "Guía en español del acto 6 de Path of Exile 2 (1.0): los cuatro sueños, los dos libros de especialización, la Bestia y cómo llegar a los mapas.",
  summary: "Lo justo para acabar la campaña. Si no tienes tiempo, lee solo el recuadro de abajo.",
  status: "revisada",
  checkedPatch: "1.0",
  // Asala, Doryani y Tavakai también son de los actos 2, 3 y 4: aquí van por lo que solo tienen en este acto.
  bossNames: ["Bestia", "Sekhema divina", "Prodigio", "Ngakuramakoi", "Oriana"],
  checkedOn: "12-12-2026",
  readMinutes: 3,
  check: {
    elemental: 30,
    nextAct: "los mapas",
  },
  essentials: [
    {
      text: "Desde el Terreno corrupto haz los sueños de Asala, Doryani y Tavakai en el orden que quieras. Después viene el de Oriana.",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      text: "Oriana y la Bestia sueltan un libro de especialización cada una: 4 puntos de pasiva de set de arma. Úsalos con clic derecho.",
      sourceIds: ["juego-1.0", "poe2db-libro"],
    },
    {
      text: "El juego te quita un 50 % de resistencias en todo el acto. En los mapas, un 60 %.",
      sourceIds: ["juego-1.0"],
    },
    {
      text: "La Bestia, el jefe final, pega con fuego, hielo y rayo en su segunda fase. Sube las tres antes del Nexo de pesadilla.",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
  ],
  // Orden: conexiones entre zonas y pasos de las misiones del acto en el juego 1.0.0.2.7.
  route: [
    {
      zone: "Lo único que queda",
      text: "El pueblo del acto. Habla con el Encapuchado: te manda al Terreno corrupto.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Terreno corrupto",
      text: "El centro del acto: de aquí salen los cuatro sueños. Haz los de Asala, Doryani y Tavakai en el orden que quieras.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "El sueño de Asala",
      text: "Asala, la Sekhema divina, pega con hielo: espada, lanza y arco. Véncela, abre el capullo y habla con ella.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "El sueño de Doryani",
      text: "Doryani, el Prodigio, dispara láseres de fuego y de rayo. Véncelo, abre el capullo y habla con él.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "El sueño de Tavakai",
      text: "Tavakai, el Ngakuramakoi: golpes al suelo con jade y un aliento que quema. Véncelo, abre el capullo y habla con él.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "El sueño de Oriana",
      text: "Vuelve al Terreno corrupto y busca cómo entrar. Oriana, la Fracturada, ataca con espadas y portales. Suelta un libro de especialización.",
      detail: "El libro da 2 puntos de pasiva de set de arma: úsalo con clic derecho.",
      priority: "clave",
      reward: "2 puntos de pasiva",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto6", "poe2db-libro"],
    },
    {
      zone: "Dominio de la bestia",
      text: "Busca a la Bestia y entra en el Nexo de pesadilla.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Nexo de pesadilla",
      text: "La Bestia, el jefe final de la campaña. Suelta otro libro de especialización. Después, habla con Doryani y ve al Refugio del zigurat: empiezan los mapas.",
      detail: "El libro da 2 puntos de pasiva de set de arma: úsalo con clic derecho.",
      priority: "clave",
      reward: "2 puntos de pasiva",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto6", "poe2db-libro"],
    },
  ],
  blocks: [
    {
      id: "jefes",
      title: "La Bestia y los sueños",
      intro: "La Bestia, al final, en el Nexo de pesadilla (nivel 64). Tiene dos fases.",
      cards: [
        { title: "La Bestia · fase 1", text: "Lanza bolas de sangre y llama esbirros. Uno de sus proyectiles te deja sangre corrupta, que hace daño con el tiempo." },
        { title: "Fase 2", text: "Rayos y estallidos de fuego, hielo y rayo. De las marcas de hueso del suelo salen pinchos: sal de ellas." },
        { title: "Antes de entrar", text: "En todo el acto el juego te quita un 50 %. Mira las tres en la hoja (tecla C)." },
      ],
      tips: [
        {
          text: "Entra con las tres resistencias elementales en un 30 % o más, ya con el −50 % del acto.",
          finalBoss: true,
          bossPrep: true,
          sourceIds: ["juego-1.0"],
        },
      ],
      more: [
        {
          lead: "De dónde sale esto:",
          text: "de las habilidades de cada jefe en los archivos del juego 1.0. Aún no hay guías de jugadores de estos jefes; las tácticas finas llegarán jugando.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Asala, la Sekhema divina:",
          text: "todo su daño es de hielo. Cambia de espada a lanza y a arco, levanta muros de hielo que explotan y hace llover flechas.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Doryani, el Prodigio:",
          text: "láseres de fuego y de rayo, uno que gira y otros desde pilares que activa. Sus cristales electrocutan al explotar.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Tavakai, el Ngakuramakoi:",
          text: "saltos y golpes al suelo con jade, una fase con pilares y el aliento de su bestia, que quema.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Oriana, la Fracturada:",
          text: "espadas que giran y vuelan en abanico, y portales por los que se lanza contra ti.",
          sourceIds: ["juego-1.0"],
        },
      ],
    },
    {
      id: "resistencias",
      title: "Resistencias",
      intro: "Qué pega con cada cosa, según el juego:",
      cards: [
        { title: "Fuego", text: "Doryani, Tavakai y la Bestia." },
        { title: "Hielo", text: "Asala y la Bestia." },
        { title: "Rayo", text: "Doryani y la Bestia." },
      ],
      tips: [
        {
          lead: "El juego te quita un 50 % en todo el acto 6.",
          text: "Apunta a un 30 % en las tres, la misma referencia que en los actos anteriores.",
          bossPrep: true,
          sourceIds: ["juego-1.0", "wiki-resistencias"],
        },
      ],
      more: [
        {
          text: "En los mapas te quita un 60 %: ahí conviene acercarse al tope.",
          sourceIds: ["juego-1.0", "wiki-resistencias"],
        },
        {
          text: "El tope sigue siendo un 75 %.",
          sourceIds: ["wiki-resistencias"],
        },
      ],
    },
    {
      id: "mejoras",
      title: "Recompensas para siempre",
      intro: "En este acto solo hay dos, y las dos son de la historia.",
      tips: [
        {
          lead: "Dos libros de especialización:",
          text: "4 puntos de pasiva de set de arma. Uno de Oriana y otro de la Bestia.",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
      more: [
        {
          text: "En el acto 5 hay otros dos libros, en misiones opcionales: Thrax (La gran arena) y Armando (Casa de placer).",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
    },
    {
      id: "trampas",
      title: "Trampas del acto",
      intro: "Lo que más pilla a los novatos.",
      tips: [
        {
          lead: "Los libros no se usan solos.",
          text: "Recógelos y haz clic derecho en ellos. Si no, los puntos no aparecen en el árbol.",
          sourceIds: ["poe2db-libro"],
        },
      ],
      more: [
        {
          text: "Después del acto 6 vienen los mapas: al vencer a la Bestia, el Refugio del zigurat es su pueblo. Desde ahí empieza el atlas.",
          sourceIds: ["juego-1.0", "poe2db-acto6"],
        },
      ],
    },
  ],
  sources: [
    {
      id: "juego-1.0",
      label: "Archivos del juego 1.0.0.2.7 de Grinding Gear Games (zonas, misiones, premios, penalización de resistencias y habilidades de los jefes), leídos con la herramienta abierta pathofexile-dat",
      url: "https://github.com/SnosMe/poe-dat-viewer",
    },
    {
      id: "poe2db-acto6",
      label: "PoE2DB en español — Acto 6 (zonas, jefes y misiones)",
      url: "https://poe2db.tw/sp/Act_6",
    },
    {
      id: "poe2db-libro",
      label: "PoE2DB — Book of Specialisation (2 puntos de pasiva de set de arma)",
      url: "https://poe2db.tw/us/Book_of_Specialisation",
    },
    {
      id: "wiki-resistencias",
      label: "PoE2 Wiki — Resistance",
      url: "https://www.poe2wiki.net/wiki/Resistance",
    },
  ],
};
