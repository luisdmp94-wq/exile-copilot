/**
 * Qué contesta el Mentor a quien NO tiene personaje (solo reglas, sin IA y sin
 * servidor). Sirve para elegir las preguntas de ejemplo de la portada y para
 * repasar las «preguntas del primer día» del plan de lanzamiento.
 *
 * Uso:
 *   npx tsx scripts/mentor-visitante.ts                 (las preguntas de serie)
 *   npx tsx scripts/mentor-visitante.ts "¿qué es X?"    (una o varias, entre comillas)
 *   npx tsx scripts/mentor-visitante.ts --en "…"        (con la web en inglés)
 */
import { loadEnglishGemLocale } from "../server/advice/gemLocale.js";
import { loadPassiveTree } from "../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../server/config.js";
import { createDatabase } from "../server/db/database.js";
import { loadGuideKnowledge } from "../server/mentor/guideKnowledge.js";
import { answerMentorQuery } from "../server/mentor/mentorService.js";
import { PoeNinjaClient, PriceService } from "../server/services/poeninja.js";
import { RecommendationMemorySchema } from "../shared/domain.js";
import { visitorProfile } from "../shared/visitorProfile.js";

const SERIE = [
  "¿Qué habilidad me cojo?",
  "¿Qué build me hago para empezar?",
  "¿Qué clase es mejor para empezar?",
  "¿Qué es el espíritu?",
  "¿En qué gasto un Orbe exaltado?",
  "¿Cuándo elijo la ascendencia?",
  "¿Cómo subo las resistencias?",
  "¿Qué gema de asistencia le pongo a Bola de fuego?",
  "¿Cómo mato al jefe del acto 1?",
  "¿Por qué muero tanto?",
  "¿Qué mejoro ahora?",
  "hola",
];

const args = process.argv.slice(2);
const lang = args.includes("--en") ? "en" : "es";
const questions = args.filter((arg) => arg !== "--en");
const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const config = { ...loadConfig({}), poeNinjaOffline: true };
const deps = {
  priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
  selector: null,
  gems,
  tree: { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale },
  guides: loadGuideKnowledge(),
};
const memory = RecommendationMemorySchema.parse({
  revision: "journal-memory-v1:0000000000000000",
  primaryEntry: null,
  recentCompleted: [],
});

for (const question of questions.length > 0 ? questions : SERIE) {
  const answer = await answerMentorQuery(
    {
      question,
      profile: visitorProfile("0.5.5", ""),
      budget: null,
      goal: { kind: "balanced" },
      league: "",
      patch: "0.5.5",
      memory,
      gameOnly: true,
      lang,
    },
    deps,
  );
  console.log(`\n▶ ${question}\n  [${answer.intent}] ${answer.answer.replace(/\n/g, "\n  ")}`);
}
