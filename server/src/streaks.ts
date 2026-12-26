import { db } from './db.js';
import { getCurrentCycleKey } from './gameLogic.js';
import { STREAK_MILESTONES, type StreakDTO } from '../../shared/types.js';

/** Calendar date (YYYY-MM-DD) in the household's time zone. */
export function localDay(at = new Date()): string {
  return getCurrentCycleKey('daily', at).slice(2);
}

/** Reads SQLite's UTC "YYYY-MM-DD HH:MM:SS". */
export function localDayOf(sqliteTime: string): string {
  return localDay(new Date(`${sqliteTime.replace(' ', 'T')}Z`));
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function monday(day: string): string {
  return addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7));
}

/**
 * Counts days with a finished chore, going back from today. One missed day in each
 * Monday-to-Sunday week is a rest day: it doesn't add to the streak and doesn't end it.
 * Today only counts once something is finished, but never ends a streak.
 */
export function countStreak(days: Set<string>, today: string): { length: number; start: string | null; restDayLeft: boolean } {
  const rested = new Set<string>();
  let length = 0;
  let start: string | null = null;
  let restDayLeft = true;
  for (let day = today; ; day = addDays(day, -1)) {
    if (days.has(day)) {
      length++;
      start = day;
      // Rest days before this one belong to the streak only if it goes on, so look at them now.
      restDayLeft = !rested.has(monday(today));
    } else if (day !== today) {
      const week = monday(day);
      if (rested.has(week)) break;
      rested.add(week);
    }
  }
  return { length, start, restDayLeft };
}

function activeDays(userId: number): Set<string> {
  const rows = db.prepare('SELECT DISTINCT day FROM earnings WHERE user_id = ?').all(userId) as { day: string }[];
  return new Set(rows.map((r) => r.day));
}

export function currentStreak(userId: number, today = localDay()) {
  const days = activeDays(userId);
  return { ...countStreak(days, today), doneToday: days.has(today) };
}

export function getStreak(userId: number, best: number): StreakDTO {
  const { length, doneToday, restDayLeft } = currentStreak(userId);
  return {
    current: length,
    best: Math.max(best, length),
    doneToday,
    restDayLeft,
    next: STREAK_MILESTONES.find((m) => m.days > length) ?? null,
  };
}
