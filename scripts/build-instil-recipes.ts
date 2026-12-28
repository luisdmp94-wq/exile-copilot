/**
 * Genera `server/data/instilRecipes.json` con las 963 recetas oficiales de ungir
 * amuletos en Path of Exile 2 (orden exacto de las 3 emociones líquidas desde
 * PoB2 0.28.0 `tree.lua` + nombres y efectos ES/EN desde `tree.json` 1.0.1 / 1.0.1.2.2
 * + nombres oficiales ES/EN de las 13 emociones líquidas desde `craftingEmotionData.ts`).
 *
 * Uso (offline):
 *   npx tsx scripts/build-instil-recipes.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { EMOTION_DATA, EMOTION_DATA_PATCH } from "../shared/craftingEmotionData.js";
import type { InstilEmotionInfo, InstilRecipeEntry, InstilRecipesCatalog } from "../shared/instilLookup.js";

const MAIN_REPO = "C:/Users/Luisd/Documents/kimi/workspace/exile-copilot";
const OV_ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT_FILE = join(OV_ROOT, "server/data/instilRecipes.json");

const EMOTION_RANK: ReadonlyArray<{ id: string; enName: string }> = [
  { id: "Ire", enName: "Diluted Liquid Ire" },
  { id: "Guilt", enName: "Diluted Liquid Guilt" },
  { id: "Greed", enName: "Diluted Liquid Greed" },
  { id: "Paranoia", enName: "Liquid Paranoia" },
  { id: "Envy", enName: "Liquid Envy" },
  { id: "Disgust", enName: "Liquid Disgust" },
  { id: "Despair", enName: "Liquid Despair" },
  { id: "Fear", enName: "Concentrated Liquid Fear" },
  { id: "Suffering", enName: "Concentrated Liquid Suffering" },
  { id: "Isolation", enName: "Concentrated Liquid Isolation" },
  { id: "Melancholy", enName: "Potent Liquid Melancholy" },
  { id: "Ferocity", enName: "Potent Liquid Ferocity" },
  { id: "Contempt", enName: "Potent Liquid Contempt" },
];

function main(): void {
  const emotionByEn = new Map(EMOTION_DATA.map((e) => [e.name.en, e]));
  const emotions: InstilEmotionInfo[] = EMOTION_RANK.map((item, idx) => {
    const found = emotionByEn.get(item.enName);
    if (!found) throw new Error(`Falta la emoción líquida «${item.enName}» en craftingEmotionData.ts`);
    return {
      id: item.id,
      en: found.name.en,
      es: found.name.es,
      rank: idx + 1,
    };
  });
  const validEmotionIds = new Set(emotions.map((e) => e.id));

  const eng = JSON.parse(
    gunzipSync(readFileSync(join(MAIN_REPO, "server/data/pob/engine.json.gz"))).toString("utf8"),
  ) as { files: Record<string, string> };
  const treeLua = eng.files["src/TreeData/1_0/tree.lua"];
  if (!treeLua) throw new Error("No se encuentra src/TreeData/1_0/tree.lua en engine.json.gz");

  type TreeNode = { nameEn?: string; nameEs?: string; statsEn?: string[]; statsEs?: string[] };
  const tree = JSON.parse(
    readFileSync(join(MAIN_REPO, "server/data/passives/tree.json"), "utf8"),
  ) as { source?: { commitMessage?: string }; nodes: Record<string, TreeNode> };

  const blockRe = /\[(\d+)\]=\{([\s\S]*?)\n\t\t\},/g;
  const recipes: InstilRecipeEntry[] = [];
  const seenOrdered = new Set<string>();
  const seenSorted = new Set<string>();
  let orderMatters = false;
  let missingEs = 0;

  let bm: RegExpExecArray | null;
  while ((bm = blockRe.exec(treeLua))) {
    const body = bm[2]!;
    const rm = /recipe=\{\s*\[1\]="([^"]+)",\s*\[2\]="([^"]+)",\s*\[3\]="([^"]+)"\s*\}/.exec(body);
    if (!rm) continue;
    const e1 = rm[1]!;
    const e2 = rm[2]!;
    const e3 = rm[3]!;
    if (!validEmotionIds.has(e1) || !validEmotionIds.has(e2) || !validEmotionIds.has(e3)) {
      throw new Error(`Emoción desconocida en receta: ${e1}, ${e2}, ${e3}`);
    }
    const sm = /skill=(\d+)/.exec(body);
    const skillId = sm ? Number(sm[1]) : Number(bm[1]);
    const node = tree.nodes[String(skillId)];
    if (!node) throw new Error(`Nodo ${skillId} no existe en tree.json`);
    const en = node.nameEn ?? "";
    const es = node.nameEs ?? en;
    const statsEn = node.statsEn ?? [];
    const statsEs = node.statsEs ?? statsEn;
    if (!node.nameEs || (statsEn.length > 0 && !node.statsEs?.length)) missingEs++;

    const orderedKey = `${e1}|${e2}|${e3}`;
    const sortedKey = [e1, e2, e3].sort().join("|");
    if (seenOrdered.has(orderedKey)) throw new Error(`Receta ordenada duplicada: ${orderedKey}`);
    seenOrdered.add(orderedKey);
    if (seenSorted.has(sortedKey)) orderMatters = true;
    seenSorted.add(sortedKey);

    recipes.push({
      skillId,
      en,
      es,
      statsEn,
      statsEs,
      emotions: [e1, e2, e3],
    });
  }

  recipes.sort((a, b) => a.es.localeCompare(b.es, "es"));

  const catalog: InstilRecipesCatalog = {
    version: EMOTION_DATA_PATCH,
    treeVersion: tree.source?.commitMessage ?? "1.0.1",
    orderMatters,
    emotions,
    recipes,
  };

  writeFileSync(OUT_FILE, JSON.stringify(catalog), "utf8");
  const kb = (Buffer.byteLength(JSON.stringify(catalog), "utf8") / 1024).toFixed(1);
  console.log(
    `[instil-recipes] ${catalog.version} / árbol ${catalog.treeVersion}: ${recipes.length} recetas, ${emotions.length} emociones, orderMatters=${orderMatters}, sin español=${missingEs} → ${kb} KB`,
  );
}

main();
