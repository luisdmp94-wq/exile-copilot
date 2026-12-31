import catalogUrl from "../../server/data/craftingInspector.json?url";
import type { CraftingInspectorCatalog } from "@shared/craftingInspectorCatalog.js";

/**
 * Catálogo bilingüe de modificadores, grados, pesos y monedas del parche 1.0.
 * Se descarga solo cuando el jugador abre el inspector en Crafting y queda en memoria.
 */
let catalogPromise: Promise<CraftingInspectorCatalog> | null = null;

export function loadCraftingInspectorCatalog(): Promise<CraftingInspectorCatalog> {
  catalogPromise ??= fetch(catalogUrl).then(async (response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as CraftingInspectorCatalog;
  });
  catalogPromise.catch(() => {
    catalogPromise = null;
  });
  return catalogPromise;
}
