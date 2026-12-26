export type UserRole = 'admin' | 'adult' | 'kid';

export type AssignmentType = 'single' | 'multi' | 'rotating' | 'family';
export type RecurrenceType = 'daily' | 'weekly' | 'one_time';
export type ApprovalMode = 'none' | 'approval' | 'photo';
export type CompletionStatus = 'pending' | 'approved' | 'rejected';

export type GearCategory = 'hat' | 'shirt' | 'pants' | 'ship' | 'sword_part';

export type BladeColorId =
  | 'cobalt'
  | 'emerald'
  | 'amethyst'
  | 'solar'
  | 'cyan'
  | 'crimson';

export interface AvatarConfig {
  skinColor: string;
  hairStyle: 'short' | 'spiky' | 'long' | 'bun' | 'curly' | 'bald';
  hairColor: string;
  eyeColor: string;
  bgStyle: 'nebula' | 'starfield' | 'sunset' | 'emerald' | 'crimson';
  equippedHat: string | null;
  equippedShirt: string | null;
  equippedPants: string | null;
  equippedShip: string | null;
  laserSwordForged: boolean;
  equippedLaserSword: boolean;
  laserSwordColor: BladeColorId;
  laserSwordHilt: 'classic' | 'guardian' | 'sleek';
}

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  skinColor: '#f2c29b',
  hairStyle: 'spiky',
  hairColor: '#3b2820',
  eyeColor: '#38bdf8',
  bgStyle: 'nebula',
  equippedHat: null,
  equippedShirt: 'shirt_cadet_tunic',
  equippedPants: 'pants_explorer_trousers',
  equippedShip: null,
  laserSwordForged: false,
  equippedLaserSword: false,
  laserSwordColor: 'cobalt',
  laserSwordHilt: 'classic',
};

export interface UserPublic {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
  hasPin: boolean;
  xp: number;
  level: number;
  rankTitle: string;
  nextLevelXp: number;
  currentLevelXp: number;
  credits: number;
  avatar: AvatarConfig;
  snakeHighScore: number;
  streak: StreakDTO;
  ownedGearIds: string[];
  active: boolean;
  createdAt: string;
}

export interface ChoreDTO {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  xpReward: number;
  creditReward: number;
  /** Paid to each kid who finishes the chore. */
  allowanceCents: number;
  assignmentType: AssignmentType;
  recurrence: RecurrenceType;
  approvalMode: ApprovalMode;
  assignedUserIds: number[];
  allHousehold: boolean;
  rotationIndex: number;
  currentRotationUserId: number | null;
  isStandard: boolean;
  active: boolean;
  archived: boolean;
  createdAt: string;
  // Computed for current cycle:
  cycleKey: string;
  myStatus: 'available' | 'pending' | 'approved' | 'rejected' | 'not_my_turn' | 'not_assigned';
  myRejectionNote: string | null;
  familyProgress?: {
    requiredUserIds: number[];
    completedUserIds: number[];
    pendingUserIds: number[];
    rewarded: boolean;
  };
}

export interface CompletionDTO {
  id: number;
  choreId: number;
  choreTitle: string;
  choreSubtitle: string;
  choreAssignmentType: AssignmentType;
  userId: number;
  userDisplayName: string;
  userAvatar: AvatarConfig;
  cycleKey: string;
  status: CompletionStatus;
  photoUrl: string | null;
  note: string | null;
  reviewNote: string | null;
  xpReward: number;
  creditReward: number;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
}

export interface GearItemDTO {
  id: string;
  name: string;
  description: string;
  category: GearCategory;
  price: number;
  minLevel: number;
  visualKey: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  owned?: boolean;
  equipped?: boolean;
}

export interface RealRewardDTO {
  id: number;
  name: string;
  description: string;
  icon: string;
  price: number;
  active: boolean;
}

export interface RewardRedemptionDTO {
  id: number;
  rewardId: number;
  rewardName: string;
  rewardIcon: string;
  userId: number;
  userDisplayName: string;
  userAvatar: AvatarConfig;
  cost: number;
  status: 'pending' | 'fulfilled' | 'cancelled';
  createdAt: string;
  fulfilledAt: string | null;
}

export interface ActivityEventDTO {
  id: number;
  userId: number | null;
  userDisplayName: string | null;
  eventType: string;
  message: string;
  createdAt: string;
}

export interface ForgeStatusDTO {
  currentLevel: number;
  requiredLevel: number;
  levelMet: boolean;
  requiredParts: { id: string; name: string; owned: boolean; price: number }[];
  allPartsOwned: boolean;
  canForge: boolean;
  alreadyForged: boolean;
  snakeHighScore: number;
  targetNodes: number;
}

export type AvatarThemeStyle = 'scifi' | 'hero' | 'fantasy' | 'robot';

export interface ThemeBladeColor {
  name: string;
  core: string;
  glow: string;
  tailwind: string;
}

export interface ThemePack {
  id: string;
  name: string;
  tagline: string;
  avatarStyle: AvatarThemeStyle;
  badgeIcon: 'sparkles' | 'shield' | 'flame' | 'cpu';
  palette: {
    bgPrimary: string;
    bgCard: string;
    accentPrimary: string;
    accentSecondary: string;
    accentGold: string;
    glow1: string;
    glow2: string;
  };
  terminology: {
    appTitle: string;
    subtitle: string;
    defaultBaseName: string;
    currency: string;
    currencyShort: string;
    xp: string;
    missions: string;
    missionSingular: string;
    familyMission: string;
    rotatingMission: string;
    forgeName: string;
    signatureWeapon: string;
    forgeGameTitle: string;
    forgeNodeName: string;
    forgePartLabel: string;
    forgeSpeedSlow: string;
    forgeSpeedFast: string;
    shopName: string;
    outfitterName: string;
    commandCenter: string;
    approvalQueue: string;
    crewLabel: string;
    memberSingular: string;
    companionLabel: string;
    companionSingular: string;
    hatLabel: string;
    shirtLabel: string;
    pantsLabel: string;
  };
  ranks: string[];
  bladeColors?: Partial<Record<BladeColorId, ThemeBladeColor>>;
  gearCatalog: GearItemDTO[];
  standardChoreTitles?: Record<string, string>;
}

export interface ThemeSummaryDTO {
  id: string;
  name: string;
  tagline: string;
  avatarStyle: AvatarThemeStyle;
  badgeIcon: ThemePack['badgeIcon'];
  palette: ThemePack['palette'];
  available: boolean;
  source: 'builtin' | 'custom';
}

export interface HouseholdSettingsDTO {
  householdName: string;
  themeId: string;
  timezone: string;
  availableThemes: ThemeSummaryDTO[];
  familyCodeSet: boolean;
}

export interface StreakDTO {
  current: number;
  best: number;
  doneToday: boolean;
  restDayLeft: boolean;
  next: { days: number; credits: number } | null;
}

/** Bonus credits for each streak length, paid once per streak. */
export const STREAK_MILESTONES = [
  { days: 3, credits: 10 },
  { days: 7, credits: 30 },
  { days: 14, credits: 60 },
  { days: 30, credits: 150 },
  { days: 60, credits: 300 },
  { days: 100, credits: 500 },
];

export interface QuestDTO {
  id: number;
  title: string;
  description: string;
  target: number;
  progress: number;
  contributions: { userId: number; count: number }[];
  startsOn: string;
  endsOn: string;
  xpReward: number;
  creditReward: number;
  prize: string;
  status: 'active' | 'complete' | 'ended';
}

export interface AllowanceDTO {
  userId: number;
  displayName: string;
  owedCents: number;
  entries: { id: number; choreTitle: string; day: string; cents: number }[];
  payouts: { id: number; cents: number; paidAt: string; paidBy: string | null }[];
}

export const MAX_ALLOWANCE_CENTS = 10000;

export const ARCADE_GAMES = {
  memory: { name: 'Memory Match', maxScore: 1000 },
  catch: { name: 'Gem Catch', maxScore: 9999 },
  code: { name: 'Code Breaker', maxScore: 1000 },
} as const;
export type ArcadeGameId = keyof typeof ARCADE_GAMES;

/** Arcade plays earned by each chore finished today. */
export const PLAYS_PER_CHORE = 2;

export interface ArcadeStatusDTO {
  playsLeft: number;
  playsPerChore: number;
  scores: Record<ArcadeGameId, { userId: number; displayName: string; score: number }[]>;
}

export const FORGE_REQUIRED_LEVEL = 5;
export const FORGE_TARGET_NODES = 12;

export const LASER_SWORD_PART_IDS = [
  'part_emitter_shroud',
  'part_plasma_crystal',
  'part_focusing_lens',
  'part_power_cell',
  'part_alloy_hilt',
] as const;

export const BLADE_COLORS: Record<
  BladeColorId,
  { name: string; core: string; glow: string; tailwind: string }
> = {
  cobalt: {
    name: 'Cobalt Nova',
    core: '#e0f2fe',
    glow: '#38bdf8',
    tailwind: 'from-sky-400 to-blue-600',
  },
  emerald: {
    name: 'Emerald Pulse',
    core: '#dcfce7',
    glow: '#22c55e',
    tailwind: 'from-emerald-400 to-green-600',
  },
  amethyst: {
    name: 'Amethyst Rift',
    core: '#f3e8ff',
    glow: '#a855f7',
    tailwind: 'from-purple-400 to-violet-600',
  },
  solar: {
    name: 'Solar Flare',
    core: '#fef9c3',
    glow: '#facc15',
    tailwind: 'from-amber-300 to-yellow-500',
  },
  cyan: {
    name: 'Hyper Cyan',
    core: '#cffafe',
    glow: '#06b6d4',
    tailwind: 'from-cyan-300 to-teal-500',
  },
  crimson: {
    name: 'Crimson Forge',
    core: '#fee2e2',
    glow: '#ef4444',
    tailwind: 'from-rose-400 to-red-600',
  },
};

/**
 * Total cumulative XP required to reach a given level (1-indexed).
 * Level 1 = 0 XP
 * Level 2 = 120 XP
 * Level 3 = 280 XP
 * Level 4 = 480 XP
 * Level 5 = 720 XP (Unlocks Laser Sword Forge!)
 */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let l = 1; l < level; l++) {
    total += 120 + (l - 1) * 40;
  }
  return total;
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
} {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) {
    level++;
  }
  return {
    level,
    currentLevelXp: xpForLevel(level),
    nextLevelXp: xpForLevel(level + 1),
  };
}
