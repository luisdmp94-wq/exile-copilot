import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  buildSwapCandidates,
  formatDpsGain,
  rankSupportsWithPob,
  summarizeSupportChanges,
  toPobSupportCandidates,
} from "../../shared/pobSupportRanking.js";
import type { PobBuildData } from "../../shared/pobBuild.js";
import type { SupportAdviceOption } from "../../shared/supportGemAdvice.js";
import { PobEngine, type GlueFactory } from "../../src/pob/pobEngine.js";
import type { PobAnalysis, PobBundle } from "../../src/pob/pobTypes.js";

const opt = (name: string, grade = 1, attribute: "Fue" | "Des" | "Int" = "Des"): SupportAdviceOption => ({
  name,
  grade,
  attribute,
  costMultiplier: "120%",
  description: name,
  effects: [],
});

describe("ranking de gemas de asistencia con PoB2", () => {
  it("traduce nombres en español e inglés a candidatos válidos de soporte en PoB2", () => {
    const pobData: PobBuildData = {
      treeVersion: "1_0",
      classes: [],
      gems: [
        { name: "Rapid Attacks I", gameId: "g1", variantId: "v1", support: true, levels: [1] },
        { name: "Deadly Poison II", gameId: "g2", variantId: "v2", support: true, levels: [1] },
        { name: "Essence Drain", gameId: "g3", variantId: "v3", support: false, levels: [1] },
      ],
      spanishGems: {
        "ataques rapidos i": "Rapid Attacks I",
        "veneno mortifero ii": "Deadly Poison II",
        "drenar esencia": "Essence Drain",
      },
    };
    const candidates = toPobSupportCandidates(
      [opt("Ataques rápidos I"), opt("Veneno mortífero II"), opt("Drenar esencia")],
      pobData,
    );
    expect(candidates).toEqual([
      { id: "Ataques rápidos I", name: "Rapid Attacks I" },
      { id: "Veneno mortífero II", name: "Deadly Poison II" },
    ]);
  });

  it("separa mejoras reales de daño (ordenadas) de utilidad/limpieza sin ocultar ninguna", () => {
    const makeSummary = (dps: number) => ({
      dps,
      hitDps: dps,
      dotDps: 0,
      minionDps: 0,
      averageHit: dps,
      speed: 1,
      critChance: 5,
      life: 1000,
      energyShield: 0,
      mana: 300,
      spirit: 0,
      armour: 0,
      evasion: 0,
      ehp: 1500,
      blockChance: 0,
      movementSpeed: 100,
      resists: {
        fire: { value: 0, max: 75, total: 0 },
        cold: { value: 0, max: 75, total: 0 },
        lightning: { value: 0, max: 75, total: 0 },
        chaos: { value: 0, max: 75, total: 0 },
      },
    });
    const options = [opt("Pierce I"), opt("Brutality II", 4, "Fue"), opt("Rapid Attacks I")];
    const analysis: PobAnalysis = {
      main: makeSummary(1000),
      skill: { name: "Poisonburst Arrow", level: 10 },
      groups: [],
      unsupported: [],
      candidates: [],
      explore: [],
      supports: [
        { id: "Pierce I", name: "Pierce I", after: makeSummary(1000) },
        { id: "Brutality II", name: "Brutality II", after: makeSummary(1333) },
        { id: "Rapid Attacks I", name: "Rapid Attacks I", after: makeSummary(1200) },
      ],
    };
    const ranked = rankSupportsWithPob(options, analysis);
    expect(ranked.damage.map((item) => item.option.name)).toEqual(["Brutality II", "Rapid Attacks I"]);
    expect(ranked.utility.map((item) => item.option.name)).toEqual(["Pierce I"]);
    expect(formatDpsGain(ranked.damage[0]!.dpsGainPct, "es")).toBe("+33,3 %");
    expect(formatDpsGain(ranked.damage[0]!.dpsGainPct, "en")).toBe("+33.3%");
  });

  it("simula asistencias reales dentro del motor de PoB2 0.27.0 sin alterar el DPS base", async () => {
    const req = createRequire(import.meta.url);
    const gluePath = req.resolve("lua-wasm-bindings/dist/glue/glue-lua-5.2.4.js");
    const bundle = JSON.parse(gunzipSync(readFileSync("server/data/pob/engine.json.gz")).toString("utf8")) as PobBundle;
    const engine = await PobEngine.start({
      glue: req(gluePath) as GlueFactory,
      wasm: { binary: readFileSync(gluePath.replace(/\.js$/, ".wasm")) },
      bundle,
      boot: readFileSync("src/pob/engine/boot.lua", "utf8"),
      commands: readFileSync("src/pob/engine/commands.lua", "utf8"),
    });
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="30" targetVersion="0_1" className="Witch" ascendClassName="None" mainSocketGroup="1"/>
  <Tree activeSpec="1"><Spec treeVersion="1_0" classId="1" ascendClassId="0" nodes="54447"/></Tree>
  <Skills activeSkillSet="1"><SkillSet id="1">
    <Skill mainActiveSkill="1" mainActiveSkillCalcs="1" enabled="true" slot="">
      <Gem nameSpec="Essence Drain" gemId="Metadata/Items/Gems/SkillGemEssenceDrain" variantId="EssenceDrain" level="9" quality="0" enabled="true" count="1"/>
    </Skill>
  </SkillSet></Skills>
  <Items activeItemSet="1"><ItemSet id="1"/></Items>
  <Config activeConfigSet="1"><ConfigSet id="1" title="Default"/></Config>
</PathOfBuilding2>`;
    const result = engine.analyse({
      xml,
      candidates: [],
      supports: [
        { id: "Rapid Casting I", name: "Rapid Casting I" },
        { id: "Zenith I", name: "Zenith I" },
      ],
    });
    expect(result.main.dps).toBeGreaterThan(0);
    expect(result.supports?.length).toBeGreaterThan(0);
    // Volver a correr sin supports da exactamente el mismo DPS base.
    const repeat = engine.analyse({ xml, candidates: [] });
    expect(repeat.main.dps).toBeCloseTo(result.main.dps, 4);
  }, 30_000);

  it("audita asistencias equipadas y simula sustituciones limpiamente en PoB2 0.27.0", async () => {
    const req = createRequire(import.meta.url);
    const gluePath = req.resolve("lua-wasm-bindings/dist/glue/glue-lua-5.2.4.js");
    const bundle = JSON.parse(gunzipSync(readFileSync("server/data/pob/engine.json.gz")).toString("utf8")) as PobBundle;
    const engine = await PobEngine.start({
      glue: req(gluePath) as GlueFactory,
      wasm: { binary: readFileSync(gluePath.replace(/\.js$/, ".wasm")) },
      bundle,
      boot: readFileSync("src/pob/engine/boot.lua", "utf8"),
      commands: readFileSync("src/pob/engine/commands.lua", "utf8"),
    });
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
  <Build level="30" targetVersion="0_1" className="Witch" ascendClassName="None" mainSocketGroup="1"/>
  <Tree activeSpec="1"><Spec treeVersion="1_0" classId="1" ascendClassId="0" nodes="54447"/></Tree>
  <Skills activeSkillSet="1"><SkillSet id="1">
    <Skill mainActiveSkill="1" mainActiveSkillCalcs="1" enabled="true" slot="">
      <Gem nameSpec="Essence Drain" gemId="Metadata/Items/Gems/SkillGemEssenceDrain" variantId="EssenceDrain" level="9" quality="0" enabled="true" count="1"/>
      <Gem nameSpec="Pierce I" gemId="Metadata/Items/Gems/SupportGemPierce" variantId="Pierce" level="1" quality="0" enabled="true" count="1"/>
    </Skill>
  </SkillSet></Skills>
  <Items activeItemSet="1"><ItemSet id="1"/></Items>
  <Config activeConfigSet="1"><ConfigSet id="1" title="Default"/></Config>
</PathOfBuilding2>`;
    const result = engine.analyse({
      xml,
      candidates: [],
      auditEquippedSupports: true,
      supports: [
        { id: "Rapid Casting I", name: "Rapid Casting I" },
        { id: "swap:Pierce I->Swift Affliction I", name: "Swift Affliction I", replace: "Pierce I" },
      ],
    });
    expect(result.equippedSupports?.length).toBeGreaterThanOrEqual(1);
    const summary = summarizeSupportChanges({
      pob: result,
      candidateDisplayById: new Map([
        ["Rapid Casting I", "Lanzamiento rápido I"],
        ["Swift Affliction I", "Aflicción veloz I"],
      ]),
      equippedDisplayByEnName: new Map([["pierce i", "Perforar I"]]),
    });
    expect(summary).not.toBeNull();
    expect(summary!.zeroDpsEquipped.some((item) => item.name === "Pierce I" && item.isUtilityLike)).toBe(true);
    expect(summary!.bestSwaps.some((swap) => swap.replaceName === "Pierce I" && swap.withName === "Swift Affliction I")).toBe(true);
    // Comprueba que buildSwapCandidates genera tanto adds como swaps.
    const pobData: PobBuildData = {
      treeVersion: "1_0",
      classes: [],
      gems: [
        { name: "Pierce I", gameId: "g1", variantId: "v1", support: true, levels: [1] },
        { name: "Swift Affliction I", gameId: "g2", variantId: "v2", support: true, levels: [1] },
      ],
      spanishGems: {},
    };
    const built = buildSwapCandidates({
      candidateOptions: [{ name: "Aflicción veloz I", nameEn: "Swift Affliction I" }],
      equippedPobNames: ["Pierce I"],
      pobData,
    });
    expect(built.some((c) => !c.replace && c.name === "Swift Affliction I")).toBe(true);
    expect(built.some((c) => c.replace === "Pierce I" && c.name === "Swift Affliction I")).toBe(true);
    // Sin alterar el DPS base en una segunda ejecución limpia.
    const clean = engine.analyse({ xml, candidates: [] });
    expect(clean.main.dps).toBeCloseTo(result.main.dps, 4);
  }, 30_000);
});
