/**
 * Lo que Grinding Gear Games ha escrito de la 1.0 en su web nueva, leído el
 * 8-12-2026. Sigue a `officialSources.ts` (que guarda lo del foro viejo y la
 * primera lectura de la página del lanzamiento).
 *
 * Dos fuentes, las dos de GGG:
 *  - La página del lanzamiento, en español y en inglés, abriendo cada pestaña
 *    (las ascendencias y los cambios de clases van en pestañas que un
 *    `innerText` a secas no enseña). Pide JavaScript: hace falta un navegador.
 *  - Las preguntas frecuentes del lanzamiento (`/community/post/93`), solo en
 *    inglés. OJO: desde el 7-12-2026 las noticias de GGG salen en
 *    `pathofexile2.com/community/announcement`, no en el foro viejo. Las notas
 *    del parche saldrán ahí.
 *
 * Las frases están copiadas tal cual, cada una en el idioma en que GGG la
 * escribe. Nada de aquí sale de memoria.
 */

/** Dónde publica GGG las noticias desde el 7-12-2026 («A Fresh Look for News and Forum», /community/post/115). */
export const NEWS_SITE = "https://pathofexile2.com/community/announcement";

type Both = { es: string; en: string };

export const FULL_RELEASE_TEXTS = {
  source: { es: "https://pathofexile2.com/es/fullrelease", en: "https://pathofexile2.com/fullrelease" },
  readAt: "2026-12-08",
  /** GGG escribe «el Sombra» y «el Duelista». */
  ascendancies: {
    Knight: {
      es: "El Caballero guía a sus seguidores a la gloria desde la primera línea. Carga hacia tus enemigos, inspira a tus aliados, reclama el campo de batalla y defiende tu honor.",
      en: "The Knight leads his followers to glory from the front lines. Charge through your enemies, inspire your allies, claim the battleground and uphold your honour.",
    },
    "Master-at-Arms": {
      es: "El Maestro de armas ha dedicado su vida a su oficio hasta convertirse en un experto en mil formas de combate. Sea cual sea la lucha, tiene las habilidades y el armamento para prevalecer.",
      en: "The Master-at-Arms has dedicated his life to his craft, becoming an expert in a thousand forms of combat. Whatever the fight, he has the skills and the weaponry to prevail.",
    },
    Assassin: {
      es: "El Asesino mata a sus objetivos sin que lo vean venir. Contrato a contrato, paga su deuda a Prospero con sangre.",
      en: "The Assassin delivers deaths to his targets before they ever lay eyes on him. One contract at a time, he repays his debt to Prospero in blood.",
    },
    Infiltrator: {
      es: "El Infiltrado es un ladrón experto que ha robado muchos de los secretos mejor guardados de Wraeclast. Pero cuando encuentra un artefacto que puede ayudarlo en sus propios fines perversos, se lo queda para él.",
      en: "The Infiltrator is a master thief who has stolen many of Wraeclast's best-kept secrets. But when he happens on an artefact that can help with his own nefarious ends, he keeps it for himself.",
    },
  } satisfies Record<string, Both>,
  stealth: {
    what: {
      es: "Mientras estás en sigilo, los monstruos no pueden verte hasta que estás muy cerca de ellos.",
      en: "While in Stealth, monsters can't see you until you get within a short distance of them.",
    },
    daggers: {
      es: "Estar en las sombras también potencia tus habilidades de dagas, ya que les otorga una serie de bonificaciones adicionales, desde activar explosiones de veneno hasta crear clones de sombras que distraen a tus enemigos.",
      en: "Being in the shadows also empowers your dagger skills, granting them a range of additional bonuses, from triggering poison explosions to creating shadow clones that distract your enemies.",
    },
  },
  traps: {
    how: {
      es: "Prepara tus trampas mientras estás en sigilo, y actívalas automáticamente al golpear. ¡Las trampas explotan en el orden en que las lanzaste, lo que te permite crear el combo perfecto!",
      en: "Prepare your traps while in stealth, then trigger them automatically as you strike. Traps explode in the order they were thrown, allowing you to set up the perfect combo!",
    },
    combos: {
      es: "Cada trampa puede interactuar de formas únicas con al menos tres trampas diferentes, lo que ofrece una gran variedad de combinaciones posibles.",
      en: "Each trap can interact with at least three others in unique ways, offering a huge variety of possible combinations.",
    },
  },
  stances: {
    ready: {
      es: "Usa la Postura preparada para potenciar tus habilidades de espada, ¡y mejorar cada una de ellas de formas distintas!",
      en: "Use Ready Stance to empower your sword skills, enhancing each of them in different ways!",
    },
    sand: {
      es: "Aturde a tus enemigos para entrar en la Postura de arena y desatar discos de arena en el campo de batalla.",
      en: "Stun your enemies to enter Sand Stance and unleash sand disks across the battlefield.",
    },
    blood: {
      es: "Para los ataques entrantes para cambiar a la Postura de sangre y hacer sangrar a tus enemigos con cada impacto.",
      en: "Parry attacks to switch to Blood Stance and make your enemies bleed with every hit.",
    },
  },
  /** «Mejoras para las clases existentes»: los cuatro ejemplos que da la página. */
  reworks: {
    Mercenary: {
      es: "Ahora puedes recargar la munición en segundo plano mientras usas otros tipos de munición, lo que hace que sea mucho más rápido y fácil cambiar entre ellos.",
      en: "You can now reload ammunition in the background while using other ammo types, making it much faster and easier to switch between them.",
    },
    Infernalist: {
      es: "La Infernalista tiene un nuevo esbirro demoníaco que puede lanzar cualquier hechizo que se le asigne, ahora puede tener hasta tres sabuesos infernales y tiene nuevas habilidades de Cónclave que te permiten hacer tratos con los Señores de los demonios para obtener diversos beneficios a cambio de un sacrificio.",
      en: "The Infernalist has a new demonic minion that can cast any spell it is given, can now have up to three Infernal Hounds, and has new Covenant skills that let you make deals with the Demon Lords in exchange for various benefits at the cost of a sacrifice.",
    },
    "Blood Mage": {
      es: "La mecánica de la sangre corrupta se ha rediseñado, y ahora los enemigos afectados recibirán el doble de daño de todas las fuentes y consumirán la corrupción. La Maga de sangre también tiene nuevas habilidades y maldiciones, que te permiten liberar oleadas de sangre almacenada, convertir a tus enemigos en esbirros y crear tentáculos de sangre para corromper a tus enemigos.",
      en: "The Corrupted Blood mechanic has been reworked, making affected enemies take double damage from all sources and consuming the corruption. The Blood Mage also has new skills and curses, allowing you to unleash tides of stored blood, turn enemies into your minions, and create tendrils of blood to corrupt your enemies.",
    },
    "Acolyte of Chayula": {
      es: "El Acólito de Chayula ahora puede invocar a un compañero que puede usar cualquier habilidad de bastón. También puedes sacrificar tu propia vida para transferir tu alma a tu clon, lo que hará que tu antiguo cuerpo explote.",
      en: "The Acolyte of Chayula can now summon a companion that can use any Quarterstaff skill. You can also sacrifice your own life to transfer your soul into your clone, causing your old body to explode.",
    },
  } satisfies Record<string, Both>,
  areas: {
    es: "Desde las retorcidas barriadas y las opulentas haciendas hasta el Distrito del templo y la Gran arena, cada área ofrece algo único para descubrir.",
    en: "From the twisted slums and opulent estates to the Temple District and the Grand Arena, each area brings something unique to discover.",
  },
  rares: {
    es: "Además, descubre más de 20 encuentros nuevos con monstruos raros especiales, cada uno con sus propias mecánicas y sorpresas.",
    en: "In addition, discover over 20 new Champion Rare encounters, each with its own mechanics and surprises.",
  },
  uniques: {
    es: "El lanzamiento completo de la 1.0 incorpora más de 40 objetos únicos nuevos y el rediseño de más de 70 objetos únicos existentes con modificadores, habilidades y efectos visuales mejorados",
    en: "The 1.0 Full Release introduces over 40 new Unique Items and revamps more than 70 existing ones with improved modifiers, skills, and visuals",
  },
  supports: {
    es: "También hemos reequilibrado enormemente las gemas de asistencia, mejorando las recomendaciones, haciendo que los tipos de daño se adapten mejor a las habilidades a las que asisten, y mejorando una gran cantidad de gemas que no estaban funcionando bien para que sean mucho más útiles.",
    en: "We’ve also massively rebalanced Support Gems, improving recommendations, making damage types more adaptable to the skills they support, and buffing a wide range of underperforming gems to make them much more useful.",
  },
  tree: {
    es: "También hemos movido todos los engarces de joyas a los grupos de habilidades, para que puedas valorar qué grupos necesita realmente tu build en lugar de ir a por cada engarce de joya.",
    en: "We’ve also moved all Jewel Sockets into the clusters, so now you can consider which clusters your build really needs instead of going after every Jewel Socket.",
  },
} as const;

/** «Path of Exile 2: 1.0 Full Release FAQ». Solo está en inglés, también en la web en español. */
export const FULL_RELEASE_FAQ = {
  source: "https://pathofexile2.com/community/post/93",
  postedBy: "Natalia_GGG (Grinding Gear Games)",
  postedAt: "2026-12-07",
  readAt: "2026-12-08",
  /** La página da las horas en la del navegador; estas son las de su `datetime`, en UTC. */
  launchAt: "2026-12-11T19:00:00.000Z",
  realmsDownAt: "2026-12-11T07:00:00.000Z",
  quotes: {
    downtime: "To give everyone more time to download the update, we will close the realm down 12 hours before launch",
    free: "Yes. Path of Exile 2 leaves Early Access and becomes a free-to-play game on December 11th.",
    recommend:
      "We highly recommend creating a character in the new league, as it usually contains new in-game mechanics not available in the base game yet, as well as challenges with exclusive cosmetic rewards.",
    join: "Create a character and select the league banner featuring the 'Conquerors of Wraeclast' logo.",
    achievements: "Yes, at 1.0 release, Path of Exile 2 will have 25 achievements, which will also be available on Steam.",
    steamDeck: "Yes, Path of Exile 2 is fully supported on Steam Deck.",
    preDownload:
      "New players joining us for the Full Release will be able to download the standalone PC client when the realms go down on December 10. Downloads for new players on other platforms will become available when the game launches on December 11.",
    size: "Around 150 GB.",
    characters:
      "When the Runes of Aldur and Forbidden Rites Leagues end on December 7th PST, your existing characters will move onto the permanent Early Access leagues. While we highly recommend creating a new character for the 1.0 launch, you will still be able to access your existing ones. Be mindful of the balance changes we’ve made though, as they will likely affect your builds.",
    interlude:
      "If you have a character progressing in the Interlude, after migration, they will end up in Kingsmarch at the end of the Act Four.",
    endgame:
      "If you have a character progressing in the Endgame, after migration, they will retain access to the Atlas and all Endgame features. You will still be able to run Acts 5 and 6 from the beginning as if you hadn’t completed them yet, if you wish.",
  },
} as const;

/**
 * «Content Update 1.0.0 — Path of Exile 2: Full Release»: las notas oficiales
 * del parche, publicadas el 8-12-2026. Solo en inglés. Frases copiadas tal cual.
 * Con ellas se contrastó ese día lo que la web tenía de fuentes anteriores.
 */
export const PATCH_NOTES_1_0 = {
  source: "https://pathofexile2.com/community/post/683",
  title: "Content Update 1.0.0 — Path of Exile 2: Full Release",
  postedBy: "Stacey_GGG (Grinding Gear Games)",
  postedAt: "2026-12-08",
  readAt: "2026-12-08",
  quotes: {
    areas: "There are 24 distinct areas to explore in Acts 5 and 6 combined",
    varric: "In the Conquerors of Wraeclast Challenge League, join Varric and his mercenaries and conquer Wraeclast!",
    hardcore:
      "The Hardcore variations of Conquerors of Wraeclast are parented to their Standard Conquerors of Wraeclast equivalent, meaning if you die in Hardcore Conquerors of Wraeclast you can continue on in the Standard Conquerors of Wraeclast League.",
    macos: "Added support for macOS, available for both the standalone Path of Exile client and Steam client.",
    experience:
      "Adjusted the experience gained throughout the campaign, in order to reduce cases of players becoming underlevelled relative to the monsters they are fighting.",
    poisonDuration: "Poison now has a base duration of 4 seconds (previously 2).",
    treeRefund:
      "Due to the sheer amount of Passive Skill Tree additions, removals and alterations, existing characters have been granted a free Passive Tree refund.",
    treeData: "The Passive Skill Tree data and JSON with the full range of changes will be available shortly before release!",
    reshape:
      "The Hooded One can now reshape your skill and support gems in exchange for gold, turning them into an uncut gem of the matching type and level. Gems that cannot be crafted using an uncut gem cannot be reshaped.",
    shields:
      "Shields have been split into three different item classes: Tower Shields, Crest Shields, and Targes. All three, as well as Bucklers, are still considered Shields. Existing items have been updated to their new respective item class.",
    beltCharms: "Implicit Modifiers on Belts now grant +1-2 Charm Slots (previously +1-3).",
    moltenTenet: "Has been renamed to Molten Tenet, and can once again be obtained.",
    englishNames: "Added the option to have English item names display when playing in other languages.",
    // Lo que cambia para el novato (`oneZeroChanges.ts`, 8-12-2026).
    targesParry: "Targes now grant Parry instead of Raise Shield.",
    parryLevels: "Parry and Raise Shield now have inherent gem level scaling from level 1 to 20, previously these skills only had one level.",
    flasksGoal:
      "The goal is to have investment into Flasks be more meaningful by significantly enhancing your Flasks potency and allowing for much better sustain.",
    flaskFixedDuration:
      "Flask Passive Skills that granted additional bonuses during Flask Effects have been changed to instead grant them for a fixed duration.",
    flaskLifePassives:
      "The values of Life Recovery from Flasks Passive Skills have been multiplied by approximately 2 times their current value. This results in most of them granting 20% (previously 10%).",
    flaskManaPassives:
      "The values of Mana Flask Recovery Rate Passive Skills have been multiplied by approximately 2.5 times their current value. This results in most granting 25% (previously 10%).",
    flaskChargePassives:
      "The values of Flask Passive Skills granting Flask charges per Second has been multiplied by approximately 2.5 times their current value. This results in most granting 0.25 charges per Second (previously 0.1).",
    flaskNewPassives: "Added 35 new Flask Passive Skills to the Huntress and Ranger section of the Passive Skill Tree.",
    flaskNewManaPassives: "Added 23 new Mana Flask Passive Skills to the Witch and Sorcerer section of the Passive Skill Tree.",
    beltFlaskCharges:
      "Added a new set of Prefix Modifiers that can roll on Belts that grant your Flasks +0.56-0.62 Flask Charges per second at the highest Tier.",
    critTree:
      "Removed almost all sources of increased Critical Hit chance from the Passive Skill Tree, as part of the suite of changes intended to bring crit scaling into line with other damage scaling options and prevent 100% crit chance from being easily reachable. The existing passive nodes have generally been replaced with conditional damage from Critically Hitting or Critical Damage Bonus.",
    weaponCrit: "Adjusted the Attack Speed, Critical Hit Chance and base Damage of many Martial Weapons.",
    bleedMagnitude:
      "The base Magnitude of Bleeding is now Physical damage per second equal to 30% of the Pre-mitigation Physical damage of the Hit that inflicted it (previously 15%).",
    bleedDuration: "Bleeding now has a base duration of 8 seconds on Monsters (previously 5 seconds). Players and Minions are not affected by this change.",
    igniteDuration: "The base duration of Ignite is now 5 seconds (previously 4 seconds).",
    ailmentsTree:
      "Removed sources of Bleeding and Poison from the Passive Skill Tree, to support the goal of these ailments being harder to inflict but more powerful.",
    bleedSupports: "Bleed I, II, III, and IV: Can no longer be obtained.",
    companions: "Companions now have a separate Revival Timer, reviving after 15 seconds. Non-Companion Minions will continue to revive after 7.5 seconds.",
    hound: "The Summoned Infernal Hound granted by the Loyal Hellhound Ascendancy Passive Skill is no longer considered a Companion",
    emergencyAid: "Emergency Aid. This grants Your Companions use your Life Flasks when reaching Low Life.",
    galvanicShards: "Galvanic Shards: Has been renamed to Shockburst Shards.",
    shockburstRounds: "Shockburst Rounds: Has been renamed to Galvanic Rounds.",
    mirageArcher: "Mirage Archer: Has been renamed to Projected Mirage.",
    deathRecap: "Added the new Death Recap UI.",
    // Niveles de gema de hechizo en báculos, varitas y focos (`answerSpellGemLevels`, 8-12-2026).
    gemLevelsGoal:
      "A number of changes have been made to reduce the amount to which gem level modifiers outcompete all other sources of damage for spellcaster builds",
    staffAllSpells: "Staff modifiers can now grant up to +4 levels to all Spell Gems (previously +6), and these modifiers are now prefixes instead of suffixes.",
    staffTagSpells:
      "Staff modifiers can now grant up to +5 levels to specific Spell Gem tags (previously +7), and these modifiers are now prefixes instead of suffixes.",
    wandAllSpells: "Wand modifiers can now grant up to +3 levels to all Spell Gems (previously +4), and these modifiers are now prefixes instead of suffixes.",
    wandTagSpells:
      "Wand modifiers can now grant up to +4 levels to specific Spell Gem tags (previously +5), and these modifiers are now prefixes instead of suffixes.",
    focusAllSpells: "Focus modifiers can now grant +1 levels to all Spell Gems (previously up to +2), and this modifier is now a prefix instead of a suffix.",
    casterDamagePrefixes:
      "Prefixes on Staves, Wands and Foci that grant increased Spell damage or increased Damage of a specific type have been changed to grant more damage of the appropriate type instead. The values of these modifiers have not been finalised, though they will generally be lower than the modifiers they replaced, particularly at higher tiers.",
    castSpeedWands:
      "Increased Cast Speed Modifiers on Wands and Foci now have values of 28-30% at Tier 1 (previously 33-35%), with lower Tiers being adjusted accordingly.",
    castSpeedStaves:
      "Increased Cast Speed Modifiers on Staves now have values of 43-48% at Tier 1 (previously 50-52%), with lower Tiers being adjusted accordingly.",
    twoHandDamage:
      "Two-handed Martial Weapons now deal roughly 1.3 times the damage of a One-handed Martial Weapon (previously roughly 1.4 times the damage). This affects Quarterstaves, Two-hand Maces, and Crossbows.",
  },
} as const;
