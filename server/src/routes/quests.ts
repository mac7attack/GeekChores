import { Router } from 'express';
import { db, logActivity } from '../db.js';
import { getUserById, requireAuth, requireRole, type AuthedRequest } from '../auth.js';
import { finishQuests, listQuests } from '../progress.js';
import { addDays, localDay } from '../streaks.js';

export const questsRouter = Router();
questsRouter.use(requireAuth);

const whole = (v: unknown, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

questsRouter.get('/', (_req, res) => {
  res.json({ quests: listQuests() });
});

questsRouter.post('/', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const title = text(req.body.title, 80);
  if (title.length < 2) {
    res.status(400).json({ error: 'Give the quest a name of at least 2 characters.' });
    return;
  }
  const start = localDay();
  const bonuses = db.transaction(() => {
    db.prepare(
      `INSERT INTO quests (title, description, target, starts_on, ends_on, xp_reward, credit_reward, prize, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      title,
      text(req.body.description, 300),
      whole(req.body.target, 1, 1000),
      start,
      addDays(start, whole(req.body.days, 1, 60) - 1),
      whole(req.body.xpReward, 0, 2000),
      whole(req.body.creditReward, 0, 2000),
      text(req.body.prize, 100),
      req.user!.id
    );
    logActivity(req.user!.id, 'quest_created', `${req.user!.displayName} started the family quest "${title}".`);
    return finishQuests();
  })();
  res.status(201).json({ quests: listQuests(), bonuses, user: getUserById(req.user!.id) });
});

questsRouter.delete('/:id', requireRole('admin', 'adult'), (req, res) => {
  if (db.prepare('DELETE FROM quests WHERE id = ?').run(Number(req.params.id)).changes === 0) {
    res.status(404).json({ error: 'Quest not found.' });
    return;
  }
  res.json({ quests: listQuests() });
});
