/**
 * Lo que hace falta para escribir la build de PoB2 de un personaje: clases,
 * gemas y el árbol. Se carga aparte (unos 200 KB) solo cuando se usa.
 */
import type { ItemTranslations } from "@shared/itemTranslation.js";
import type { PobBuildData } from "@shared/pobBuild.js";
import { pobBuildDataFrom, type PobGemsFile } from "@shared/pobBuildData.js";
import type { PobBundleMeta } from "./pobTypes";
import { loadPassiveGraph } from "@/lib/passiveTreeData";

export interface LoadedPobData extends PobBuildData {
  meta: PobBundleMeta;
}

let dataPromise: Promise<LoadedPobData> | null = null;

export function loadPobData(): Promise<LoadedPobData> {
  dataPromise ??= Promise.all([
    import("../../server/data/pob/classes.json"),
    import("../../server/data/pob/gems.json"),
    import("../../server/data/pob/meta.json"),
    import("../../server/data/pob/item-translations.json"),
    loadPassiveGraph(),
  ]).then(([classes, gems, meta, translations, graph]) => ({
    meta: meta.default as PobBundleMeta,
    ...pobBuildDataFrom({
      classes: classes.default,
      gems: gems.default as unknown as PobGemsFile,
      treeVersion: (meta.default as PobBundleMeta).treeVersion,
      translations: translations.default as ItemTranslations,
      graph,
    }),
  }));
  dataPromise.catch(() => {
    dataPromise = null;
  });
  return dataPromise;
}
