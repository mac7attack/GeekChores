import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { db, getSetting, setSetting } from './db.js';
import { hashSecret, isHttps, verifySecret } from './auth.js';

/**
 * The family code is typed once on each tablet or browser. Until then the app shows
 * no names, and kids can't sign in there. With no code set, everything stays open.
 */
export const DEVICE_COOKIE_NAME = 'geekchores_device';
export const MIN_FAMILY_CODE_LENGTH = 6;
export const MAX_FAMILY_CODE_LENGTH = 64;
const DAYS = 400; // the longest browsers keep a cookie

const digest = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Capitals and spaces don't matter, because tablets like to add them. */
export const normalizeFamilyCode = (code: string) => code.toLowerCase().replace(/\s+/g, '');

export const familyCodeIsSet = () => getSetting('family_code_hash') !== '';

export const familyCodeMatches = (code: string) =>
  verifySecret(normalizeFamilyCode(code), getSetting('family_code_hash'));

function setDeviceCookie(req: Request, res: Response, token: string): void {
  res.cookie(DEVICE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps(req),
    maxAge: DAYS * 24 * 60 * 60_000,
    path: '/',
  });
}

export function trustDevice(req: Request, res: Response): void {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('DELETE FROM trusted_devices WHERE last_seen < datetime(\'now\', ?)').run(`-${DAYS} days`);
  db.prepare('INSERT INTO trusted_devices (token_hash) VALUES (?)').run(digest(token));
  setDeviceCookie(req, res, token);
}

/** True if this browser may see the family's names. */
export function deviceIsTrusted(req: Request): boolean {
  if (!familyCodeIsSet()) return true;
  const token = req.cookies?.[DEVICE_COOKIE_NAME] as unknown;
  return (
    typeof token === 'string' &&
    db
      .prepare("SELECT 1 FROM trusted_devices WHERE token_hash = ? AND last_seen >= datetime('now', ?)")
      .get(digest(token), `-${DAYS} days`) !== undefined
  );
}

/** Restarts the 400 days each time the app is opened, so a tablet in use is never asked again. */
export function renewDevice(req: Request, res: Response): void {
  const token = req.cookies?.[DEVICE_COOKIE_NAME] as unknown;
  if (typeof token !== 'string') return;
  const renewed = db
    .prepare("UPDATE trusted_devices SET last_seen = datetime('now') WHERE token_hash = ?")
    .run(digest(token));
  if (renewed.changes) setDeviceCookie(req, res, token);
}

/** Sets or removes the code. Every other device is signed out and must enter the new one. */
export function changeFamilyCode(code: string | null, keepSession: string): void {
  db.transaction(() => {
    setSetting('family_code_hash', code === null ? '' : hashSecret(normalizeFamilyCode(code)));
    db.prepare('DELETE FROM trusted_devices').run();
    if (code !== null) db.prepare('DELETE FROM sessions WHERE token != ?').run(keepSession);
  })();
}
