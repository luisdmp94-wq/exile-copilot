import { GameIcon } from "@/components/GameIconText";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Gem, Loader2, Minus, Plus, Sparkles, UserCheck, X } from "lucide-react";
import type { BuildMemoryEntry, CharacterProfile } from "@shared/domain.js";
import type { BuildContext, GemAttribute, SupportAdviceOption, SupportAdviceResponse } from "@shared/supportGemAdvice.js";
import type { SupportPlanResponse } from "@shared/supportGemPlan.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, getErrorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { quoted, texts, useLang, useText } from "@/i18n/lang";
import { displayProfileValue } from "@/lib/format";
import { pobOptedIn, rememberPobOptIn } from "@/pob/pobClient";
import { usePobAnalysis, usePobData, type PobRequest } from "@/pob/usePob";
import { formatDpsGain, rankSupportsWithPob, toPobSupportCandidates } from "@shared/pobSupportRanking.js";

const STORAGE_KEY = "exile-copilot:asistencia";
const MAX_SKILLS = 8;
const GRADES = [
  { value: 1, label: "I" },
  { value: 2, label: "II" },
  { value: 3, label: "III" },
  { value: 4, label: "IV" },
  { value: 5, label: "V" },
];
const ATTRIBUTES: Array<{ id: GemAttribute; className: string }> = [
  { id: "Int", className: "text-sky-200" },
  { id: "Des", className: "text-emerald-200" },
  { id: "Fue", className: "text-rose-200" },
];

const TEXT = texts(
  {
    attributes: { Int: "Inteligencia", Des: "Destreza", Fue: "Fuerza" },
    attributeLower: { Int: "inteligencia", Des: "destreza", Fue: "fuerza" },
    costs: (value: string) => `Su coste sube al ${value}: el maná que gasta o el espíritu que reserva.`,
    gradeOf: (grade: string, attribute: string) => `Grado ${grade}, de ${attribute}.`,
    rulesOnly: "Decidido por reglas, sin IA. ",
    // El motivo técnico queda en el registro del servidor; al jugador le basta
    // saber que la explicación es de las reglas, igual que en inglés.
    aiFallback: () => "Esta vez la IA no pudo explicarlo, así que lo explican las reglas. ",
    dataFrom: "Datos de",
    gameFiles: (patch: string) => `los archivos del juego, versión ${patch},`,
    dataTail: (date: string) => ` del ${date}. Si el juego no te deja ponerla, manda el juego.`,
    tooMany: (max: number) => `Como mucho ${max} habilidades a la vez.`,
    needSkill: "Escribe primero la habilidad, tal como sale en el juego.",
    needAttribute: "Marca al menos un atributo en el que te quede hueco.",
    needSkills: "Añade primero tus habilidades, tal como salen en el juego.",
    noRoom: "Si no te queda ningún hueco libre, no cabe ninguna gema más.",
    title: "¿Qué gema de asistencia pongo?",
    lead: "Dime tus habilidades y qué te deja tallar tu gema. Te digo cuál poner, dónde y por qué.",
    noCharacter: "Ahora te aconsejo sin saber qué build llevas. Dímelo y afino mucho más.",
    saveCharacter: "Guardar mi personaje",
    useCharacter: (name: string) => `Usar mi personaje: ${name}`,
    buildIs: (archetype: string) => `Build: ${archetype}.`,
    coreCount: (count: number) => `${count} cosa(s) marcadas como core.`,
    discardedCount: (count: number) => `${count} descartada(s) que no te propondré.`,
    unknownBuild:
      "Aún no sé qué build es. Escribe el arquetipo en tu personaje (por ejemplo «brujo de caos con esbirros») o marca lo esencial en «Tu build», y afinaré mucho más.",
    whatToKnow: "Qué quieres saber",
    oneSkill: "Para una habilidad",
    manyGems: "Tengo varias gemas",
    skill: "Habilidad",
    skillPlaceholder: "Contagio, Guerrero esqueleto…",
    mySkills: "Tus habilidades (se quedan guardadas para la próxima vez)",
    typeAndEnter: "Escribe una y pulsa Intro",
    add: "Añadir",
    useSkillsOf: (count: number, name: string) => `Usar las ${count} habilidades de ${name}`,
    yourSkills: "Tus habilidades",
    remove: (name: string) => `Quitar ${name}`,
    howManyGems: "Cuántas gemas tienes",
    gemsYouHave: "Gemas que tienes:",
    gradeGroup: "Grado de tu gema sin tallar",
    gradeOne: "Grado de tu gema:",
    gradeMany: "Grado de tus gemas:",
    roomGroup: "Atributos en los que te queda hueco",
    roomIn: "Te queda hueco en:",
    freeGroup: "Huecos libres por atributo",
    freeSlots: "Huecos libres:",
    oneLess: (attribute: string) => `Un hueco menos de ${attribute}`,
    oneMore: (attribute: string) => `Un hueco más de ${attribute}`,
    whereToSee: "Lo ves en el juego, arriba del panel de habilidades: «Capacidad de las gemas equipadas».",
    fullExample: "Si pone Int 5/5, ya no te cabe ninguna de inteligencia.",
    freeExample: "Si pone Int 4/5, te queda 1 hueco de inteligencia.",
    socketedMany: "Asistencias que ya llevas puestas, separadas por comas",
    socketedManyPlaceholder: "Lanzamiento rápido I, Último aliento",
    noteMany: "¿Algo que deba saber? (opcional)",
    noteManyPlaceholder: "Drenar esencia es mi daño contra jefes",
    refine: "Afinar más (opcional)",
    socketedOne: "Asistencias que ya lleva, separadas por comas",
    socketedOnePlaceholder: "Lanzamiento rápido I",
    noteOne: "¿Te pasa algo con ella?",
    noteOnePlaceholder: "Mis esqueletos mueren muy rápido",
    askOne: "Dime cuál",
    askMany: "Repárteme las gemas",
    inSkill: "En",
    put: ", pon",
    alreadyHave: "Ya la tengo: dime otra",
    others: (count: number) => `Otras ${count} que también valen`,
    none: (skill: string) =>
      `Con ese grado y esos atributos no hay ninguna asistencia que valga para ${skill}. Prueba a marcar otro atributo o guarda la gema para más adelante.`,
    aiRoleOne: "La gema la eligen las reglas; la IA solo explica el porqué.",
    socketsTitle: {
      curse: (name: string) => `${name} también lleva una maldición`,
      spell: (name: string) => `${name} también lleva hechizos`,
      "ranged-attack": (name: string) => `${name} también lleva ataques a distancia`,
      "mace-skill": (name: string) => `${name} también lleva habilidades de maza`,
      skill: (name: string) => `${name} también lleva otras habilidades`,
    },
    socketsBody: {
      curse: "Además de asistencias, se le engarza una habilidad de maldición. Sin ella no hace nada.",
      spell: "Además de asistencias, se le engarzan los hechizos que lanzará sola. Sin ellos no hace nada.",
      "ranged-attack": "Además de asistencias, se le engarzan los ataques a distancia que usará la ilusión. Sin ellos no hace nada.",
      "mace-skill": "Además de asistencias, se le engarzan las habilidades de maza que usarán los guerreros. Sin ellas no hace nada.",
      skill: "Además de asistencias, se le pueden engarzar otras habilidades. La propia gema dice cuáles.",
    },
    socketsFits: "Para tu build encaja",
    socketsAll: (count: number) => `Ver las ${count} maldiciones`,
    socketsLine: {
      curse: (name: string) => `${name} lleva además una maldición engarzada.`,
      spell: (name: string) => `${name} lleva además hechizos engarzados.`,
      "ranged-attack": (name: string) => `${name} lleva además ataques a distancia engarzados.`,
      "mace-skill": (name: string) => `${name} lleva además habilidades de maza engarzadas.`,
      skill: (name: string) => `${name} lleva además otras habilidades engarzadas.`,
    },
    inSkillMany: "en",
    alreadyHaveMany: "Ya la tengo: reparte otra vez",
    noneMany:
      "Con ese grado y esos huecos no hay ninguna asistencia que valga para tus habilidades. Guarda las gemas para más adelante.",
    leftover: (count: number) =>
      `${count === 1 ? "Te sobra 1 gema" : `Te sobran ${count} gemas`}: no te quedan huecos donde quepan. Guárdalas; no caducan.`,
    unknown: (names: string) => `No conozco ${names}. Escríbelas como salen en el juego en español.`,
    aiRoleMany: "El reparto es de las reglas; la IA solo explica el porqué.",
    pobMeasure: "Medir daño real con PoB2",
    pobCalculating: "Calculando % real con PoB2…",
    pobGain: (gain: string) => `PoB2: ${gain} daño`,
    pobPickedByDps: "Elegida por mayor daño real en PoB2.",
    pobUtilityGroup: (count: number) => `Utilidad / limpieza (${count})`,
    pobError: "PoB2 no pudo calcular estas asistencias ahora; te muestro las reglas.",
  },
  {
    attributes: { Int: "Intelligence", Des: "Dexterity", Fue: "Strength" },
    attributeLower: { Int: "intelligence", Des: "dexterity", Fue: "strength" },
    costs: (value: string) => `Its cost goes up to ${value}: the mana it spends or the spirit it reserves.`,
    gradeOf: (grade: string, attribute: string) => `Tier ${grade}, ${attribute}.`,
    rulesOnly: "Decided by rules, no AI. ",
    aiFallback: () => "The AI couldn't explain it this time, so the rules do. ",
    dataFrom: "Data from",
    gameFiles: (patch: string) => `the game's own files, version ${patch},`,
    dataTail: (date: string) => ` as of ${date}. If the game won't let you socket it, the game is right.`,
    tooMany: (max: number) => `${max} skills at most at a time.`,
    needSkill: "Write the skill first, as the game shows it.",
    needAttribute: "Pick at least one attribute you still have room in.",
    needSkills: "Add your skills first, as the game shows them.",
    noRoom: "If you have no free slots left, no more gems fit.",
    title: "Which support gem should I use?",
    lead: "Tell me your skills and what your gem lets you cut. I'll tell you which one, where and why.",
    noCharacter: "Right now I'm advising without knowing your build. Tell me and I'll be much sharper.",
    saveCharacter: "Save my character",
    useCharacter: (name: string) => `Use my character: ${name}`,
    buildIs: (archetype: string) => `Build: ${archetype}.`,
    coreCount: (count: number) => `${count} ${count === 1 ? "thing" : "things"} marked as core.`,
    discardedCount: (count: number) => `${count} discarded that I won't suggest.`,
    unknownBuild:
      "I don't know your build yet. Add the archetype to your character (for example “chaos warlock with minions”) or mark the essentials in “Your build”, and I'll be much sharper.",
    whatToKnow: "What do you want to know",
    oneSkill: "For one skill",
    manyGems: "I have several gems",
    skill: "Skill",
    skillPlaceholder: "Contagion, Skeletal Warrior…",
    mySkills: "Your skills (saved for next time)",
    typeAndEnter: "Type one and press Enter",
    add: "Add",
    useSkillsOf: (count: number, name: string) => `Use the ${count} skills of ${name}`,
    yourSkills: "Your skills",
    remove: (name: string) => `Remove ${name}`,
    howManyGems: "How many gems you have",
    gemsYouHave: "Gems you have:",
    gradeGroup: "Tier of your uncut gem",
    gradeOne: "Your gem's tier:",
    gradeMany: "Your gems' tier:",
    roomGroup: "Attributes you still have room in",
    roomIn: "Room left in:",
    freeGroup: "Free slots per attribute",
    freeSlots: "Free slots:",
    oneLess: (attribute: string) => `One less ${attribute} slot`,
    oneMore: (attribute: string) => `One more ${attribute} slot`,
    whereToSee: "You'll see it in game, at the top of the skills panel: “Equipped gem capacity”.",
    fullExample: "If it says Int 5/5, no more intelligence gems fit.",
    freeExample: "If it says Int 4/5, you have 1 intelligence slot left.",
    socketedMany: "Supports you already have socketed, separated by commas",
    socketedManyPlaceholder: "Faster Casting I, Last Gasp",
    noteMany: "Anything I should know? (optional)",
    noteManyPlaceholder: "Essence Drain is my boss damage",
    refine: "Refine (optional)",
    socketedOne: "Supports it already has, separated by commas",
    socketedOnePlaceholder: "Faster Casting I",
    noteOne: "Any problem with it?",
    noteOnePlaceholder: "My skeletons die really fast",
    askOne: "Tell me which",
    askMany: "Split my gems",
    inSkill: "In",
    put: ", use",
    alreadyHave: "I have it: show me another",
    others: (count: number) => `${count} more that also work`,
    none: (skill: string) =>
      `With that tier and those attributes no support works for ${skill}. Try another attribute or keep the gem for later.`,
    aiRoleOne: "The rules pick the gem; the AI only explains why.",
    socketsTitle: {
      curse: (name: string) => `${name} also takes a curse`,
      spell: (name: string) => `${name} also takes spells`,
      "ranged-attack": (name: string) => `${name} also takes ranged attacks`,
      "mace-skill": (name: string) => `${name} also takes mace skills`,
      skill: (name: string) => `${name} also takes other skills`,
    },
    socketsBody: {
      curse: "Besides supports, you socket a curse skill into it. Without one it does nothing.",
      spell: "Besides supports, you socket the spells it will cast by itself. Without them it does nothing.",
      "ranged-attack": "Besides supports, you socket the ranged attacks the mirage will use. Without them it does nothing.",
      "mace-skill": "Besides supports, you socket the mace skills the warriors will use. Without them it does nothing.",
      skill: "Besides supports, you can socket other skills into it. The gem itself says which ones.",
    },
    socketsFits: "Fits your build:",
    socketsAll: (count: number) => `See all ${count} curses`,
    socketsLine: {
      curse: (name: string) => `${name} also takes a socketed curse.`,
      spell: (name: string) => `${name} also takes socketed spells.`,
      "ranged-attack": (name: string) => `${name} also takes socketed ranged attacks.`,
      "mace-skill": (name: string) => `${name} also takes socketed mace skills.`,
      skill: (name: string) => `${name} also takes other socketed skills.`,
    },
    inSkillMany: "in",
    alreadyHaveMany: "I have it: split again",
    noneMany: "With that tier and those slots no support works for your skills. Keep the gems for later.",
    leftover: (count: number) =>
      `${count === 1 ? "1 gem is left over" : `${count} gems are left over`}: there are no slots where they fit. Keep them; they don't expire.`,
    unknown: (names: string) => `I don't know ${names}. Write them as the game shows them.`,
    aiRoleMany: "The rules decide the split; the AI only explains why.",
    pobMeasure: "Measure real DPS with PoB2",
    pobCalculating: "Calculating real DPS with PoB2…",
    pobGain: (gain: string) => `PoB2: ${gain} DPS`,
    pobPickedByDps: "Top pick by real DPS gain in PoB2.",
    pobUtilityGroup: (count: number) => `Utility / clear (${count})`,
    pobError: "PoB2 couldn't simulate these supports right now; showing rule picks.",
  },
);
type GemText = (typeof TEXT)["es"];

type Mode = "one" | "many";

interface Remembered {
  mode: Mode;
  maxGrade: number;
  attributes: GemAttribute[];
  mySkills: string[];
  gems: number;
  free: Record<GemAttribute, number>;
  socketed: string;
}

const DEFAULTS: Remembered = {
  mode: "one",
  maxGrade: 1,
  attributes: ["Int", "Des", "Fue"],
  mySkills: [],
  gems: 1,
  free: { Int: 1, Des: 1, Fue: 1 },
  socketed: "",
};

function readRemembered(): Remembered {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Remembered> | null;
    if (!parsed) return DEFAULTS;
    const isAttribute = (item: unknown): item is GemAttribute => ATTRIBUTES.some((a) => a.id === item);
    const attributes = (parsed.attributes ?? []).filter(isAttribute);
    const slot = (value: unknown, fallback: number) =>
      typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 9 ? value : fallback;
    return {
      mode: parsed.mode === "many" ? "many" : "one",
      maxGrade: GRADES.some((grade) => grade.value === parsed.maxGrade) ? (parsed.maxGrade as number) : 1,
      attributes: attributes.length > 0 ? attributes : DEFAULTS.attributes,
      mySkills: Array.isArray(parsed.mySkills)
        ? parsed.mySkills.filter((name): name is string => typeof name === "string").slice(0, MAX_SKILLS)
        : [],
      gems: typeof parsed.gems === "number" && parsed.gems >= 1 && parsed.gems <= 5 ? Math.trunc(parsed.gems) : 1,
      free: { Int: slot(parsed.free?.Int, 1), Des: slot(parsed.free?.Des, 1), Fue: slot(parsed.free?.Fue, 1) },
      socketed: typeof parsed.socketed === "string" ? parsed.socketed.slice(0, 400) : "",
    };
  } catch {
    return DEFAULTS;
  }
}

function splitNames(value: string, max: number): string[] {
  return value
    .split(/[,;\n]/)
    .map((name) => name.trim())
    .filter(Boolean)
    .slice(0, max);
}

function gradeLabel(grade: number): string {
  return GRADES.find((item) => item.value === grade)?.label ?? String(grade);
}

function OptionDetails({ option, t }: { option: SupportAdviceOption; t: GemText }) {
  return (
    <ul className="mt-1.5 space-y-0.5 text-sm text-muted-foreground">
      {option.effects.map((effect) => (
        <li key={effect}>· {effect}</li>
      ))}
      {option.costMultiplier && <li>· {t.costs(option.costMultiplier)}</li>}
      <li>· {t.gradeOf(gradeLabel(option.grade), t.attributeLower[option.attribute])}</li>
    </ul>
  );
}

interface FooterProps {
  mode: "ai" | "rules";
  /** Qué hizo la IA cuando intervino: elegir entre candidatas o solo explicar. */
  aiRole: string;
  fallbackReason: string | null;
  source: string;
  /** Versión del juego de los datos; sin ella, los datos son del script antiguo y `source` es la dirección de poe2db. */
  patch?: string;
  fetchedAt: string;
  hasPick: boolean;
  t: GemText;
}

function Footer({ mode, aiRole, fallbackReason, source, patch, fetchedAt, hasPick, t }: FooterProps) {
  return (
    <p className="mt-3 text-xs text-muted-foreground">
      {hasPick && (mode === "ai" ? `${aiRole} ` : fallbackReason ? t.aiFallback() : t.rulesOnly)}
      {t.dataFrom}{" "}
      {patch ? (
        t.gameFiles(patch)
      ) : (
        <a href={source} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          poe2db.tw
        </a>
      )}
      {t.dataTail(fetchedAt)}
    </p>
  );
}

const UNKNOWN_CLASS = /^desconocid/i;

/** Lo que el Expediente ya sabe de la build, en la forma que entiende el consejo de gemas. */
function buildFromCharacter(profile: CharacterProfile, memory: readonly BuildMemoryEntry[]): BuildContext {
  const active = memory.filter((entry) => entry.active);
  const labels = (kind: BuildMemoryEntry["kind"]) =>
    active
      .filter((entry) => entry.kind === kind)
      .map((entry) => `${entry.label}: ${entry.reason}`.slice(0, 200))
      .slice(0, 20);
  const core = labels("core");
  const discarded = active
    .filter((entry) => entry.kind === "discarded")
    .map((entry) => entry.label.slice(0, 200))
    .slice(0, 20);
  const characterClass = profile.characterClass.trim();
  return {
    ...(characterClass && !UNKNOWN_CLASS.test(characterClass) ? { characterClass: characterClass.slice(0, 60) } : {}),
    ...(profile.ascendancy?.trim() ? { ascendancy: profile.ascendancy.trim().slice(0, 60) } : {}),
    ...(profile.archetype?.trim() ? { archetype: profile.archetype.trim().slice(0, 200) } : {}),
    ...(core.length > 0 ? { core } : {}),
    ...(discarded.length > 0 ? { discarded } : {}),
  };
}

interface GemAdvisorCardProps {
  /** Personaje cargado en el Expediente, si lo hay. */
  profile: CharacterProfile | null;
  /** «Identidad de la build» de ese personaje. */
  buildMemory: readonly BuildMemoryEntry[];
  /** Abre el alta corta de personaje cuando todavía no hay ninguno. */
  onCreateCharacter?: () => void;
  /** Apunta en el personaje cargado que esa habilidad ya lleva esa asistencia. */
  onOwnSupport?: (skillName: string, supportName: string) => void;
  /** Comparte la mejor asistencia medida en PoB2 con el resumen y el Mentor. */
  onPobSupportBest?: (best: { skill: string; name: string; dpsGainPct: number } | null) => void;
}

/**
 * «¿Qué gema de asistencia le pongo?»: para una habilidad, o repartiendo
 * varias gemas entre las habilidades del personaje. Las reglas filtran con los
 * datos del juego y, si hay IA, elige y lo explica. Con un personaje cargado
 * usa su build: arquetipo, lo marcado como core o descartado y sus habilidades.
 */
export function GemAdvisorCard({ profile, buildMemory, onCreateCharacter, onOwnSupport, onPobSupportBest }: GemAdvisorCardProps) {
  const t = useText(TEXT);
  const { lang } = useLang();
  const [remembered] = useState(readRemembered);
  const [useCharacter, setUseCharacter] = useState(true);
  const [mode, setMode] = useState<Mode>(remembered.mode);
  const [skillNames, setSkillNames] = useState<string[]>([]);
  const [maxGrade, setMaxGrade] = useState(remembered.maxGrade);
  const [socketed, setSocketed] = useState(remembered.socketed);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Una habilidad
  const [skill, setSkill] = useState("");
  const [attributes, setAttributes] = useState<GemAttribute[]>(remembered.attributes);
  const [answer, setAnswer] = useState<SupportAdviceResponse | null>(null);

  // Varias gemas
  const [mySkills, setMySkills] = useState<string[]>(remembered.mySkills);
  const [draftSkill, setDraftSkill] = useState("");
  const [gems, setGems] = useState(remembered.gems);
  const [free, setFree] = useState(remembered.free);
  const [plan, setPlan] = useState<SupportPlanResponse | null>(null);

  const character = profile && useCharacter ? profile : null;
  const build = useMemo(
    () => (character ? buildFromCharacter(character, buildMemory) : undefined),
    [character, buildMemory],
  );
  const hasBuildIdentity = Boolean(build?.archetype || build?.core?.length);
  const characterSkills = useMemo(
    () =>
      (character?.skills ?? [])
        .filter((setup) => setup.mainSkill.trim() !== "")
        .slice(0, MAX_SKILLS)
        .map((setup) => ({ name: setup.mainSkill.trim(), supports: setup.supports.map((support) => support.name.trim()).filter(Boolean) })),
    [character],
  );
  /**
   * Asistencias que el personaje ya lleva en cualquier habilidad, según el
   * Expediente. En PoE2 cada asistencia se pone una sola vez: si ya está en
   * Drenar esencia, no vale recomendarla para Ritual profano.
   */
  const ownedSupports = characterSkills.flatMap((item) => item.supports);

  useEffect(() => {
    if (skill.trim() === "" && characterSkills.length > 0) {
      setSkill(characterSkills[0]!.name);
    }
  }, [characterSkills, skill]);

  const loadCharacterSkills = () => {
    setMySkills(characterSkills.map((item) => item.name));
    setSocketed([...new Set(characterSkills.flatMap((item) => item.supports))].join(", "));
    setError(null);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .gemSkills(lang)
      .then((response) => {
        if (!cancelled) setSkillNames(response.skills.map((item) => item.name).sort((a, b) => a.localeCompare(b, lang)));
      })
      .catch(() => {
        // Sin la lista sigue funcionando: el jugador escribe el nombre a mano.
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  useEffect(() => {
    try {
      const value: Remembered = { mode, maxGrade, attributes, mySkills, gems, free, socketed };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch {
      // Sin almacenamiento la elección vale para esta visita.
    }
  }, [mode, maxGrade, attributes, mySkills, gems, free, socketed]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
  };

  const toggleAttribute = (id: GemAttribute) =>
    setAttributes((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const addSkill = () => {
    const name = draftSkill.trim();
    if (!name) return;
    setError(null);
    if (mySkills.some((item) => item.toLocaleLowerCase("es") === name.toLocaleLowerCase("es"))) {
      setDraftSkill("");
      return;
    }
    if (mySkills.length >= MAX_SKILLS) {
      setError(t.tooMany(MAX_SKILLS));
      return;
    }
    setMySkills([...mySkills, name]);
    setDraftSkill("");
  };

  /**
   * «Ya la tengo»: la gema se apunta como puesta (en esta tarjeta y, si hay
   * personaje, en su Expediente) y se pide la siguiente mejor.
   */
  const alreadyOwned = (skillName: string, supportName: string) => {
    const names = splitNames(socketed, 16);
    const next = names.some((name) => name.toLocaleLowerCase("es") === supportName.toLocaleLowerCase("es"))
      ? names
      : [...names, supportName];
    setSocketed(next.join(", "));
    if (character) onOwnSupport?.(skillName, supportName);
    return next;
  };

  const askOne = async (owned?: string[]) => {
    if (!skill.trim()) {
      setError(t.needSkill);
      return;
    }
    if (attributes.length === 0) {
      setError(t.needAttribute);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const names = [...new Set([...(owned ?? splitNames(socketed, 16)), ...ownedSupports])].slice(0, 30);
      setAnswer(
        await api.supportGemAdvice({
          skill: skill.trim(),
          maxGrade,
          attributes,
          ...(names.length > 0 ? { socketed: names } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(build ? { build } : {}),
          lang,
        }),
      );
    } catch (err) {
      setAnswer(null);
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const askMany = async (owned?: string[]) => {
    const pending = draftSkill.trim();
    const skills = pending && mySkills.length < MAX_SKILLS ? [...mySkills, pending] : mySkills;
    if (skills.length === 0) {
      setError(t.needSkills);
      return;
    }
    if (free.Int + free.Des + free.Fue === 0) {
      setError(t.noRoom);
      return;
    }
    if (pending) {
      setMySkills(skills);
      setDraftSkill("");
    }
    setBusy(true);
    setError(null);
    try {
      const names = [...new Set([...(owned ?? splitNames(socketed, 16)), ...ownedSupports])].slice(0, 16);
      setPlan(
        await api.supportGemPlan({
          skills,
          gems,
          maxGrade,
          capacity: free,
          ...(names.length > 0 ? { socketed: names } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(build ? { build } : {}),
          lang,
        }),
      );
    } catch (err) {
      setPlan(null);
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const pick = answer?.recommended ?? null;
  const [pobAsked, setPobAsked] = useState(false);
  const pobEnabled = Boolean(character && (pobAsked || pobOptedIn() || Boolean(character.pobImport?.xml)));

  const allOneOptions = useMemo<SupportAdviceOption[]>(() => {
    if (!answer) return [];
    const list: SupportAdviceOption[] = [];
    if (answer.recommended) list.push(answer.recommended);
    for (const alt of answer.alternatives) list.push(alt);
    return list;
  }, [answer]);

  const { data: pobData } = usePobData(pobEnabled && mode === "one" && allOneOptions.length > 0);
  const pobSupportCandidates = useMemo(
    () => (pobData && allOneOptions.length > 0 ? toPobSupportCandidates(allOneOptions, pobData, 16) : []),
    [pobData, allOneOptions],
  );
  const pobRequest = useMemo<PobRequest | null>(() => {
    if (!character || !answer || mode !== "one" || pobSupportCandidates.length === 0) return null;
    return {
      profile: character,
      mainSkill: answer.skill.name,
      supports: pobSupportCandidates,
    };
  }, [character, answer, mode, pobSupportCandidates]);

  const pobAnalysis = usePobAnalysis(
    pobRequest,
    pobEnabled && mode === "one" && pobSupportCandidates.length > 0,
    0,
    "gems",
  );

  const ranked = useMemo(() => {
    if (!pobAnalysis.result || pobAnalysis.stale || allOneOptions.length === 0) return null;
    return rankSupportsWithPob(allOneOptions, pobAnalysis.result.analysis);
  }, [pobAnalysis.result, pobAnalysis.stale, allOneOptions]);

  const topDamage = ranked && ranked.damage.length > 0 ? ranked.damage[0] : null;
  const displayedPick: (SupportAdviceOption & { reason?: string; dpsGainPct?: number }) | null = topDamage
    ? {
        ...topDamage.option,
        reason:
          pick && pick.name === topDamage.option.name
            ? pick.reason
            : t.pobPickedByDps,
        dpsGainPct: topDamage.dpsGainPct,
      }
    : pick;
  const displayedDamageAlts = topDamage ? ranked!.damage.slice(1) : [];
  const displayedUtility = topDamage
    ? ranked!.utility
    : answer
      ? answer.alternatives.map((option) => ({ option, dpsGainPct: null as number | null }))
      : [];
  const totalAlts = displayedDamageAlts.length + displayedUtility.length;

  useEffect(() => {
    if (!onPobSupportBest) return;
    if (!answer || !topDamage) {
      onPobSupportBest(null);
      return;
    }
    onPobSupportBest({
      skill: answer.skill.name,
      name: topDamage.option.name,
      dpsGainPct: Math.round(topDamage.dpsGainPct * 10) / 10,
    });
  }, [onPobSupportBest, answer, topDamage]);

  return (
    <section
      className="rounded-xl border-2 border-primary/40 bg-card p-4 sm:p-5"
      aria-labelledby="asistencia-titulo"
      data-testid="asistencia"
    >
      <h2 id="asistencia-titulo" className="flex items-center gap-2 text-lg font-semibold text-foreground">
        <Gem className="size-5 shrink-0 text-primary" aria-hidden="true" />
        {t.title}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{t.lead}</p>

      {!profile && onCreateCharacter && (
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary/50 px-3 py-2 text-sm"
          data-testid="asistencia-sin-personaje"
        >
          <span className="text-muted-foreground">{t.noCharacter}</span>
          <Button type="button" size="sm" variant="outline" onClick={onCreateCharacter} data-testid="asistencia-crear-personaje">
            <UserCheck className="size-4" aria-hidden="true" />
            {t.saveCharacter}
          </Button>
        </div>
      )}

      {profile && (
        <div className="mt-3 rounded-lg bg-secondary/50 px-3 py-2 text-sm" data-testid="asistencia-personaje">
          <label className="flex cursor-pointer items-start gap-2">
            <input
              type="checkbox"
              checked={useCharacter}
              onChange={(event) => setUseCharacter(event.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-primary"
              data-testid="asistencia-usar-personaje"
            />
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
                <UserCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
                {t.useCharacter(displayProfileValue(profile.name))}
              </span>
              {useCharacter && (
                <span className="block text-xs text-muted-foreground" data-testid="asistencia-build">
                  {hasBuildIdentity
                    ? [
                        build?.archetype ? t.buildIs(build.archetype) : null,
                        build?.core?.length ? t.coreCount(build.core.length) : null,
                        build?.discarded?.length ? t.discardedCount(build.discarded.length) : null,
                      ]
                        .filter(Boolean)
                        .join(" ")
                    : t.unknownBuild}
                </span>
              )}
            </span>
          </label>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t.whatToKnow}>
        <Button
          type="button"
          size="sm"
          variant={mode === "one" ? "secondary" : "outline"}
          aria-pressed={mode === "one"}
          onClick={() => switchMode("one")}
          data-testid="asistencia-modo-una"
        >
          {t.oneSkill}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={mode === "many" ? "secondary" : "outline"}
          aria-pressed={mode === "many"}
          onClick={() => switchMode("many")}
          data-testid="asistencia-modo-varias"
        >
          {t.manyGems}
        </Button>
      </div>

      <form
        className="mt-3 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void (mode === "one" ? askOne() : askMany());
        }}
      >
        <datalist id="asistencia-habilidades">
          {skillNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        {mode === "one" ? (
          <div>
            <Label htmlFor="asistencia-habilidad" className="text-sm text-muted-foreground">
              {t.skill}
            </Label>
            <Input
              id="asistencia-habilidad"
              list="asistencia-habilidades"
              value={skill}
              onChange={(event) => {
                setSkill(event.target.value);
                if (error) setError(null);
              }}
              placeholder={t.skillPlaceholder}
              autoComplete="off"
              className="mt-1"
              data-testid="asistencia-habilidad"
            />
          </div>
        ) : (
          <div>
            <Label htmlFor="asistencia-mis-habilidades" className="text-sm text-muted-foreground">
              {t.mySkills}
            </Label>
            <div className="mt-1 flex gap-2">
              <Input
                id="asistencia-mis-habilidades"
                list="asistencia-habilidades"
                value={draftSkill}
                onChange={(event) => {
                  setDraftSkill(event.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addSkill();
                  }
                }}
                placeholder={t.typeAndEnter}
                autoComplete="off"
                data-testid="asistencia-nueva-habilidad"
              />
              <Button type="button" variant="outline" onClick={addSkill} data-testid="asistencia-anadir-habilidad">
                {t.add}
              </Button>
            </div>
            {characterSkills.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={loadCharacterSkills}
                data-testid="asistencia-cargar-personaje"
              >
                <UserCheck className="size-4" aria-hidden="true" />
                {t.useSkillsOf(characterSkills.length, character?.name ?? "")}
              </Button>
            )}
            {mySkills.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t.yourSkills} data-testid="asistencia-lista-habilidades">
                {mySkills.map((name) => (
                  <li key={name} className="flex items-center gap-1 rounded-full bg-secondary/70 py-0.5 pl-2.5 pr-1 text-sm">
                    {name}
                    <button
                      type="button"
                      className="rounded-full p-0.5 text-muted-foreground hover:text-foreground"
                      aria-label={t.remove(name)}
                      onClick={() => setMySkills(mySkills.filter((item) => item !== name))}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {mode === "many" && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.howManyGems}>
            <span className="text-sm text-muted-foreground">{t.gemsYouHave}</span>
            {[1, 2, 3, 4, 5].map((count) => (
              <Button
                key={count}
                type="button"
                size="sm"
                variant={gems === count ? "default" : "outline"}
                aria-pressed={gems === count}
                onClick={() => setGems(count)}
                data-testid={`asistencia-gemas-${count}`}
              >
                {count}
              </Button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.gradeGroup}>
          <span className="text-sm text-muted-foreground">{mode === "one" ? t.gradeOne : t.gradeMany}</span>
          {GRADES.map((grade) => (
            <Button
              key={grade.value}
              type="button"
              size="sm"
              variant={maxGrade === grade.value ? "default" : "outline"}
              aria-pressed={maxGrade === grade.value}
              onClick={() => setMaxGrade(grade.value)}
              data-testid={`asistencia-grado-${grade.value}`}
            >
              {grade.label}
            </Button>
          ))}
        </div>

        <div>
          {mode === "one" ? (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t.roomGroup}>
              <span className="text-sm text-muted-foreground">{t.roomIn}</span>
              {ATTRIBUTES.map((attribute) => {
                const active = attributes.includes(attribute.id);
                return (
                  <Button
                    key={attribute.id}
                    type="button"
                    size="sm"
                    variant={active ? "secondary" : "outline"}
                    aria-pressed={active}
                    onClick={() => toggleAttribute(attribute.id)}
                    className={cn(active ? attribute.className : "opacity-60")}
                    data-testid={`asistencia-atributo-${attribute.id}`}
                  >
                    {active ? "✓ " : ""}
                    {t.attributes[attribute.id]}
                  </Button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label={t.freeGroup}>
              <span className="text-sm text-muted-foreground">{t.freeSlots}</span>
              {ATTRIBUTES.map((attribute) => (
                <span key={attribute.id} className="flex items-center gap-1 text-sm">
                  <span className={attribute.className}>{t.attributes[attribute.id]}</span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-7"
                    aria-label={t.oneLess(t.attributeLower[attribute.id])}
                    onClick={() => setFree({ ...free, [attribute.id]: Math.max(0, free[attribute.id] - 1) })}
                  >
                    <Minus className="size-3.5" aria-hidden="true" />
                  </Button>
                  <span className="w-4 text-center tabular-nums" data-testid={`asistencia-libres-${attribute.id}`}>
                    {free[attribute.id]}
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="size-7"
                    aria-label={t.oneMore(t.attributeLower[attribute.id])}
                    onClick={() => setFree({ ...free, [attribute.id]: Math.min(9, free[attribute.id] + 1) })}
                    data-testid={`asistencia-libres-mas-${attribute.id}`}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                  </Button>
                </span>
              ))}
            </div>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            {t.whereToSee} {mode === "one" ? t.fullExample : t.freeExample}
          </p>
        </div>

        {mode === "many" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="asistencia-puestas" className="text-xs text-muted-foreground">
                {t.socketedMany}
              </Label>
              <Input
                id="asistencia-puestas"
                value={socketed}
                onChange={(event) => setSocketed(event.target.value)}
                placeholder={t.socketedManyPlaceholder}
                className="mt-1"
                data-testid="asistencia-puestas"
              />
            </div>
            <div>
              <Label htmlFor="asistencia-nota" className="text-xs text-muted-foreground">
                {t.noteMany}
              </Label>
              <Input
                id="asistencia-nota"
                value={note}
                maxLength={200}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t.noteManyPlaceholder}
                className="mt-1"
                data-testid="asistencia-nota"
              />
            </div>
          </div>
        ) : (
          <details className="group">
            <summary className="flex min-h-9 w-fit cursor-pointer list-none items-center gap-1 py-1 text-sm text-muted-foreground hover:text-foreground">
              <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              {t.refine}
            </summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="asistencia-puestas" className="text-xs text-muted-foreground">
                  {t.socketedOne}
                </Label>
                <Input
                  id="asistencia-puestas"
                  value={socketed}
                  onChange={(event) => setSocketed(event.target.value)}
                  placeholder={t.socketedOnePlaceholder}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="asistencia-nota" className="text-xs text-muted-foreground">
                  {t.noteOne}
                </Label>
                <Input
                  id="asistencia-nota"
                  value={note}
                  maxLength={200}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={t.noteOnePlaceholder}
                  className="mt-1"
                  data-testid="asistencia-nota"
                />
              </div>
            </div>
          </details>
        )}

        {error && (
          <p className="text-sm text-rose-300" role="alert" data-testid="asistencia-error">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} data-testid="asistencia-preguntar">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
          {mode === "one" ? t.askOne : t.askMany}
        </Button>
      </form>

      {mode === "one" && answer && (
        <div className="mt-4 border-t border-border pt-4" data-testid="asistencia-resultado" aria-live="polite">
          {answer.sockets && (
            <div className="mb-3 rounded-lg border border-primary/30 bg-primary/[0.06] px-3 py-2 text-sm" data-testid="asistencia-engarza">
              <p className="font-semibold text-foreground">{t.socketsTitle[answer.sockets.kind](answer.skill.name)}</p>
              <p className="mt-0.5 leading-relaxed text-foreground/90">
                {t.socketsBody[answer.sockets.kind]}
                {answer.sockets.cost && ` ${answer.sockets.cost}.`}
              </p>
              {answer.sockets.options
                .filter((option) => option.fits)
                .slice(0, 1)
                .map((option) => (
                  <p key={option.name} className="mt-1.5 leading-relaxed text-foreground/90" data-testid="asistencia-engarza-encaja">
                    {t.socketsFits} <span className="font-semibold text-primary">
                      <GameIcon name={option.name} />
                      {option.name}
                    </span>. {option.description}
                  </p>
                ))}
              {answer.sockets.options.length > 0 && (
                <details className="group mt-2">
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-muted-foreground hover:text-foreground">
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                    {t.socketsAll(answer.sockets.options.length)}
                  </summary>
                  <ul className="mt-2 space-y-1.5" data-testid="asistencia-engarza-lista">
                    {answer.sockets.options.map((option) => (
                      <li key={option.name}>
                        <span className="font-semibold text-foreground">
                          <GameIcon name={option.name} />
                          {option.name}
                        </span>
                        <span className="block text-muted-foreground">{option.description}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          {displayedPick ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-semibold text-foreground" data-testid="asistencia-elegida">
                  {t.inSkill} {answer.skill.name}
                  {t.put}{" "}
                  <span className="text-primary">
                    <GameIcon name={displayedPick.name} />
                    {displayedPick.name}
                  </span>
                </p>
                {typeof displayedPick.dpsGainPct === "number" && (
                  <span
                    className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-emerald-300"
                    data-testid="asistencia-pob-ganancia"
                  >
                    {t.pobGain(formatDpsGain(displayedPick.dpsGainPct, lang))}
                  </span>
                )}
              </div>
              {character && !pobEnabled && allOneOptions.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    rememberPobOptIn();
                    setPobAsked(true);
                  }}
                  data-testid="asistencia-medir-pob"
                >
                  {t.pobMeasure}
                </Button>
              )}
              {pobEnabled && pobAnalysis.busy && pobSupportCandidates.length > 0 && (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="asistencia-pob-calculando">
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  {t.pobCalculating}
                </p>
              )}
              {pobEnabled && pobAnalysis.error && (
                <p className="mt-1 text-xs text-amber-200">{t.pobError}</p>
              )}
              {displayedPick.reason && (
                <p className="mt-1 text-sm leading-relaxed text-foreground/90">{displayedPick.reason}</p>
              )}
              <OptionDetails option={displayedPick} t={t} />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={busy}
                onClick={() => void askOne(alreadyOwned(answer.skill.name, displayedPick.name))}
                data-testid="asistencia-ya-la-tengo"
              >
                {t.alreadyHave}
              </Button>
              {totalAlts > 0 && (
                <details className="group mt-3">
                  <summary className="flex cursor-pointer list-none items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                    {t.others(totalAlts)}
                  </summary>
                  <ul className="mt-2 space-y-1.5 text-sm" data-testid="asistencia-otras">
                    {displayedDamageAlts.map((entry) => (
                      <li key={entry.option.name}>
                        <span className="font-semibold text-foreground">
                          <GameIcon name={entry.option.name} />
                          {entry.option.name}
                        </span>{" "}
                        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-300">
                          {t.pobGain(formatDpsGain(entry.dpsGainPct, lang))}
                        </span>{" "}
                        <span className="text-xs text-muted-foreground">({t.attributeLower[entry.option.attribute]})</span>
                        <span className="block text-muted-foreground">{entry.option.effects[0] ?? entry.option.description}</span>
                      </li>
                    ))}
                  </ul>
                  {displayedUtility.length > 0 && (
                    <div className="mt-3" data-testid="asistencia-utilidad">
                      {topDamage && (
                        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          {t.pobUtilityGroup(displayedUtility.length)}
                        </p>
                      )}
                      <ul className="space-y-1.5 text-sm">
                        {displayedUtility.map((entry) => (
                          <li key={entry.option.name}>
                            <span className="font-semibold text-foreground">
                              <GameIcon name={entry.option.name} />
                              {entry.option.name}
                            </span>{" "}
                            <span className="text-xs text-muted-foreground">({t.attributeLower[entry.option.attribute]})</span>
                            <span className="block text-muted-foreground">{entry.option.effects[0] ?? entry.option.description}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </details>
              )}
            </>
          ) : (
            <p className="text-sm text-foreground/90" data-testid="asistencia-ninguna">
              {t.none(answer.skill.name)}
            </p>
          )}
          <Footer
            mode={answer.mode}
            aiRole={t.aiRoleOne}
            fallbackReason={answer.fallbackReason}
            source={answer.source}
            patch={answer.patch}
            fetchedAt={answer.fetchedAt}
            hasPick={pick !== null}
            t={t}
          />
        </div>
      )}

      {mode === "many" && plan && (
        <div className="mt-4 border-t border-border pt-4" data-testid="asistencia-reparto" aria-live="polite">
          {plan.assignments.length > 0 ? (
            <ol className="space-y-3">
              {plan.assignments.map((item, index) => (
                <li key={`${item.skill}-${item.support.name}`} data-testid="asistencia-reparto-linea">
                  <p className="text-base font-semibold text-foreground">
                    {index + 1}. <span className="text-primary">
                      <GameIcon name={item.support.name} />
                      {item.support.name}
                    </span> {t.inSkillMany} {item.skill}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-foreground/90">{item.reason}</p>
                  <OptionDetails option={item.support} t={t} />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    disabled={busy}
                    onClick={() => void askMany(alreadyOwned(item.skill, item.support.name))}
                    data-testid="asistencia-reparto-ya-la-tengo"
                  >
                    {t.alreadyHaveMany}
                  </Button>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-foreground/90">
              {t.noneMany}
            </p>
          )}
          {plan.sockets.map((item) => (
            <p key={item.skill} className="mt-3 text-sm text-foreground/90" data-testid="asistencia-reparto-engarza">
              {t.socketsLine[item.kind](item.skill)}
            </p>
          ))}
          {plan.leftover > 0 && plan.assignments.length > 0 && (
            <p className="mt-3 text-sm text-amber-200" data-testid="asistencia-sobran">
              {t.leftover(plan.leftover)}
            </p>
          )}
          {plan.unknownSkills.length > 0 && (
            <p className="mt-2 text-sm text-amber-200" data-testid="asistencia-desconocidas">
              {t.unknown(plan.unknownSkills.map((name) => quoted(name, lang)).join(", "))}
            </p>
          )}
          <Footer
            mode={plan.mode}
            aiRole={t.aiRoleMany}
            fallbackReason={plan.fallbackReason}
            source={plan.source}
            patch={plan.patch}
            fetchedAt={plan.fetchedAt}
            hasPick={plan.assignments.length > 0}
            t={t}
          />
        </div>
      )}
    </section>
  );
}
