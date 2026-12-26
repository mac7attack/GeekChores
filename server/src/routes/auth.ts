import { Router, type Response } from 'express';
import {
  applyThemeToStandardChores,
  db,
  getSetting,
  grantStarterGear,
  logActivity,
  parseAvatar,
  seedInitialContent,
  setSetting,
} from '../db.js';
import {
  getRankForThemeLevel,
  getThemePack,
  listThemeSummaries,
  loadAllThemes,
} from '../themeLoader.js';
import {
  clearSessionCookie,
  createSession,
  destroySession,
  getUserById,
  hashSecret,
  MIN_PASSWORD_LENGTH,
  requireAuth,
  setSessionCookie,
  verifySecret,
  type AuthedRequest,
} from '../auth.js';
import { deviceIsTrusted, familyCodeIsSet, familyCodeMatches, renewDevice, trustDevice } from '../familyCode.js';
import { clearFailures, recordFailure, secondsUntilAllowed } from '../loginThrottle.js';
import {
  calculateLevelFromXp,
  DEFAULT_AVATAR_CONFIG,
  type AvatarConfig,
  type UserRole,
} from '../../../shared/types.js';

export const authRouter = Router();

function isInitialized(): boolean {
  const row = db
    .prepare('SELECT COUNT(*) as cnt FROM users')
    .get() as { cnt: number };
  return row.cnt > 0;
}

authRouter.get('/status', (req: AuthedRequest, res) => {
  const initialized = isInitialized();
  const householdName = getSetting('household_name', 'Starfarer Base');
  const themeId = getSetting('theme_id', 'galactic-quest');
  const timezone = getSetting('timezone', process.env.TZ || 'America/New_York');

  const token = req.cookies?.geekchores_session as string | undefined;
  let user = null;
  if (token) {
    const session = db
      .prepare(
        `SELECT s.user_id, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND u.active = 1`
      )
      .get(token) as { user_id: number; expires_at: string } | undefined;

    if (session && new Date(session.expires_at).getTime() >= Date.now()) {
      user = getUserById(session.user_id);
    }
  }

  // Someone signed in has already proven who they are.
  const trusted = deviceIsTrusted(req);
  if (familyCodeIsSet()) {
    if (trusted) renewDevice(req, res);
    else if (user) trustDevice(req, res);
  }
  const needsFamilyCode = !trusted && !user;

  const theme = getThemePack(themeId);
  const availableThemes = listThemeSummaries();

  res.json({
    initialized,
    householdName: needsFamilyCode ? '' : householdName,
    themeId: theme.id,
    timezone: needsFamilyCode ? '' : timezone,
    theme,
    availableThemes,
    user,
    needsFamilyCode,
  });
});

authRouter.post('/setup', (req, res) => {
  if (isInitialized()) {
    res.status(409).json({ error: 'Household is already initialized.' });
    return;
  }

  const {
    householdName = 'Starfarer Base',
    displayName,
    username,
    password,
    timezone,
    themeId,
    avatar,
  } = req.body as {
    householdName?: string;
    displayName?: string;
    username?: string;
    password?: string;
    timezone?: string;
    themeId?: string;
    avatar?: Partial<AvatarConfig>;
  };

  if (!displayName || displayName.trim().length < 2) {
    res.status(400).json({ error: 'Admin display name must be at least 2 characters.' });
    return;
  }
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    res.status(400).json({ error: `Admin password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
    return;
  }

  const cleanUsername = (
    username?.trim() ||
    displayName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
  ).slice(0, 24) || 'commander';

  const avatarConfig: AvatarConfig = {
    ...DEFAULT_AVATAR_CONFIG,
    ...(avatar || {}),
    equippedShirt: 'shirt_cadet_tunic',
    equippedPants: 'pants_explorer_trousers',
    laserSwordForged: false,
    equippedLaserSword: false,
  };

  const passwordHash = hashSecret(password);

  const selectedTheme =
    themeId && loadAllThemes().has(themeId) ? getThemePack(themeId) : getThemePack('galactic-quest');

  const tx = db.transaction(() => {
    setSetting('theme_id', selectedTheme.id);
    setSetting(
      'household_name',
      householdName.trim() || selectedTheme.terminology.defaultBaseName
    );
    if (timezone && typeof timezone === 'string') {
      setSetting('timezone', timezone);
    }

    const result = db
      .prepare(
        `INSERT INTO users (username, display_name, role, password_hash, pin_hash, xp, credits, avatar_json, active)
         VALUES (?, ?, 'admin', ?, NULL, 0, 50, ?, 1)`
      )
      .run(cleanUsername, displayName.trim(), passwordHash, JSON.stringify(avatarConfig));

    const adminId = Number(result.lastInsertRowid);
    grantStarterGear(adminId);
    seedInitialContent(adminId);
    applyThemeToStandardChores(selectedTheme.standardChoreTitles);
    logActivity(
      adminId,
      'setup',
      `${displayName.trim()} launched ${householdName.trim() || selectedTheme.terminology.defaultBaseName} with the ${selectedTheme.name} theme!`
    );
    return adminId;
  });

  const adminId = tx();
  const token = createSession(adminId);
  setSessionCookie(req, res, token);
  const user = getUserById(adminId);

  res.status(201).json({ user });
});

/** Sends a 429 and returns true if these keys must wait. */
function mustWait(res: Response, keys: string[]): boolean {
  const wait = secondsUntilAllowed(keys);
  if (wait <= 0) return false;
  res.setHeader('Retry-After', String(wait));
  res.status(429).json({ error: `Too many tries. Wait ${wait < 90 ? `${wait} seconds` : `${Math.ceil(wait / 60)} minutes`} and try again.` });
  return true;
}

authRouter.post('/family-code', (req, res) => {
  const { code } = req.body as { code?: unknown };
  if (deviceIsTrusted(req)) {
    res.json({ ok: true });
    return;
  }
  const keys = [`ip:${req.ip}`, 'family-code'];
  if (mustWait(res, keys)) return;
  if (typeof code !== 'string' || code.length > 200 || !familyCodeMatches(code)) {
    recordFailure(keys);
    res.status(401).json({ error: 'That is not the family code.' });
    return;
  }
  clearFailures('family-code');
  trustDevice(req, res);
  res.json({ ok: true });
});

authRouter.get('/roster', (req, res) => {
  if (!deviceIsTrusted(req)) {
    res.status(401).json({ error: 'Enter the family code first.' });
    return;
  }
  const themeId = getSetting('theme_id', 'galactic-quest');
  const rows = db
    .prepare(
      `SELECT id, username, display_name, role, pin_hash, xp, credits, avatar_json
       FROM users
       WHERE active = 1
       ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'adult' THEN 1 ELSE 2 END, display_name ASC`
    )
    .all() as {
    id: number;
    username: string;
    display_name: string;
    role: UserRole;
    pin_hash: string | null;
    xp: number;
    credits: number;
    avatar_json: string;
  }[];

  const roster = rows.map((r) => {
    const { level } = calculateLevelFromXp(r.xp);
    return {
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      role: r.role,
      hasPin: Boolean(r.pin_hash),
      requiresPassword: r.role === 'admin' || r.role === 'adult',
      level,
      rankTitle: getRankForThemeLevel(level, themeId),
      credits: r.credits,
      avatar: parseAvatar(r.avatar_json),
    };
  });

  res.json({ roster });
});

authRouter.post('/login', (req, res) => {
  const { userId, username, password, pin } = req.body as {
    userId?: number;
    username?: string;
    password?: string;
    pin?: string;
  };

  let row:
    | {
        id: number;
        role: UserRole;
        password_hash: string | null;
        pin_hash: string | null;
        active: number;
      }
    | undefined;

  if (typeof userId === 'number') {
    row = db
      .prepare('SELECT id, role, password_hash, pin_hash, active FROM users WHERE id = ?')
      .get(userId) as typeof row;
  } else if (typeof username === 'string' && username.trim()) {
    row = db
      .prepare('SELECT id, role, password_hash, pin_hash, active FROM users WHERE username = ?')
      .get(username.trim()) as typeof row;
  }

  const ipKey = `ip:${req.ip}`;
  const userKey = `user:${row?.id ?? 'unknown'}`;
  // Without the family code, only a parent's username and password work, and the
  // answers never tell whether a name exists.
  const trusted = deviceIsTrusted(req);
  if (!trusted) {
    const parent = row?.active === 1 && row.role !== 'kid' && typeof userId !== 'number' ? row : undefined;
    const keys = parent ? [ipKey, userKey] : [ipKey];
    if (mustWait(res, keys)) return;
    if (!parent || typeof password !== 'string' || !verifySecret(password, parent.password_hash)) {
      recordFailure(keys);
      res.status(401).json({ error: 'That username or password is not right.' });
      return;
    }
    trustDevice(req, res);
  } else if (mustWait(res, [ipKey, userKey])) return;

  if (!row || row.active !== 1) {
    recordFailure([ipKey]);
    res.status(401).json({ error: 'Explorer not found or inactive.' });
    return;
  }

  if (row.role === 'admin' || row.role === 'adult') {
    if (typeof password !== 'string' || !verifySecret(password, row.password_hash)) {
      recordFailure([ipKey, userKey]);
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }
  } else {
    // Kid login: optional 4-digit PIN
    if (row.pin_hash) {
      if (typeof pin !== 'string' || !verifySecret(pin, row.pin_hash)) {
        recordFailure([ipKey, userKey]);
        res.status(401).json({ error: 'Incorrect 4-digit PIN.' });
        return;
      }
    }
  }

  clearFailures(userKey);
  const token = createSession(row.id);
  setSessionCookie(req, res, token);
  res.json({ user: getUserById(row.id) });
});

authRouter.post('/logout', (req: AuthedRequest, res) => {
  const token = req.cookies?.geekchores_session as string | undefined;
  if (token) destroySession(token);
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});
