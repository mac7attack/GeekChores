import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { db, logActivity, UPLOADS_DIR } from '../db.js';
import { deletePhotos, photosFor } from '../photos.js';
import { getUserById, requireAuth, requireRole, type AuthedRequest } from '../auth.js';
import {
  buildChoreDTO,
  buildCompletionDTO,
  getChoreAssignedUserIds,
  getCurrentCycleKey,
  getCurrentRotationUserId,
  getLatestCompletion,
  type DbChoreRow,
} from '../gameLogic.js';
import { finishCompletion } from '../progress.js';
import { MAX_ALLOWANCE_CENTS, type ApprovalMode, type AssignmentType, type RecurrenceType } from '../../../shared/types.js';

const cleanCents = (v: unknown) => Math.max(0, Math.min(MAX_ALLOWANCE_CENTS, Math.round(Number(v) || 0)));

export const choresRouter = Router();
choresRouter.use(requireAuth);

const ALLOWED_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype in ALLOWED_MIMES) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, WebP, or GIF photos are supported.'));
    }
  },
});

function detectImageExt(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  if (buf.subarray(0, 3).toString('ascii') === 'GIF') return '.gif';
  return null;
}

choresRouter.get('/', (req: AuthedRequest, res) => {
  const includeAll =
    (req.user!.role === 'admin' || req.user!.role === 'adult') &&
    req.query.includeAll === '1';

  const rows = db
    .prepare(
      includeAll
        ? 'SELECT * FROM chores ORDER BY archived ASC, active DESC, id ASC'
        : 'SELECT * FROM chores WHERE active = 1 AND archived = 0 ORDER BY id ASC'
    )
    .all() as DbChoreRow[];

  const chores = rows.map((row) => buildChoreDTO(row, req.user!.id));
  res.json({ chores });
});

choresRouter.post('/', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const {
    title,
    subtitle = '',
    description = '',
    icon = 'sparkles',
    xpReward = 25,
    creditReward = 20,
    allowanceCents = 0,
    assignmentType = 'single',
    recurrence = 'daily',
    approvalMode = 'none',
    allHousehold = false,
    assignedUserIds = [],
  } = req.body as {
    title?: string;
    subtitle?: string;
    description?: string;
    icon?: string;
    xpReward?: number;
    creditReward?: number;
    allowanceCents?: number;
    assignmentType?: AssignmentType;
    recurrence?: RecurrenceType;
    approvalMode?: ApprovalMode;
    allHousehold?: boolean;
    assignedUserIds?: number[];
  };

  if (!title || title.trim().length < 2) {
    res.status(400).json({ error: 'Chore title must be at least 2 characters.' });
    return;
  }
  if (!['single', 'multi', 'rotating', 'family'].includes(assignmentType)) {
    res.status(400).json({ error: 'Invalid assignmentType.' });
    return;
  }
  if (!['daily', 'weekly', 'one_time'].includes(recurrence)) {
    res.status(400).json({ error: 'Invalid recurrence.' });
    return;
  }
  if (!['none', 'approval', 'photo'].includes(approvalMode)) {
    res.status(400).json({ error: 'Invalid approvalMode.' });
    return;
  }

  const useAllHousehold = Boolean(allHousehold) && assignmentType !== 'single';
  const cleanUserIds = Array.isArray(assignedUserIds)
    ? [...new Set(assignedUserIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    : [];

  if (!useAllHousehold && cleanUserIds.length === 0) {
    res.status(400).json({ error: 'Assign at least one crew member or select Entire Household.' });
    return;
  }

  const xp = Math.max(0, Math.min(2000, Math.round(Number(xpReward) || 0)));
  const credits = Math.max(0, Math.min(2000, Math.round(Number(creditReward) || 0)));

  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO chores (
          title, subtitle, description, icon, xp_reward, credit_reward, allowance_cents,
          assignment_type, recurrence, approval_mode, all_household,
          rotation_index, is_standard, active, archived, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 1, 0, ?)`
      )
      .run(
        title.trim(),
        subtitle.trim(),
        description.trim(),
        icon.trim() || 'sparkles',
        xp,
        credits,
        cleanCents(allowanceCents),
        assignmentType,
        recurrence,
        approvalMode,
        useAllHousehold ? 1 : 0,
        req.user!.id
      );

    const choreId = Number(result.lastInsertRowid);
    if (!useAllHousehold) {
      const ins = db.prepare(
        'INSERT INTO chore_assignments (chore_id, user_id, sort_order) VALUES (?, ?, ?)'
      );
      cleanUserIds.forEach((uid, idx) => ins.run(choreId, uid, idx));
    }
    return choreId;
  });

  const choreId = tx();
  const row = db.prepare('SELECT * FROM chores WHERE id = ?').get(choreId) as DbChoreRow;
  logActivity(
    req.user!.id,
    'chore_created',
    `${req.user!.displayName} posted new mission "${row.title}".`
  );
  res.status(201).json({ chore: buildChoreDTO(row, req.user!.id) });
});

choresRouter.put('/:id', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM chores WHERE id = ?').get(id) as
    | DbChoreRow
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Chore not found.' });
    return;
  }

  const {
    title,
    subtitle,
    description,
    icon,
    xpReward,
    creditReward,
    allowanceCents,
    assignmentType,
    recurrence,
    approvalMode,
    allHousehold,
    assignedUserIds,
    active,
    archived,
    advanceRotation,
  } = req.body as {
    title?: string;
    subtitle?: string;
    description?: string;
    icon?: string;
    xpReward?: number;
    creditReward?: number;
    allowanceCents?: number;
    assignmentType?: AssignmentType;
    recurrence?: RecurrenceType;
    approvalMode?: ApprovalMode;
    allHousehold?: boolean;
    assignedUserIds?: number[];
    active?: boolean;
    archived?: boolean;
    advanceRotation?: boolean;
  };

  const nextAssignment =
    assignmentType && ['single', 'multi', 'rotating', 'family'].includes(assignmentType)
      ? assignmentType
      : existing.assignment_type;
  const nextRecurrence =
    recurrence && ['daily', 'weekly', 'one_time'].includes(recurrence)
      ? recurrence
      : existing.recurrence;
  const nextApproval =
    approvalMode && ['none', 'approval', 'photo'].includes(approvalMode)
      ? approvalMode
      : existing.approval_mode;
  const nextAllHousehold =
    typeof allHousehold === 'boolean'
      ? allHousehold && nextAssignment !== 'single'
        ? 1
        : 0
      : existing.all_household;

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE chores
       SET title = ?, subtitle = ?, description = ?, icon = ?,
           xp_reward = ?, credit_reward = ?, allowance_cents = ?,
           assignment_type = ?, recurrence = ?, approval_mode = ?,
           all_household = ?, active = ?, archived = ?,
           rotation_index = ?
       WHERE id = ?`
    ).run(
      title?.trim() || existing.title,
      subtitle !== undefined ? subtitle.trim() : existing.subtitle,
      description !== undefined ? description.trim() : existing.description,
      icon?.trim() || existing.icon,
      xpReward !== undefined
        ? Math.max(0, Math.min(2000, Math.round(Number(xpReward) || 0)))
        : existing.xp_reward,
      creditReward !== undefined
        ? Math.max(0, Math.min(2000, Math.round(Number(creditReward) || 0)))
        : existing.credit_reward,
      allowanceCents !== undefined ? cleanCents(allowanceCents) : existing.allowance_cents,
      nextAssignment,
      nextRecurrence,
      nextApproval,
      nextAllHousehold,
      typeof active === 'boolean' ? (active ? 1 : 0) : existing.active,
      typeof archived === 'boolean' ? (archived ? 1 : 0) : existing.archived,
      advanceRotation ? existing.rotation_index + 1 : existing.rotation_index,
      id
    );

    if (Array.isArray(assignedUserIds)) {
      db.prepare('DELETE FROM chore_assignments WHERE chore_id = ?').run(id);
      if (nextAllHousehold === 0) {
        const cleanIds = [
          ...new Set(assignedUserIds.map(Number).filter((n) => Number.isInteger(n) && n > 0)),
        ];
        const ins = db.prepare(
          'INSERT INTO chore_assignments (chore_id, user_id, sort_order) VALUES (?, ?, ?)'
        );
        cleanIds.forEach((uid, idx) => ins.run(id, uid, idx));
      }
    }
  });

  tx();
  const updated = db.prepare('SELECT * FROM chores WHERE id = ?').get(id) as DbChoreRow;
  res.json({ chore: buildChoreDTO(updated, req.user!.id) });
});

choresRouter.delete('/:id', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const photos = photosFor('chore_id', id);
  const info = db.prepare('DELETE FROM chores WHERE id = ?').run(id);
  deletePhotos(photos);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Chore not found.' });
    return;
  }
  res.json({ ok: true });
});

choresRouter.post(
  '/:id/complete',
  upload.single('photo'),
  (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const chore = db
      .prepare('SELECT * FROM chores WHERE id = ? AND active = 1 AND archived = 0')
      .get(id) as DbChoreRow | undefined;

    if (!chore) {
      res.status(404).json({ error: 'Active chore not found.' });
      return;
    }

    const userId = req.user!.id;
    const assignedUserIds = getChoreAssignedUserIds(chore);

    if (!assignedUserIds.includes(userId)) {
      res.status(403).json({ error: 'You are not assigned to this mission.' });
      return;
    }

    const cycleKey = getCurrentCycleKey(chore.recurrence);

    if (chore.assignment_type === 'rotating') {
      const cycleApproved = db
        .prepare(
          `SELECT 1 FROM chore_completions
           WHERE chore_id = ? AND cycle_key = ? AND status = 'approved'
           LIMIT 1`
        )
        .get(chore.id, cycleKey);
      if (cycleApproved) {
        res.status(400).json({ error: 'This rotating mission is already complete for this cycle.' });
        return;
      }

      const turnUserId = getCurrentRotationUserId(chore, assignedUserIds);
      if (turnUserId !== userId) {
        res.status(403).json({ error: 'It is another crew member’s turn in the rotation.' });
        return;
      }
    }

    const latest = getLatestCompletion(chore.id, userId, cycleKey);
    if (latest && (latest.status === 'pending' || latest.status === 'approved')) {
      res.status(400).json({
        error:
          latest.status === 'pending'
            ? 'Already submitted and awaiting Command approval.'
            : 'Already completed for this cycle!',
      });
      return;
    }

    let photoFilename: string | null = null;
    if (req.file) {
      const ext = detectImageExt(req.file.buffer);
      if (!ext) {
        res.status(400).json({ error: 'Uploaded file is not a valid image.' });
        return;
      }
      photoFilename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, photoFilename), req.file.buffer);
    }

    if (chore.approval_mode === 'photo' && !photoFilename) {
      res.status(400).json({
        error: 'Photo validation is required for this mission. Snap or upload a photo!',
      });
      return;
    }

    const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : null;
    const needsApproval =
      chore.approval_mode === 'approval' || chore.approval_mode === 'photo';
    const initialStatus = needsApproval ? 'pending' : 'approved';

    const tx = db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO chore_completions (
            chore_id, user_id, cycle_key, status, photo_filename, note, reward_granted
          ) VALUES (?, ?, ?, ?, ?, ?, 0)`
        )
        .run(chore.id, userId, cycleKey, initialStatus, photoFilename, note);

      const completionId = Number(result.lastInsertRowid);

      if (initialStatus === 'approved') {
        const finalized = finishCompletion(completionId);
        return { completionId, ...finalized };
      }

      logActivity(
        userId,
        'chore_submitted',
        `${req.user!.displayName} submitted "${chore.title}" for approval${photoFilename ? ' (with photo proof)' : ''}.`
      );
      return { completionId, grants: [], familyCompleted: false, bonuses: [] };
    });

    const outcome = tx();
    const freshChore = db.prepare('SELECT * FROM chores WHERE id = ?').get(chore.id) as DbChoreRow;
    const user = getUserById(userId)!;
    // Compares whole levels, because a quest can add XP on top of the chore's.
    const grant = user.level > req.user!.level ? { leveledUp: true, newLevel: user.level, newRankTitle: user.rankTitle } : null;

    res.status(201).json({
      status: initialStatus,
      chore: buildChoreDTO(freshChore, userId),
      user,
      grant,
      familyCompleted: outcome.familyCompleted,
      bonuses: outcome.bonuses.map((b) => b.message),
    });
  }
);

choresRouter.get('/completions', (req: AuthedRequest, res) => {
  const isReviewer = req.user!.role === 'admin' || req.user!.role === 'adult';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'pending';
  const mineOnly = req.query.mine === '1' || !isReviewer;

  const where: string[] = [];
  const params: unknown[] = [];

  if (mineOnly) {
    where.push('cc.user_id = ?');
    params.push(req.user!.id);
  }
  if (statusFilter !== 'all' && ['pending', 'approved', 'rejected'].includes(statusFilter)) {
    where.push('cc.status = ?');
    params.push(statusFilter);
  }

  const sql = `
    SELECT
      cc.id, cc.chore_id, c.title AS chore_title, c.subtitle AS chore_subtitle,
      c.assignment_type AS chore_assignment_type,
      cc.user_id, u.display_name AS user_display_name, u.avatar_json AS user_avatar_json,
      cc.cycle_key, cc.status, cc.photo_filename, cc.note, cc.review_note,
      c.xp_reward, c.credit_reward, cc.submitted_at, cc.reviewed_at,
      rev.display_name AS reviewed_by_name
    FROM chore_completions cc
    JOIN chores c ON c.id = cc.chore_id
    JOIN users u ON u.id = cc.user_id
    LEFT JOIN users rev ON rev.id = cc.reviewed_by
    ${where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY cc.submitted_at DESC, cc.id DESC
    LIMIT 100
  `;

  const rows = db.prepare(sql).all(...params) as Parameters<typeof buildCompletionDTO>[0][];
  res.json({ completions: rows.map(buildCompletionDTO) });
});

choresRouter.post(
  '/completions/:id/review',
  requireRole('admin', 'adult'),
  (req: AuthedRequest, res) => {
    const id = Number(req.params.id);
    const { decision, reviewNote = '' } = req.body as {
      decision?: 'approve' | 'reject';
      reviewNote?: string;
    };

    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Decision must be "approve" or "reject".' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM chore_completions WHERE id = ?')
      .get(id) as
      | { id: number; chore_id: number; user_id: number; status: string }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Submission not found.' });
      return;
    }
    if (row.status !== 'pending') {
      res.status(400).json({ error: 'Submission has already been reviewed.' });
      return;
    }

    const tx = db.transaction(() => {
      const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
      db.prepare(
        `UPDATE chore_completions
         SET status = ?, review_note = ?, reviewed_at = datetime('now'), reviewed_by = ?
         WHERE id = ?`
      ).run(nextStatus, reviewNote.trim() || null, req.user!.id, id);

      if (decision === 'approve') {
        return finishCompletion(id);
      }

      const chore = db.prepare('SELECT title FROM chores WHERE id = ?').get(row.chore_id) as {
        title: string;
      };
      const submitter = db
        .prepare('SELECT display_name FROM users WHERE id = ?')
        .get(row.user_id) as { display_name: string };

      logActivity(
        row.user_id,
        'chore_rejected',
        `${req.user!.displayName} requested a redo from ${submitter.display_name} on "${chore.title}"${reviewNote.trim() ? `: "${reviewNote.trim()}"` : ''}.`
      );
      return { grants: [], familyCompleted: false, bonuses: [] };
    });

    const outcome = tx();
    res.json({
      ok: true,
      grants: outcome.grants,
      familyCompleted: outcome.familyCompleted,
      bonuses: outcome.bonuses.map((b) => b.message),
      user: getUserById(req.user!.id),
    });
  }
);
