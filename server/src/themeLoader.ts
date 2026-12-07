import fs from 'node:fs';
import path from 'node:path';
import type { ThemePack, ThemeSummaryDTO } from '../../shared/types.js';
import { GALACTIC_QUEST_FALLBACK } from '../../shared/themes/index.js';

const BUILTIN_THEMES_DIR = path.resolve(process.cwd(), 'themes');
const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), 'data');
export const CUSTOM_THEMES_DIR = path.join(DATA_DIR, 'themes');

fs.mkdirSync(CUSTOM_THEMES_DIR, { recursive: true });

function isValidThemePack(obj: unknown): obj is ThemePack {
  if (!obj || typeof obj !== 'object') return false;
  const candidate = obj as Partial<ThemePack>;
  return (
    typeof candidate.id === 'string' &&
    /^[a-z0-9-]+$/.test(candidate.id) &&
    typeof candidate.name === 'string' &&
    typeof candidate.tagline === 'string' &&
    typeof candidate.avatarStyle === 'string' &&
    ['scifi', 'hero', 'fantasy', 'robot'].includes(candidate.avatarStyle) &&
    Boolean(candidate.palette && typeof candidate.palette.bgPrimary === 'string') &&
    Boolean(candidate.terminology && typeof candidate.terminology.currency === 'string') &&
    Array.isArray(candidate.ranks) &&
    candidate.ranks.length >= 5 &&
    Array.isArray(candidate.gearCatalog) &&
    candidate.gearCatalog.length >= 7
  );
}

function scanDirectory(
  dir: string,
  source: 'builtin' | 'custom',
  registry: Map<string, { pack: ThemePack; source: 'builtin' | 'custom' }>
): void {
  if (!fs.existsSync(dir)) return;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    if (entry.name.endsWith('.schema.json')) continue;

    const fullPath = path.join(dir, entry.name);
    try {
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (isValidThemePack(parsed)) {
        registry.set(parsed.id, { pack: parsed, source });
      } else {
        console.warn(`[ThemeLoader] Skipping invalid theme pack: ${fullPath}`);
      }
    } catch (err) {
      console.warn(
        `[ThemeLoader] Failed to parse theme file ${fullPath}:`,
        err instanceof Error ? err.message : err
      );
    }
  }
}

export function loadAllThemes(): Map<
  string,
  { pack: ThemePack; source: 'builtin' | 'custom' }
> {
  const registry = new Map<string, { pack: ThemePack; source: 'builtin' | 'custom' }>();
  scanDirectory(BUILTIN_THEMES_DIR, 'builtin', registry);
  // Custom drop-in themes in /data/themes can add new themes or override built-ins
  scanDirectory(CUSTOM_THEMES_DIR, 'custom', registry);

  if (registry.size === 0) {
    registry.set(GALACTIC_QUEST_FALLBACK.id, {
      pack: GALACTIC_QUEST_FALLBACK,
      source: 'builtin',
    });
  }
  return registry;
}

export function getThemePack(themeId?: string): ThemePack {
  const registry = loadAllThemes();
  if (themeId && registry.has(themeId)) {
    return registry.get(themeId)!.pack;
  }
  return (
    registry.get('galactic-quest')?.pack ||
    registry.values().next().value?.pack ||
    GALACTIC_QUEST_FALLBACK
  );
}

export function listThemeSummaries(): ThemeSummaryDTO[] {
  const registry = loadAllThemes();
  const preferredOrder = ['galactic-quest', 'hero-academy', 'dragons-wizards', 'robot-workshop'];
  const items = [...registry.values()];
  items.sort((a, b) => {
    const ia = preferredOrder.indexOf(a.pack.id);
    const ib = preferredOrder.indexOf(b.pack.id);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.pack.name.localeCompare(b.pack.name);
  });

  return items.map(({ pack, source }) => ({
    id: pack.id,
    name: pack.name,
    tagline: pack.tagline,
    avatarStyle: pack.avatarStyle,
    badgeIcon: pack.badgeIcon,
    palette: pack.palette,
    available: true,
    source,
  }));
}

export function getRankForThemeLevel(level: number, themeId?: string): string {
  const pack = getThemePack(themeId);
  const idx = Math.min(Math.max(level - 1, 0), pack.ranks.length - 1);
  return pack.ranks[idx];
}
