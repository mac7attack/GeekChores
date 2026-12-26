import { db, getSetting, logActivity, setSetting } from './db.js';
import { finalizeApprovedCompletion, grantUserRewards, type DbChoreRow, type RewardGrantResult } from './gameLogic.js';
import { currentStreak, localDay, localDayOf } from './streaks.js';
import { getThemePack } from './themeLoader.js';
import { STREAK_MILESTONES, type QuestDTO } from '../../shared/types.js';

interface QuestRow {
  id: number;
  title: string;
  description: string;
  target: number;
  starts_on: string;
  ends_on: string;
  xp_reward: number;
  credit_reward: number;
  prize: string;
  completed_at: string | null;
}

/** One permanent record per finished chore. Streaks, quests, arcade plays and allowance all read it, so deleting a chore changes none of them. */
function insertEarning(userId: number, completionId: number, title: string, day: string, xp: number, credits: number, cents: number): void {
  db.prepare(
    `INSERT OR IGNORE INTO earnings (user_id, completion_id, chore_title, day, xp, credits, cents)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(userId, completionId, title, day, xp, credits, cents);
}

/** Runs once when upgrading to v1.2, so chores finished earlier count toward streaks. */
export function backfillEarnings(): void {
  if (getSetting('earnings_backfilled') === '1') return;
  db.transaction(() => {
    const rows = db
      .prepare(
        `SELECT cc.id, cc.user_id, cc.submitted_at, cc.reward_granted, c.title, c.xp_reward, c.credit_reward
         FROM chore_completions cc JOIN chores c ON c.id = cc.chore_id WHERE cc.status = 'approved'`
      )
      .all() as { id: number; user_id: number; submitted_at: string; reward_granted: number; title: string; xp_reward: number; credit_reward: number }[];
    for (const r of rows) {
      insertEarning(r.user_id, r.id, r.title, localDayOf(r.submitted_at), r.reward_granted ? r.xp_reward : 0, r.reward_granted ? r.credit_reward : 0, 0);
    }
    setSetting('earnings_backfilled', '1');
  })();
}

const currency = () => getThemePack(getSetting('theme_id', 'galactic-quest')).terminology.currency;

/** Allowance is for kids only. */
function centsFor(userId: number, cents: number): number {
  const row = db.prepare('SELECT role FROM users WHERE id = ?').get(userId) as { role: string };
  return row.role === 'kid' ? cents : 0;
}

export function finishCompletion(completionId: number): {
  grants: RewardGrantResult[];
  familyCompleted: boolean;
  bonuses: { userId: number | null; message: string }[];
} {
  const done = db.prepare('SELECT * FROM chore_completions WHERE id = ?').get(completionId) as {
    chore_id: number;
    user_id: number;
    cycle_key: string;
    submitted_at: string;
  };
  const chore = db.prepare('SELECT * FROM chores WHERE id = ?').get(done.chore_id) as DbChoreRow;
  const result = finalizeApprovedCompletion(completionId);
  const family = chore.assignment_type === 'family';

  insertEarning(
    done.user_id,
    completionId,
    chore.title,
    localDayOf(done.submitted_at),
    family ? 0 : chore.xp_reward,
    family ? 0 : chore.credit_reward,
    family ? 0 : centsFor(done.user_id, chore.allowance_cents)
  );
  if (result.familyCompleted) {
    // The last person finished, so everyone's part now earns its reward.
    const parts = db
      .prepare("SELECT id, user_id FROM chore_completions WHERE chore_id = ? AND cycle_key = ? AND status = 'approved'")
      .all(chore.id, done.cycle_key) as { id: number; user_id: number }[];
    const update = db.prepare('UPDATE earnings SET xp = ?, credits = ?, cents = ? WHERE completion_id = ?');
    for (const p of parts) {
      update.run(chore.xp_reward, chore.credit_reward, centsFor(p.user_id, chore.allowance_cents), p.id);
    }
  }

  const bonuses = [...awardStreak(done.user_id), ...finishQuests()];
  return { ...result, bonuses };
}

function awardStreak(userId: number) {
  const { length, start } = currentStreak(userId);
  if (!start) return [];
  const user = db.prepare('SELECT display_name, best_streak FROM users WHERE id = ?').get(userId) as {
    display_name: string;
    best_streak: number;
  };
  if (length > user.best_streak) db.prepare('UPDATE users SET best_streak = ? WHERE id = ?').run(length, userId);

  const bonuses = [];
  for (const m of STREAK_MILESTONES) {
    if (length < m.days) break;
    // Once per streak. A new streak can earn it again.
    if (db.prepare('SELECT 1 FROM streak_awards WHERE user_id = ? AND days = ? AND earned_on >= ?').get(userId, m.days, start)) continue;
    db.prepare('INSERT INTO streak_awards (user_id, days, earned_on) VALUES (?, ?, ?)').run(userId, m.days, localDay());
    grantUserRewards(userId, 0, m.credits);
    logActivity(userId, 'streak', `${user.display_name} reached a ${m.days}-day streak! (+${m.credits} ${currency()})`);
    bonuses.push({ userId, message: `${m.days}-day streak! +${m.credits} ${currency()}` });
  }
  return bonuses;
}

const progressSql = `
  FROM earnings e JOIN users u ON u.id = e.user_id
  WHERE u.active = 1 AND e.day BETWEEN ? AND ?`;

function questCount(q: QuestRow): number {
  return (db.prepare(`SELECT COUNT(*) AS n ${progressSql}`).get(q.starts_on, q.ends_on) as { n: number }).n;
}

/** Pays out every quest that has reached its goal. Late approvals still count, because the day the chore was done decides. */
export function finishQuests(): { userId: null; message: string }[] {
  const open = db.prepare('SELECT * FROM quests WHERE completed_at IS NULL').all() as QuestRow[];
  const bonuses = [];
  for (const q of open) {
    if (questCount(q) < q.target) continue;
    db.prepare("UPDATE quests SET completed_at = datetime('now') WHERE id = ?").run(q.id);
    const crew = db.prepare('SELECT id FROM users WHERE active = 1').all() as { id: number }[];
    for (const { id } of crew) grantUserRewards(id, q.xp_reward, q.credit_reward);
    const reward = `Everyone earned +${q.xp_reward} XP and +${q.credit_reward} ${currency()}${q.prize ? `. Prize: ${q.prize}` : ''}`;
    logActivity(null, 'quest_complete', `Family quest "${q.title}" complete! ${reward}.`);
    bonuses.push({ userId: null, message: `Family quest "${q.title}" complete! ${reward}` });
  }
  return bonuses;
}

export function listQuests(): QuestDTO[] {
  const today = localDay();
  const rows = db.prepare('SELECT * FROM quests ORDER BY id DESC LIMIT 50').all() as QuestRow[];
  return rows.map((q) => {
    const parts = db
      .prepare(`SELECT e.user_id AS userId, COUNT(*) AS count ${progressSql} GROUP BY e.user_id ORDER BY count DESC, e.user_id`)
      .all(q.starts_on, q.ends_on) as { userId: number; count: number }[];
    return {
      id: q.id,
      title: q.title,
      description: q.description,
      target: q.target,
      progress: parts.reduce((n, p) => n + p.count, 0),
      contributions: parts,
      startsOn: q.starts_on,
      endsOn: q.ends_on,
      xpReward: q.xp_reward,
      creditReward: q.credit_reward,
      prize: q.prize,
      status: q.completed_at ? 'complete' : today > q.ends_on ? 'ended' : 'active',
    };
  });
}
