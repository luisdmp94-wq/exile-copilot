/**
 * Misiones de Varric y puntos con tropas de la liga de la 1.0, por acto.
 * GENERADO por `npm run data:conquerors` (scripts/refresh-conquerors-data.ts)
 * desde los archivos del juego 1.0.1.2.3. No editar a mano.
 */

export const CONQUERORS_PATCH = "1.0.1.2.3";

export interface ConquerorsMission {
  id: string;
  act: number;
  /** Código de la zona de la misión: «Conquerors_ForestCamp». */
  area: string;
  level: number;
  name: { es: string; en: string };
  /** La primera frase de su descripción en el juego. */
  summary: { es: string; en: string };
}

export interface ConquerorsRecruitPoint {
  /** El encuentro, como lo llama el juego por dentro: «SlainKnight». */
  event: string;
  act: number;
  /** Código de la zona de la campaña: «G1_7». */
  area: string;
  zone: { es: string; en: string };
  name: { es: string; en: string };
  troops: { es: string[]; en: string[] };
}

export const CONQUERORS_MISSIONS: ConquerorsMission[] = [
  {
    id: "Conquerors_G1Q1_ForestOutpost",
    act: 1,
    area: "Conquerors_ForestCamp",
    level: 5,
    name: {
      es: "Puesto de avanzada forestal",
      en: "Forest Outpost",
    },
    summary: {
      es: "La Vanguardia del Conde tiene un campamento cerca del bosque.",
      en: "The Count's Vanguard have a camp near the forest.",
    },
  },
  {
    id: "Conquerors_G1Q2_OppressedVillage",
    act: 1,
    area: "Conquerors_Village_Offense",
    level: 7,
    name: {
      es: "Poblado corrupto",
      en: "Corrupted Hamlet",
    },
    summary: {
      es: "Los matones que contrató Geonor se han apoderado de esta aldea, y sus habitantes han tenido que escapar.",
      en: "Geonor's hired thugs have taken over this hamlet, forcing its occupants to flee.",
    },
  },
  {
    id: "Conquerors_G1Q3_ThreatenedVillage",
    act: 1,
    area: "Conquerors_Village_Defence",
    level: 13,
    name: {
      es: "Pueblo amenazado",
      en: "Threatened Village",
    },
    summary: {
      es: "El conde está asolando los pueblos que se niegan a enviarle hombres.",
      en: "The Count is razing villages unwilling to send their men to him.",
    },
  },
  {
    id: "Conquerors_G1Q4_CrimsonCemetary",
    act: 1,
    area: "Conquerors_NobleCemetery",
    level: 8,
    name: {
      es: "Cementerio carmesí",
      en: "Crimson Cemetery",
    },
    summary: {
      es: "Estas criaturas repugnantes no están muy felices de que hayas tomado el martillo de su cementerio.",
      en: "Foul creatures are none too pleased you've taken the hammer from their cemetery.",
    },
  },
  {
    id: "Conquerors_G1Q5_OghamPrison",
    act: 1,
    area: "Conquerors_Prison",
    level: 15,
    name: {
      es: "Prisión de Ogham",
      en: "Ogham Prison",
    },
    summary: {
      es: "El Lobo rabioso encerró a todos los que lo cuestionaron.",
      en: "The Mad Wolf locked away all who questioned him.",
    },
  },
  {
    id: "Conquerors_G2Q1_Caravan",
    act: 2,
    area: "Conquerors_Caravan",
    level: 20,
    name: {
      es: "Caravana de bandidos",
      en: "Bandit Caravan",
    },
    summary: {
      es: "Una caravana estacionada está atacando a los viajeros en los alrededores del Vastiri.",
      en: "A stationary caravan is accosting travellers at the Outskirts.",
    },
  },
  {
    id: "Conquerors_G2Q2_WaterTemple",
    act: 2,
    area: "Conquerors_WaterTemple",
    level: 28,
    name: {
      es: "Templo sagrado",
      en: "Sacred Temple",
    },
    summary: {
      es: "Las fuerzas faridun no se han tomado bien nuestra llegada.",
      en: "Faridun forces haven't taken too kindly to our arrival.",
    },
  },
  {
    id: "Conquerors_G2Q3_FaridunQimah",
    act: 2,
    area: "Conquerors_FaridunQimah",
    level: 32,
    name: {
      es: "Embalse árido",
      en: "Arid Reservoir",
    },
    summary: {
      es: "Un príncipe faridun amenaza con unirse a las filas de Jamanra.",
      en: "A Faridun prince threatens to join Jamanra's ranks.",
    },
  },
  {
    id: "Conquerors_G2Q4_SerpentClan",
    act: 2,
    area: "Conquerors_SerpentClan",
    level: 24,
    name: {
      es: "Fortaleza del Clan de la serpiente",
      en: "Serpent Clan Stronghold",
    },
    summary: {
      es: "Las serpientes del clan nos ayudarán, si nos ganamos su respeto.",
      en: "The Serpent Clan will aid us, if we earn their respect.",
    },
  },
  {
    id: "Conquerors_G2Q5_FaridunGates",
    act: 2,
    area: "Conquerors_FaridunGates",
    level: 23,
    name: {
      es: "Puerta fortificada",
      en: "Fortified Gate",
    },
    summary: {
      es: "Los rumores dicen que la Condesa Oriana pasó algún tiempo aquí.",
      en: "Rumour has it, the Countess Oriana spent some time here.",
    },
  },
  {
    id: "Conquerors_G3Q1_Carver",
    act: 3,
    area: "Conquerors_Carver",
    level: 38,
    name: {
      es: "Pueblo azak",
      en: "Azak Village",
    },
    summary: {
      es: "Alva dice que las tribus más feroces custodian los mejores artefactos.",
      en: "Alva claims the most ferocious tribes guard the best artefacts.",
    },
  },
  {
    id: "Conquerors_G3Q2_Ziggurat",
    act: 3,
    area: "Conquerors_Ziggurat",
    level: 35,
    name: {
      es: "Campamento amenazado",
      en: "Imperilled Encampment",
    },
    summary: {
      es: "¡Los azak han rodeado nuestro campamento!",
      en: "Azak have surrounded our encampment!",
    },
  },
  {
    id: "Conquerors_G3Q3_PictsRitual",
    act: 3,
    area: "Conquerors_Picts_Ritual",
    level: 40,
    name: {
      es: "Sitio de ritual amenazante",
      en: "Menacing Ritual Site",
    },
    summary: {
      es: "Estos cultistas sin nombre han viajado desde Villafrey.",
      en: "Those Nameless cultists travelled all the way from Freythorn.",
    },
  },
  {
    id: "Conquerors_G3Q4_PictsVillage1",
    act: 3,
    area: "Conquerors_Picts_Village",
    level: 44,
    name: {
      es: "Pueblo aciago",
      en: "Foreboding Village",
    },
    summary: {
      es: "Están intentando establecer su hogar aquí.",
      en: "They're trying to establish a home here.",
    },
  },
  {
    id: "Conquerors_G4Q2_GoblinCamp",
    act: 4,
    area: "Conquerors_GoblinCamp",
    level: 47,
    name: {
      es: "Bestiario del clan",
      en: "Kinfolk Bestiary",
    },
    summary: {
      es: "Krutog exigió que este campamento dome toda clase de bestias.",
      en: "Krutog demanded this camp tame all manner of beasts.",
    },
  },
  {
    id: "Conquerors_G4Q3_LostMenRitual",
    act: 4,
    area: "Conquerors_LostMen_Ritual",
    level: 47,
    name: {
      es: "Sitio de ritual de los perdidos",
      en: "Lost Men Ritual Site",
    },
    summary: {
      es: "Hemos detectado la presencia de los Perdidos en esta isla.",
      en: "Lost Men have been spotted on this isle.",
    },
  },
  {
    id: "Conquerors_G4Q4_KaruiOffence",
    act: 4,
    area: "Conquerors_Karui_Offence",
    level: 47,
    name: {
      es: "Pueblo de saqueadores",
      en: "Raider Village",
    },
    summary: {
      es: "Los barcos kalguranos dicen que esta tribu los ataca, pero nosotros somos el verdadero objetivo.",
      en: "Kalguuran ships report being attacked by this tribe, but we are their true targets.",
    },
  },
  {
    id: "Conquerors_G4Q5_KaruiDefence",
    act: 4,
    area: "Conquerors_Karui_Defence",
    level: 47,
    name: {
      es: "Tribu asediada",
      en: "Embattled Tribe",
    },
    summary: {
      es: "¡Hay saqueadores atacando tribus pequeñas!",
      en: "Raiders are attacking smaller tribes!",
    },
  },
  {
    id: "Conquerors_G5Q1_EstateSiege",
    act: 5,
    area: "Conquerors_EstateSiege",
    level: 58,
    name: {
      es: "Hacienda acuartelada",
      en: "Garrisoned Estate",
    },
    summary: {
      es: "Estas haciendas están llenas de artículos abandonados que podríamos aprovechar.",
      en: "These estates are full of abandoned goods we could put to use.",
    },
  },
  {
    id: "Conquerors_G5Q2_Docks",
    act: 5,
    area: "Conquerors_Docks",
    level: 60,
    name: {
      es: "Puesto de vigilancia del crepúsculo",
      en: "Twilight Watchtower",
    },
    summary: {
      es: "Nuestro ejército nos espera en el mar.",
      en: "Our army waits at sea.",
    },
  },
  {
    id: "Conquerors_G5Q3_QuarryCamp",
    act: 5,
    area: "Conquerors_QuarryCamp",
    level: 55,
    name: {
      es: "Cantera de esclavos",
      en: "Enslavement Quarry",
    },
    summary: {
      es: "Cedrus dice que la Orden está haciendo que los esclavos trabajen hasta morir en esta cantera.",
      en: "Cedrus says the Order are working slaves to death in this quarry.",
    },
  },
  {
    id: "Conquerors_G5Q4_Temples",
    act: 5,
    area: "Conquerors_Temples",
    level: 60,
    name: {
      es: "Templo herético",
      en: "Heretical Temple",
    },
    summary: {
      es: "He descubierto la ubicación del templo de la carta de Piedad.",
      en: "I've located the temple from Piety's letter.",
    },
  },
];

export const CONQUERORS_RECRUIT_POINTS: ConquerorsRecruitPoint[] = [
  {
    event: "RescueVarek",
    act: 1,
    area: "G1_2",
    zone: {
      es: "Sierraclara",
      en: "Clearfell",
    },
    name: {
      es: "Convoy liberado",
      en: "Liberated Convoy",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "FlameWraith",
    act: 1,
    area: "G1_13_2",
    zone: {
      es: "Pueblo de Ogham",
      en: "Ogham Village",
    },
    name: {
      es: "Fuegos de Ogham",
      en: "Fires of Ogham",
    },
    troops: {
      es: ["Taumaturgo de hierro"],
      en: ["Iron Thaumaturgist"],
    },
  },
  {
    event: "DeadMessenger",
    act: 1,
    area: "G1_4",
    zone: {
      es: "El bosque singular",
      en: "The Grelwood",
    },
    name: {
      es: "Vanguardia dispersa",
      en: "Scattered Vanguard",
    },
    troops: {
      es: ["Soldado ezomita"],
      en: ["Ezomyte Soldier"],
    },
  },
  {
    event: "SlainKnight",
    act: 1,
    area: "G1_7",
    zone: {
      es: "Cementerio de los eternos",
      en: "Cemetery of the Eternals",
    },
    name: {
      es: "Tumba restaurada",
      en: "Restored Grave",
    },
    troops: {
      es: ["Caballero errante"],
      en: ["Hedge Knight"],
    },
  },
  {
    event: "KingInTheMists",
    act: 1,
    area: "G1_12",
    zone: {
      es: "Villafrey",
      en: "Freythorn",
    },
    name: {
      es: "Árboles de Villafrey",
      en: "Freythorn Canopy",
    },
    troops: {
      es: ["Arquera cultista", "Bruja cultista"],
      en: ["Cultist Archer", "Cultist Witch"],
    },
  },
  {
    event: "Crowbell",
    act: 1,
    area: "G1_11",
    zone: {
      es: "Terrenos de caza",
      en: "Hunting Grounds",
    },
    name: {
      es: "La calma después de la cacería",
      en: "Calm after the Hunt",
    },
    troops: {
      es: ["Caballero errante"],
      en: ["Hedge Knight"],
    },
  },
  {
    event: "Candlemass",
    act: 1,
    area: "G1_15",
    zone: {
      es: "Mansión de Ogham",
      en: "Ogham Manor",
    },
    name: {
      es: "Locura derretida",
      en: "Melted Madness",
    },
    troops: {
      es: ["Demonio gárgola"],
      en: ["Gargoyle Demon"],
    },
  },
  {
    event: "Baron",
    act: 1,
    area: "G1_15",
    zone: {
      es: "Mansión de Ogham",
      en: "Ogham Manor",
    },
    name: {
      es: "El silencio del lobo",
      en: "Silence of the Wolf",
    },
    troops: {
      es: ["Tirador ezomita"],
      en: ["Ezomyte Sharpshooter"],
    },
  },
  {
    event: "Executioner",
    act: 1,
    area: "G1_13_2",
    zone: {
      es: "Pueblo de Ogham",
      en: "Ogham Village",
    },
    name: {
      es: "Cae la guillotina",
      en: "The Guillotine Falls",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "RustedSkeletons",
    act: 1,
    area: "G1_5",
    zone: {
      es: "El valle rojo",
      en: "The Red Vale",
    },
    name: {
      es: "Supervivientes del valle",
      en: "Survivors of the Vale",
    },
    troops: {
      es: ["Soldado ezomita", "Tirador ezomita"],
      en: ["Ezomyte Soldier", "Ezomyte Sharpshooter"],
    },
  },
  {
    event: "FrostWolf",
    act: 1,
    area: "G1_13_2",
    zone: {
      es: "Pueblo de Ogham",
      en: "Ogham Village",
    },
    name: {
      es: "Rastreadores expertos",
      en: "Skilled Trackers",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "BloodBasin",
    act: 1,
    area: "G1_8",
    zone: {
      es: "Mausoleo del pretor",
      en: "Mausoleum of the Praetor",
    },
    name: {
      es: "Demonios sedientos de sangre",
      en: "Bloodthirsty Fiends",
    },
    troops: {
      es: ["Necrófago merodeador"],
      en: ["Skulking Ghoul"],
    },
  },
  {
    event: "PerennialKing",
    act: 2,
    area: "G2_3",
    zone: {
      es: "Las puertas de Halani",
      en: "The Halani Gates",
    },
    name: {
      es: "Arenas del cambio",
      en: "Sands of Change",
    },
    troops: {
      es: ["Lanzadora de jabalina faridun"],
      en: ["Faridun Javelineer"],
    },
  },
  {
    event: "RescueMerchant",
    act: 2,
    area: "G2_4_1",
    zone: {
      es: "Keth",
      en: "Keth",
    },
    name: {
      es: "Espadas a sueldo",
      en: "Blades for Hire",
    },
    troops: {
      es: ["Lancera faridun", "Espadachín faridun"],
      en: ["Faridun Spearwoman", "Faridun Swordsman"],
    },
  },
  {
    event: "Kabala",
    act: 2,
    area: "G2_4_1",
    zone: {
      es: "Keth",
      en: "Keth",
    },
    name: {
      es: "Serpientes insurgentes",
      en: "Insurgent Serpents",
    },
    troops: {
      es: ["Serpientes del clan", "Serpiente hechizante"],
      en: ["Serpent Clan", "Bewitching Serpent"],
    },
  },
  {
    event: "OgTheMangler",
    act: 2,
    area: "G2_5_1",
    zone: {
      es: "Páramo de los mastodontes",
      en: "Mastodon Badlands",
    },
    name: {
      es: "En la estela de Og",
      en: "In Og's Wake",
    },
    troops: {
      es: ["Bruto de los perdidos"],
      en: ["Lost Men Brute"],
    },
  },
  {
    event: "MastodonNecromancer",
    act: 2,
    area: "G2_5_2",
    zone: {
      es: "La llanura de huesos",
      en: "The Bone Pits",
    },
    name: {
      es: "El descanso de los huesos",
      en: "The Bones Rest",
    },
    troops: {
      es: ["Fanático de los perdidos"],
      en: ["Lost Men Zealot"],
    },
  },
  {
    event: "Locustmaster",
    act: 2,
    area: "G2_9_2",
    zone: {
      es: "Las torres de Deshar",
      en: "The Spires of Deshar",
    },
    name: {
      es: "Abominaciones sin rumbo",
      en: "Aimless Abominations",
    },
    troops: {
      es: ["Jinete de cadáveres faridun"],
      en: ["Faridun Corpse Strider"],
    },
  },
  {
    event: "TorGul",
    act: 2,
    area: "G2_9_2",
    zone: {
      es: "Las torres de Deshar",
      en: "The Spires of Deshar",
    },
    name: {
      es: "Deshar profanada",
      en: "Deshar Defiled",
    },
    troops: {
      es: ["Empaladora faridun"],
      en: ["Faridun Impaler"],
    },
  },
  {
    event: "Rashida",
    act: 2,
    area: "G2_10_1",
    zone: {
      es: "Cantera Mawdun",
      en: "Mawdun Quarry",
    },
    name: {
      es: "Bestias domadas de la cantera",
      en: "Tamed Quarry Beasts",
    },
    troops: {
      es: ["Oseodonte de carga"],
      en: ["Drudge Osseodon"],
    },
  },
  {
    event: "SealedVampire",
    act: 2,
    area: "G2_10_2",
    zone: {
      es: "Mina Mawdun",
      en: "Mawdun Mine",
    },
    name: {
      es: "Furia desatada",
      en: "Unleashed Fury",
    },
    troops: {
      es: ["Horror alado"],
      en: ["Winged Horror"],
    },
  },
  {
    event: "RescueRisu",
    act: 2,
    area: "G2_10_2",
    zone: {
      es: "Mina Mawdun",
      en: "Mawdun Mine",
    },
    name: {
      es: "Compañeros desertores",
      en: "Fellow Defectors",
    },
    troops: {
      es: ["Lancera faridun", "Infantería pesada faridun"],
      en: ["Faridun Spearwoman", "Faridun Heavy Infantry"],
    },
  },
  {
    event: "PerennialKing",
    act: 2,
    area: "G2_12",
    zone: {
      es: "El Acorazado",
      en: "Dreadnought",
    },
    name: {
      es: "Aliados inquietos",
      en: "Uneasy Allies",
    },
    troops: {
      es: ["Espadachín faridun", "Carnicero faridun"],
      en: ["Faridun Swordsman", "Faridun Butcher"],
    },
  },
  {
    event: "DredgeFiendBoss",
    act: 3,
    area: "G3_1",
    zone: {
      es: "Ciénaga de arena",
      en: "Sandswept Marsh",
    },
    name: {
      es: "Ciénaga arrancada",
      en: "Uprooted Marsh",
    },
    troops: {
      es: ["Spriggan esquelético", "Chamán azak"],
      en: ["Skeleton Spriggan", "Azak Shaman"],
    },
  },
  {
    event: "TreasureHunters",
    act: 3,
    area: "G3_2_1",
    zone: {
      es: "Yermo infestado",
      en: "Infested Barrens",
    },
    name: {
      es: "Aventureros rescatados",
      en: "Rescued Adventurers",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "AntRare",
    act: 3,
    area: "G3_2_1",
    zone: {
      es: "Yermo infestado",
      en: "Infested Barrens",
    },
    name: {
      es: "El honor de un caballero",
      en: "A Knight's Honour",
    },
    troops: {
      es: ["Caballero errante"],
      en: ["Hedge Knight"],
    },
  },
  {
    event: "TreasureHunters",
    act: 3,
    area: "G3_3",
    zone: {
      es: "Ruinas de la jungla",
      en: "Jungle Ruins",
    },
    name: {
      es: "Expedicionarios aburridos",
      en: "Bored Expeditioners",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "Silverfist",
    act: 3,
    area: "G3_3",
    zone: {
      es: "Ruinas de la jungla",
      en: "Jungle Ruins",
    },
    name: {
      es: "El hombre y la bestia",
      en: "Man and Beast",
    },
    troops: {
      es: ["Cuadrila", "Hendidor ezomita"],
      en: ["Quadrilla", "Ezomyte Cleaver"],
    },
  },
  {
    event: "CarverShamanRare",
    act: 3,
    area: "G3_2_2",
    zone: {
      es: "Los canales de Matlan",
      en: "The Matlan Waterways",
    },
    name: {
      es: "Sirvientes de Narag",
      en: "Servants of Narag",
    },
    troops: {
      es: ["Chamán azak"],
      en: ["Azak Shaman"],
    },
  },
  {
    event: "ChainedBeast",
    act: 3,
    area: "G3_2_2",
    zone: {
      es: "Los canales de Matlan",
      en: "The Matlan Waterways",
    },
    name: {
      es: "La fuerza por encima de todo",
      en: "Strength Above All",
    },
    troops: {
      es: ["Luchador azak"],
      en: ["Azak Mauler"],
    },
  },
  {
    event: "RitualEncounter",
    act: 3,
    area: "G3_5",
    zone: {
      es: "Humedales de las quimerinas",
      en: "Chimeral Wetlands",
    },
    name: {
      es: "Ritualistas reformados",
      en: "Reformed Ritualists",
    },
    troops: {
      es: ["Arquera cultista", "Bruja cultista"],
      en: ["Cultist Archer", "Cultist Witch"],
    },
  },
  {
    event: "VaalColossus",
    act: 3,
    area: "G3_6_2",
    zone: {
      es: "Santuario de Jiquani",
      en: "Jiquani's Sanctum",
    },
    name: {
      es: "Llamada de la corrupción",
      en: "Call of Corruption",
    },
    troops: {
      es: ["Asesino azak"],
      en: ["Azak Throatcutter"],
    },
  },
  {
    event: "BogWitch",
    act: 3,
    area: "G3_7",
    zone: {
      es: "El pantano de los azak",
      en: "The Azak Bog",
    },
    name: {
      es: "Fuera del barrizal",
      en: "Out of the Mire",
    },
    troops: {
      es: ["Chamán azak", "Luchador azak"],
      en: ["Azak Shaman", "Azak Mauler"],
    },
  },
  {
    event: "BeastPen",
    act: 4,
    area: "G4_1_1",
    zone: {
      es: "Isla del clan",
      en: "Isle of Kin",
    },
    name: {
      es: "Bestias desencadenadas",
      en: "Unchained Beasts",
    },
    troops: {
      es: ["Gigantón aplacado"],
      en: ["Subdued Behemoth"],
    },
  },
  {
    event: "BlindBeast",
    act: 4,
    area: "G4_1_1",
    zone: {
      es: "Isla del clan",
      en: "Isle of Kin",
    },
    name: {
      es: "Tambores de valor",
      en: "Drums of Valour",
    },
    troops: {
      es: ["Chamán del clan", "Tambor del clan"],
      en: ["Shaman Kin", "Wardrum Kin"],
    },
  },
  {
    event: "Krutog",
    act: 4,
    area: "G4_1_2",
    zone: {
      es: "Madrigueras volcánicas",
      en: "Volcanic Warrens",
    },
    name: {
      es: "El clan de Krutog",
      en: "Krutog's Kin",
    },
    troops: {
      es: ["Salvaje del clan", "Chamán del clan"],
      en: ["Feral Kin", "Shaman Kin"],
    },
  },
  {
    event: "Bathysphere",
    act: 4,
    area: "G4_2_1",
    zone: {
      es: "Bahía de las anclas",
      en: "Kedge Bay",
    },
    name: {
      es: "Cuentos para la taberna",
      en: "Tales for the Tavern",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "KrutogAndGreatWhiteOne",
    act: 4,
    area: "G4_3_1",
    zone: {
      es: "Isla Whakapanu",
      en: "Whakapanu Island",
    },
    name: {
      es: "Selección natural",
      en: "Natural Selection",
    },
    troops: {
      es: ["Tortuga elefante"],
      en: ["Elephant Tortoise"],
    },
  },
  {
    event: "Diamora",
    act: 4,
    area: "G4_3_2",
    zone: {
      es: "Cavernas melodiosas",
      en: "Singing Caverns",
    },
    name: {
      es: "El silencio de la sirena",
      en: "The Siren's Silence",
    },
    troops: {
      es: ["Pescadora lancera"],
      en: ["Spearfisher"],
    },
  },
  {
    event: "CompleteTotems",
    act: 4,
    area: "G4_4_2",
    zone: {
      es: "Salones de los muertos",
      en: "Halls of the Dead",
    },
    name: {
      es: "Bendición de los ancestros",
      en: "Ancestors' Blessing",
    },
    troops: {
      es: ["Canalizador ancestral"],
      en: ["Ancestral Channeler"],
    },
  },
  {
    event: "SealedVampire",
    act: 4,
    area: "G4_5_2",
    zone: {
      es: "Confinamiento solitario",
      en: "Solitary Confinement",
    },
    name: {
      es: "El ascenso sanguíneo",
      en: "Sanguine Rising",
    },
    troops: {
      es: ["Nigromante espinoso"],
      en: ["Spined Necromancer"],
    },
  },
  {
    event: "Chattersaw",
    act: 4,
    area: "G4_5_1",
    zone: {
      es: "Prisión abandonada",
      en: "Abandoned Prison",
    },
    name: {
      es: "El fin de la tortura",
      en: "Torture's End",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "Scourge",
    act: 4,
    area: "G4_7",
    zone: {
      es: "Isla de los alcaudones",
      en: "Shrike Island",
    },
    name: {
      es: "Rito de paso",
      en: "Rite of Passage",
    },
    troops: {
      es: ["Arrastrero de Tasalio"],
      en: ["Tasalio Trawler"],
    },
  },
  {
    event: "FirstHerald",
    act: 4,
    area: "G4_10",
    zone: {
      es: "La excavación",
      en: "The Excavation",
    },
    name: {
      es: "La muerte del heraldo",
      en: "Death of the Herald",
    },
    troops: {
      es: ["Soldado ezomita", "Tirador ezomita"],
      en: ["Ezomyte Soldier", "Ezomyte Sharpshooter"],
    },
  },
  {
    event: "WeaponForged",
    act: 4,
    area: "G4_10",
    zone: {
      es: "La excavación",
      en: "The Excavation",
    },
    name: {
      es: "Ejército forjado",
      en: "Forged Army",
    },
    troops: {
      es: ["Guerrero karui"],
      en: ["Karui Warrior"],
    },
  },
  {
    event: "RescueKaimana",
    act: 4,
    area: "G4_11_1",
    zone: {
      es: "Ngakanu",
      en: "Ngakanu",
    },
    name: {
      es: "Amigos de Kaimana",
      en: "Friends of Kaimana",
    },
    troops: {
      es: ["Portacuerno ancestral"],
      en: ["Ancestral Hornbearer"],
    },
  },
  {
    event: "Tavakai",
    act: 4,
    area: "G4_11_2",
    zone: {
      es: "El corazón de la tribu",
      en: "Heart of the Tribe",
    },
    name: {
      es: "El precio del poder",
      en: "The Price of Power",
    },
    troops: {
      es: ["Guerrero karui", "Canalizador ancestral"],
      en: ["Karui Warrior", "Ancestral Channeler"],
    },
  },
  {
    event: "Expedition",
    act: 4,
    area: "G4_13",
    zone: {
      es: "Punta del botín",
      en: "Plunder's Point",
    },
    name: {
      es: "Gloria exhumada",
      en: "Unearthed Glory",
    },
    troops: {
      es: ["Soldado ezomita", "Tirador ezomita"],
      en: ["Ezomyte Soldier", "Ezomyte Sharpshooter"],
    },
  },
  {
    event: "HarbourBoss",
    act: 5,
    area: "G5_1",
    zone: {
      es: "Puerto de Oriath",
      en: "Oriath Harbour",
    },
    name: {
      es: "Puerto tranquilo",
      en: "Quiet Harbour",
    },
    troops: {
      es: ["Soldado ezomita", "Tirador ezomita"],
      en: ["Ezomyte Soldier", "Ezomyte Sharpshooter"],
    },
  },
  {
    event: "WaterwheelQuest",
    act: 5,
    area: "G5_3_1",
    zone: {
      es: "Las cisternas",
      en: "The Cisterns",
    },
    name: {
      es: "La rueda gira",
      en: "The Wheel Turns",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "RareBeasts",
    act: 5,
    area: "G5_6",
    zone: {
      es: "La gran arena",
      en: "The Grand Arena",
    },
    name: {
      es: "Liberar a las bestias",
      en: "Release the Beasts",
    },
    troops: {
      es: ["Quimera encadenada"],
      en: ["Chained Chimera"],
    },
  },
  {
    event: "Groundskeeper",
    act: 5,
    area: "G5_8_1",
    zone: {
      es: "Las Tumbas Santificadas",
      en: "The Hallowed Tombs",
    },
    name: {
      es: "Lucha contra la vegetación",
      en: "Fighting Foliage",
    },
    troops: {
      es: ["Spriggan esquelético"],
      en: ["Skeleton Spriggan"],
    },
  },
  {
    event: "VampireAssassin",
    act: 5,
    area: "G5_8_1",
    zone: {
      es: "Las Tumbas Santificadas",
      en: "The Hallowed Tombs",
    },
    name: {
      es: "Alas de la noche",
      en: "Wings of Night",
    },
    troops: {
      es: ["Murciélago guiverno"],
      en: ["Wyvern Bat"],
    },
  },
  {
    event: "BlightCore",
    act: 5,
    area: "G5_8_2",
    zone: {
      es: "Cripta infestada",
      en: "Blighted Crypt",
    },
    name: {
      es: "Rompeplagas",
      en: "Blight Breaker",
    },
    troops: {
      es: ["Caballero errante"],
      en: ["Hedge Knight"],
    },
  },
  {
    event: "RareArcher",
    act: 5,
    area: "G5_10",
    zone: {
      es: "Las haciendas derruidas",
      en: "Fallen Estates",
    },
    name: {
      es: "Comandante caído",
      en: "Fallen Commander",
    },
    troops: {
      es: ["Tirador gemita"],
      en: ["Gemling Sniper"],
    },
  },
  {
    event: "Headmistress",
    act: 5,
    area: "G5_4",
    zone: {
      es: "Casa de placer",
      en: "Den of Pleasure",
    },
    name: {
      es: "La caída de Valora",
      en: "Valora's Demise",
    },
    troops: {
      es: ["Guerrero karui"],
      en: ["Karui Warrior"],
    },
  },
  {
    event: "Prison",
    act: 5,
    area: "G5_12",
    zone: {
      es: "La bóveda subterránea",
      en: "The Undercroft",
    },
    name: {
      es: "Susurros de la rata",
      en: "Whispers of the Rat",
    },
    troops: {
      es: ["Hendidor ezomita"],
      en: ["Ezomyte Cleaver"],
    },
  },
  {
    event: "RareAssassin",
    act: 5,
    area: "G5_14",
    zone: {
      es: "El salón de procesión",
      en: "The Procession Hall",
    },
    name: {
      es: "Magias prohibidas",
      en: "Forbidden Magicks",
    },
    troops: {
      es: [
        "Taumaturgo de hierro",
        "Atormentador faridun",
        "Canalizador ancestral",
      ],
      en: ["Iron Thaumaturgist", "Faridun Tormentor", "Ancestral Channeler"],
    },
  },
];
