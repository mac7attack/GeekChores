import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, getSetting, parseAvatar } from './db.js';
import { calculateLevelFromXp, type UserPublic, type UserRole } from '../../shared/types.js';
import { getStreak } from './streaks.js';
import { getRankForThemeLevel } from './themeLoader.js';

export const SESSION_COOKIE_NAME = 'geekchores_session';
export const MIN_PASSWORD_LENGTH = 8;
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(plain, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSession(userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'
  ).run(token, userId, expiresAt);
  // Cleanup expired sessions occasionally
  db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
  return token;
}

export function destroySession(token: string): void {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/** Signs a user out everywhere, except in the session given. */
export function destroyUserSessions(userId: number, exceptToken = ''): void {
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, exceptToken);
}

export function isHttps(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

interface DbUserRow {
  id: number;
  username: string;
  display_name: string;
  role: UserRole;
  password_hash: string | null;
  pin_hash: string | null;
  xp: number;
  credits: number;
  avatar_json: string;
  snake_high_score: number;
  best_streak: number;
  active: number;
  created_at: string;
}

export function toUserPublic(row: DbUserRow): UserPublic {
  const themeId = getSetting('theme_id', 'galactic-quest');
  const { level, currentLevelXp, nextLevelXp } = calculateLevelFromXp(row.xp);
  const gearRows = db
    .prepare('SELECT gear_id FROM user_gear WHERE user_id = ?')
    .all(row.id) as { gear_id: string }[];

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    role: row.role,
    hasPin: Boolean(row.pin_hash),
    xp: row.xp,
    level,
    rankTitle: getRankForThemeLevel(level, themeId),
    nextLevelXp,
    currentLevelXp,
    credits: row.credits,
    avatar: parseAvatar(row.avatar_json),
    snakeHighScore: row.snake_high_score,
    streak: getStreak(row.id, row.best_streak),
    ownedGearIds: gearRows.map((g) => g.gear_id),
    active: row.active === 1,
    createdAt: row.created_at,
  };
}

export function getUserById(id: number): UserPublic | null {
  const row = db
    .prepare('SELECT * FROM users WHERE id = ?')
    .get(id) as DbUserRow | undefined;
  return row ? toUserPublic(row) : null;
}

export interface AuthedRequest extends Request {
  user?: UserPublic;
  sessionToken?: string;
}

export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const session = db
    .prepare(
      `SELECT s.token, s.user_id, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND u.active = 1`
    )
    .get(token) as { token: string; user_id: number; expires_at: string } | undefined;

  if (!session || new Date(session.expires_at).getTime() < Date.now()) {
    if (session) destroySession(token);
    clearSessionCookie(res);
    res.status(401).json({ error: 'Session expired' });
    return;
  }

  const user = getUserById(session.user_id);
  if (!user) {
    res.status(401).json({ error: 'User not found' });
    return;
  }

  req.user = user;
  req.sessionToken = token;
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient clearance level' });
      return;
    }
    next();
  };
}
