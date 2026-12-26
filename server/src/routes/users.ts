import { Router } from 'express';
import { db, grantStarterGear, logActivity, parseAvatar } from '../db.js';
import { clearFailures } from '../loginThrottle.js';
import { deletePhotos, photosFor } from '../photos.js';
import {
  destroyUserSessions,
  getUserById,
  hashSecret,
  MIN_PASSWORD_LENGTH,
  requireAuth,
  requireRole,
  toUserPublic,
  type AuthedRequest,
} from '../auth.js';
import { grantUserRewards } from '../gameLogic.js';
import {
  BLADE_COLORS,
  DEFAULT_AVATAR_CONFIG,
  type AvatarConfig,
  type BladeColorId,
  type UserRole,
} from '../../../shared/types.js';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/', (req: AuthedRequest, res) => {
  const includeInactive =
    req.user?.role === 'admin' && req.query.includeInactive === '1';

  const rows = db
    .prepare(
      includeInactive
        ? 'SELECT * FROM users ORDER BY CASE role WHEN \'admin\' THEN 0 WHEN \'adult\' THEN 1 ELSE 2 END, display_name ASC'
        : 'SELECT * FROM users WHERE active = 1 ORDER BY CASE role WHEN \'admin\' THEN 0 WHEN \'adult\' THEN 1 ELSE 2 END, display_name ASC'
    )
    .all() as Parameters<typeof toUserPublic>[0][];

  res.json({ users: rows.map(toUserPublic) });
});

usersRouter.post('/', requireRole('admin'), (req: AuthedRequest, res) => {
  const { displayName, username, role, password, pin, avatar } = req.body as {
    displayName?: string;
    username?: string;
    role?: UserRole;
    password?: string;
    pin?: string;
    avatar?: Partial<AvatarConfig>;
  };

  if (!displayName || displayName.trim().length < 2) {
    res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    return;
  }

  if (!role || !['admin', 'adult', 'kid'].includes(role)) {
    res.status(400).json({ error: 'Role must be admin, adult, or kid.' });
    return;
  }

  if ((role === 'admin' || role === 'adult') && (!password || password.length < MIN_PASSWORD_LENGTH)) {
    res.status(400).json({ error: `Adults and admins require a password (at least ${MIN_PASSWORD_LENGTH} characters).` });
    return;
  }

  if (pin && !/^\d{4}$/.test(pin)) {
    res.status(400).json({ error: 'PIN must be exactly 4 digits.' });
    return;
  }

  let baseUsername = (
    username?.trim() ||
    displayName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
  ).slice(0, 20) || 'explorer';

  // Ensure unique username
  let candidate = baseUsername;
  let suffix = 1;
  while (db.prepare('SELECT 1 FROM users WHERE username = ?').get(candidate)) {
    candidate = `${baseUsername}${suffix++}`;
  }

  const avatarConfig: AvatarConfig = {
    ...DEFAULT_AVATAR_CONFIG,
    ...(avatar || {}),
    equippedHat: null,
    equippedShirt: 'shirt_cadet_tunic',
    equippedPants: 'pants_explorer_trousers',
    equippedShip: null,
    laserSwordForged: false,
    equippedLaserSword: false,
  };

  const passwordHash =
    role === 'admin' || role === 'adult' ? hashSecret(password!) : null;
  const pinHash = pin ? hashSecret(pin) : null;

  const result = db
    .prepare(
      `INSERT INTO users (username, display_name, role, password_hash, pin_hash, xp, credits, avatar_json, active)
       VALUES (?, ?, ?, ?, ?, 0, 30, ?, 1)`
    )
    .run(
      candidate,
      displayName.trim(),
      role,
      passwordHash,
      pinHash,
      JSON.stringify(avatarConfig)
    );

  const newId = Number(result.lastInsertRowid);
  grantStarterGear(newId);
  logActivity(
    req.user!.id,
    'user_created',
    `${displayName.trim()} joined the crew as ${role === 'kid' ? 'a Junior Explorer' : role === 'adult' ? 'a Parent Officer' : 'an Admin Commander'}!`
  );

  res.status(201).json({ user: getUserById(newId) });
});

usersRouter.put('/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
    | {
        id: number;
        display_name: string;
        role: UserRole;
        password_hash: string | null;
        pin_hash: string | null;
        active: number;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const { displayName, role, password, pin, clearPin, active } = req.body as {
    displayName?: string;
    role?: UserRole;
    password?: string;
    pin?: string;
    clearPin?: boolean;
    active?: boolean;
  };

  const nextRole = role && ['admin', 'adult', 'kid'].includes(role) ? role : existing.role;
  const nextActive = typeof active === 'boolean' ? (active ? 1 : 0) : existing.active;

  // Protect against removing/deactivating the last active admin
  if (existing.role === 'admin' && (nextRole !== 'admin' || nextActive === 0)) {
    const adminCount = db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND active = 1 AND id != ?")
      .get(id) as { cnt: number };
    if (adminCount.cnt === 0) {
      res.status(400).json({ error: 'Cannot demote or deactivate the last active admin.' });
      return;
    }
  }

  let nextPasswordHash = existing.password_hash;
  if (password && password.length > 0) {
    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
      return;
    }
    nextPasswordHash = hashSecret(password);
  }
  if ((nextRole === 'admin' || nextRole === 'adult') && !nextPasswordHash) {
    res.status(400).json({ error: 'A password is required when promoting to Adult or Admin.' });
    return;
  }

  let nextPinHash = existing.pin_hash;
  if (clearPin) {
    nextPinHash = null;
  } else if (pin && pin.length > 0) {
    if (!/^\d{4}$/.test(pin)) {
      res.status(400).json({ error: 'PIN must be exactly 4 digits.' });
      return;
    }
    nextPinHash = hashSecret(pin);
  }

  db.prepare(
    `UPDATE users
     SET display_name = ?, role = ?, password_hash = ?, pin_hash = ?, active = ?
     WHERE id = ?`
  ).run(
    displayName?.trim() || existing.display_name,
    nextRole,
    nextPasswordHash,
    nextPinHash,
    nextActive,
    id
  );

  // A new password, PIN or role, or a deactivation, signs out that person's devices.
  if (password || pin || nextRole !== existing.role || nextActive === 0) {
    destroyUserSessions(id, id === req.user!.id ? req.sessionToken : '');
    clearFailures(`user:${id}`);
  }

  res.json({ user: getUserById(id) });
});

usersRouter.delete('/:id', requireRole('admin'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.id) {
    res.status(400).json({ error: 'You cannot delete your own account.' });
    return;
  }

  const existing = db.prepare('SELECT role FROM users WHERE id = ?').get(id) as
    | { role: UserRole }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (existing.role === 'admin') {
    const otherAdmins = db
      .prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin' AND active = 1 AND id != ?")
      .get(id) as { cnt: number };
    if (otherAdmins.cnt === 0) {
      res.status(400).json({ error: 'Cannot delete the last active admin.' });
      return;
    }
  }

  const photos = photosFor('user_id', id);
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  deletePhotos(photos);
  res.json({ ok: true });
});

usersRouter.patch('/me/avatar', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const row = db
    .prepare('SELECT avatar_json FROM users WHERE id = ?')
    .get(userId) as { avatar_json: string };
  const current = parseAvatar(row.avatar_json);

  const ownedRows = db
    .prepare('SELECT gear_id FROM user_gear WHERE user_id = ?')
    .all(userId) as { gear_id: string }[];
  const owned = new Set(ownedRows.map((g) => g.gear_id));

  const patch = req.body as Partial<AvatarConfig>;
  const next: AvatarConfig = { ...current };

  if (typeof patch.skinColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.skinColor)) {
    next.skinColor = patch.skinColor;
  }
  if (
    patch.hairStyle &&
    ['short', 'spiky', 'long', 'bun', 'curly', 'bald'].includes(patch.hairStyle)
  ) {
    next.hairStyle = patch.hairStyle;
  }
  if (typeof patch.hairColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.hairColor)) {
    next.hairColor = patch.hairColor;
  }
  if (typeof patch.eyeColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.eyeColor)) {
    next.eyeColor = patch.eyeColor;
  }
  if (
    patch.bgStyle &&
    ['nebula', 'starfield', 'sunset', 'emerald', 'crimson'].includes(patch.bgStyle)
  ) {
    next.bgStyle = patch.bgStyle;
  }

  if (patch.equippedHat !== undefined) {
    if (patch.equippedHat === null || owned.has(patch.equippedHat)) {
      next.equippedHat = patch.equippedHat;
    }
  }
  if (patch.equippedShirt !== undefined) {
    if (patch.equippedShirt === null || owned.has(patch.equippedShirt)) {
      next.equippedShirt = patch.equippedShirt;
    }
  }
  if (patch.equippedPants !== undefined) {
    if (patch.equippedPants === null || owned.has(patch.equippedPants)) {
      next.equippedPants = patch.equippedPants;
    }
  }
  if (patch.equippedShip !== undefined) {
    if (patch.equippedShip === null || owned.has(patch.equippedShip)) {
      next.equippedShip = patch.equippedShip;
    }
  }

  if (current.laserSwordForged) {
    if (typeof patch.equippedLaserSword === 'boolean') {
      next.equippedLaserSword = patch.equippedLaserSword;
    }
    if (patch.laserSwordColor && patch.laserSwordColor in BLADE_COLORS) {
      next.laserSwordColor = patch.laserSwordColor as BladeColorId;
    }
    if (
      patch.laserSwordHilt &&
      ['classic', 'guardian', 'sleek'].includes(patch.laserSwordHilt)
    ) {
      next.laserSwordHilt = patch.laserSwordHilt;
    }
  }

  db.prepare('UPDATE users SET avatar_json = ? WHERE id = ?').run(
    JSON.stringify(next),
    userId
  );

  res.json({ user: getUserById(userId) });
});

usersRouter.post('/:id/bonus', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { xp = 0, credits = 0, reason = 'Command commendation' } = req.body as {
    xp?: number;
    credits?: number;
    reason?: string;
  };

  const target = getUserById(id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const xpNum = Math.max(-5000, Math.min(5000, Math.round(Number(xp) || 0)));
  const creditsNum = Math.max(-5000, Math.min(5000, Math.round(Number(credits) || 0)));

  if (xpNum === 0 && creditsNum === 0) {
    res.status(400).json({ error: 'Provide a non-zero XP or Credits amount.' });
    return;
  }

  const grant = grantUserRewards(id, xpNum, creditsNum);
  logActivity(
    id,
    'bonus',
    `${req.user!.displayName} awarded ${target.displayName} ${xpNum >= 0 ? `+${xpNum}` : xpNum} XP & ${creditsNum >= 0 ? `+${creditsNum}` : creditsNum} Credits (${reason.trim() || 'Bonus'}).`
  );

  res.json({ user: getUserById(id), grant });
});
