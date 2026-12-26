import { Router } from 'express';
import { db, logActivity } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { localDay, localDayOf } from '../streaks.js';
import { ARCADE_GAMES, PLAYS_PER_CHORE, type ArcadeGameId, type ArcadeStatusDTO } from '../../../shared/types.js';

export const arcadeRouter = Router();
arcadeRouter.use(requireAuth);

function status(userId: number): ArcadeStatusDTO {
  const today = localDay();
  const done = (db.prepare('SELECT COUNT(*) AS n FROM earnings WHERE user_id = ? AND day = ?').get(userId, today) as { n: number }).n;
  // Waiting for a parent to approve shouldn't hold up play.
  const waiting = (
    db.prepare("SELECT submitted_at AS at FROM chore_completions WHERE user_id = ? AND status = 'pending'").all(userId) as { at: string }[]
  ).filter((c) => localDayOf(c.at) === today).length;
  const played = (db.prepare('SELECT COUNT(*) AS n FROM arcade_plays WHERE user_id = ? AND day = ?').get(userId, today) as { n: number }).n;
  const scores = db
    .prepare(
      `SELECT a.game, a.user_id AS userId, u.display_name AS displayName, MAX(a.score) AS score
       FROM arcade_plays a JOIN users u ON u.id = a.user_id
       WHERE u.active = 1 AND a.score > 0 GROUP BY a.game, a.user_id ORDER BY score DESC, MIN(a.id)`
    )
    .all() as (ArcadeStatusDTO['scores'][ArcadeGameId][number] & { game: ArcadeGameId })[];
  return {
    playsLeft: Math.max(0, (done + waiting) * PLAYS_PER_CHORE - played),
    playsPerChore: PLAYS_PER_CHORE,
    scores: Object.fromEntries(
      Object.keys(ARCADE_GAMES).map((g) => [g, scores.filter((s) => s.game === g).map(({ game: _game, ...s }) => s)])
    ) as ArcadeStatusDTO['scores'],
  };
}

arcadeRouter.get('/', (req: AuthedRequest, res) => {
  res.json(status(req.user!.id));
});

arcadeRouter.post('/start', (req: AuthedRequest, res) => {
  const game = String(req.body.game);
  if (!Object.hasOwn(ARCADE_GAMES, game)) {
    res.status(400).json({ error: 'Unknown game.' });
    return;
  }
  if (status(req.user!.id).playsLeft === 0) {
    res.status(403).json({ error: `Finish a chore to earn ${PLAYS_PER_CHORE} more plays.` });
    return;
  }
  const id = Number(db.prepare('INSERT INTO arcade_plays (user_id, game, day) VALUES (?, ?, ?)').run(req.user!.id, game, localDay()).lastInsertRowid);
  res.status(201).json({ playId: id, ...status(req.user!.id) });
});

arcadeRouter.post('/finish', (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  const play = db.prepare('SELECT game FROM arcade_plays WHERE id = ? AND user_id = ? AND score IS NULL').get(Number(req.body.playId), userId) as
    | { game: ArcadeGameId }
    | undefined;
  if (!play) {
    res.status(404).json({ error: 'That game is already over.' });
    return;
  }
  const { maxScore, name } = ARCADE_GAMES[play.game];
  const score = Math.max(0, Math.min(maxScore, Math.round(Number(req.body.score) || 0)));
  const old = db
    .prepare('SELECT MAX(CASE WHEN user_id = ? THEN score END) AS mine, MAX(score) AS house FROM arcade_plays WHERE game = ?')
    .get(userId, play.game) as { mine: number | null; house: number | null };
  db.prepare('UPDATE arcade_plays SET score = ? WHERE id = ?').run(score, Number(req.body.playId));
  if (score > (old.house ?? 0)) {
    logActivity(userId, 'arcade_record', `${req.user!.displayName} set the household record in ${name}: ${score}!`);
  }
  res.json({ score, personalBest: score > (old.mine ?? 0), ...status(userId) });
});
