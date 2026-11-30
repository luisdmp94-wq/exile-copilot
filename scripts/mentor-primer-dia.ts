/**
 * Las 30 preguntas del primer día (plan de lanzamiento, paso 3, 30-11-2026).
 *
 * Qué contesta el Mentor a cada una, sin servidor: primero como visitante sin
 * personaje y después con el personaje de ejemplo («Cargar ejemplo»). Solo con
 * reglas es gratis y se puede repetir las veces que haga falta.
 *
 * Uso:
 *   npx tsx scripts/mentor-primer-dia.ts                 (las dos tandas, sin IA)
 *   npx tsx scripts/mentor-primer-dia.ts --visitante     (solo sin personaje)
 *   npx tsx scripts/mentor-primer-dia.ts --ejemplo       (solo con el ejemplo)
 *   npx tsx scripts/mentor-primer-dia.ts --solo 13,20    (solo esas preguntas)
 *   npx tsx scripts/mentor-primer-dia.ts --parafrasis    (el control de 20 dichas con otras palabras)
 *   MEDIR_SALIDA=salida.json npx tsx scripts/mentor-primer-dia.ts
 *
 * Con la IA del `.env` (GASTA CUPO: como mucho dos pasadas al día; cada tanda
 * son unas 30 respuestas redactadas y espera 20 s entre preguntas):
 *   npx tsx scripts/mentor-primer-dia.ts --con-ia --visitante
 */
import { readFileSync, writeFileSync } from "node:fs";
import { loadEnglishGemLocale } from "../server/advice/gemLocale.js";
import { loadPassiveTree } from "../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../server/advice/supportGemAdvisor.js";
import { loadConfig } from "../server/config.js";
import { createDatabase } from "../server/db/database.js";
import { loadLocalEnvironment } from "../server/env.js";
import { loadGuideKnowledge } from "../server/mentor/guideKnowledge.js";
import { createMentorDecisionSelector } from "../server/mentor/mentorAi.js";
import { answerMentorQuery } from "../server/mentor/mentorService.js";
import { PoeNinjaClient, PriceService } from "../server/services/poeninja.js";
import { CharacterProfileSchema, RecommendationMemorySchema } from "../shared/domain.js";
import { visitorProfile } from "../shared/visitorProfile.js";
import { PRIMER_DIA_PARAFRASIS } from "./primerDiaParafrasis.js";
import { PRIMER_DIA } from "./primerDiaPreguntas.js";

const args = process.argv.slice(2);
const conIa = args.includes("--con-ia");
/** El control de paráfrasis: mismas preguntas, otras palabras. Se numeran P1 a P20. */
const parafrasis = args.includes("--parafrasis");
const preguntas: readonly string[] = parafrasis ? PRIMER_DIA_PARAFRASIS.map((entry) => entry.pregunta) : PRIMER_DIA;
const soloAt = args.indexOf("--solo");
const solo = soloAt >= 0 ? new Set((args[soloAt + 1] ?? "").split(",").map(Number)) : null;
const tandas = [
  ...(args.includes("--ejemplo") ? [] : (["visitante"] as const)),
  ...(args.includes("--visitante") ? [] : (["ejemplo"] as const)),
];

// Sin --con-ia la configuración va vacía: ni clave ni IA, diga lo que diga el `.env`.
if (conIa) loadLocalEnvironment();
const config = { ...loadConfig(conIa ? process.env : {}), poeNinjaOffline: true };
const selector = conIa ? createMentorDecisionSelector(config) : null;
if (conIa && selector === null) {
  console.error("No hay IA configurada en el .env (MENTOR_AI_ENABLED y la clave): no se mide nada.");
  process.exit(1);
}
const ESPERA_IA_MS = Number(process.env.MEDIR_ESPERA_MS ?? 20000);

const gems = { data: loadGemData(), locale: loadEnglishGemLocale() };
const deps = {
  priceService: new PriceService(new PoeNinjaClient({ db: createDatabase(":memory:"), config })),
  selector,
  gems,
  tree: { tree: loadPassiveTree(), gems: gems.data, locale: gems.locale },
  guides: loadGuideKnowledge(),
};
const memory = RecommendationMemorySchema.parse({
  revision: "journal-memory-v1:0000000000000000",
  primaryEntry: null,
  recentCompleted: [],
});
const ejemplo = CharacterProfileSchema.parse(
  JSON.parse(readFileSync(new URL("../server/fixtures/demoSnapshot.json", import.meta.url), "utf8")),
);

const filas: Array<{
  id: string;
  tanda: string;
  question: string;
  intent: string;
  responseMode: string;
  model: string | null;
  fallbackReason: string | null;
  answer: string;
}> = [];
for (const tanda of tandas) {
  console.log(`\n================ ${tanda.toUpperCase()} ================`);
  for (const [index, question] of preguntas.entries()) {
    const numero = index + 1;
    if (solo && !solo.has(numero)) continue;
    const profile = tanda === "visitante" ? visitorProfile("0.5.5", "") : ejemplo;
    const answer = await answerMentorQuery(
      {
        question,
        profile,
        budget: null,
        goal: { kind: "balanced" },
        league: profile.league,
        patch: profile.patch,
        memory,
        ...(tanda === "visitante" ? { gameOnly: true } : {}),
        lang: "es",
      },
      deps,
    );
    filas.push({
      id: `${tanda}.${parafrasis ? "P" : ""}${numero}`,
      tanda,
      question,
      intent: answer.intent,
      responseMode: answer.responseMode ?? "rules",
      model: answer.model ?? null,
      fallbackReason: answer.fallbackReason ?? null,
      answer: answer.answer,
    });
    const how = conIa ? ` · ${answer.responseMode}${answer.model ? ` ${answer.model}` : ""}${answer.fallbackReason ? ` (${answer.fallbackReason})` : ""}` : "";
    console.log(`\n▶ ${numero}. ${question}\n  [${answer.intent}${how}] ${answer.answer.replace(/\n/g, "\n  ")}`);
    // Se guarda tras cada respuesta: una pasada con IA cortada a medias no se pierde.
    if (process.env.MEDIR_SALIDA) writeFileSync(process.env.MEDIR_SALIDA, `${JSON.stringify(filas, null, 2)}\n`);
    if (conIa && answer.model) await new Promise((resolve) => setTimeout(resolve, ESPERA_IA_MS));
  }
}
process.exit(0);
