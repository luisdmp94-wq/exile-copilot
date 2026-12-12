import type { ActGuide } from "./guide";
import { ACT_FIVE_GUIDE } from "./actFive";

/**
 * Act 5 survival guide in English. Same facts, route, rewards and sources as
 * `actFive.ts`: only the language changes. Zone, boss, quest and item names
 * are the English ones from the 1.0.0.2.7 game files. If a fact changes,
 * change it in BOTH files.
 */
export const ACT_FIVE_GUIDE_EN: ActGuide = {
  ...ACT_FIVE_GUIDE,
  actLabel: "act 5",
  bossNames: ["Odyg", "Ursea", "Vermin", "Colossus", "Thrax", "Phanos", "Caelus", "Siro", "Armando", "Paulius", "Nero", "Magnus"],
  title: "Act 5: Oriath without leaving your life or spirit behind",
  description:
    "Path of Exile 2 act 5 guide (1.0) for new players: the Mysterious Vial, the Gemcrust Skull, the two Books of Specialisation and Lumerius.",
  summary: "Just enough to cross Oriath without missing anything. If you're short on time, read only the box below.",
  check: {
    elemental: 30,
    nextAct: "act 6",
    focus: {
      element: "lightning",
      minimum: 30,
      note: "Lumerius hits with lightning and fire, and in his area the game already takes away 50%.",
    },
  },
  essentials: [
    {
      text: "Two optional quests give something for good: the Mysterious Vial (+5% life, in The Cisterns) and the Gemcrust Skull (+40 spirit, in the Blighted Crypt).",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      text: "There are 4 weapon set passive points: a book from Thrax (The Grand Arena) and another from Armando (Den of Pleasure). Both are optional.",
      sourceIds: ["juego-1.0", "poe2db-acto5", "poe2db-libro"],
    },
    {
      text: "The game takes away 40% resistances in this act, and 50% in its last two areas, where the final boss is.",
      sourceIds: ["juego-1.0"],
    },
    {
      text: "Lumerius, the final boss, hits with fire and lightning over two phases. Raise those two before the Square of the Saviour.",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
  ],
  route: [
    {
      zone: "Oriath Harbour",
      text: "Free the crucified man, Cedrus. Then kill Odyg, the Watch Sergeant, before he warns the others. He hits with fire.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "The Hideaway",
      text: "The act's town: Cedrus, Elwynian and the Hooded One are here. Talk to Elwynian: her well quest gives life for good.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Slums of Theopolis",
      text: "Find the entrance to The Cisterns. Ursea, Matron of the Slumborn, makes you bleed and calls her young.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "The Cisterns",
      text: "Kill the Vermin Lord to move on. Before that, destroy the Roach Nests on the Waterwheel and go back to Elwynian: drink her Mysterious Vial.",
      detail: "It's the optional quest Restoring the Supply. The Mysterious Vial gives +5% maximum life for good.",
      priority: "clave",
      reward: "+5% life",
      proof: { kind: "manual", question: "Did you fix the Waterwheel and drink Elwynian's Mysterious Vial?" },
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Plaza of Patrons",
      text: "The act's crossroads: The Grand Arena and the Eternal Pantheon start here. The Profane Colossus is in the plaza.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "The Grand Arena",
      text: "Optional quest from Cedrus (Dear Veronica). Beat Thrax, Cyclops of Trarthus, pick up Veronica and talk to Elwynian: she gives you a Book of Specialisation.",
      detail: "Thrax hits with fire. The book gives 2 weapon set passive points: right-click it to use it.",
      optional: true,
      priority: "clave",
      reward: "2 passive points",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto5", "poe2db-libro"],
    },
    {
      zone: "Eternal Pantheon",
      text: "Follow Cedrus and the Hooded One. Phanos, Last Disciple of Auria, hits with fire.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "The Hallowed Tombs",
      text: "On the way to the Gardens of Cecilia. Caelus, Blighted Knight, hits with fire and lightning. The Blighted Crypt is down from here.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Blighted Crypt",
      gems: ["Skill lv. 14: Elwynian's reward when you finish the quest"],
      text: "Destroy the Heart of the Blight and beat the Blighted Revulsion. Pick up the Gemcrust Skull and consume it: +40 spirit.",
      detail: "It's the optional quest The Blighted. The Gemcrust Skull gives +40 spirit for good. Afterwards, Elwynian gives you an uncut skill gem.",
      optional: true,
      priority: "clave",
      reward: "+40 spirit",
      proof: { kind: "spirit", amount: 40 },
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Gardens of Cecilia",
      text: "Just passing through: find the entrance to the Fallen Estates.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Fallen Estates",
      text: "Reach the gate with Cedrus and Elwynian. The quest Pinned Down lets you pick a pair of boots.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Estate of the High Templar",
      text: "Find the four Busts Elwynian mentions and place them on the Plinths. Then beat Siro, the Tortured Beast.",
      detail: "Siro makes you bleed, gets enraged when you hit him and leeches life when he hits someone who is bleeding.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Den of Pleasure",
      text: "Optional. You get in from the Fallen Estates or from The Undercroft. Beat Armando, the Showman, and use the Book of Specialisation he drops.",
      detail:
        "The book gives 2 weapon set passive points. The quest Pleasure and Pain also gives 5 Rogue's Markers. Armando attacks with smoke and fire.",
      optional: true,
      priority: "clave",
      reward: "2 passive points",
      proof: { kind: "weaponSetPoints", amount: 2 },
      sourceIds: ["juego-1.0", "poe2db-acto5", "poe2db-libro"],
    },
    {
      zone: "The Undercroft",
      text: "Find the way out towards the Cradle of the Nine. Rafe tells you about the Crypt, the Den of Pleasure and a treasure in The Cisterns.",
      detail: "Rafe's story is the optional quest The Rat Eater.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Cradle of the Nine",
      text: "Witness the Choosing Ceremony and talk to Essie, the Missing Child. Then beat Paulius, Protector of the Nine.",
      detail: "Paulius hits with mace and shield and raises barriers. In this area, the Twilight Doctrine gives experience when you use it.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "The Procession Hall",
      text: "Nero, Pontifex of Utopia: he teleports, calls lightning and fire from the sky and summons a demon.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Noble Terraces",
      text: "Find the Sea Gate. Beat Magnus, Gavel of the Saviour (he hits with cold), and open the gate with the lever. From here the game takes away 50%.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
    {
      zone: "Square of the Saviour",
      text: "Lumerius, the Saviour, the final boss. He has two phases and hits with fire and lightning.",
      priority: "historia",
      sourceIds: ["juego-1.0", "poe2db-acto5"],
    },
  ],
  blocks: [
    {
      id: "jefes",
      title: "Lumerius and other bosses",
      intro: "Lumerius, the Saviour, at the end, in the Square of the Saviour (level 60). He has two phases.",
      cards: [
        { title: "Lumerius · phase 1", text: "Hits, projectiles and artillery that lands on marks on the ground: get out of them. The artillery is fire." },
        { title: "Phase 2", text: "Laser beams that always shock and a flamethrower that ignites. Keep moving." },
        { title: "Before you go in", text: "Here the game already takes away 50%. Check your lightning and fire on your sheet (C key)." },
      ],
      tips: [
        {
          text: "Go in with at least 30% lightning and fire resistance, already counting that area's −50%.",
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
          lead: "Siro, the Tortured Beast:",
          text: "makes you bleed, gets enraged when you hit him and leeches life when he hits someone who is bleeding.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Nero, Pontifex of Utopia:",
          text: "teleports between runes, calls lightning and fire from the sky and summons a demon that gives him more power.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Armando, the Showman (optional):",
          text: "fills the room with smoke, makes smoke copies of himself and his smoke explosions ignite.",
          sourceIds: ["juego-1.0"],
        },
        {
          lead: "Magnus, Gavel of the Saviour:",
          text: "cold ground slams and spins, and he rings his bells.",
          sourceIds: ["juego-1.0"],
        },
      ],
    },
    {
      id: "resistencias",
      title: "Resistances",
      intro: "What hits with what, according to the game:",
      cards: [
        { title: "Fire", text: "Odyg, Thrax, Phanos, Caelus, Armando, Nero and Lumerius." },
        { title: "Cold", text: "Magnus." },
        { title: "Lightning", text: "Caelus, Nero and Lumerius." },
        { title: "Bleeding", text: "Ursea and Siro." },
      ],
      tips: [
        {
          lead: "The game takes away 40% in act 5 and 50% in the Noble Terraces and the Square of the Saviour.",
          text: "Aim for 30% in all three, the same reference as in the earlier acts.",
          bossPrep: true,
          sourceIds: ["juego-1.0", "wiki-resistencias"],
        },
      ],
      more: [
        {
          text: "In act 6 the game takes away 50%; in maps, 60%.",
          sourceIds: ["juego-1.0"],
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
      intro: "They're all in optional quests and easy to miss.",
      tips: [
        {
          lead: "Mysterious Vial:",
          text: "+5% maximum life. Waterwheel in The Cisterns, then back to Elwynian.",
          sourceIds: ["juego-1.0", "poe2db-acto5"],
        },
        {
          lead: "Gemcrust Skull:",
          text: "+40 spirit. Blighted Crypt, going down from The Hallowed Tombs.",
          sourceIds: ["juego-1.0", "poe2db-acto5"],
        },
        {
          lead: "Two Books of Specialisation:",
          text: "4 weapon set passive points. Thrax (The Grand Arena) and Armando (Den of Pleasure).",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
      more: [
        {
          text: "Other rewards that aren't permanent: a pair of boots to pick (Pinned Down), a level 14 uncut skill gem (Blighted Crypt) and 5 Rogue's Markers (Den of Pleasure).",
          sourceIds: ["poe2db-acto5"],
        },
      ],
    },
    {
      id: "trampas",
      title: "Act traps",
      intro: "What catches new players most.",
      tips: [
        {
          lead: "Picking it up isn't enough.",
          text: "You drink the Vial, consume the Skull and use the books (right-click). Otherwise they don't count.",
          sourceIds: ["juego-1.0", "poe2db-libro"],
        },
      ],
      more: [
        {
          text: "The penalty goes up mid-act: in the Noble Terraces it goes from 40% to 50%, right before the final boss.",
          sourceIds: ["juego-1.0"],
        },
        {
          text: "If you play the league, Varric sends you to areas that aren't part of the story (Enslavement Quarry, Heretical Temple and others).",
          sourceIds: ["juego-1.0", "poe2db-acto5"],
        },
        {
          text: "After act 5 comes act 6, the last one, and then the maps.",
          sourceIds: ["juego-1.0"],
        },
      ],
    },
  ],
  sources: ACT_FIVE_GUIDE.sources.map((source) => {
    if (source.id === "juego-1.0") {
      return {
        ...source,
        label: "Grinding Gear Games' 1.0.0.2.7 game files (areas, quests, rewards, resistance penalty and boss skills), read with the open tool pathofexile-dat",
      };
    }
    if (source.id === "poe2db-acto5") return { ...source, label: "PoE2DB — Act 5 (areas, bosses, quests and rewards)", url: "https://poe2db.tw/us/Act_5" };
    if (source.id === "poe2db-libro") return { ...source, label: "PoE2DB — Book of Specialisation (2 weapon set passive points)" };
    return source;
  }),
};
