import { Router } from 'express';
import { db, getSetting, logActivity, parseAvatar } from '../db.js';
import { getUserById, requireAuth, requireRole, type AuthedRequest } from '../auth.js';
import { getThemePack } from '../themeLoader.js';
import type { AvatarConfig, RealRewardDTO } from '../../../shared/types.js';

export const shopRouter = Router();
shopRouter.use(requireAuth);

shopRouter.get('/', (req: AuthedRequest, res) => {
  const themeId = getSetting('theme_id', 'galactic-quest');
  const theme = getThemePack(themeId);
  const user = req.user!;
  const ownedSet = new Set(user.ownedGearIds);

  const gear = theme.gearCatalog.map((item) => {
    const equipped =
      (item.category === 'hat' && user.avatar.equippedHat === item.id) ||
      (item.category === 'shirt' && user.avatar.equippedShirt === item.id) ||
      (item.category === 'pants' && user.avatar.equippedPants === item.id) ||
      (item.category === 'ship' && user.avatar.equippedShip === item.id);

    return {
      ...item,
      owned: ownedSet.has(item.id),
      equipped,
    };
  });

  const isManager = user.role === 'admin' || user.role === 'adult';
  const rewardRows = db
    .prepare(
      isManager
        ? 'SELECT * FROM real_rewards ORDER BY active DESC, price ASC'
        : 'SELECT * FROM real_rewards WHERE active = 1 ORDER BY price ASC'
    )
    .all() as {
    id: number;
    name: string;
    description: string;
    icon: string;
    price: number;
    active: number;
  }[];

  const realRewards: RealRewardDTO[] = rewardRows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    icon: r.icon,
    price: r.price,
    active: r.active === 1,
  }));

  const redemptionRows = db
    .prepare(
      `SELECT
         rr.id, rr.reward_id, rw.name AS reward_name, rw.icon AS reward_icon,
         rr.user_id, u.display_name AS user_display_name, u.avatar_json AS user_avatar_json,
         rr.cost, rr.status, rr.created_at, rr.fulfilled_at
       FROM reward_redemptions rr
       JOIN real_rewards rw ON rw.id = rr.reward_id
       JOIN users u ON u.id = rr.user_id
       ${isManager ? '' : 'WHERE rr.user_id = ?'}
       ORDER BY CASE rr.status WHEN 'pending' THEN 0 ELSE 1 END, rr.created_at DESC
       LIMIT 60`
    )
    .all(...(isManager ? [] : [user.id])) as {
    id: number;
    reward_id: number;
    reward_name: string;
    reward_icon: string;
    user_id: number;
    user_display_name: string;
    user_avatar_json: string;
    cost: number;
    status: 'pending' | 'fulfilled' | 'cancelled';
    created_at: string;
    fulfilled_at: string | null;
  }[];

  const redemptions = redemptionRows.map((r) => ({
    id: r.id,
    rewardId: r.reward_id,
    rewardName: r.reward_name,
    rewardIcon: r.reward_icon,
    userId: r.user_id,
    userDisplayName: r.user_display_name,
    userAvatar: parseAvatar(r.user_avatar_json),
    cost: r.cost,
    status: r.status,
    createdAt: r.created_at,
    fulfilledAt: r.fulfilled_at,
  }));

  res.json({ gear, realRewards, redemptions });
});

shopRouter.post('/gear/:gearId/buy', (req: AuthedRequest, res) => {
  const gearId = String(req.params.gearId);
  const theme = getThemePack(getSetting('theme_id', 'galactic-quest'));
  const item = theme.gearCatalog.find((g) => g.id === gearId);

  if (!item) {
    res.status(404).json({ error: 'Gear item not found.' });
    return;
  }

  const user = getUserById(req.user!.id)!;
  if (user.ownedGearIds.includes(gearId)) {
    res.status(400).json({ error: 'You already own this item!' });
    return;
  }
  if (user.level < item.minLevel) {
    res.status(400).json({ error: `Requires Level ${item.minLevel} to unlock.` });
    return;
  }
  if (user.credits < item.price) {
    res.status(400).json({ error: `Not enough Credits (need ${item.price}).` });
    return;
  }

  const tx = db.transaction(() => {
    db.prepare('UPDATE users SET credits = credits - ? WHERE id = ?').run(
      item.price,
      user.id
    );
    db.prepare('INSERT INTO user_gear (user_id, gear_id) VALUES (?, ?)').run(
      user.id,
      item.id
    );

    // Auto-equip wearable gear & starships immediately
    const nextAvatar: AvatarConfig = { ...user.avatar };
    if (item.category === 'hat') nextAvatar.equippedHat = item.id;
    else if (item.category === 'shirt') nextAvatar.equippedShirt = item.id;
    else if (item.category === 'pants') nextAvatar.equippedPants = item.id;
    else if (item.category === 'ship') nextAvatar.equippedShip = item.id;

    db.prepare('UPDATE users SET avatar_json = ? WHERE id = ?').run(
      JSON.stringify(nextAvatar),
      user.id
    );

    logActivity(
      user.id,
      'gear_purchase',
      `${user.displayName} acquired ${item.name} from ${theme.terminology.shopName}!`
    );
  });

  tx();
  res.json({ user: getUserById(user.id), item });
});

shopRouter.post('/gear/:gearId/equip', (req: AuthedRequest, res) => {
  const gearId = String(req.params.gearId);
  const theme = getThemePack(getSetting('theme_id', 'galactic-quest'));
  const item = theme.gearCatalog.find((g) => g.id === gearId);

  if (!item || item.category === 'sword_part') {
    res.status(400).json({ error: 'This item cannot be equipped directly.' });
    return;
  }

  const user = getUserById(req.user!.id)!;
  if (!user.ownedGearIds.includes(gearId)) {
    res.status(403).json({ error: 'You do not own this gear item.' });
    return;
  }

  const nextAvatar: AvatarConfig = { ...user.avatar };
  if (item.category === 'hat') {
    nextAvatar.equippedHat = nextAvatar.equippedHat === gearId ? null : gearId;
  } else if (item.category === 'shirt') {
    nextAvatar.equippedShirt = gearId;
  } else if (item.category === 'pants') {
    nextAvatar.equippedPants = gearId;
  } else if (item.category === 'ship') {
    nextAvatar.equippedShip = nextAvatar.equippedShip === gearId ? null : gearId;
  }

  db.prepare('UPDATE users SET avatar_json = ? WHERE id = ?').run(
    JSON.stringify(nextAvatar),
    user.id
  );

  res.json({ user: getUserById(user.id) });
});

shopRouter.post('/rewards', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const { name, description = '', icon = 'gift', price = 100 } = req.body as {
    name?: string;
    description?: string;
    icon?: string;
    price?: number;
  };

  if (!name || name.trim().length < 2) {
    res.status(400).json({ error: 'Reward name must be at least 2 characters.' });
    return;
  }
  const cleanPrice = Math.max(1, Math.min(10000, Math.round(Number(price) || 100)));

  const info = db
    .prepare(
      'INSERT INTO real_rewards (name, description, icon, price, active) VALUES (?, ?, ?, ?, 1)'
    )
    .run(name.trim(), description.trim(), icon.trim() || 'gift', cleanPrice);

  res.status(201).json({
    reward: {
      id: Number(info.lastInsertRowid),
      name: name.trim(),
      description: description.trim(),
      icon: icon.trim() || 'gift',
      price: cleanPrice,
      active: true,
    },
  });
});

shopRouter.put('/rewards/:id', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM real_rewards WHERE id = ?').get(id) as
    | { id: number; name: string; description: string; icon: string; price: number; active: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Reward not found.' });
    return;
  }

  const { name, description, icon, price, active } = req.body as {
    name?: string;
    description?: string;
    icon?: string;
    price?: number;
    active?: boolean;
  };

  db.prepare(
    'UPDATE real_rewards SET name = ?, description = ?, icon = ?, price = ?, active = ? WHERE id = ?'
  ).run(
    name?.trim() || existing.name,
    description !== undefined ? description.trim() : existing.description,
    icon?.trim() || existing.icon,
    price !== undefined
      ? Math.max(1, Math.min(10000, Math.round(Number(price) || existing.price)))
      : existing.price,
    typeof active === 'boolean' ? (active ? 1 : 0) : existing.active,
    id
  );

  const updated = db.prepare('SELECT * FROM real_rewards WHERE id = ?').get(id) as typeof existing;
  res.json({
    reward: {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      icon: updated.icon,
      price: updated.price,
      active: updated.active === 1,
    },
  });
});

shopRouter.delete('/rewards/:id', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  // Deleting a reward also deletes its redemptions, so refund the ones still waiting.
  const info = db.transaction(() => {
    db.prepare(
      `UPDATE users SET credits = credits + (
         SELECT COALESCE(SUM(cost), 0) FROM reward_redemptions
         WHERE reward_id = ? AND user_id = users.id AND status = 'pending')
       WHERE id IN (SELECT user_id FROM reward_redemptions WHERE reward_id = ? AND status = 'pending')`
    ).run(id, id);
    return db.prepare('DELETE FROM real_rewards WHERE id = ?').run(id);
  })();
  if (info.changes === 0) {
    res.status(404).json({ error: 'Reward not found.' });
    return;
  }
  res.json({ ok: true });
});

shopRouter.post('/rewards/:id/redeem', (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const reward = db
    .prepare('SELECT * FROM real_rewards WHERE id = ? AND active = 1')
    .get(id) as { id: number; name: string; price: number } | undefined;

  if (!reward) {
    res.status(404).json({ error: 'Real-life reward not found.' });
    return;
  }

  const user = getUserById(req.user!.id)!;
  if (user.credits < reward.price) {
    res.status(400).json({ error: `Not enough Credits (need ${reward.price}).` });
    return;
  }

  const tx = db.transaction(() => {
    db.prepare('UPDATE users SET credits = credits - ? WHERE id = ?').run(
      reward.price,
      user.id
    );
    db.prepare(
      "INSERT INTO reward_redemptions (reward_id, user_id, cost, status) VALUES (?, ?, ?, 'pending')"
    ).run(reward.id, user.id, reward.price);

    const activeTheme = getThemePack(getSetting('theme_id', 'galactic-quest'));
    logActivity(
      user.id,
      'reward_redeemed',
      `${user.displayName} redeemed real-life reward "${reward.name}" for ${reward.price} ${activeTheme.terminology.currency}!`
    );
  });

  tx();
  res.status(201).json({ user: getUserById(user.id) });
});

shopRouter.post(
  '/redemptions/:id/status',
  requireRole('admin', 'adult'),
  (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: 'fulfilled' | 'cancelled' };
    if (status !== 'fulfilled' && status !== 'cancelled') {
      res.status(400).json({ error: 'Status must be fulfilled or cancelled.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM reward_redemptions WHERE id = ?')
      .get(id) as
      | { id: number; user_id: number; cost: number; status: string }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Redemption not found.' });
      return;
    }
    if (row.status !== 'pending') {
      res.status(400).json({ error: 'Redemption is already finalized.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(
        "UPDATE reward_redemptions SET status = ?, fulfilled_at = datetime('now'), fulfilled_by = ? WHERE id = ?"
      ).run(status, req.user!.id, id);

      if (status === 'cancelled') {
        db.prepare('UPDATE users SET credits = credits + ? WHERE id = ?').run(
          row.cost,
          row.user_id
        );
      }
    });

    tx();
    res.json({ ok: true });
  }
);
