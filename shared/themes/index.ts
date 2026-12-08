import type { ThemePack } from '../types.js';
import { GALACTIC_QUEST_THEME } from './galacticQuest.js';

export const GALACTIC_QUEST_FALLBACK: ThemePack = GALACTIC_QUEST_THEME;

export function getRankFromPack(level: number, pack: ThemePack): string {
  const idx = Math.min(Math.max(level - 1, 0), pack.ranks.length - 1);
  return pack.ranks[idx];
}
