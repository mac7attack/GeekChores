import { Router } from 'express';
import { db, getSetting, logActivity } from '../db.js';
import { getUserById, requireAuth, type AuthedRequest } from '../auth.js';
import { grantUserRewards } from '../gameLogic.js';
import {
  BLADE_COLORS,
  FORGE_REQUIRED_LEVEL,
  FORGE_TARGET_NODES,
  LASER_SWORD_PART_IDS,
  type AvatarConfig,
  type BladeColorId,
  type ForgeStatusDTO,
} from '../../../shared/types.js';
import { getThemePack } from '../themeLoader.js';

export const forgeRouter = Router();
forgeRouter.use(requireAuth);

function computeForgeStatus(userId: number): ForgeStatusDTO {
  const user = getUserById(userId)!;
  const theme = getThemePack(getSetting('theme_id', 'galactic-quest'));
  const ownedSet = new Set(user.ownedGearIds);

  const requiredParts = LASER_SWORD_PART_IDS.map((partId) => {
    const def = theme.gearCatalog.find((g) => g.id === partId);
    return {
      id: partId,
      name: def?.name || partId,
      price: def?.price || 0,
      owned: ownedSet.has(partId),
    };
  });

  const levelMet = user.level >= FORGE_REQUIRED_LEVEL;
  const allPartsOwned = requiredParts.every((p) => p.owned);

  return {
    currentLevel: user.level,
    requiredLevel: FORGE_REQUIRED_LEVEL,
    levelMet,
    requiredParts,
    allPartsOwned,
    canForge: levelMet && allPartsOwned,
    alreadyForged: user.avatar.laserSwordForged,
    snakeHighScore: user.snakeHighScore,
    targetNodes: FORGE_TARGET_NODES,
  };
}

forgeRouter.get('/status', (req: AuthedRequest, res) => {
  res.json(computeForgeStatus(req.user!.id));
});

forgeRouter.post('/complete', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const status = computeForgeStatus(userId);

  if (!status.canForge) {
    res.status(403).json({
      error: `Reach Level ${FORGE_REQUIRED_LEVEL} and collect all ${LASER_SWORD_PART_IDS.length} Laser Sword parts first!`,
    });
    return;
  }

  const { score = 0, bladeColor = 'cobalt', hiltStyle = 'classic' } = req.body as {
    score?: number;
    bladeColor?: BladeColorId;
    hiltStyle?: 'classic' | 'guardian' | 'sleek';
  };

  const cleanScore = Math.max(0, Math.min(9999, Math.round(Number(score) || 0)));
  const color: BladeColorId = bladeColor in BLADE_COLORS ? bladeColor : 'cobalt';
  const hilt = ['classic', 'guardian', 'sleek'].includes(hiltStyle) ? hiltStyle : 'classic';

  const user = getUserById(userId)!;
  const newHigh = Math.max(user.snakeHighScore, cleanScore);

  if (cleanScore < FORGE_TARGET_NODES) {
    // Still save high score even on an attempt that fell short
    if (newHigh > user.snakeHighScore) {
      db.prepare('UPDATE users SET snake_high_score = ? WHERE id = ?').run(newHigh, userId);
    }
    res.json({
      forged: false,
      firstForge: false,
      user: getUserById(userId),
      status: computeForgeStatus(userId),
    });
    return;
  }

  const firstForge = !user.avatar.laserSwordForged;
  let grant = null;

  const tx = db.transaction(() => {
    const nextAvatar: AvatarConfig = {
      ...user.avatar,
      laserSwordForged: true,
      equippedLaserSword: true,
      laserSwordColor: color,
      laserSwordHilt: hilt,
    };

    db.prepare(
      'UPDATE users SET avatar_json = ?, snake_high_score = ? WHERE id = ?'
    ).run(JSON.stringify(nextAvatar), newHigh, userId);

    const theme = getThemePack(getSetting('theme_id', 'galactic-quest'));
    const bladeLabel = theme.bladeColors?.[color]?.name || BLADE_COLORS[color].name;
    if (firstForge) {
      grant = grantUserRewards(userId, 100, 50);
      logActivity(
        userId,
        'laser_sword_forged',
        `${user.displayName} conquered the ${theme.terminology.forgeName} and crafted a ${bladeLabel} ${theme.terminology.signatureWeapon}! (+100 XP, +50 ${theme.terminology.currency})`
      );
    } else {
      logActivity(
        userId,
        'laser_sword_reforged',
        `${user.displayName} recalibrated their ${theme.terminology.signatureWeapon} in ${bladeLabel} (Forge Score: ${cleanScore})!`
      );
    }
  });

  tx();
  res.json({
    forged: true,
    firstForge,
    grant,
    user: getUserById(userId),
    status: computeForgeStatus(userId),
  });
});
