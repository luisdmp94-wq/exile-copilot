import type { ActGuide } from "./guide";
import { ACT_SIX_GUIDE } from "./actSix";

/**
 * Act 6 survival guide in English. Same facts, route, rewards and sources as
 * `actSix.ts`: only the language changes. Names are the English ones from the
 * 1.0.0.2.7 game files. If a fact changes, change it in BOTH files.
 */
export const ACT_SIX_GUIDE_EN: ActGuide = {
  ...ACT_SIX_GUIDE,
  actLabel: "act 6",
  bossNames: ["Beast", "Divine Sekhema", "Prodigium", "Ngakuramakoi", "Oriana"],
  title: "Act 6: the dreams and the Beast, on to the maps",
  description:
    "Path of Exile 2 act 6 guide (1.0) for new players: the four dreams, the two Books of Specialisation, the Beast and how to reach the maps.",
  summary: "Just enough to finish the campaign. If you're short on time, read only the box below.",
  check: {
    elemental: 30,
    nextAct: "the maps",
  },
  essentials: [
    {
      text: "From the Corrupted Expanse, do the dreams of Asala, Doryani and Tavakai in any order. Oriana's comes after them.",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      text: "Oriana and the Beast each drop a Book of Specialisation: 4 weapon set passive points. Right-click them to use them.",
      sourceIds: ["juego-1.0", "poe2db-libro"],
    },
    {
      text: "The game takes away 50% resistances in the whole act. In maps, 60%.",
      sourceIds: ["juego-1.0"],
    },
    {
      text: "The Beast, the final boss, hits with fire, cold and lightning in its second phase. Raise all three before the Nexus of Nightmare.",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
  ],
  route: [
    {
      zone: "All That Remains",
      text: "The act's town. Talk to the Hooded One: he sends you to the Corrupted Expanse.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Corrupted Expanse",
      text: "The heart of the act: all four dreams start here. Do Asala's, Doryani's and Tavakai's in any order.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Asala's Dream",
      text: "Asala, the Divine Sekhema, hits with cold: sword, spear and bow. Beat her, open the Cocoon and talk to her.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Doryani's Dream",
      text: "Doryani, the Prodigium, fires fire and lightning lasers. Beat him, open the Cocoon and talk to him.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Tavakai's Dream",
      text: "Tavakai, the Ngakuramakoi: jade ground slams and a breath that ignites. Beat him, open the Cocoon and talk to him.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Oriana's Dream",
      text: "Go back to the Corrupted Expanse and find a way in. Oriana, the Fractured, attacks with swords and portals. She drops a Book of Specialisation.",
      detail: "The book gives 2 weapon set passive points: right-click it to use it.",
      priority: "clave",
      reward: "2 passive points",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto6", "poe2db-libro"],
    },
    {
      zone: "Domain of the Beast",
      text: "Find the Beast and enter the Nexus of Nightmare.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto6"],
    },
    {
      zone: "Nexus of Nightmare",
      text: "The Beast, the campaign's final boss. It drops another Book of Specialisation. Then talk to Doryani and go to the Ziggurat Refuge: the maps begin.",
      detail: "The book gives 2 weapon set passive points: right-click it to use it.",
      priority: "clave",
      reward: "2 passive points",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto6", "poe2db-libro"],
    },
  ],
  blocks: [
    {
      id: "jefes",
      title: "The Beast and the dreams",
      intro: "The Beast, at the end, in the Nexus of Nightmare (level 64). It has two phases.",
      cards: [
        { title: "The Beast · phase 1", text: "Throws blood balls and calls minions. One of its projectiles leaves you with corrupted blood, which deals damage over time." },
        { title: "Phase 2", text: "Fire, cold and lightning beams and blasts. Spikes come out of the bone marks on the ground: get out of them." },
        { title: "Before you go in", text: "In the whole act the game takes away 50%. Check all three on your sheet (C key)." },
      ],
      tips: [
        {
          text: "Go in with all three elemental resistances at 30% or more, already counting the act's −50%.",
          finalBoss: true,
          bossPrep: true,
          sourceIds: ["juego-1.0"],
        },
      ],
      more: [
        {
          lead: "Where this comes from:",
          text: "from each boss's skills in the 1.0 game files. There are no player guides for these bosses yet; finer tactics will come from playing.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Asala, the Divine Sekhema:",
          text: "all her damage is cold. She switches from sword to spear to bow, raises ice walls that explode and rains arrows.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Doryani, the Prodigium:",
          text: "fire and lightning lasers, one that spins and others from pillars he activates. His crystals shock when they explode.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Tavakai, the Ngakuramakoi:",
          text: "jade leaps and ground slams, a pillar phase and his beast's breath, which ignites.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Oriana, the Fractured:",
          text: "swords that spin and fly out in a fan, and portals she dashes through at you.",
          sourceIds: ["juego-1.0"],
        },
      ],
    },
    {
      id: "resistencias",
      title: "Resistances",
      intro: "What hits with what, according to the game:",
      cards: [
        { title: "Fire", text: "Doryani, Tavakai and the Beast." },
        { title: "Cold", text: "Asala and the Beast." },
        { title: "Lightning", text: "Doryani and the Beast." },
      ],
      tips: [
        {
          lead: "The game takes away 50% in the whole of act 6.",
          text: "Aim for 30% in all three, the same reference as in the earlier acts.",
          bossPrep: true,
          sourceIds: ["juego-1.0", "wiki-resistencias"],
        },
      ],
      more: [
        {
          text: "In maps it takes away 60%: there it's worth getting close to the cap.",
          sourceIds: ["juego-1.0", "wiki-resistencias"],
        },
        {
          text: "The cap is still 75%.",
          sourceIds: ["wiki-resistencias"],
        },
      ],
    },
    {
      id: "mejoras",
      title: "Rewards for good",
      intro: "This act has only two, and both are part of the story.",
      tips: [
        {
          lead: "Two Books of Specialisation:",
          text: "4 weapon set passive points. One from Oriana and one from the Beast.",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
      more: [
        {
          text: "Act 5 has two more books, in optional quests: Thrax (The Grand Arena) and Armando (Den of Pleasure).",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
    },
    {
      id: "trampas",
      title: "Act traps",
      intro: "What catches new players most.",
      tips: [
        {
          lead: "Books don't use themselves.",
          text: "Pick them up and right-click them. Otherwise the points don't show up on the tree.",
          sourceIds: ["poe2db-libro"],
        },
      ],
      more: [
        {
          text: "After act 6 come the maps: once you beat the Beast, the Ziggurat Refuge is their town. The atlas starts from there.",
          sourceIds: ["juego-1.0", "poe2db-acto6"],
        },
      ],
    },
  ],
  sources: ACT_SIX_GUIDE.sources.map((source) => {
    if (source.id === "juego-1.0") {
      return {
        ...source,
        label: "Grinding Gear Games' 1.0.0.2.7 game files (areas, quests, rewards, resistance penalty and boss skills), read with the open tool pathofexile-dat",
      };
    }
    if (source.id === "poe2db-acto6") return { ...source, label: "PoE2DB — Act 6 (areas, bosses and quests)", url: "https://poe2db.tw/us/Act_6" };
    if (source.id === "poe2db-libro") return { ...source, label: "PoE2DB — Book of Specialisation (2 weapon set passive points)" };
    return source;
  }),
};
