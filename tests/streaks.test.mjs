// Checks streak rules on fixed dates, and the upgrade from a v1.1 database.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import Database from 'better-sqlite3';

const DATA = mkdtempSync(join(tmpdir(), 'geekchores-streaks-'));
process.env.DATA_DIR = DATA;

// The parts of a v1.1 database that v1.2 changes or reads, with three days of history.
const old = new Database(join(DATA, 'geekchores.db'));
old.exec(`
  CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, display_name TEXT NOT NULL,
    role TEXT NOT NULL, password_hash TEXT, pin_hash TEXT, xp INTEGER NOT NULL DEFAULT 0, credits INTEGER NOT NULL DEFAULT 0,
    avatar_json TEXT NOT NULL, snake_high_score INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE chores (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, subtitle TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'sparkles', xp_reward INTEGER NOT NULL DEFAULT 25, credit_reward INTEGER NOT NULL DEFAULT 20, assignment_type TEXT NOT NULL,
    recurrence TEXT NOT NULL, approval_mode TEXT NOT NULL, all_household INTEGER NOT NULL DEFAULT 0, rotation_index INTEGER NOT NULL DEFAULT 0,
    is_standard INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1, archived INTEGER NOT NULL DEFAULT 0, created_by INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')));
  CREATE TABLE chore_completions (id INTEGER PRIMARY KEY AUTOINCREMENT, chore_id INTEGER NOT NULL, user_id INTEGER NOT NULL, cycle_key TEXT NOT NULL, status TEXT NOT NULL,
    photo_filename TEXT, note TEXT, review_note TEXT, reward_granted INTEGER NOT NULL DEFAULT 0, submitted_at TEXT NOT NULL DEFAULT (datetime('now')), reviewed_at TEXT, reviewed_by INTEGER);
  INSERT INTO users (username, display_name, role, avatar_json) VALUES ('kid', 'Kid', 'kid', '{}');
  INSERT INTO chores (title, assignment_type, recurrence, approval_mode, all_household) VALUES ('Bed', 'multi', 'daily', 'none', 1);
`);
for (const [ago, status] of [[3, 'rejected'], [2, 'approved'], [1, 'approved']]) {
  old.prepare("INSERT INTO chore_completions (chore_id, user_id, cycle_key, status, reward_granted, submitted_at) VALUES (1, 1, ?, ?, 1, datetime('now', ?))").run(`x${ago}`, status, `-${ago} days`);
}
old.close();

const { db, initDatabase } = await import('../dist/server/src/db.js');
const { addDays, countStreak, localDay, localDayOf } = await import('../dist/server/src/streaks.js');
const { backfillEarnings, finishCompletion } = await import('../dist/server/src/progress.js');
initDatabase();
backfillEarnings();

// 2026-06-01 is a Monday.
const run = (today, ...days) => countStreak(new Set(days.map((d) => `2026-06-${d}`)), `2026-06-${today}`);

test('consecutive days count, and an unfinished today does not end a streak', () => {
  assert.equal(run('03', '01', '02', '03').length, 3);
  assert.equal(run('04', '01', '02', '03').length, 3);
  assert.equal(run('03').length, 0);
});

test('one missed day a week is a rest day, a second one ends the streak', () => {
  assert.deepEqual(run('05', '01', '02', '04', '05'), { length: 4, start: '2026-06-01', restDayLeft: false });
  assert.deepEqual(run('06', '01', '03', '05', '06'), { length: 3, start: '2026-06-03', restDayLeft: false });
  assert.equal(run('10', '03', '04', '05', '06', '08', '10').length, 6, 'each week has its own rest day');
  assert.equal(run('09', '08', '09').restDayLeft, true);
});

test('days follow the household time zone, including across a clock change', () => {
  assert.equal(localDayOf('2026-06-02 03:30:00'), '2026-06-01', '11:30 PM in New York');
  assert.equal(addDays('2026-03-08', 1), '2026-03-09');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

test('a v1.1 database keeps its data, and its history counts toward streaks once', () => {
  backfillEarnings();
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM earnings').get().n, 2);
  assert.equal(db.prepare('SELECT allowance_cents AS c FROM chores').get().c, 0);
  initDatabase();

  const finish = () => finishCompletion(Number(db.prepare("INSERT INTO chore_completions (chore_id, user_id, cycle_key, status) VALUES (1, 1, 'now', 'approved')").run().lastInsertRowid));
  assert.match(finish().bonuses[0].message, /3-day streak/);
  assert.deepEqual(finish().bonuses, [], 'the same milestone is paid once');
  assert.equal(db.prepare('SELECT best_streak AS b FROM users').get().b, 3);
  assert.equal(db.prepare('SELECT MAX(day) AS d FROM earnings').get().d, localDay());
});
