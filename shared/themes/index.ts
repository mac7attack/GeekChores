import { GALACTIC_QUEST_THEME, type ThemeDefinition } from './galacticQuest.js';

export const THEMES: Record<string, ThemeDefinition> = {
  'galactic-quest': GALACTIC_QUEST_THEME,
};

export const PLANNED_THEMES = [
  {
    id: 'galactic-quest',
    name: GALACTIC_QUEST_THEME.name,
    tagline: GALACTIC_QUEST_THEME.tagline,
    available: true,
  },
  {
    id: 'hero-academy',
    name: 'Super Hero Academy',
    tagline: 'Train superpowers, complete hero patrols, and build your signature gadget.',
    available: false,
    plannedVersion: 'v2',
  },
  {
    id: 'arcane-quest',
    name: 'Realm of Dragons & Wizards',
    tagline: 'Embark on castle quests, brew potions, and forge an enchanted staff.',
    available: false,
    plannedVersion: 'v3',
  },
];

export function getTheme(themeId?: string): ThemeDefinition {
  if (themeId && THEMES[themeId]) {
    return THEMES[themeId];
  }
  return GALACTIC_QUEST_THEME;
}

export function getRankForLevel(level: number, themeId?: string): string {
  const theme = getTheme(themeId);
  const idx = Math.min(Math.max(level - 1, 0), theme.ranks.length - 1);
  return theme.ranks[idx];
}

export type { ThemeDefinition };
