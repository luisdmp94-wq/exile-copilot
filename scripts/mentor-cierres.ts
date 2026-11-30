/**
 * Las preguntas de cierre del Mentor, sobre las respuestas con IA ya guardadas
 * en docs/mediciones/. Gratis: no llama a la IA ni al servidor.
 *
 *   npx tsx scripts/mentor-cierres.ts            la cuenta y, uno a uno, qué hace el filtro
 *   npx tsx scripts/mentor-cierres.ts --json     los cierres, en JSON (para puntuarlos)
 *
 * Se miran los cierres que pasaban los filtros que ya había (no es una oferta,
 * no pregunta lo que el Mentor ya sabe): las respuestas viejas se guardaron con
 * filtros anteriores, por eso se vuelven a pasar. Las notas («bien», «flojo»,
 * «fuera») están en docs/mediciones/paso-3/cierres-notas.json y se pusieron a
 * mano ANTES de escribir el filtro nuevo.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { asksIfAlreadyDone, asksWhatIsKnown, isOffer, strayClosing } from "../server/mentor/mentorWriter.js";

interface Saved {
  id?: string;
  question?: string;
  responseMode?: string;
  answer?: string;
}

interface SavedClosing {
  file: string;
  id: string;
  question: string;
  /** Las frases enseñadas encima del cierre (sin la entrada de la IA, que ya no sale). */
  cards: string;
  closing: string;
}

type Nota = "bien" | "flojo" | "fuera";

const ROOT = join(process.cwd(), "docs", "mediciones");
const NOTES = join(ROOT, "paso-3", "cierres-notas.json");
/** Las pasadas hechas con las instrucciones de hoy (28 y 30-11). Las demás son más viejas. */
const RECENT = /^paso-3\/(?:con-ia|regresion)|28-11/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : name.endsWith(".json") ? [path] : [];
  });
}

/**
 * Las frases enseñadas: las de viñeta. Desde el 30-11-2026 una o dos frases
 * salen como párrafos, sin viñeta y sin entrada: entonces es todo lo de encima.
 */
function cardsOf(parts: string[]): string {
  const lines = parts.join("\n").split("\n");
  const bullets = lines.filter((line) => line.startsWith("•"));
  return (bullets.length > 0 ? bullets : lines).join("\n");
}

function savedClosings(): SavedClosing[] {
  const found: SavedClosing[] = [];
  for (const path of files(ROOT).sort()) {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    if (!Array.isArray(parsed)) continue;
    for (const row of parsed as Saved[]) {
      if (row.responseMode !== "ai" || typeof row.answer !== "string") continue;
      const parts = row.answer.trim().split(/\n\n+/);
      const last = (parts.at(-1) ?? "").trim();
      if (parts.length < 2 || !last.endsWith("?") || last.startsWith("•")) continue;
      if (isOffer(last) || asksWhatIsKnown(last)) continue;
      found.push({
        file: relative(ROOT, path).replace(/\\/g, "/"),
        id: row.id ?? "?",
        question: row.question ?? "",
        cards: cardsOf(parts.slice(0, -1)),
        closing: last,
      });
    }
  }
  return found;
}

const closings = savedClosings();
if (process.argv.includes("--json")) {
  console.log(JSON.stringify(closings, null, 2));
} else {
  const notes = new Map<string, Nota>(
    existsSync(NOTES)
      ? (JSON.parse(readFileSync(NOTES, "utf8")) as Array<{ archivo: string; id: string; nota: Nota }>).map((row) => [
          `${row.archivo} ${row.id}`,
          row.nota,
        ])
      : [],
  );
  const count = { recientes: new Map<string, number>(), viejas: new Map<string, number>() };
  for (const entry of closings) {
    const nota = notes.get(`${entry.file} ${entry.id}`) ?? "sin nota";
    const why = asksIfAlreadyDone(entry.closing)
      ? "ya-hecho"
      : strayClosing(entry.closing, `${entry.question}\n${entry.cards}`)
        ? "otro-tema"
        : "";
    const group = RECENT.test(entry.file) ? count.recientes : count.viejas;
    const key = `${nota} · ${why ? "se borra" : "sale"}`;
    group.set(key, (group.get(key) ?? 0) + 1);
    console.log(`${nota.padEnd(6)} ${(why || "sale").padEnd(10)} ${entry.file} ${entry.id}\n    P: ${entry.question}\n    C: ${entry.closing}`);
  }
  for (const [name, group] of Object.entries(count)) {
    console.log(`\n${name}:`);
    for (const key of [...group.keys()].sort()) console.log(`  ${key}: ${group.get(key)}`);
  }
  console.log(`\n${closings.length} cierres.`);
}
