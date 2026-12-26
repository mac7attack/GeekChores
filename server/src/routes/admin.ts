import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import {
  applyThemeToStandardChores,
  db,
  getSetting,
  logActivity,
  setSetting,
  UPLOADS_DIR,
} from '../db.js';
import { requireAuth, requireRole, type AuthedRequest } from '../auth.js';
import {
  changeFamilyCode,
  familyCodeIsSet,
  MAX_FAMILY_CODE_LENGTH,
  MIN_FAMILY_CODE_LENGTH,
  normalizeFamilyCode,
  trustDevice,
} from '../familyCode.js';
import {
  getThemePack,
  listThemeSummaries,
  loadAllThemes,
} from '../themeLoader.js';

export const themesRouter = Router();

// Public theme discovery endpoint (also used on Setup / Login screens)
themesRouter.get('/', (_req, res) => {
  const activeId = getSetting('theme_id', 'galactic-quest');
  const activeTheme = getThemePack(activeId);
  res.json({
    activeThemeId: activeTheme.id,
    activeTheme,
    themes: listThemeSummaries(),
  });
});

export const adminRouter = Router();
adminRouter.use(requireAuth);

adminRouter.get('/settings', (_req, res) => {
  const activeId = getSetting('theme_id', 'galactic-quest');
  const activeTheme = getThemePack(activeId);
  res.json({
    householdName: getSetting('household_name', activeTheme.terminology.defaultBaseName),
    themeId: activeTheme.id,
    timezone: getSetting('timezone', process.env.TZ || 'America/New_York'),
    availableThemes: listThemeSummaries(),
    familyCodeSet: familyCodeIsSet(),
  });
});

adminRouter.put('/family-code', requireRole('admin'), (req: AuthedRequest, res) => {
  const { code } = req.body as { code?: unknown };
  if (code !== null) {
    const length = typeof code === 'string' ? normalizeFamilyCode(code).length : 0;
    if (length < MIN_FAMILY_CODE_LENGTH || length > MAX_FAMILY_CODE_LENGTH) {
      res.status(400).json({ error: `The family code needs ${MIN_FAMILY_CODE_LENGTH} to ${MAX_FAMILY_CODE_LENGTH} letters or numbers.` });
      return;
    }
  }
  changeFamilyCode(code as string | null, req.sessionToken!);
  if (code !== null) trustDevice(req, res);
  res.json({ familyCodeSet: familyCodeIsSet() });
});

adminRouter.put('/settings', requireRole('admin'), (req: AuthedRequest, res) => {
  const { householdName, themeId, timezone, updateStandardChores = true } = req.body as {
    householdName?: string;
    themeId?: string;
    timezone?: string;
    updateStandardChores?: boolean;
  };

  if (householdName && householdName.trim().length >= 2) {
    setSetting('household_name', householdName.trim().slice(0, 60));
  }

  let updatedChoresCount = 0;
  if (themeId) {
    const all = loadAllThemes();
    if (!all.has(themeId)) {
      res.status(400).json({ error: `Theme pack "${themeId}" was not found in themes/.` });
      return;
    }
    const prevThemeId = getSetting('theme_id', 'galactic-quest');
    setSetting('theme_id', themeId);
    const nextPack = all.get(themeId)!.pack;

    if (updateStandardChores && prevThemeId !== themeId) {
      updatedChoresCount = applyThemeToStandardChores(nextPack.standardChoreTitles);
    }
    if (prevThemeId !== themeId) {
      logActivity(
        req.user!.id,
        'theme_changed',
        `${req.user!.displayName} activated the "${nextPack.name}" theme pack!`
      );
    }
  }

  if (timezone && timezone.trim().length >= 2) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timezone.trim() });
      setSetting('timezone', timezone.trim());
    } catch {
      res.status(400).json({ error: 'Invalid IANA timezone identifier.' });
      return;
    }
  }

  const finalTheme = getThemePack(getSetting('theme_id', 'galactic-quest'));
  res.json({
    householdName: getSetting('household_name', finalTheme.terminology.defaultBaseName),
    themeId: finalTheme.id,
    timezone: getSetting('timezone', process.env.TZ || 'America/New_York'),
    availableThemes: listThemeSummaries(),
    familyCodeSet: familyCodeIsSet(),
    activeTheme: finalTheme,
    updatedChoresCount,
  });
});

adminRouter.get('/activity', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT a.id, a.user_id, u.display_name AS user_display_name, a.event_type, a.message, a.created_at
       FROM activity_log a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.id DESC
       LIMIT 40`
    )
    .all() as {
    id: number;
    user_id: number | null;
    user_display_name: string | null;
    event_type: string;
    message: string;
    created_at: string;
  }[];

  res.json({
    activity: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      userDisplayName: r.user_display_name,
      eventType: r.event_type,
      message: r.message,
      createdAt: r.created_at,
    })),
  });
});

export const uploadsRouter = Router();
uploadsRouter.use(requireAuth);

uploadsRouter.get('/:filename', (req, res) => {
  const safeName = path.basename(String(req.params.filename));
  if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }

  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Photo not found.' });
    return;
  }

  res.sendFile(fullPath);
});
