/**
 * Cómo se nota en Client.txt que un objetivo de la zona está hecho.
 *
 * Dos señales, las dos sacadas del Client.txt real de un jugador en español
 * (23-11-2026, 0.5.5) y comprobadas visita a visita:
 *
 * 1. Recompensas para siempre: hasta la 0.5 el juego escribía un mensaje al
 *    recibirlas («Exiliada ha recibido +10% a la resistencia al
 *    [Resistances|hielo].»; en inglés «You have received…»). Desde la 1.0
 *    (11-12-2026) solo lo escribe con los puntos de pasiva («Has recibido 2
 *    puntos de habilidad pasiva de set de armas», visto el 12-12 tras el cuervo
 *    repicador y el laúd de Una); de lo demás, nada: lo que aún se nota va en
 *    `REWARD_SIGNS`.
 * 2. Jefes: el registro no dice «jefe muerto», pero algunos jefes (o alguien
 *    a su lado) dicen una frase SOLO al caer. Aquí van únicamente las que
 *    salen una vez por victoria y nunca antes. Los jefes que no hablan (o
 *    que solo gritan durante el combate) no están: no se puede saber. Esos
 *    van en `SILENT_BOSSES`: no se piden ni frenan la guía (13-12-2026), y
 *    quien quiera puede marcarlos a mano.
 *    Las frases son las del juego en español; en otro idioma no se marcan.
 * 3. Jefes que no dicen nada pero cierran el paso: la zona siguiente solo se
 *    abre con ellos muertos (`opens`). Entrar en ella los marca.
 *    Desde el 23-12-2026 salen de los archivos del juego (1.0.0.5.3): la tabla
 *    de zonas dice qué tiene que haber pasado para que cada una se abra. Así se
 *    marcan también con el juego en inglés, que no trae las frases en español.
 * 4. Las islas del acto 4: el Encapuchado solo aparece allí con el jefe recién
 *    muerto (`SPEAR_LINES`).
 *
 * La clave es el texto `zone` del paso en la guía, como en `zones.ts`.
 */

import { AREA_NAMES } from "./areaNames";

export type RewardKind = "puntos" | "hielo" | "fuego" | "rayo" | "espiritu" | "vida" | "mana" | "otra" | "ascendencia";

/**
 * Las clases sin ascender, en español e inglés. La ascendencia no deja mensaje,
 * pero la línea de subida de nivel dice la clase: si pasa de una de estas a
 * otra que no lo es («Bruja» → «Liche»), el personaje ha ascendido. Una clase
 * que no esté aquí no marca nada: mejor a mano que mal. Duelista y Sombra son
 * las de la 1.0 (11-12-2026); si el juego las escribe de otra forma en la
 * línea de nivel, tampoco marcan nada.
 */
export const BASE_CLASSES: ReadonlySet<string> = new Set([
  ...["Guerrero", "Mercenario", "Bruja", "Hechicera", "Exploradora", "Monje", "Cazadora", "Druida", "Duelista", "Sombra"],
  ...["Warrior", "Mercenary", "Witch", "Sorceress", "Ranger", "Monk", "Huntress", "Druid", "Duelist", "Shadow"],
]);

export interface RewardRule {
  /** Tipos de mensaje que dan por cogida la recompensa del paso. */
  kinds?: RewardKind[];
  /** Zonas fuera del paso donde se suele recibir (el libro que te dan en el pueblo). */
  where?: string[];
  /** La recompensa se elige entre varias: vale cualquier mensaje recibido en estas zonas. */
  anyIn?: string[];
  /** La recompensa llega en varias entregas, un mensaje por cada una: hasta la última no está cogida. */
  times?: number;
}

export const REWARD_RULES: Record<number, Record<string, RewardRule>> = {
  1: {
    Sierraclara: { kinds: ["hielo"] },
    "Terrenos de caza": { kinds: ["puntos"] },
    Villafrey: { kinds: ["espiritu"] },
    "Tierras de cultivo de Ogham": { kinds: ["puntos"], where: ["G1_town"] },
    "Mansión de Ogham": { kinds: ["vida"] },
  },
  2: {
    // Sin mensaje: se nota en que la clase del personaje cambia.
    "Prueba de las sekhemas": { kinds: ["ascendencia"] },
    Keth: { kinds: ["puntos"] },
    // El medallón deja elegir: un espacio para viales u otra mejora.
    "Valle de los titanes": { anyIn: ["G2_6"] },
    Deshar: { kinds: ["puntos"], where: ["G2_town"] },
    "Las torres de Deshar": { kinds: ["rayo"] },
  },
  3: {
    "Ruinas de la jungla": { kinds: ["puntos"] },
    // Servi, en el pueblo, deja elegir la mejora.
    "Las criptas venenosas": { anyIn: ["G3_town", "G3_3", "G3_4"] },
    "Taller de máquinas de Jiquani": { kinds: ["fuego"] },
    "El pantano de los azak": { kinds: ["espiritu"] },
    "Aggorat (pasado)": { kinds: ["puntos"] },
  },
  4: {
    "El final del viaje": { kinds: ["puntos"], where: ["G4_town"] },
    // La lección de Kaom o la de Rakiata, con Kaimana.
    "Isla Whakapanu": { anyIn: ["G4_town", "G4_3_1", "G4_11_1a"] },
    "El ojo de Hinekora": { kinds: ["mana"] },
    // Tres pruebas, un tatuaje a elegir en cada una (lo normal: las tres
    // resistencias). El juego avisa de cada tatuaje por separado.
    "Salones de los muertos": { kinds: ["hielo", "fuego", "rayo"], anyIn: ["G4_4_2"], times: 3 },
    "La prueba de los ancestros": { kinds: ["puntos"] },
  },
};

/**
 * Recompensas que se notan sin el mensaje «ha recibido», que la 1.0 ya no
 * escribe (salvo con los puntos de pasiva): frases que el juego dice al terminar la prueba que la da, segundos
 * antes de darla. Cada frase es una entrega (`part`): oírla dos veces no
 * cuenta dos.
 *
 * Buscado el 12-12-2026 en el Client.txt de Luis (0.5, del 11-2025 al 11-2026):
 * por cada recompensa, qué frases salían en los minutos de antes y de después,
 * y cuántas veces salía cada una sin que ese personaje la recibiera.
 *
 * - Salones de los muertos: Hinekora cierra cada una de las tres pruebas con su
 *   frase y el tatuaje llega de 4 a 10 s después. 21 de 21 entregas, ninguna
 *   frase sin tatuaje. Cada prueba tiene otra frase al empezar («Un volcán
 *   encolerizado…», «El latido del mundo…», «La muerte no es el final…»): esas
 *   no valen, se dicen también en los intentos perdidos.
 * - La prueba de los ancestros: Navali recibe al jugador en la sala de
 *   Hinekora tras vencer a Yama, y los puntos llegan de 7 a 82 s después. 7 de 7.
 *
 * Las demás no dejan nada propio: el jefe que la suelta solo grita peleando
 * (Beira, Kabala, Quijada negra, Ignagduk: esas frases salen también en los
 * intentos perdidos), no habla (Tor Gul…), o la entrega un PNJ y sus diálogos
 * no van al registro (Servi, Kaimana). Las de puntos de pasiva (el cuervo
 * repicador, Una, los libros del pueblo) no hacen falta aquí: su mensaje sigue. El rey de las nieblas dice «Nos volveremos a encontrar...» en 17
 * visitas: en 3 el espíritu no llegó nunca. Contar pasivas asignadas tampoco
 * sirve: en el registro salen más de las que dan los niveles y las recompensas.
 * Esas se marcan a mano (Fin o clic).
 *
 * Las frases son las del juego en español; en otro idioma no se marcan.
 */
export const REWARD_SIGNS: Record<number, Record<string, Array<[who: string, text: string, part: string]>>> = {
  4: {
    "Salones de los muertos": [
      ["Hinekora", "El guerrero emerge de la caldera, completamente renacido.", "fuego"],
      ["Hinekora", "El mar guarda muchos secretos para quienes quieren encontrarlos.", "mar"],
      ["Hinekora", "El ciclo de la vida continúa. El viajero solitario sigue avanzando.", "ciclo"],
    ],
    "La prueba de los ancestros": [["Navali", "Puedes avanzar. Contempla a la Madre.", "madre"]],
  },
};

/**
 * Objetos que se recogen en un paso y hacen falta más adelante. El registro no
 * dice cuándo se cogen: se marcan a mano, con su casilla.
 *
 * Los cuatro Trozos de mapa rasgado del acto 4 abren Punta del botín: si falta
 * uno, la isla no aparece. La clave es el texto `zone` del paso en la guía.
 */
export interface Pickup {
  /** Lo que se coge, en pocas palabras. */
  text: string;
  /** Los pasos con el mismo grupo se cuentan juntos («llevas 2 de 4»). */
  group: string;
}

export const PICKUPS: Record<number, Record<string, Pickup>> = {
  4: {
    "Bahía de las anclas y El final del viaje": { text: "Trozo de mapa (1 de 4)", group: "mapa" },
    "Isla del clan y Madrigueras volcánicas": { text: "Trozo de mapa (2 de 4)", group: "mapa" },
    "Isla Whakapanu y Cavernas melodiosas": { text: "Trozo de mapa (3 de 4)", group: "mapa" },
    "Isla de los alcaudones": { text: "Trozo de mapa (4 de 4)", group: "mapa" },
  },
};

/** Pasos que piden tener ya todos los objetos de un grupo (la isla que abren los cuatro trozos). */
export const NEEDS_PICKUPS: Record<number, Record<string, string>> = {
  4: { "Punta del botín": "mapa" },
};

/**
 * Cosas fijas de una zona que el texto de la guía no cuenta. Solo las enseña
 * la ventanita: la guía de la web no se toca. Una frase por línea, corta.
 *
 * Ngakanu atacada (G4_11_1b) trae siempre una fosa de Profundidades abisales:
 * lo vio Luis jugando (25-11-2026) y poe2db lo lleva como propiedad fija de la
 * zona («contains abyss depths with no boss», https://poe2db.tw/sp/Ngakanu).
 * La versión en paz (G4_11_1a) no la tiene.
 *
 * Rituales de los interludios (1-12-2026). Luis moría en ellos: «sale más de
 * un boss». En su registro, la frase de muerte de Elzarah vuelve a salir en
 * su propia zona después de matarlo y también en Las puertas de Galai (seis
 * veces, en dos personajes), y Lythara habla en Lago glacial y en Cavernas
 * aulladoras: los altares sacan otra vez al jefe anterior del interludio.
 * poe2db lleva «Ritual» en esas cuatro zonas y la misión de completarlos
 * como opcional («Arenas de ruina», «Muerte en las cordilleras»); qué da esa
 * misión no lo dice, y aquí tampoco se dice.
 */
export const ZONE_NOTES: Record<number, Record<string, string[]>> = {
  4: {
    "Ngakanu y El corazón de la tribu": [
      "Opcional: en Ngakanu hay siempre una fosa de Profundidades abisales. No tiene jefe y el botín cambia.",
    ],
  },
};

/** Clasifica el texto de un «… ha recibido X» / «You have received X». */
export function rewardKindOf(message: string): RewardKind | null {
  // Fuera de la campaña (atlas, árbol del génesis) no hay pasos que marcar.
  if (/atlas|génesis|genesis/i.test(message)) return null;
  if (/pasiva de set de armas|Weapon Set Passive/.test(message)) return "puntos";
  // El juego escribe además la misma entrega como «puntos de habilidades pasivas»: no se cuenta dos veces.
  if (/puntos de habilidades pasivas|^\d+ Passive Skill Points/.test(message)) return null;
  if (/\[Resistances\|(?:hielo|Cold Resistance)\]/.test(message)) return "hielo";
  if (/\[Resistances\|(?:fuego|Fire Resistance)\]/.test(message)) return "fuego";
  if (/\[Resistances\|(?:rayo|Lightning Resistance)\]/.test(message)) return "rayo";
  if (/\[Spirit\|/.test(message)) return "espiritu";
  // «+20 a la vida máxima» (acto 1) y «Vida máxima aumentada un 5%» (interludio 2).
  if (/a la vida máxima|Vida máxima aumentada|to maximum Life|increased maximum Life/.test(message)) return "vida";
  if (/Maná máximo aumentado|increased maximum Mana/.test(message)) return "mana";
  return "otra";
}

export interface BossSign {
  /** Cómo se llama el jefe en la ventanita. */
  boss: string;
  /**
   * Cuando lo que se acaba no es un jefe (el tesoro de una isla de Expedición),
   * cómo se llama su línea: «Objetivo». Sin esto, «Jefe».
   */
  label?: string;
  /** Quién lo dice y qué dice, tal cual sale en el registro (sin marcas). */
  lines: Array<[who: string, text: string]>;
  /**
   * Zonas que el juego solo abre con este jefe ya muerto: entrar en una lo marca,
   * aunque al caer no diga nada. Solo cuenta si el personaje pisó antes la zona del jefe.
   */
  opens?: string[];
}

export const BOSS_SIGNS: Record<number, Record<string, BossSign>> = {
  1: {
    "La orilla del río": {
      boss: "el molinero hinchado",
      lines: [["Mortimer", "¡Bien hecho! Por favor, pasa."]],
      // El campamento pide «MillerDefeated».
      opens: ["G1_town"],
    },
    // Los cinco jefes con `opens` no dicen nada al caer, pero la zona siguiente de la
    // historia solo se abre con ellos muertos. Medido en el Client.txt de Luis
    // (13-12-2026, dos años de partidas y la 1.0): entradas en esa zona tras pisar la del
    // jefe, y en cuántas el jefe seguía vivo (volvía a hablar después a ese personaje).
    // Valle rojo → El enredo sombrío: 51 entradas de 30 personajes, 0 con el rey vivo
    // (1.0: 2 de 2).
    "El valle rojo": { boss: "el rey del óxido", lines: [], opens: ["G1_6"] },
    "Cementerio de los eternos": {
      boss: "Lachlann del lamento eterno",
      lines: [["Lachlann del lamento eterno", "Juntos… al fin…"]],
      // Terrenos de caza pide «BitterGuyDestroyed», que es Lachlann.
      opens: ["G1_11"],
    },
    Villafrey: {
      boss: "el rey de las nieblas",
      lines: [["El rey de las nieblas", "Nos volveremos a encontrar..."]],
    },
    // Pueblo de Ogham → Las murallas de la mansión: 45 entradas de 24 personajes. En 4 el
    // verdugo volvió a hablar, siempre porque el personaje volvió en grupo a ayudar a otro
    // que aún no lo había matado (KidLaw el 31-8-2025, luffyaldur el 2-6-2026). 1.0: 2 de 2.
    "Pueblo de Ogham": { boss: "el verdugo", lines: [], opens: ["G1_14"] },
    "Mansión de Ogham": {
      boss: "el conde Geonor",
      lines: [
        ["Geonor, el Lobo pútrido", "Sí… encuéntrala. Mátala… Pero primero, por favor ponle fin a la locura."],
        ["El encapuchado", "Debemos apresurarnos. Regresemos a Sierraclara para prepararnos."],
      ],
      opens: ["G2_1"],
    },
  },
  2: {
    // La caravana solo te deja entrar tras Matajefes. Registro de Luis (23-12-2026, dos
    // años y la 1.0): 19 personajes pasaron de su zona a la caravana.
    "Alrededores del Vastiri": { boss: "Matajefes", lines: [], opens: ["G2_town"] },
    "Cantera y mina Mawdun": {
      boss: "Rudja, Ingeniera del terror",
      // Risu solo pide que rompas el candado, y da las gracias, con Rudja ya muerta.
      lines: [
        ["Risu, Desertora faridun", "¡Rápido, rompe el candado!"],
        ["Risu, Desertora faridun", "¡Que el viento te bendiga!"],
      ],
      // El pasaje pide lo que Risu cuenta en la caravana, ya con Rudja muerta.
      opens: ["G2_2"],
    },
    // El pasaje de la traidora → Las puertas de Halani (G2_3; G2_3a es la misma puerta
    // antes de Balbala, se pisa sin matarla): 51 entradas de 22 personajes, 1 con Balbala
    // viva, en grupo.
    "El pasaje de la traidora": { boss: "Balbala, la Traidora", lines: [], opens: ["G2_3"] },
    "Las puertas de Halani": {
      boss: "Jamanra, el Rey ascendido",
      lines: [["Jamanra, el Rey ascendido", "Acabaremos con esto, pero no hoy."]],
      // Las tres zonas de las reliquias piden el encargo del cuerno, que llega tras Jamanra.
      opens: ["G2_4_1", "G2_5_1", "G2_6"],
    },
    // Deshar pide el Cuerno de Vastiri, y el cuerno, las tres reliquias: los colmillos
    // (Ekbab), el rubí (Zalmarath) y la esencia (Azarian).
    "Páramo de los mastodontes y La llanura de huesos": { boss: "Ekbab, Montura ancestral", lines: [], opens: ["G2_8"] },
    "La gruta del titán": { boss: "Zalmarath, el Coloso", lines: [], opens: ["G2_8"] },
    // El Acorazado pide «GiantSkeletonSnakeBossDefeated», que es Tor Gul.
    "Las torres de Deshar": { boss: "Tor Gul, el Profanador", lines: [], opens: ["G2_12"] },
    "La ciudad perdida y Santuarios enterrados": {
      boss: "Azarian, el Hijo abandonado",
      lines: [["Azarian, el Hijo abandonado", "Ella no… me quería…"]],
      opens: ["G2_8"],
    },
    "El Acorazado": {
      boss: "Jamanra, la Abominación",
      lines: [
        ["Jamanra, la Abominación", "No has logrado nada… Oriana prevalecerá… y los faridun gobernarán el Vastiri."],
        ["Sekhema Asala", "Se ha terminado."],
      ],
      opens: ["G3_1"],
    },
  },
  3: {
    "Templo de Kopec": {
      boss: "Ketzuli, Sumo sacerdote del sol",
      // Alva entra en la sala y habla solo con Ketzuli ya vencido.
      lines: [["Alva", "La ingenuidad vaal nunca deja de sorprenderme…"]],
      opens: ["G3_14"],
    },
    // Los canales se abren con el núcleo de alma grande, que suelta Zicoatl.
    "Santuario de Jiquani": { boss: "Zicoatl, Guardián del núcleo", lines: [], opens: ["G3_2_2"] },
    "Las cámaras negras (pasado)": {
      boss: "Doryani, Taumaturgo real",
      lines: [
        ["Doryani", "¿Cómo pudo haber pasado esto? Todo lo que he hecho. Todo lo que he sacrificado…"],
        ["Doryani", "Mmm… El legado de los vaal debe ser protegido... Conozco un modo de contener a la Bestia."],
      ],
      opens: ["G4_town"],
    },
    // Ápice de la inmundicia → Templo de Kopec: 15 entradas de 8 personajes, 0 con la reina viva.
    "Ápice de la inmundicia": { boss: "la reina de la inmundicia", lines: [], opens: ["G3_12"] },
    // Utzaal → Aggorat: 15 entradas de 9 personajes, 0 con Napuatzi vivo.
    "Utzaal (pasado)": { boss: "Napuatzi la Víbora", lines: [], opens: ["G3_16"] },
  },
  4: {
    "Bahía de las anclas y El final del viaje": {
      boss: "el capitán Hartlin",
      lines: [["Capitán Hartlin", "No... creas sus mentiras..."]],
    },
    "Isla Whakapanu y Cavernas melodiosas": {
      boss: "Diamora, Canción de muerte",
      lines: [["Diamora, la Canción de la muerte", "Podríamos haber sido... mucho más."]],
    },
    "Salones de los muertos": {
      boss: "Yama, el Blanco",
      lines: [
        ["Yama el Blanco", "¡Ahhh! Bien, bien. Yama puede verte. Eres digno."],
        ["Yama el Blanco", "¡Ahhh! Bien, bien. Yama puede verte. Eres digna."],
      ],
    },
    // No hay jefe: Dannig detona, salen criaturas y Farrow se lleva lo que
    // aparece. Esta frase es la última de la isla. En el registro de Luis
    // (25-11-2026): 15 entradas a la isla, la frase sale 2 veces, una por isla
    // terminada, y nunca en otra zona.
    "Punta del botín": {
      boss: "el tesoro enterrado (Farrow)",
      label: "Objetivo",
      lines: [["Farrow", "No tengo dudas de que podremos usar esto. Lo llevaré a Marca del rey."]],
    },
    // Torvian cierra la entrada de La excavación: en el registro de Luis (23-12-2026), 8 de 8
    // veces la pelea acaba y lo siguiente es entrar en ella, y nunca se vuelve a él después.
    Arastas: { boss: "Torvian, la Mano del Salvador", lines: [], opens: ["G4_10"] },
    "La excavación": {
      boss: "Benedictus, Primer heraldo de Utopía",
      // Tras vencerlo, Makoru y Tavakai ajustan cuentas con Kanu.
      lines: [
        ["Makoru", "La traición no tiene perdón."],
        ["Tavakai", "Que los ancestros lo juzguen."],
      ],
      opens: ["G4_11_1b"],
    },
    "Ngakanu y El corazón de la tribu": {
      boss: "Tavakai, el Jefe de guerra",
      lines: [
        ["El encapuchado", "Se ha terminado, Tavakai."],
        ["Tavakai", "Haz lo que debas hacer..."],
      ],
      opens: ["G5_1"],
    },
  },
};

/**
 * Jefes de los que el registro no deja saber si han muerto: no dicen nada al
 * caer y la zona siguiente se abre igual (o no se ha podido medir). Desde el
 * 13-12-2026 no se piden ni frenan la guía, como las recompensas de las que la
 * 1.0 no avisa: dicen «el juego no avisa de su muerte», y quien quiera puede
 * marcarlos (clic o tecla Fin). Sin marcar, su zona no dice «Zona hecha».
 *
 * Buscado en el Client.txt de Luis (13-12-2026, dos años y la 1.0): ninguno dice
 * una frase solo al morir (sus gritos salen también peleando); la voz del
 * personaje («CharacterAudioEvents», solo 1.0) sale al azar y nunca con estos.
 * Con zona siguiente que NO depende de ellos (se entra sin pisar la suya): el
 * devorador, Mektul. Mudo, sin forma de contar si seguía vivo: Xyclucian (el
 * taller de Jiquani no lo pide en la tabla de zonas).
 *
 * El 23-12-2026 salieron de aquí los que la tabla de zonas del juego deja
 * saber (Matajefes, Ekbab, Zalmarath, Tor Gul, Zicoatl, Torvian y casi todos los
 * de los actos 5 y 6). Krutog, el prisionero y el azote siguen aquí, pero los
 * tres primeros jefes de las islas se marcan solos: mira `SPEAR_LINES`.
 *
 * Solo van los jefes de la zona que el paso nombra. No están los opcionales
 * (el Horror de espinas, la bestia ciega…) ni los que sueltan la recompensa
 * para siempre del paso (Beira, el cuervo repicador, Kabala, Quijada negra…).
 *
 * El nombre es el del texto del paso; la clave, su `zone`, como arriba.
 */
export const SILENT_BOSSES: Record<number, Record<string, string>> = {
  1: {
    Lodazal: "el devorador",
  },
  3: {
    "Yermo infestado y Humedales de las quimerinas": "Xyclucian, la Quimera",
    "La cámara fundida": "Mektul, el Maestro de la forja",
  },
  4: {
    "Isla del clan y Madrigueras volcánicas": "Krutog, Señor del clan",
    "Prisión abandonada y Confinamiento solitario": "el prisionero",
    "Isla de los alcaudones": "el azote de los cielos",
  },
};

/**
 * Las tablas de lo que va después del acto 4. En la 1.0 (11-12-2026) son los
 * actos 5 y 6. En la 0.5 eran los tres interludios, que por dentro también eran
 * los actos 5, 6 y 7: sus tablas se guardan aparte y solo las ponen las pruebas
 * de la 0.5 (`setInterludes(true)` en progress.ts).
 */
interface LateTables {
  rewards: Record<number, Record<string, RewardRule>>;
  notes: Record<number, Record<string, string[]>>;
  signs: Record<number, Record<string, BossSign>>;
  silent: Record<number, Record<string, string>>;
}

/**
 * Actos 5 y 6 de la 1.0. Los mensajes de recompensa son los mismos que en los
 * actos 1 a 4 («Vida máxima aumentada un 5%», «pasiva de set de armas»,
 * espíritu). Solo van los jefes de pasos sin recompensa, y la Bestia, que es el
 * final de la campaña. Casi todos se saben por la zona que abren (tabla de
 * zonas del juego 1.0.0.5.3, 23-12-2026). A mano quedan cuatro del acto 5: a
 * Ursea, el Coloso y Caelus no los pide ninguna zona, y Phanos se puede saltar
 * (Luis habló con Inocencia el 22-12 sin haber peleado con él).
 */
const ONE_ZERO_TABLES: LateTables = {
  rewards: {
    5: {
      // El Vial misterioso te lo da Elwynian, en el pueblo.
      "Las cisternas": { kinds: ["vida"], where: ["G5_town"] },
      "La gran arena": { kinds: ["puntos"], where: ["G5_town"] },
      "Cripta infestada": { kinds: ["espiritu"] },
      "Casa de placer": { kinds: ["puntos"] },
    },
    6: {
      "El sueño de Oriana": { kinds: ["puntos"] },
      // Tras la Bestia se va al Refugio del zigurat: el libro se lee muchas veces allí.
      "Nexo de pesadilla": { kinds: ["puntos"], where: ["G_Endgame_Town"] },
    },
  },
  notes: {},
  signs: {
    5: {
      "Puerto de Oriath": {
        boss: "Odyg, el Sargento de la guardia",
        // Registro de Luis, 21-12-2026: Cedrus lo dice con Odyg ya en el suelo. Vista una vez.
        lines: [["Cedrus", "Las cosas podrían haber sido distintas, Odyg... pero tú elegiste esto."]],
        opens: ["G5_town"],
      },
      "La hacienda del Alto Templario": { boss: "Siro, la Bestia torturada", lines: [], opens: ["G5_12"] },
      "Cuna de los nueve": { boss: "Paulius, Protector de los nueve", lines: [], opens: ["G5_14"] },
      "El salón de procesión": { boss: "Nero, Pontífice de Utopía", lines: [], opens: ["G5_15"] },
      "Terrazas nobles": { boss: "Magnus, el Martillo del Salvador", lines: [], opens: ["G5_16"] },
      "La plaza del salvador": { boss: "Lumerius, el Salvador", lines: [], opens: ["G6_town"] },
    },
    6: {
      // El sueño de Oriana pide haber rescatado a los tres, cada uno tras su jefe.
      "El sueño de Asala": { boss: "Asala, la Sekhema divina", lines: [], opens: ["G6_5"] },
      "El sueño de Doryani": { boss: "Doryani, el Prodigio", lines: [], opens: ["G6_5"] },
      "El sueño de Tavakai": { boss: "Tavakai, el Ngakuramakoi", lines: [], opens: ["G6_5"] },
      "Nexo de pesadilla": { boss: "la Bestia", lines: [], opens: ["G_Endgame_Town"] },
    },
  },
  silent: {
    5: {
      "Las barriadas de Teópolis": "Ursea, la Matrona de las barriadas",
      "Plaza de los patrones": "el Coloso profano",
      "Panteón eterno": "Phanos, Último discípulo de Auria",
      "Las Tumbas Santificadas": "Caelus, el Caballero de la plaga",
    },
  },
};

/** Los tres interludios de la 0.5, por dentro actos 5, 6 y 7. */
const INTERLUDE_TABLES: LateTables = {
  rewards: {
  // Los interludios (por dentro, actos 5, 6 y 7). Dónde cae cada mensaje está
  // comprobado en el Client.txt de Luis (25-11-2026), con varios personajes.
  5: {
    // El Registro del carcelero se usa en el propio fuerte (P1_5).
    "Fuerte de los lobos": { kinds: ["puntos"] },
  },
  6: {
    // «Vida máxima aumentada un 5%.», en el cruce (P2_1).
    "El cruce de Khari": { kinds: ["vida"] },
    // Los puntos los da Risu en el pueblo.
    "El cruce de Khari (Akthi y Anundr)": { kinds: ["puntos"], where: ["P2_Town"] },
    // El texto cambia según el pilar elegido: vale cualquier mensaje recibido en Qimah.
    Qimah: { anyIn: ["P2_6"] },
  },
  7: {
    "Aldea de Kriar": { kinds: ["espiritu"] },
    // Los puntos los da Hilda en el pueblo.
    "Cavernas aulladoras": { kinds: ["puntos"], where: ["P3_Town"] },
    // Los da El Encapuchado en Marca del rey, que es del acto 4: `onReward` mira
    // los pasos de otros actos que se entregan en la zona donde estás.
    "La cámara Cuachic": { kinds: ["puntos"], where: ["G4_town"] },
  },
  },
  notes: {
  6: {
    "Santuario de Sel Khari": ["Rituales, opcionales: tras matar a Elzarah, sus altares lo sacan otra vez."],
    "Las puertas de Galai": ["Rituales, opcionales: en sus altares puede salir Elzarah además de lo de la zona."],
  },
  7: {
    "Lago glacial": ["Rituales, opcionales: en sus altares puede salir otra vez Lythara."],
    "Cavernas aulladoras": ["Rituales, opcionales: en sus altares puede salir otra vez Lythara."],
  },
  },
  signs: {
  // Interludio 1. En el registro de Luis (26-11-2026): 15 entradas a Las piedras
  // de Serle con cinco personajes. «La niebla permanece...» sale 8 veces, una por
  // victoria, y nunca en los intentos perdidos (ahí dice «La niebla te
  // envuelve...»). Siete segundos después habla Una, solo en esta zona. Un jefe
  // de mapas (Thariel) repite la frase de Siora: por eso se casa quién la dice.
  5: {
    "Las piedras de Serle": {
      boss: "Siora, la Cuchilla de las nieblas",
      lines: [
        ["Siora, la Cuchilla de las nieblas", "La niebla permanece..."],
        ["Una", "¡Los espíritus feéricos! ¿Qué están haciendo?"],
      ],
    },
  },
  // Interludio 2, mirado en el registro de Luis el 1-12-2026 (cinco personajes).
  6: {
    // Siete victorias: Elzarah dice su frase y, siete segundos después, Jado
    // la suya, que no sale en ningún otro sitio. La de Elzarah se repite sin
    // Jado cuando un ritual lo revive, en esta zona y en Las puertas de Galai:
    // por eso solo cuenta en su zona (`onBoss`), y ahí ya estaba muerto.
    "Santuario de Sel Khari": {
      boss: "Elzarah, el Señor de las cobras",
      lines: [
        ["Elzarah, el Señor de las cobras", "El Clan de la serpiente se alzará otra vez..."],
        ["Jado", "¡Largo, serpiente inmunda!"],
      ],
    },
    // Cuatro victorias, cada una con su última frase: tres veces «Mi imperio...»
    // y una «Un príncipe...». Cuando gana él dice otras («Así comienza mi
    // legado.», «La primera víctima de mi imperio nuevo.»), y «No anticipamos
    // esto...» es de mitad de la pelea: ninguna de esas cuenta.
    "Reservorio de Qimah": {
      boss: "Azmadi, el Príncipe faridun",
      lines: [
        ["Azmadi, el Príncipe faridun", "Mi imperio... desmoronado..."],
        ["Azmadi, el Príncipe faridun", "Un príncipe a quien se le niega su trono..."],
      ],
    },
  },
  // Interludio 3: cuatro victorias en el registro y las cuatro acaban con Zolin
  // rindiéndose; la frase no sale en ninguna otra visita.
  7: {
    "La cámara Cuachic": {
      boss: "Zelina y Zolin",
      lines: [["Zolin, Sacerdote de sangre", "¡Suficiente, nos rendimos!"]],
    },
  },
  },
  silent: {
  // Interludios: cinco zonas con jefe de la historia que van a mano. Siora,
  // Elzarah, Azmadi y Zelina y Zolin se marcan solos: están en `BOSS_SIGNS`.
  // Oswin (Fuerte de los lobos) y Lythara (Aldea de Kriar) no están: sueltan
  // la recompensa del paso. De estos cinco se buscó frase en el registro de
  // Luis y no la hay: Isolde y Heldra (26-11-2026, 19 entradas) y Wulfric y
  // Elswyth (1-12-2026, 19 entradas) solo gritan peleando, y cada victoria
  // acaba con un grito distinto; Crúor de la tormenta, igual (11 entradas);
  // Vornas y Rakkar son bestias y no dicen nada.
  5: {
    "Tierras de cultivo calcinadas": "Isolde y Heldra",
    "Finca de Holten": "Wulfric y Elswyth",
  },
  6: {
    "Las puertas de Galai": "Vornas, la Llama caída",
  },
  7: {
    "Lago glacial": "Rakkar, la Garra helada",
    "Desfiladero erosionado": "Crúor de la tormenta",
  },
  },
};

/** Cambia lo que hay del acto 5 en adelante: los actos de la 1.0 o los interludios de la 0.5. */
export function useInterludeTables(on: boolean): void {
  const late = on ? INTERLUDE_TABLES : ONE_ZERO_TABLES;
  const swap = <T>(table: Record<number, T>, from: Record<number, T>) => {
    for (const key of Object.keys(table)) if (Number(key) > 4) delete table[Number(key)];
    Object.assign(table, from);
  };
  swap(REWARD_RULES, late.rewards);
  swap(ZONE_NOTES, late.notes);
  swap(BOSS_SIGNS, late.signs);
  swap(SILENT_BOSSES, late.silent);
  indexSigns();
}

/** El pueblo del final no está entre las zonas de la guía, y dos veces se nombra solo. */
const placeName = (code: string) => (code === "G_Endgame_Town" ? "El refugio del zigurat" : (AREA_NAMES[code] ?? code));

/**
 * El jefe de un paso, si tiene casilla. `auto`: el registro lo marca solo al
 * oír su frase o, si no tiene frase, al entrar en la zona que su muerte abre
 * (`opens`, su nombre); si no, el juego no avisa y solo cuenta si se marca a mano.
 */
export function bossOf(
  act: number,
  zone: string,
): { name: string; auto: boolean; label: string; opens?: string } | null {
  const sign = BOSS_SIGNS[act]?.[zone];
  if (sign) {
    // Si además tiene frase, lo normal es que se marque con ella: la zona es la red por si no se oyó.
    const opens = sign.lines.length === 0 ? sign.opens?.[0] : undefined;
    return { name: sign.boss, auto: true, label: sign.label ?? "Jefe", ...(opens ? { opens: placeName(opens) } : {}) };
  }
  const silent = SILENT_BOSSES[act]?.[zone];
  return silent ? { name: silent, auto: false, label: "Jefe" } : null;
}

/**
 * Las cuatro islas del acto 4 con un trozo del arma. Al caer su jefe aparece el
 * Encapuchado y dice una de estas tres frases, según cuántos trozos lleves: no
 * dicen qué jefe es, lo dice la zona donde se oyen. La tabla de misiones del
 * juego («Observa al Encapuchado») pide el jefe recién muerto. En el registro de
 * Luis (23-12-2026), 15 veces y siempre al acabar la pelea.
 *
 * Con los tres trozos ya no aparece más: el cuarto jefe no se sabe (salvo
 * Diamora, que tiene su frase). Y a veces no se oye, si te vas antes de que
 * hable: por eso no frena la guía.
 */
export const SPEAR_ZONES: { act: number; zones: readonly string[]; pieces: number } = {
  act: 4,
  zones: [
    "Isla del clan y Madrigueras volcánicas",
    "Prisión abandonada y Confinamiento solitario",
    "Isla de los alcaudones",
    "Isla Whakapanu y Cavernas melodiosas",
  ],
  pieces: 3,
};

const SPEAR_LINES: ReadonlyArray<[who: string, text: string]> = [
  ["El encapuchado", "Ahora tenemos que encontrar las demás. Apresúrate."],
  ["El encapuchado", "Busca la última pieza."],
  ["El encapuchado", "Esta es la última pieza. Lo hemos logrado. Vayamos a Marca del rey para planear nuestro siguiente movimiento."],
];

/** ¿Es lo que dice el Encapuchado junto al jefe recién muerto de una isla? */
export function isSpearSign(who: string, text: string): boolean {
  const said = `${fold(who.trim())}|${fold(cleanSpeech(text))}`;
  return SPEAR_LINES.some(([by, line]) => `${fold(by)}|${fold(line)}` === said);
}

const OPENS_INDEX = new Map<string, Array<{ act: number; zone: string }>>();

/** Los jefes que tienen que estar muertos para que el juego abra esta zona. */
export function bossesOpenedBy(code: string): Array<{ act: number; zone: string }> {
  return OPENS_INDEX.get(code) ?? [];
}

/**
 * Quita las marcas del juego de una frase del registro:
 * «<<set:F>>…», «<if:MS>{él}<elif:FS>{ella}» (se queda con la primera) y «<i>{cursiva}».
 */
export function cleanSpeech(text: string): string {
  return text
    .replace(/<<[^>]*>>/g, "")
    .replace(/<if:[^>]*>\{([^}]*)\}(?:<el(?:if:[^>]*|se)>\{[^}]*\})*/g, "$1")
    .replace(/<[^>]*>\{([^}]*)\}/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Los puntos suspensivos salen de las dos formas en el registro. */
const fold = (text: string) => text.replace(/…/g, "...").toLowerCase();

const SIGN_INDEX = new Map<string, { act: number; zone: string }>();
function indexSigns(): void {
  SIGN_INDEX.clear();
  OPENS_INDEX.clear();
  for (const [act, table] of Object.entries(BOSS_SIGNS)) {
    for (const [zone, sign] of Object.entries(table)) {
      for (const [who, text] of sign.lines) SIGN_INDEX.set(`${fold(who)}|${fold(text)}`, { act: Number(act), zone });
      for (const code of sign.opens ?? []) OPENS_INDEX.set(code, [...bossesOpenedBy(code), { act: Number(act), zone }]);
    }
  }
}
useInterludeTables(false);

/** ¿Esta frase es de las que solo se dicen con un jefe ya vencido? Dice de qué paso. */
export function bossSignOf(who: string, text: string): { act: number; zone: string } | null {
  return SIGN_INDEX.get(`${fold(who.trim())}|${fold(cleanSpeech(text))}`) ?? null;
}

/**
 * Señales que dan por cogida una recompensa, pero con las que no se puede
 * contar: por eso no van en `REWARD_SIGNS` (ahí el overlay promete «se marca
 * sola» y espera por ella). Registro de Luis, del 12 al 22-12-2026:
 *
 * - «Achivement stored: FRGemSkull1/2/3» (así, con la errata): un logro de Steam
 *   que sale al consumir cada Cráneo con costra de gemas (el espíritu), solo la
 *   primera vez de la cuenta. A quien juega su primer personaje le sirve.
 * - Lo que dice Elwynian con la cripta limpia. Vista una vez.
 */
const REWARD_HINTS: typeof REWARD_SIGNS = {
  1: { Villafrey: [["Achivement stored", "FRGemSkull1", "logro"]] },
  3: { "El pantano de los azak": [["Achivement stored", "FRGemSkull2", "logro"]] },
  5: {
    "Cripta infestada": [
      ["Achivement stored", "FRGemSkull3", "logro"],
      ["Elwynian", "No le contemos nada a Cedrus sobre esta pequeña excursión, ¿sí?", "logro"],
    ],
  },
};

const REWARD_SIGN_INDEX = new Map<string, { act: number; zone: string; part: string }>();
for (const signs of [REWARD_SIGNS, REWARD_HINTS]) {
  for (const [act, table] of Object.entries(signs)) {
    for (const [zone, lines] of Object.entries(table)) {
      for (const [who, text, part] of lines) REWARD_SIGN_INDEX.set(`${fold(who)}|${fold(text)}`, { act: Number(act), zone, part });
    }
  }
}

/** ¿Esta frase se dice al dar una recompensa para siempre? Dice de qué paso y qué entrega. */
export function rewardSignOf(who: string, text: string): { act: number; zone: string; part: string } | null {
  return REWARD_SIGN_INDEX.get(`${fold(who.trim())}|${fold(cleanSpeech(text))}`) ?? null;
}
