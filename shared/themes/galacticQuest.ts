import type { GearItemDTO } from '../types.js';

export interface ThemeDefinition {
  id: string;
  name: string;
  tagline: string;
  available: boolean;
  plannedVersion?: string;
  terminology: {
    appTitle: string;
    currency: string;
    xp: string;
    missions: string;
    missionSingular: string;
    familyMission: string;
    rotatingMission: string;
    forgeName: string;
    signatureWeapon: string;
    shopName: string;
    outfitterName: string;
    commandCenter: string;
    approvalQueue: string;
    crewLabel: string;
  };
  ranks: string[];
  palette: {
    bgPrimary: string;
    bgCard: string;
    accentPrimary: string;
    accentSecondary: string;
    accentGold: string;
  };
  gearCatalog: GearItemDTO[];
}

export const GALACTIC_QUEST_THEME: ThemeDefinition = {
  id: 'galactic-quest',
  name: 'Galactic Starfarer',
  tagline: 'Explore the cosmos, complete starship missions, earn Credits, and forge your Laser Sword.',
  available: true,
  terminology: {
    appTitle: 'GeekChores',
    currency: 'Credits',
    xp: 'XP',
    missions: 'Missions',
    missionSingular: 'Mission',
    familyMission: 'Squad Mission',
    rotatingMission: 'Rotating Watch',
    forgeName: 'Laser Sword Forge',
    signatureWeapon: 'Laser Sword',
    shopName: 'Starport Exchange',
    outfitterName: 'Avatar Hangar',
    commandCenter: 'Command Bridge',
    approvalQueue: 'Mission Approvals',
    crewLabel: 'Starfarer Crew',
  },
  ranks: [
    'Star Cadet',         // L1
    'Orbital Scout',      // L2
    'Nebula Apprentice',  // L3
    'Comet Ranger',       // L4
    'Laser Adept',        // L5 - Forge unlocked!
    'Warp Pilot',         // L6
    'Star Sentinel',      // L7
    'Galaxy Guardian',    // L8
    'Nova Commander',     // L9
    'Grand Starfarer',    // L10+
  ],
  palette: {
    bgPrimary: '#070b18',
    bgCard: '#11182c',
    accentPrimary: '#38bdf8',
    accentSecondary: '#a855f7',
    accentGold: '#facc15',
  },
  gearCatalog: [
    // Starter defaults (cost 0, auto-granted)
    {
      id: 'shirt_cadet_tunic',
      name: 'Cadet Star Tunic',
      description: 'Standard-issue explorer tunic for new recruits.',
      category: 'shirt',
      price: 0,
      minLevel: 1,
      visualKey: 'cadet_tunic',
      rarity: 'common',
    },
    {
      id: 'pants_explorer_trousers',
      name: 'Explorer Trousers',
      description: 'Durable utility pants built for starship decks.',
      category: 'pants',
      price: 0,
      minLevel: 1,
      visualKey: 'explorer_trousers',
      rarity: 'common',
    },

    // Hats & Helmets
    {
      id: 'hat_pilot_helmet',
      name: 'Starfighter Pilot Helmet',
      description: 'Orange-and-white visor helmet for ace pilots.',
      category: 'hat',
      price: 60,
      minLevel: 1,
      visualKey: 'pilot_helmet',
      rarity: 'common',
    },
    {
      id: 'hat_scout_hood',
      name: 'Nebula Ranger Hood',
      description: 'Mysterious hooded cowl woven from star-thread.',
      category: 'hat',
      price: 85,
      minLevel: 1,
      visualKey: 'scout_hood',
      rarity: 'rare',
    },
    {
      id: 'hat_astro_visor',
      name: 'Holo-Scanner Visor',
      description: 'Glowing cyan tactical visor that spots dust bunnies.',
      category: 'hat',
      price: 110,
      minLevel: 2,
      visualKey: 'astro_visor',
      rarity: 'rare',
    },
    {
      id: 'hat_bounty_helm',
      name: 'Titanium T-Visor Helm',
      description: 'Polished alloy helmet forged in the outer rim.',
      category: 'hat',
      price: 160,
      minLevel: 3,
      visualKey: 'bounty_helm',
      rarity: 'epic',
    },
    {
      id: 'hat_commander_cap',
      name: 'Fleet Admiral Cap',
      description: 'Crisp starfleet officer cap with gold insignia.',
      category: 'hat',
      price: 130,
      minLevel: 2,
      visualKey: 'commander_cap',
      rarity: 'rare',
    },
    {
      id: 'hat_star_crown',
      name: 'Crown of Constellations',
      description: 'Radiant golden circlet for galactic royalty.',
      category: 'hat',
      price: 220,
      minLevel: 4,
      visualKey: 'star_crown',
      rarity: 'legendary',
    },

    // Shirts & Tunics
    {
      id: 'shirt_flight_suit',
      name: 'Solar Flight Suit',
      description: 'Bright orange starfighter jacket with harness straps.',
      category: 'shirt',
      price: 75,
      minLevel: 1,
      visualKey: 'flight_suit',
      rarity: 'common',
    },
    {
      id: 'shirt_guardian_robe',
      name: 'Aether Guardian Robe',
      description: 'Flowing ceremonial tunic worn by cosmic peacekeepers.',
      category: 'shirt',
      price: 115,
      minLevel: 2,
      visualKey: 'guardian_robe',
      rarity: 'rare',
    },
    {
      id: 'shirt_cyber_jacket',
      name: 'Smuggler Nova Jacket',
      description: 'Rugged spacefarer vest with glowing trim.',
      category: 'shirt',
      price: 120,
      minLevel: 2,
      visualKey: 'cyber_jacket',
      rarity: 'rare',
    },
    {
      id: 'shirt_alloy_armor',
      name: 'Starsteel Chestplate',
      description: 'Reinforced chrome-and-cobalt battle armor.',
      category: 'shirt',
      price: 185,
      minLevel: 3,
      visualKey: 'alloy_armor',
      rarity: 'epic',
    },
    {
      id: 'shirt_royal_cape',
      name: 'Galactic Sovereign Cape',
      description: 'Deep violet star-embroidered mantle with gold clasp.',
      category: 'shirt',
      price: 240,
      minLevel: 4,
      visualKey: 'royal_cape',
      rarity: 'legendary',
    },

    // Pants & Boots
    {
      id: 'pants_flight_boots',
      name: 'Booster Flight Pants',
      description: 'Padded flight trousers with magnetic deck boots.',
      category: 'pants',
      price: 65,
      minLevel: 1,
      visualKey: 'flight_boots',
      rarity: 'common',
    },
    {
      id: 'pants_stealth_greaves',
      name: 'Shadow Stealth Greaves',
      description: 'Sleek midnight leggings with glowing knee pads.',
      category: 'pants',
      price: 105,
      minLevel: 2,
      visualKey: 'stealth_greaves',
      rarity: 'rare',
    },
    {
      id: 'pants_hover_boots',
      name: 'Anti-Grav Hover Boots',
      description: 'Plasma-thruster boots that glide across clean floors.',
      category: 'pants',
      price: 175,
      minLevel: 3,
      visualKey: 'hover_boots',
      rarity: 'epic',
    },

    // Starships (displayed in portrait background!)
    {
      id: 'ship_dart_interceptor',
      name: 'Dart Interceptor',
      description: 'Nimble twin-engine scout fighter.',
      category: 'ship',
      price: 140,
      minLevel: 1,
      visualKey: 'dart_interceptor',
      rarity: 'common',
    },
    {
      id: 'ship_quad_wing',
      name: 'Quad-Wing Starfighter',
      description: 'Iconic four-foil starfighter built for daring rescues.',
      category: 'ship',
      price: 220,
      minLevel: 2,
      visualKey: 'quad_wing',
      rarity: 'rare',
    },
    {
      id: 'ship_cargo_saucer',
      name: 'Hyper-Cargo Freighter',
      description: 'Fastest orbital saucer freighter in the sector.',
      category: 'ship',
      price: 300,
      minLevel: 3,
      visualKey: 'cargo_saucer',
      rarity: 'epic',
    },
    {
      id: 'ship_solar_cruiser',
      name: 'Nebula Flagship Cruiser',
      description: 'Gleaming capital starship with twin warp rings.',
      category: 'ship',
      price: 420,
      minLevel: 5,
      visualKey: 'solar_cruiser',
      rarity: 'legendary',
    },

    // Laser Sword Forge Parts (5 required + Level 5 to unlock the Snake Forge!)
    {
      id: 'part_alloy_hilt',
      name: 'Starsteel Hilt Core',
      description: 'Laser Sword Part 1/5 — Ergonomic alloy grip casing.',
      category: 'sword_part',
      price: 50,
      minLevel: 1,
      visualKey: 'part_hilt',
      rarity: 'rare',
    },
    {
      id: 'part_power_cell',
      name: 'Fusion Power Cell',
      description: 'Laser Sword Part 2/5 — Rechargeable plasma battery core.',
      category: 'sword_part',
      price: 60,
      minLevel: 1,
      visualKey: 'part_cell',
      rarity: 'rare',
    },
    {
      id: 'part_focusing_lens',
      name: 'Prism Focusing Lens',
      description: 'Laser Sword Part 3/5 — Channels energy into a crisp beam.',
      category: 'sword_part',
      price: 70,
      minLevel: 2,
      visualKey: 'part_lens',
      rarity: 'epic',
    },
    {
      id: 'part_emitter_shroud',
      name: 'Plasma Emitter Shroud',
      description: 'Laser Sword Part 4/5 — Stabilizes the blade aperture.',
      category: 'sword_part',
      price: 80,
      minLevel: 3,
      visualKey: 'part_emitter',
      rarity: 'epic',
    },
    {
      id: 'part_plasma_crystal',
      name: 'Resonant Plasma Crystal',
      description: 'Laser Sword Part 5/5 — Rare crystal heart of every Laser Sword.',
      category: 'sword_part',
      price: 100,
      minLevel: 4,
      visualKey: 'part_crystal',
      rarity: 'legendary',
    },
  ],
};
