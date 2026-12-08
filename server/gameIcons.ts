/**
 * La lista de iconos del juego que el servidor manda a la web (8-12-2026).
 *
 * Sale de `server/data/itemIcons.json`, que escribe `npm run data:icons`
 * (`scripts/build-item-icons.ts`). Si el archivo falta o está roto, la lista va
 * vacía y la web se queda como estaba, sin iconos: nunca se inventa una
 * dirección.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { GAME_IMAGE_PATH, type GameIconsResponse } from "../shared/gameIcons.js";

const ItemIconsFileSchema = z.object({
  source: z.string(),
  patch: z.string(),
  fetchedAt: z.string(),
  icons: z.array(
    z.object({
      en: z.string().min(1),
      es: z.string().min(1).nullable(),
      image: z.string().regex(GAME_IMAGE_PATH),
      kind: z.string(),
    }),
  ),
});

let cache: GameIconsResponse | undefined;

export function loadGameIcons(): GameIconsResponse {
  if (cache !== undefined) return cache;
  try {
    const raw = readFileSync(fileURLToPath(new URL("./data/itemIcons.json", import.meta.url)), "utf8");
    const file = ItemIconsFileSchema.parse(JSON.parse(raw) as unknown);
    cache = { icons: file.icons.map((icon) => [icon.en, icon.es, icon.image]) };
  } catch {
    cache = { icons: [] };
  }
  return cache;
}
