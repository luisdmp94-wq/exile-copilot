/**
 * Lo que Grinding Gear Games ha publicado en su foro oficial (pathofexile.com)
 * y el Mentor usa en las preguntas del primer día (1-12-2026): qué trae la
 * 1.0, cómo se comercia y con quién se devuelven las pasivas.
 *
 * Cada entrada lleva el hilo, quién lo firma, cuándo se publicó y cuándo se
 * leyó. Las frases en inglés están copiadas tal cual. Nada de aquí sale de
 * memoria ni de la prensa: si GGG no lo ha escrito, no está.
 *
 * El día de la 1.0 (docs/DIA-DE-LA-1.0.md, paso «3 ter») se repasa entero:
 * el anuncio deja de ser un anuncio y el comercio puede haber cambiado.
 */

export const OFFICIAL_FORUM = "pathofexile.com/forum";

/** Cuándo se leyeron estos hilos. */
export const OFFICIAL_READ_AT = "2026-12-01";

/** Anuncio de la ExileCon 2026: lo que trae la 1.0. */
export const ANNOUNCED_1_0 = {
  source: "https://www.pathofexile.com/forum/view-thread/4012710",
  postedBy: "Natalia_GGG (Grinding Gear Games)",
  postedAt: "2026-11-06",
  /** El día que sale, en la hora del Pacífico, que es la que da GGG. */
  releaseDate: "2026-12-11",
  quote:
    "Path of Exile 2 goes free-to-play on December 11 (PST)! Explore the complete Campaign with the new Acts 5 and 6, master two new classes, Shadow and Duelist, explore the new endgame storyline and siege your enemies in the new Conquerors of Wraeclast Challenge League, experience massive balance changes, and much more!",
  /** Tal como las nombra el anuncio, y como las llama poe2db en español (poe2db.tw/sp/Shadow y /sp/Duelist). */
  classes: [
    { en: "Shadow", es: "Sombra" },
    { en: "Duelist", es: "Duelista" },
  ],
  league: "Conquerors of Wraeclast",
} as const;

/**
 * La página del lanzamiento en la web oficial del juego, leída el 7-12-2026 en
 * inglés y en español (pathofexile2.com/es/fullrelease). Pide JavaScript: no se
 * lee con `curl`, hace falta un navegador. De aquí salen el nombre del
 * personaje de la liga (Varek; las notas traducidas de poe2db dicen otro) y
 * las cuatro ascendencias nuevas en español.
 */
export const FULL_RELEASE_PAGE = {
  source: "https://pathofexile2.com/fullrelease",
  readAt: "2026-12-07",
  quotes: {
    areas: "Together, Act 5 and 6 have 24 distinct areas to explore.",
    bosses: "Face 18 new unique bosses, with multiple phases, deadly abilities, and challenging fights.",
    varek: "In the Conquerors of Wraeclast Challenge League, join Varek and his mercenaries and conquer Wraeclast!",
    campaign:
      "As you progress through the Campaign, you'll discover over 70 new points of interest, offering opportunities to recruit troops and take on unique missions.",
    stronghold:
      "In the endgame, join Varek in establishing a stronghold for your growing army. Choose between three factions, each with its own style of fortress and unique troops to recruit.",
    castles:
      "Conquer castles to uncover their treasury rooms. Alongside piles of gold and useful items, you'll often find a new type of crafting material that lets you reforge your gear.",
    reforge: "Use it to replace unwanted modifiers with random fractured modifiers which are then locked onto the item even when doing other crafts.",
    commanders: "Assign your commander with troops and Waystones, and they'll send their army to clear maps and collect the rewards.",
    server:
      "Team up with all the other players in your chosen faction to conquer Wraeclast! There are over 100 castles to siege across the league.",
  },
  /** El personaje de la liga: se llama igual en los dos idiomas. */
  leagueCharacter: "Varek",
  /** Las ascendencias nuevas, como las nombra la página en cada idioma. */
  ascendancies: {
    shadow: [
      { en: "Assassin", es: "Asesino" },
      { en: "Infiltrator", es: "Infiltrado" },
    ],
    duelist: [
      { en: "Knight", es: "Caballero" },
      { en: "Master-at-Arms", es: "Maestro de armas" },
    ],
  },
} as const;

/** Nota de prensa del 25-8-2026: el Duelista. */
export const DUELIST_PRESS = {
  source: "https://www.pathofexile.com/forum/view-thread/3999509",
  postedBy: "Natalia_GGG (Grinding Gear Games)",
  postedAt: "2026-08-25",
  quotes: [
    "The launch introduces the Duelist, a sword-focused melee class, and adds the remaining campaign Acts.",
    "The Duelist is Path of Exile 2’s first sword-wielding class",
    "A master of both sword and shield",
  ],
} as const;

/** Preguntas frecuentes del comercio asíncrono (parche 0.3.0). */
export const TRADE_FAQ = {
  source: "https://www.pathofexile.com/forum/view-thread/3828185",
  postedBy: "Community_Team (Grinding Gear Games)",
  postedAt: "2025-08-25",
  quotes: {
    shop: "Merchant's Tabs will be available for purchase in the Path of Exile 2 shop once The Third Edict releases this Friday.",
    price: "A single Merchant's Tab costs 40 points, and a bundle of six Merchant's Tabs will be available for 200 points.",
    freeTab: "Will a free Merchant's Tab be provided to players? No. However, the existing methods of trading will still be available.",
    goldCost:
      "The buyer pays a Gold cost when buying an item from a Merchant's Tab. There is no Gold cost for the seller to list or sell an item in a Merchant's Tab.",
    earnings:
      "To collect your earnings, talk to Ange in your hideout, select the Manage Shop option, and navigate to the \"Earnings Tab\", where you can withdraw the currency you have received from other players buying your items.",
    pricing: "No, you have to individually price each item.",
    currency: "A Merchant's Tab can only be used to buy and sell items that aren't available on the Currency Exchange.",
    ssf: "Merchant's Tabs are not available to be used in SSF leagues.",
  },
} as const;

/** Notas de los parches 0.5.0 y 0.5.5: el mercado dentro del juego y la web de comercio siguen ahí. */
export const TRADE_PATCH_NOTES = {
  search: {
    source: "https://www.pathofexile.com/forum/view-thread/3932540",
    patch: "0.5.0",
    postedAt: "2026-05-22",
    quote:
      "Added the ability to quickly search the trade market with an item you have. Shift-Alt Clicking on an item will populate the filters for searching the trade market so you can see the current prices.",
  },
  both: {
    source: "https://www.pathofexile.com/forum/view-thread/4000864",
    patch: "0.5.5",
    postedAt: "2026-09-03",
    quotes: [
      "Fixed a bug where Spirit Modifiers granted by Medved's Tending were not searchable on the Trade website.",
      "Fixed a bug where the in-game trade market did not show the pseudo modifiers for search results.",
    ],
  },
} as const;

/** Devolver pasivas: con quién (notas del 0.3.0) y que el precio sube con el nivel (notas del 0.1.0e). */
export const RESPEC_PATCH_NOTES = {
  who: {
    source: "https://www.pathofexile.com/forum/view-thread/3826682",
    patch: "0.3.0",
    postedAt: "2025-08-21",
    quote: "Fixed an issue where The Hooded One in the Ardura Caravan didn't always have Identify Items and Refund Passive options available.",
  },
  cost: {
    source: "https://www.pathofexile.com/forum/view-thread/3645467",
    patch: "0.1.0e",
    postedAt: "2024-12-18",
    quote:
      "Passive Point Respeccing has been made cheaper especially at higher levels, it had a relatively aggressive curve getting more expensive with character level",
  },
} as const;

/**
 * La misión que revive al Encapuchado, con las palabras del juego en español
 * y en inglés (poe2db.tw/sp/The_Mysterious_Shade y /us/, leídas el 1-12-2026).
 */
export const HOODED_ONE_QUEST = {
  source: "https://poe2db.tw/sp/The_Mysterious_Shade",
  fetchedAt: "2026-12-01",
  act: 1,
  es: {
    npc: "el Encapuchado",
    quest: "La sombra misteriosa",
    step: "Llévale el anillo del Conde Lachlann al Campamento de Sierraclara.",
    done: "Has encontrado el anillo del Conde Lachlann y ayudado a revivir al Encapuchado.",
  },
  en: {
    npc: "the Hooded One",
    quest: "The Mysterious Shade",
    step: "Bring Count Lachlann's ring to her in Clearfell Encampment.",
    done: "You have found Count Lachlann's ring and helped revive the Hooded One.",
  },
} as const;

/**
 * «More» multiplica e «increased» suma (3-12-2026). GGG lo dice con esas
 * palabras en las notas del 0.3.0, al corregir dos descripciones del juego.
 */
export const MORE_VS_INCREASED = {
  source: "https://www.pathofexile.com/forum/view-thread/3826682",
  patch: "0.3.0",
  postedAt: "2025-08-21",
  readAt: "2026-12-03",
  quotes: {
    /** Qué es cada uno. */
    terms: "described as multiplicative (more) instead of additive (increased)",
    /** Dos «more» distintos multiplican entre sí. */
    stacking:
      "Monster Melee Damage has 33% more Light Stun chance and Heavy Stun buildup, and Monster Physical Damage has 100% more Light Stun chance and Heavy Stun buildup. These bonuses are multiplicative with each other.",
  },
} as const;

/**
 * Jugar con más gente o en solitario (5-12-2026). Lo que GGG ha escrito:
 * dos en la misma pantalla con una cuenta, juego y progreso cruzados, y lo
 * que las notas de parche dan por hecho de los grupos. No hay frase oficial
 * de cuántos caben en un grupo ni de cuánto se endurecen los monstruos: eso
 * no se dice.
 */
export const GROUP_PLAY = {
  readAt: "2026-12-05",
  couch: {
    source: "https://www.pathofexile.com/forum/view-thread/3587981",
    postedBy: "Community_Team (Grinding Gear Games)",
    postedAt: "2024-11-22",
    quote:
      "Yes, you can play Path of Exile 2 in couch co-op mode on a single account right from the start. The second player will be able to create a character on that account.",
  },
  crossPlay: {
    source: "https://www.pathofexile.com/forum/view-thread/3526594",
    postedBy: "Community_Team (Grinding Gear Games)",
    postedAt: "2024-05-31",
    quote:
      "Path of Exile 2 is also introducing full cross-play and cross-progression on all supported platforms. Play with your friends on other platforms, or move from console to PC without losing any progress!",
  },
  parties: {
    publicList: {
      source: "https://www.pathofexile.com/forum/view-thread/3740562",
      patch: "0.2.0",
      postedAt: "2025-04-03",
      quote: "Fixed a bug where the list of available public parties could fail to load if you logged in directly to your hideout.",
    },
    spectate: {
      source: "https://www.pathofexile.com/forum/view-thread/3740562",
      patch: "0.2.0",
      postedAt: "2025-04-03",
      quote: "Added the ability to spectate party members if you died in combat.",
    },
    revive: {
      source: "https://www.pathofexile.com/forum/view-thread/3932540",
      patch: "0.5.0",
      postedAt: "2026-05-22",
      quote: "In party-play, you can now quickly revive any fallen party members after defeating the Boss.",
    },
  },
  solo: {
    source: "https://www.pathofexile.com/forum/view-thread/4000864",
    patch: "0.5.5",
    postedAt: "2026-09-03",
    quote: "With 0.5.5, there are Standard, Hardcore and Solo Self-Found variations of the Forbidden Rites challenge league available.",
  },
} as const;
