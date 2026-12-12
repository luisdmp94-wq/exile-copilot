import type { ActGuide } from "./guide";

/**
 * Guía de supervivencia del acto 5 (nuevo en la 1.0, 11-12-2026).
 *
 * Redactada el 12-12-2026 con los archivos del propio juego 1.0.0.2.7
 * (`.tmp/dia-1.0/zonas56.mts`, `premios56.mts`, `jefes56.mts`) y contrastada
 * con las páginas del acto en poe2db, que dicen lo mismo en zonas, niveles,
 * jefes y misiones. Lo que se dice tal cual, sin esconderlo:
 *  - Orden de la ruta: el de las conexiones entre zonas del juego y los pasos
 *    de la misión de la historia («El asedio de Oriath»).
 *  - Recompensas para siempre: el juego las da como pasivas de misión
 *    (`PassiveSkillQuestStaticRewards`): Vial misterioso = vida máxima +5 %,
 *    Cráneo con costra de gemas = +40 de espíritu. Libro de especialización =
 *    2 puntos de pasiva de set de arma (poe2db).
 *  - Penalización de resistencias: tabla `ResistancePenaltyPerAreaLevel` del
 *    juego. Zonas de nivel 54-59: −40 %. Nivel 60 (Terrazas nobles y La plaza
 *    del salvador): −50 %.
 *  - Jefes: todavía no hay guías de jugadores de estos jefes (Maxroll, 12-12:
 *    «upon in-game verification»). Lo que se cuenta sale de las habilidades de
 *    cada jefe en el juego: su tipo de daño y lo que hace (invocar, sangrado,
 *    teletransporte), sin números ni tácticas inventadas. Afinar jugando.
 *  - La gema de la Cripta infestada: «nivel 14» sale de poe2db.
 * Nombres en español: los del juego en español.
 */
export const ACT_FIVE_GUIDE: ActGuide = {
  slug: "acto-5",
  act: 5,
  actLabel: "acto 5",
  title: "Acto 5: Oriath sin dejarte la vida ni el espíritu",
  description:
    "Guía en español del acto 5 de Path of Exile 2 (1.0): el Vial misterioso, el Cráneo con costra de gemas, los dos libros de especialización y Lumerius.",
  summary: "Lo justo para cruzar Oriath sin perderte nada. Si no tienes tiempo, lee solo el recuadro de abajo.",
  status: "revisada",
  checkedPatch: "1.0",
  bossNames: ["Odyg", "Ursea", "alimañas", "Coloso", "Thrax", "Phanos", "Caelus", "Siro", "Armando", "Paulius", "Nero", "Magnus"],
  checkedOn: "12-12-2026",
  readMinutes: 4,
  check: {
    elemental: 30,
    nextAct: "el acto 6",
    focus: {
      element: "lightning",
      minimum: 30,
      note: "Lumerius pega con rayo y fuego, y en su zona el juego ya te quita un 50 %.",
    },
  },
  essentials: [
    {
      text: "Dos misiones opcionales dan algo para siempre: el Vial misterioso (+5 % de vida, en Las cisternas) y el Cráneo con costra de gemas (+40 de espíritu, en la Cripta infestada).",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      text: "Hay 4 puntos de pasiva de set de arma: un libro de Thrax (La gran arena) y otro de Armando (Casa de placer). Los dos son opcionales.",
      sourceIds: ["juego-1.0", "poe2db-acto5", "poe2db-libro"],
    },
    {
      text: "El juego te quita un 40 % de resistencias en este acto, y un 50 % en sus dos últimas zonas, donde está el jefe final.",
      sourceIds: ["juego-1.0"],
    },
    {
      text: "Lumerius, el jefe final, pega con fuego y rayo en dos fases. Sube esas dos antes de La plaza del salvador.",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
  ],
  // Orden: conexiones entre zonas y pasos de «El asedio de Oriath» en el juego 1.0.0.2.7.
  route: [
    {
      zone: "Puerto de Oriath",
      text: "Libera al hombre crucificado, Cedrus. Después mata a Odyg, el Sargento de la guardia, antes de que avise a los demás. Pega con fuego.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "El escondite",
      text: "El pueblo del acto: aquí están Cedrus, Elwynian y el Encapuchado. Habla con Elwynian: su misión del pozo da vida para siempre.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Las barriadas de Teópolis",
      text: "Busca la entrada a Las cisternas. Ursea, la Matrona de las barriadas, hace sangrar y llama a sus crías.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Las cisternas",
      text: "Mata al Señor de las alimañas para seguir. Antes, destruye los nidos de cucarachas del Molino de agua y vuelve con Elwynian: bébete su Vial misterioso.",
      detail: "Es la misión opcional «Restablecer el suministro». El Vial misterioso da +5 % de vida máxima para siempre.",
      priority: "clave",
      reward: "+5 % de vida",
      proof: { kind: "manual", question: "¿Arreglaste el Molino de agua y te bebiste el Vial misterioso de Elwynian?" },
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Plaza de los patrones",
      text: "El cruce del acto: de aquí salen La gran arena y el Panteón eterno. En la plaza está el Coloso profano.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "La gran arena",
      text: "Misión opcional de Cedrus («Querida Veronica»). Vence a Thrax, Cíclope de Trarthus, recoge a Veronica y habla con Elwynian: te da un libro de especialización.",
      detail: "Thrax pega con fuego. El libro da 2 puntos de pasiva de set de arma: úsalo con clic derecho.",
      optional: true,
      priority: "clave",
      reward: "2 puntos de pasiva",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto5", "poe2db-libro"],
    },
    {
      zone: "Panteón eterno",
      text: "Sigue a Cedrus y al Encapuchado. Phanos, Último discípulo de Auria, pega con fuego.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Las Tumbas Santificadas",
      text: "Paso hacia Los jardines de Cecilia. Caelus, el Caballero de la plaga, pega con fuego y rayo. Desde aquí se baja a la Cripta infestada.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Cripta infestada",
      gems: ["Habilidad nv. 14: recompensa de Elwynian al acabar la misión"],
      text: "Destruye el Corazón de la plaga y vence a la Repugnancia de plaga. Recoge el Cráneo con costra de gemas y consúmelo: +40 de espíritu.",
      detail: "Es la misión opcional «Los infectados». El Cráneo con costra de gemas da +40 de espíritu para siempre. Después, Elwynian te da una gema de habilidad sin tallar.",
      optional: true,
      priority: "clave",
      reward: "+40 de espíritu",
      proof: { kind: "spirit", amount: 40 },
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Los jardines de Cecilia",
      text: "Solo de paso: busca la entrada a Las haciendas derruidas.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Las haciendas derruidas",
      text: "Llega a la puerta con Cedrus y Elwynian. La misión «Acorralados» te deja elegir unas botas.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "La hacienda del Alto Templario",
      text: "Busca los cuatro bustos que dice Elwynian y ponlos en los pedestales. Luego vence a Siro, la Bestia torturada.",
      detail: "Siro hace sangrar, se enfurece cuando le pegas y roba vida al golpear a quien está sangrando.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Casa de placer",
      text: "Opcional. Se entra desde Las haciendas derruidas o desde La bóveda subterránea. Vence a Armando, el Artista, y usa el libro de especialización que suelta.",
      detail:
        "El libro da 2 puntos de pasiva de set de arma. La misión «Placer y dolor» da además 5 Monedas del renegado. Armando ataca con humo y fuego.",
      optional: true,
      priority: "clave",
      reward: "2 puntos de pasiva",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto5", "poe2db-libro"],
    },
    {
      zone: "La bóveda subterránea",
      text: "Busca la salida hacia la Cuna de los nueve. Rafe te habla de la Cripta, de la Casa de placer y de un tesoro en Las cisternas.",
      detail: "Lo de Rafe es la misión opcional «El devorador de ratas».",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Cuna de los nueve",
      text: "Observa la Ceremonia de elección y habla con Essie, la niña perdida. Después vence a Paulius, Protector de los nueve.",
      detail: "Paulius golpea con maza y escudo y levanta barreras. En la zona, la Doctrina del crepúsculo da experiencia al usarla.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "El salón de procesión",
      text: "Nero, Pontífice de Utopía: se teletransporta, lanza rayos y fuego del cielo e invoca un demonio.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Terrazas nobles",
      text: "Busca la Puerta marina. Vence a Magnus, el Martillo del Salvador (pega con hielo), y abre la puerta con la palanca. Desde aquí el juego te quita un 50 %.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "La plaza del salvador",
      text: "Lumerius, el Salvador, el jefe final. Tiene dos fases y pega con fuego y rayo.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
  ],
  blocks: [
    {
      id: "jefes",
      title: "Lumerius y otros jefes",
      intro: "Lumerius, el Salvador, al final, en La plaza del salvador (nivel 60). Tiene dos fases.",
      cards: [
        { title: "Lumerius · fase 1", text: "Golpes, proyectiles y artillería que cae en marcas del suelo: sal de ellas. La artillería es de fuego." },
        { title: "Fase 2", text: "Rayos láser que siempre electrocutan y un lanzallamas que quema. Muévete sin parar." },
        { title: "Antes de entrar", text: "Aquí el juego ya te quita un 50 %. Mira tu rayo y tu fuego en la hoja (tecla C)." },
      ],
      tips: [
        {
          text: "Entra con al menos un 30 % de resistencia al rayo y al fuego, ya con el −50 % de esa zona.",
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
          lead: "Siro, la Bestia torturada:",
          text: "hace sangrar, se enfurece cuando le pegas y roba vida al golpear a quien está sangrando.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Nero, Pontífice de Utopía:",
          text: "se teletransporta entre runas, lanza rayos y fuego desde el cielo e invoca un demonio que le da más poder.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Armando, el Artista (opcional):",
          text: "llena la sala de humo, crea copias de humo de sí mismo y sus explosiones de humo queman.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Magnus, el Martillo del Salvador:",
          text: "golpes al suelo y giros de hielo, y hace sonar sus campanas.",
          sourceIds: ["juego-1.0"],
        },
      ],
    },
    {
      id: "resistencias",
      title: "Resistencias",
      intro: "Qué pega con cada cosa, según el juego:",
      cards: [
        { title: "Fuego", text: "Odyg, Thrax, Phanos, Caelus, Armando, Nero y Lumerius." },
        { title: "Hielo", text: "Magnus." },
        { title: "Rayo", text: "Caelus, Nero y Lumerius." },
        { title: "Sangrado", text: "Ursea y Siro." },
      ],
      tips: [
        {
          lead: "El juego te quita un 40 % en el acto 5 y un 50 % en Terrazas nobles y La plaza del salvador.",
          text: "Apunta a un 30 % en las tres, la misma referencia que en los actos anteriores.",
          bossPrep: true,
          sourceIds: ["juego-1.0", "wiki-resistencias"],
        },
      ],
      more: [
        {
          text: "En el acto 6 el juego te quita un 50 %; en los mapas, un 60 %.",
          sourceIds: ["juego-1.0"],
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
      intro: "Todas están en misiones opcionales y son fáciles de pasar por alto.",
      tips: [
        {
          lead: "Vial misterioso:",
          text: "+5 % de vida máxima. Molino de agua de Las cisternas y vuelta con Elwynian.",
          sourceIds: ["juego-1.0", "poe2db-acto5"],
        },
        {
          lead: "Cráneo con costra de gemas:",
          text: "+40 de espíritu. Cripta infestada, bajando desde Las Tumbas Santificadas.",
          sourceIds: ["juego-1.0", "poe2db-acto5"],
        },
        {
          lead: "Dos libros de especialización:",
          text: "4 puntos de pasiva de set de arma. Thrax (La gran arena) y Armando (Casa de placer).",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
      more: [
        {
          text: "Otras recompensas que no son para siempre: unas botas a elegir («Acorralados»), una gema de habilidad sin tallar de nivel 14 (Cripta infestada) y 5 Monedas del renegado (Casa de placer).",
          sourceIds: ["poe2db-acto5"],
        },
      ],
    },
    {
      id: "trampas",
      title: "Trampas del acto",
      intro: "Lo que más pilla a los novatos.",
      tips: [
        {
          lead: "Recoger no basta.",
          text: "El Vial se bebe, el Cráneo se consume y los libros se usan (clic derecho). Si no, no cuentan.",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
      more: [
        {
          text: "La penalización sube a mitad de acto: en Terrazas nobles pasa del 40 % al 50 %, justo antes del jefe final.",
          sourceIds: ["juego-1.0"],
        },
        {
          text: "Si juegas la liga, Varric te manda a zonas que no son de la historia (Cantera de esclavos, Templo herético y otras).",
          sourceIds: ["juego-1.0", "poe2db-acto5"],
        },
        {
          text: "Después del acto 5 viene el acto 6, el último, y luego los mapas.",
          sourceIds: ["juego-1.0"],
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
      id: "poe2db-acto5",
      label: "PoE2DB en español — Acto 5 (zonas, jefes, misiones y recompensas)",
      url: "https://poe2db.tw/sp/Act_5",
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
