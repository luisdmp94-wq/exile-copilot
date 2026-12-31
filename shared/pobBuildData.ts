import type { ItemTranslations } from "./itemTranslation.js";
import type { TreeGraph } from "./passiveTree.js";
import type { PobBuildData, PobClassInfo, PobGemInfo } from "./pobBuild.js";

/** `server/data/pob/gems.json`: los niveles repetidos van en una tabla aparte. */
export interface PobGemsFile {
  levelTables: number[][];
  gems: Array<Omit<PobGemInfo, "levels"> & { levels: number[] | number }>;
  spanish: Record<string, string>;
}

/** Los archivos de `server/data/pob` y el árbol, como los pide `pobXmlForProfile`. Lo usan la web y el servidor. */
export function pobBuildDataFrom(files: {
  classes: PobClassInfo[];
  gems: PobGemsFile;
  treeVersion: string;
  translations: ItemTranslations;
  graph: TreeGraph;
}): PobBuildData {
  const { graph } = files;
  return {
    treeVersion: files.treeVersion,
    classes: files.classes,
    gems: files.gems.gems.map((gem) => ({
      ...gem,
      levels: Array.isArray(gem.levels) ? gem.levels : (files.gems.levelTables[gem.levels] ?? [0]),
    })),
    spanishGems: files.gems.spanish,
    resolveNode: (ref: string) => graph.keyById.get(ref) ?? (ref in graph.data.nodes ? ref : null),
    itemTranslations: files.translations,
  };
}
