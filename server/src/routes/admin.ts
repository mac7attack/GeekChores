import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { db, getSetting, setSetting, UPLOADS_DIR } from '../db.js';
import { requireAuth, requireRole, type AuthedRequest } from '../auth.js';
import { PLANNED_THEMES, THEMES } from '../../../shared/themes/index.js';

export const adminRouter = Router();
adminRouter.use(requireAuth);

adminRouter.get('/settings', (_req, res) => {
  res.json({
    householdName: getSetting('household_name', 'Starfarer Base'),
    themeId: getSetting('theme_id', 'galactic-quest'),
    timezone: getSetting('timezone', process.env.TZ || 'America/New_York'),
    availableThemes: PLANNED_THEMES,
  });
});

adminRouter.put('/settings', requireRole('admin'), (req: AuthedRequest, res) => {
  const { householdName, themeId, timezone } = req.body as {
    householdName?: string;
    themeId?: string;
    timezone?: string;
  };

  if (householdName && householdName.trim().length >= 2) {
    setSetting('household_name', householdName.trim().slice(0, 60));
  }
  if (themeId && themeId in THEMES) {
    setSetting('theme_id', themeId);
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

  res.json({
    householdName: getSetting('household_name', 'Starfarer Base'),
    themeId: getSetting('theme_id', 'galactic-quest'),
    timezone: getSetting('timezone', process.env.TZ || 'America/New_York'),
    availableThemes: PLANNED_THEMES,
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
