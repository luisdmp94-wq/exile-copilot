/**
 * Qué notables (y claves) son nuevos en el árbol de la 1.0: los que no estaban
 * en el árbol anterior, por su nombre en inglés. El Mentor lo dice al hablar de
 * los notables de una mecánica («¿qué pasivas nuevas de veneno pruebo?»).
 *
 * El árbol anterior sale de git: el `tree.json` de antes del árbol de la 1.0.
 * Uso: npx tsx scripts/build-new-notables.ts [ref-del-árbol-anterior]
 * Escribe `server/data/passives/newNotables.json`. Proceso OFFLINE.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TREE = "server/data/passives/tree.json";
// fb69ace puso el árbol de la 1.0; el de antes es el 0.5.5.
const oldRef = process.argv[2] ?? "fb69ace^";

interface TreeFile {
  source: { commitMessage?: string };
  nodes: Record<string, { kind: string; nameEn?: string }> | Array<{ kind: string; nameEn?: string }>;
}
const notableNames = (tree: TreeFile) =>
  (Array.isArray(tree.nodes) ? tree.nodes : Object.values(tree.nodes))
    .filter((node) => (node.kind === "notable" || node.kind === "keystone") && node.nameEn)
    .map((node) => node.nameEn!);

const before = JSON.parse(execFileSync("git", ["show", `${oldRef}:${TREE}`], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })) as TreeFile;
const now = JSON.parse(readFileSync(`${ROOT}/${TREE}`, "utf8")) as TreeFile;
const old = new Set(notableNames(before));
const added = [...new Set(notableNames(now).filter((name) => !old.has(name)))].sort();

writeFileSync(
  `${ROOT}/server/data/passives/newNotables.json`,
  `${JSON.stringify({ before: before.source.commitMessage ?? oldRef, now: now.source.commitMessage ?? "", added }, null, 2)}\n`,
);
console.log(`${added.length} notables nuevos (${before.source.commitMessage} → ${now.source.commitMessage}).`);
