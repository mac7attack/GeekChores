import { db, getSetting, logActivity, parseAvatar } from './db.js';
import {
  calculateLevelFromXp,
  type ApprovalMode,
  type AssignmentType,
  type ChoreDTO,
  type RecurrenceType,
} from '../../shared/types.js';
import { getRankForThemeLevel, getThemePack } from './themeLoader.js';

export interface DbChoreRow {
  id: number;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  xp_reward: number;
  credit_reward: number;
  allowance_cents: number;
  assignment_type: AssignmentType;
  recurrence: RecurrenceType;
  approval_mode: ApprovalMode;
  all_household: number;
  rotation_index: number;
  is_standard: number;
  active: number;
  archived: number;
  created_by: number | null;
  created_at: string;
}

/**
 * Compute deterministic cycle key in the configured household timezone.
 * - one_time -> "once"
 * - daily    -> "D:YYYY-MM-DD"
 * - weekly   -> "W:YYYY-Www" (Monday-based ISO week)
 */
export function getCurrentCycleKey(recurrence: RecurrenceType, now = new Date()): string {
  if (recurrence === 'one_time') return 'once';

  const tz = getSetting('timezone', process.env.TZ || 'America/New_York');
  let year: number;
  let month: number;
  let day: number;

  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    year = Number(parts.find((p) => p.type === 'year')?.value);
    month = Number(parts.find((p) => p.type === 'month')?.value);
    day = Number(parts.find((p) => p.type === 'day')?.value);
  } catch {
    year = now.getUTCFullYear();
    month = now.getUTCMonth() + 1;
    day = now.getUTCDate();
  }

  const yStr = String(year).padStart(4, '0');
  const mStr = String(month).padStart(2, '0');
  const dStr = String(day).padStart(2, '0');

  if (recurrence === 'daily') {
    return `D:${yStr}-${mStr}-${dStr}`;
  }

  // ISO week calculation from local calendar date
  const dateUtc = new Date(Date.UTC(year, month - 1, day));
  const dayNum = dateUtc.getUTCDay() || 7;
  dateUtc.setUTCDate(dateUtc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dateUtc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dateUtc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `W:${dateUtc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getActiveHouseholdUserIds(): number[] {
  const rows = db
    .prepare('SELECT id FROM users WHERE active = 1 ORDER BY id ASC')
    .all() as { id: number }[];
  return rows.map((r) => r.id);
}

export function getChoreAssignedUserIds(chore: DbChoreRow): number[] {
  if (chore.all_household === 1) {
    return getActiveHouseholdUserIds();
  }
  const rows = db
    .prepare(
      `SELECT ca.user_id
       FROM chore_assignments ca
       JOIN users u ON u.id = ca.user_id
       WHERE ca.chore_id = ? AND u.active = 1
       ORDER BY ca.sort_order ASC, ca.user_id ASC`
    )
    .all(chore.id) as { user_id: number }[];
  return rows.map((r) => r.user_id);
}

export function getCurrentRotationUserId(
  chore: DbChoreRow,
  assignedUserIds: number[]
): number | null {
  if (chore.assignment_type !== 'rotating' || assignedUserIds.length === 0) {
    return null;
  }
  const idx = Math.abs(chore.rotation_index) % assignedUserIds.length;
  return assignedUserIds[idx];
}

export function getLatestCompletion(
  choreId: number,
  userId: number,
  cycleKey: string
): {
  id: number;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
} | null {
  const row = db
    .prepare(
      `SELECT id, status, review_note
       FROM chore_completions
       WHERE chore_id = ? AND user_id = ? AND cycle_key = ?
       ORDER BY id DESC
       LIMIT 1`
    )
    .get(choreId, userId, cycleKey) as
    | { id: number; status: 'pending' | 'approved' | 'rejected'; review_note: string | null }
    | undefined;
  return row || null;
}

export function buildChoreDTO(chore: DbChoreRow, viewerUserId: number): ChoreDTO {
  const assignedUserIds = getChoreAssignedUserIds(chore);
  const cycleKey = getCurrentCycleKey(chore.recurrence);
  const currentRotationUserId = getCurrentRotationUserId(chore, assignedUserIds);

  let myStatus: ChoreDTO['myStatus'] = 'not_assigned';
  let myRejectionNote: string | null = null;
  let familyProgress: ChoreDTO['familyProgress'] = undefined;

  if (chore.assignment_type === 'family') {
    const completedUserIds: number[] = [];
    const pendingUserIds: number[] = [];

    for (const uid of assignedUserIds) {
      const latest = getLatestCompletion(chore.id, uid, cycleKey);
      if (latest?.status === 'approved') completedUserIds.push(uid);
      else if (latest?.status === 'pending') pendingUserIds.push(uid);
    }

    const rewardedRow = db
      .prepare('SELECT 1 FROM family_cycle_rewards WHERE chore_id = ? AND cycle_key = ?')
      .get(chore.id, cycleKey);

    familyProgress = {
      requiredUserIds: assignedUserIds,
      completedUserIds,
      pendingUserIds,
      rewarded: Boolean(rewardedRow),
    };

    if (assignedUserIds.includes(viewerUserId)) {
      const mine = getLatestCompletion(chore.id, viewerUserId, cycleKey);
      if (!mine) myStatus = 'available';
      else if (mine.status === 'pending') myStatus = 'pending';
      else if (mine.status === 'approved') myStatus = 'approved';
      else {
        myStatus = 'rejected';
        myRejectionNote = mine.review_note;
      }
    }
  } else if (chore.assignment_type === 'rotating') {
    // Check if anyone already completed this rotating chore during this cycle
    const cycleApproved = db
      .prepare(
        `SELECT user_id FROM chore_completions
         WHERE chore_id = ? AND cycle_key = ? AND status = 'approved'
         LIMIT 1`
      )
      .get(chore.id, cycleKey) as { user_id: number } | undefined;

    if (cycleApproved) {
      myStatus = 'approved';
    } else if (!assignedUserIds.includes(viewerUserId)) {
      myStatus = 'not_assigned';
    } else if (currentRotationUserId !== viewerUserId) {
      myStatus = 'not_my_turn';
    } else {
      const mine = getLatestCompletion(chore.id, viewerUserId, cycleKey);
      if (!mine) myStatus = 'available';
      else if (mine.status === 'pending') myStatus = 'pending';
      else if (mine.status === 'approved') myStatus = 'approved';
      else {
        myStatus = 'rejected';
        myRejectionNote = mine.review_note;
      }
    }
  } else {
    // single or multi
    if (assignedUserIds.includes(viewerUserId)) {
      const mine = getLatestCompletion(chore.id, viewerUserId, cycleKey);
      if (!mine) myStatus = 'available';
      else if (mine.status === 'pending') myStatus = 'pending';
      else if (mine.status === 'approved') myStatus = 'approved';
      else {
        myStatus = 'rejected';
        myRejectionNote = mine.review_note;
      }
    }
  }

  return {
    id: chore.id,
    title: chore.title,
    subtitle: chore.subtitle,
    description: chore.description,
    icon: chore.icon,
    xpReward: chore.xp_reward,
    creditReward: chore.credit_reward,
    allowanceCents: chore.allowance_cents,
    assignmentType: chore.assignment_type,
    recurrence: chore.recurrence,
    approvalMode: chore.approval_mode,
    assignedUserIds,
    allHousehold: chore.all_household === 1,
    rotationIndex: chore.rotation_index,
    currentRotationUserId,
    isStandard: chore.is_standard === 1,
    active: chore.active === 1,
    archived: chore.archived === 1,
    createdAt: chore.created_at,
    cycleKey,
    myStatus,
    myRejectionNote,
    familyProgress,
  };
}

export interface RewardGrantResult {
  userId: number;
  leveledUp: boolean;
  oldLevel: number;
  newLevel: number;
  newRankTitle: string;
  xpAwarded: number;
  creditsAwarded: number;
}

export function grantUserRewards(
  userId: number,
  xpDelta: number,
  creditsDelta: number
): RewardGrantResult {
  const row = db
    .prepare('SELECT display_name, xp, credits FROM users WHERE id = ?')
    .get(userId) as { display_name: string; xp: number; credits: number };

  const oldLevel = calculateLevelFromXp(row.xp).level;
  const newXp = Math.max(0, row.xp + xpDelta);
  const newCredits = Math.max(0, row.credits + creditsDelta);
  const newLevel = calculateLevelFromXp(newXp).level;
  const themeId = getSetting('theme_id', 'galactic-quest');
  const newRankTitle = getRankForThemeLevel(newLevel, themeId);

  db.prepare('UPDATE users SET xp = ?, credits = ? WHERE id = ?').run(
    newXp,
    newCredits,
    userId
  );

  if (newLevel > oldLevel) {
    logActivity(
      userId,
      'level_up',
      `${row.display_name} leveled up to Level ${newLevel} (${newRankTitle})!`
    );
  }

  return {
    userId,
    leveledUp: newLevel > oldLevel,
    oldLevel,
    newLevel,
    newRankTitle,
    xpAwarded: xpDelta,
    creditsAwarded: creditsDelta,
  };
}

/**
 * Finalizes an approved chore completion:
 * - For single/multi: grants XP & Credits immediately; archives if one_time and all assigned done.
 * - For rotating: grants XP & Credits, advances rotation_index; archives if one_time.
 * - For family: checks if ALL required members have approved completions for this cycle;
 *   if yes and not yet paid, awards XP & Credits to every member in the family squad!
 */
export function finalizeApprovedCompletion(completionId: number): {
  grants: RewardGrantResult[];
  familyCompleted: boolean;
} {
  const completion = db
    .prepare('SELECT * FROM chore_completions WHERE id = ?')
    .get(completionId) as {
    id: number;
    chore_id: number;
    user_id: number;
    cycle_key: string;
    status: string;
    reward_granted: number;
  };

  const chore = db
    .prepare('SELECT * FROM chores WHERE id = ?')
    .get(completion.chore_id) as DbChoreRow;

  const user = db
    .prepare('SELECT display_name FROM users WHERE id = ?')
    .get(completion.user_id) as { display_name: string };

  const grants: RewardGrantResult[] = [];
  let familyCompleted = false;

  if (chore.assignment_type === 'family') {
    const requiredUserIds = getChoreAssignedUserIds(chore);
    const alreadyRewarded = db
      .prepare('SELECT 1 FROM family_cycle_rewards WHERE chore_id = ? AND cycle_key = ?')
      .get(chore.id, completion.cycle_key);

    if (!alreadyRewarded && requiredUserIds.length > 0) {
      const allDone = requiredUserIds.every((uid) => {
        const latest = getLatestCompletion(chore.id, uid, completion.cycle_key);
        return latest?.status === 'approved';
      });

      if (allDone) {
        familyCompleted = true;
        db.prepare(
          'INSERT INTO family_cycle_rewards (chore_id, cycle_key) VALUES (?, ?)'
        ).run(chore.id, completion.cycle_key);

        for (const uid of requiredUserIds) {
          grants.push(grantUserRewards(uid, chore.xp_reward, chore.credit_reward));
        }

        db.prepare(
          `UPDATE chore_completions
           SET reward_granted = 1
           WHERE chore_id = ? AND cycle_key = ? AND status = 'approved'`
        ).run(chore.id, completion.cycle_key);

        const theme = getThemePack(getSetting('theme_id', 'galactic-quest'));
        logActivity(
          completion.user_id,
          'family_complete',
          `${theme.terminology.familyMission} "${chore.title}" completed by the whole crew! Everyone earned +${chore.xp_reward} XP & +${chore.credit_reward} ${theme.terminology.currency}!`
        );

        if (chore.recurrence === 'one_time') {
          db.prepare('UPDATE chores SET archived = 1 WHERE id = ?').run(chore.id);
        }
      } else {
        logActivity(
          completion.user_id,
          'chore_progress',
          `${user.display_name} finished their part of Squad Mission "${chore.title}"!`
        );
      }
    }
  } else {
    if (completion.reward_granted === 0) {
      grants.push(
        grantUserRewards(completion.user_id, chore.xp_reward, chore.credit_reward)
      );
      db.prepare('UPDATE chore_completions SET reward_granted = 1 WHERE id = ?').run(
        completion.id
      );
      const theme = getThemePack(getSetting('theme_id', 'galactic-quest'));
      logActivity(
        completion.user_id,
        'chore_complete',
        `${user.display_name} completed "${chore.title}" (+${chore.xp_reward} XP, +${chore.credit_reward} ${theme.terminology.currency}).`
      );
    }

    if (chore.assignment_type === 'rotating') {
      db.prepare('UPDATE chores SET rotation_index = rotation_index + 1 WHERE id = ?').run(
        chore.id
      );
      if (chore.recurrence === 'one_time') {
        db.prepare('UPDATE chores SET archived = 1 WHERE id = ?').run(chore.id);
      }
    } else if (chore.recurrence === 'one_time') {
      // Archive one-time single/multi chore once all assigned users have approved it
      const assignedIds = getChoreAssignedUserIds(chore);
      const allDone =
        assignedIds.length > 0 &&
        assignedIds.every((uid) => {
          const latest = getLatestCompletion(chore.id, uid, completion.cycle_key);
          return latest?.status === 'approved';
        });
      if (allDone) {
        db.prepare('UPDATE chores SET archived = 1 WHERE id = ?').run(chore.id);
      }
    }
  }

  return { grants, familyCompleted };
}

export function buildCompletionDTO(row: {
  id: number;
  chore_id: number;
  chore_title: string;
  chore_subtitle: string;
  chore_assignment_type: AssignmentType;
  user_id: number;
  user_display_name: string;
  user_avatar_json: string;
  cycle_key: string;
  status: 'pending' | 'approved' | 'rejected';
  photo_filename: string | null;
  note: string | null;
  review_note: string | null;
  xp_reward: number;
  credit_reward: number;
  submitted_at: string;
  reviewed_at: string | null;
  reviewed_by_name: string | null;
}) {
  return {
    id: row.id,
    choreId: row.chore_id,
    choreTitle: row.chore_title,
    choreSubtitle: row.chore_subtitle,
    choreAssignmentType: row.chore_assignment_type,
    userId: row.user_id,
    userDisplayName: row.user_display_name,
    userAvatar: parseAvatar(row.user_avatar_json),
    cycleKey: row.cycle_key,
    status: row.status,
    photoUrl: row.photo_filename ? `/api/uploads/${encodeURIComponent(row.photo_filename)}` : null,
    note: row.note,
    reviewNote: row.review_note,
    xpReward: row.xp_reward,
    creditReward: row.credit_reward,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    reviewedByName: row.reviewed_by_name,
  };
}
