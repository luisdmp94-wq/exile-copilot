/**
 * Gemas que no se tallan con una gema sin tallar y aun así existen para el
 * jugador: los ataques básicos de cada arma, las habilidades que dan algunas
 * armas y objetos únicos, y unas pocas asistencias que el juego no deja tallar.
 *
 * Las tablas del juego no las distinguen de las gemas a medio hacer o ya
 * retiradas que siguen en los archivos (todas tienen nombre, icono y efectos),
 * así que van apuntadas aquí por su identificador interno. La lista sale de lo
 * que la web ya ofrecía el 3-12-2026.
 *
 * Entran solas, sin apuntarlas: las gemas que se tallan, las asistencias de
 * linaje y las habilidades de ascendencia. El día de un parche,
 * `npm run data:gems` dice qué gemas del juego se quedan fuera: las que
 * sean de verdad se añaden aquí.
 */

/** Habilidades que no se tallan (ataques básicos, de arma, de objeto único…). */
const UNCRAFTABLE_SKILLS: ReadonlySet<string> = new Set([
  "SkillGemAbyssalLivingBomb", "SkillGemAbyssalPact", "SkillGemBoneBlast", "SkillGemChaosbolt", "SkillGemCoilingBolts", "SkillGemCorpseCloud",
  "SkillGemDarkPact", "SkillGemDiscipline", "SkillGemEnervatingNova", "SkillGemExsanguinate", "SkillGemFeastOfFlesh", "SkillGemFirebolt",
  "SkillGemFreezingShards", "SkillGemFulmination", "SkillGemGalvanicField", "SkillGemHeartOfIce", "SkillGemIcestorm", "SkillGemImpurity",
  "SkillGemLightningBolt", "SkillGemMalice", "SkillGemManaDrain", "SkillGemMirrorOfRefraction", "SkillGemPowerSiphon", "SkillGemPurityOfFire",
  "SkillGemPurityOfIce", "SkillGemPurityOfLightning", "SkillGemReap", "SkillGemSigilOfPower", "SkillGemSkeletalWarriorWeaponSkill",
  "SkillGemSolarOrb", "SkillGemSoulrend", "SkillGemSpellslinger", "SkillGemSpiralingConspiracy", "SkillGemStaffUnleash", "SkillGemVolatileDead",
  "SkillGemWither", "SkillGemAncientGifts", "SkillGemAnimusExchange", "SkillGemAnimusSplinters", "SkillGemArchonOfChayula", "SkillGemAzmerianSwarm",
  "SkillGemAzmerianWolf", "SkillGemBearMaul", "SkillGemBitterDead", "SkillGemBlackPowderBlitz", "SkillGemLightningSpellOnHit", "SkillGemCastOnBlock",
  "SkillGemCastOnCharmUse", "SkillGemChaoticInfusion", "SkillGemConductiveRunes", "SkillGemCracklingPalm", "SkillGemCrossbowRequiem",
  "SkillGemCrushingFear", "SkillGemDetonateLiving", "SkillGemEternalMarch", "SkillGemExplodingPoisonToad", "SkillGemExplosiveTransmutation",
  "SkillGemFragmentsOfThePast", "SkillGemFrostflameNova", "SkillGemFuturePast", "SkillGemGeminiSurge", "SkillGemGrimPillars",
  "SkillGemHarbingerOfMadness", "SkillGemHollowShell", "SkillGemHyenaCackle", "SkillGemLeylines", "SkillGemMidnightStar", "SkillGemMistRaven",
  "SkillGemMoltenCrash", "SkillGemMoltenShower", "SkillGemGlacialClash", "SkillGemParry", "SkillGemPhantasmalArrow", "SkillGemPinnacleOfPower",
  "SkillGemPlayerDefault1HAxe", "SkillGemPlayerDefault1HMace", "SkillGemPlayerDefault1HSword", "SkillGemPlayerDefaultBow",
  "SkillGemPlayerDefaultClaw", "SkillGemPlayerDefaultCrossbow", "SkillGemPlayerDefaultDagger", "SkillGemPlayerDefaultFlail",
  "SkillGemPlayerDefaultQuarterstaff", "SkillGemPlayerDefaultSpear", "SkillGemPlayerDefaultSpearThrow", "SkillGemPlayerDefaultUnarmed",
  "SkillGemPoweredByVerisium", "SkillGemPrimalBounty", "SkillGemRainOfBlades", "SkillGemRefutation", "SkillGemRemnantsOfKalguur",
  "SkillGemRepulsion", "SkillGemRighteousDescent", "SkillGemRunicReprieve", "SkillGemRunicTempering", "SkillGemSanguineRevelry",
  "SkillGemShatteringSpite", "SkillGemShieldBlock", "SkillGemSigilOfLife", "SkillGemSkyfall", "SkillGemSpiritVessel", "SkillGemStaffConsecrate",
  "SkillGemStarbornOnslaught", "SkillGemTheStarsAnswer", "SkillGemTriskelionCascade", "SkillGemUniqueAtziriHerald", "SkillGemValakosCharge",
  "SkillGemVerisiumManifestation", "SkillGemVoltaicBarrier", "SkillGemWardboundMinions", "SkillGemWildProtector", "SkillGemWolfShred",
  "SkillGemRend",
  // Nuevas de la 1.0 (12-12-2026): las dan únicos y ascendencias, según las notas del parche.
  "SkillGemAnchorDrop", "SkillGemArcticTombPlayer", "SkillGemBastionOfLight", "SkillGemBeetleSwarm", "SkillGemBlessingOfLunaris",
  "SkillGemBlinkSandPlayer", "SkillGemBlueflameBracersFrostflame", "SkillGemBonespearField", "SkillGemByrnabasTornadoLightning",
  "SkillGemCandlemakersIncinerate", "SkillGemChayulaCloneBodySwap", "SkillGemDancingMirages", "SkillGemDemonMagus", "SkillGemDominate",
  "SkillGemEmpoweredMedallion", "SkillGemFlamewalker", "SkillGemGeyser", "SkillGemGuillotineDrop", "SkillGemHeraldOfChayula",
  "SkillGemIdleHands", "SkillGemLeechBearer", "SkillGemLiguriumSelfSacrificePlayer", "SkillGemOakswornFlame", "SkillGemPowerLeylines",
  "SkillGemRadiance", "SkillGemSerpentBearer", "SkillGemShadowIllusion", "SkillGemSirensScales", "SkillGemStoneWard",
  "SkillGemTriggeredThunderousImpact", "SkillGemWarmth", "SkillGemWerewolfPack",
]);

/** Asistencias que no se tallan ni son de linaje. */
const UNCRAFTABLE_SUPPORTS: ReadonlySet<string> = new Set([
  "SupportGemAutoReload", "SupportGemBloodlust", "SupportGemDauntless", "SupportGemFlamepierce", "SupportGemInfernalLegionThree",
  "SupportGemRustedSpikes", "SupportGemSpar", "SupportGemMurderousIntent", "SupportGemFerocity", "SupportGemOverabundanceThree",
  "SupportGemLifeBounty", "SupportGemLockdown", "SupportGemMalady", "SupportGemManaBounty", "SupportGemOverextend", "SupportGemStormchain",
  "SupportGemRicochetThree", "SupportGemCommandment", "SupportGemShockSiphon", "SupportGemFreezefork", "SupportGemCoursingCurrentTwo",
]);

/** ¿Se queda esta gema que no se talla? `id` es el final de su identificador en el juego (`SkillGemFirebolt`). */
export function keepsUncraftable(id: string): boolean {
  // Algún identificador del juego viene con la errata «Ascendany».
  return /Ascendanc?y/.test(id) || UNCRAFTABLE_SKILLS.has(id) || UNCRAFTABLE_SUPPORTS.has(id);
}
