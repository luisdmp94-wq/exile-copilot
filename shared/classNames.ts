/**
 * Clases y ascendencias con el nombre del cliente en español.
 *
 * Un código de Path of Building 2 trae los nombres en inglés («Witch», «Lich»).
 * En la web en español se enseñan como en el juego en español («Bruja»,
 * «Liche»). Los nombres son los de poe2db/sp, los mismos que usa el Mentor
 * (`ASCENDANCY_FROM_SPANISH` en `pobBuild.ts`); una prueba vigila que las dos
 * tablas digan lo mismo.
 */

const CLASS_SPANISH: Record<string, string> = {
  witch: "Bruja",
  sorceress: "Hechicera",
  warrior: "Guerrero",
  monk: "Monje",
  mercenary: "Mercenario",
  ranger: "Exploradora",
  huntress: "Cazadora",
  druid: "Druida",
  // Las dos clases de la 1.0 (11-12-2026). Sus ascendencias, cuando el juego dé los nombres en español.
  duelist: "Duelista",
  shadow: "Sombra",
};

export const ASCENDANCY_SPANISH: Record<string, string> = {
  Infernalist: "Infernalista",
  "Blood Mage": "Maga de sangre",
  Lich: "Liche",
  "Abyssal Lich": "Liche abisal",
  Titan: "Titán",
  Warbringer: "Adalid de guerra",
  "Smith of Kitava": "Herrero de Kitava",
  Tactician: "Estratega",
  Witchhunter: "Cazador de brujas",
  "Gemling Legionnaire": "Legionario gemita",
  Stormweaver: "Tejetormentas",
  Chronomancer: "Cronomante",
  "Disciple of Varashta": "Discípula de Varashta",
  Amazon: "Amazona",
  "Spirit Walker": "Caminante espiritual",
  Ritualist: "Ritualista",
  Deadeye: "Tiradora",
  Pathfinder: "Rastreadora",
  "Martial Artist": "Artista marcial",
  Invoker: "Invocador",
  "Acolyte of Chayula": "Acólito de Chayula",
  Oracle: "Oráculo",
  Shaman: "Chamán",
  // Las cuatro de la 1.0, como las llama GGG en su web (pathofexile2.com/es/fullrelease, 7-12-2026).
  Knight: "Caballero",
  // Sin guiones, como lo escriben el juego y su árbol (12-12-2026); la web de GGG pone «Master-at-Arms».
  "Master at Arms": "Maestro de armas",
  Assassin: "Asesino",
  Infiltrator: "Infiltrado",
};

const ascendancyKey = (name: string) => name.trim().toLowerCase().replace(/-/g, " ");
const ASCENDANCY_BY_LOWER = new Map(Object.entries(ASCENDANCY_SPANISH).map(([english, spanish]) => [ascendancyKey(english), spanish]));

/** «Witch» → «Bruja». Lo que no se conoce (o ya está en español) se deja igual. */
export function classInSpanish(name: string): string {
  return CLASS_SPANISH[name.trim().toLowerCase()] ?? name;
}

/** «Lich» → «Liche». Lo que no se conoce (o ya está en español) se deja igual. */
export function ascendancyInSpanish(name: string): string {
  return ASCENDANCY_BY_LOWER.get(ascendancyKey(name)) ?? name;
}

/*
 * Y al revés (8-12-2026): un personaje creado con la web en español guarda
 * «Hechicera», y con la web en inglés se leía «Hechicera · level 5».
 */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();

const CLASS_ENGLISH = new Map(
  Object.entries(CLASS_SPANISH).map(([english, spanish]) => [plain(spanish), `${english[0]!.toUpperCase()}${english.slice(1)}`]),
);
const ASCENDANCY_ENGLISH = new Map(Object.entries(ASCENDANCY_SPANISH).map(([english, spanish]) => [plain(spanish), english]));

/** «Bruja» → «Witch». Lo que no se conoce (o ya está en inglés) se deja igual. */
export function classInEnglish(name: string): string {
  return CLASS_ENGLISH.get(plain(name)) ?? name;
}

/** «Liche» → «Lich». Lo que no se conoce (o ya está en inglés) se deja igual. */
export function ascendancyInEnglish(name: string): string {
  return ASCENDANCY_ENGLISH.get(plain(name)) ?? name;
}

/** La clase con el nombre del juego en el idioma de la web. */
export function classIn(lang: "es" | "en", name: string): string {
  return lang === "es" ? classInSpanish(name) : classInEnglish(name);
}

/** La ascendencia con el nombre del juego en el idioma de la web. */
export function ascendancyIn(lang: "es" | "en", name: string): string {
  return lang === "es" ? ascendancyInSpanish(name) : ascendancyInEnglish(name);
}
