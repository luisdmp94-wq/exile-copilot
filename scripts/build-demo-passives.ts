/**
 * Las pasivas del personaje de ejemplo («Cargar ejemplo»), 30-11-2026.
 *
 * El ejemplo traía seis pasivas escritas a mano («Sharpshooter», «Rapid
 * Assault»…) que no son nodos del árbol de PoE2: la tarjeta «Tu árbol de
 * pasivas» le decía «No he sabido leer tus 6 pasivas» a todo el que probaba
 * la web con el ejemplo.
 *
 * Este script le da un árbol de verdad con las reglas de la propia web: desde
 * el inicio de su clase, coge una y otra vez el primer notable que propone el
 * consejero del árbol para lo que usa (y, cada tres, el de defensa), hasta
 * gastar los puntos. No decide nada a mano: si cambian el árbol o las reglas,
 * se repite y sale el árbol que tocaría.
 *
 * Uso: npx tsx scripts/build-demo-passives.ts [puntos]   (58 si no se dice)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnglishGemLocale } from "../server/advice/gemLocale.js";
import { advisePassiveTree, loadPassiveTree } from "../server/advice/passiveTreeAdvisor.js";
import { loadGemData } from "../server/advice/supportGemAdvisor.js";
import { CharacterProfileSchema } from "../shared/domain.js";
import { treeRequestFromProfile } from "../shared/passiveTreeRequest.js";
import { buildTreeGraph, classStartFor, treeForClass } from "../shared/passiveTree.js";

const POINTS = Number(process.argv[2] ?? 58);
const path = fileURLToPath(new URL("../server/fixtures/demoSnapshot.json", import.meta.url));
const raw = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
const tree = loadPassiveTree();
const knowledge = { tree, gems: loadGemData(), locale: loadEnglishGemLocale() };

const base = CharacterProfileSchema.parse(raw);
const start = classStartFor(buildTreeGraph(treeForClass(tree, base.characterClass)), base.characterClass);
if (!start) throw new Error(`No encuentro el inicio de la clase «${base.characterClass}» en el árbol.`);

const taken: string[] = [start];
const picked: string[] = [];
for (let turn = 0; turn < 200; turn += 1) {
  const profile = CharacterProfileSchema.parse({ ...raw, passives: { allocated: taken.map((ref) => ({ ref, isOfficialId: false })) } });
  const advice = advisePassiveTree(knowledge, treeRequestFromProfile(profile, "es"));
  const wantDefence = turn % 3 === 2 && advice.defence !== null;
  const next = wantDefence ? advice.defence : (advice.offence[0] ?? advice.defence);
  if (!next) break;
  const fresh = next.path.filter((key) => !taken.includes(key));
  // El inicio de clase no gasta punto.
  if (taken.length - 1 + fresh.length > POINTS) break;
  taken.push(...fresh);
  picked.push(`${next.name} (${next.points} puntos, ${next.kind === "defence" ? "defensa" : "daño"}): ${next.stats.join(" / ")}`);
}

// Solo se cambia el bloque de pasivas: el resto del archivo queda como estaba, letra a letra.
const text = readFileSync(path, "utf8");
const block = /"passives": \{\s*"allocated": \[[\s\S]*?\]\s*\}/;
if (!block.test(text)) throw new Error("No encuentro el bloque de pasivas en el ejemplo.");
const eol = text.includes("\r\n") ? "\r\n" : "\n";
const lines = taken.map((ref) => `      { "ref": ${JSON.stringify(ref)}, "isOfficialId": false }`).join(`,${eol}`);
writeFileSync(path, text.replace(block, `"passives": {${eol}    "allocated": [${eol}${lines}${eol}    ]${eol}  }`));
console.log(`${taken.length - 1} puntos gastados de ${POINTS}, ${picked.length} notables:`);
for (const line of picked) console.log(`  · ${line}`);
