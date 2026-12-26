import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, requireRole, type AuthedRequest } from '../auth.js';
import type { AllowanceDTO } from '../../../shared/types.js';

// Keeps a tally only. No money moves, and amounts never appear in the shared activity log.
export const allowanceRouter = Router();
allowanceRouter.use(requireAuth);

const unpaid = 'FROM earnings WHERE user_id = ? AND cents > 0 AND payout_id IS NULL';
const owed = (userId: number) =>
  (db.prepare(`SELECT COALESCE(SUM(cents), 0) AS cents ${unpaid}`).get(userId) as { cents: number }).cents;

function listAllowance(req: AuthedRequest): AllowanceDTO[] {
  const mine = req.user!.role === 'kid';
  // A former kid who is still owed money stays on the list.
  const people = db
    .prepare(
      `SELECT id, display_name AS name FROM users u
       WHERE ${mine ? 'id = ?' : `? > 0 AND ((active = 1 AND role = 'kid')
         OR EXISTS (SELECT 1 FROM earnings e WHERE e.user_id = u.id AND e.cents > 0 AND e.payout_id IS NULL))`}
       ORDER BY display_name`
    )
    .all(req.user!.id) as { id: number; name: string }[];
  return people.map((p) => ({
    userId: p.id,
    displayName: p.name,
    owedCents: owed(p.id),
    entries: db
      .prepare(`SELECT id, chore_title AS choreTitle, day, cents ${unpaid} ORDER BY day DESC, id DESC`)
      .all(p.id) as AllowanceDTO['entries'],
    payouts: db
      .prepare(
        `SELECT p.id, p.cents, p.paid_at AS paidAt, u.display_name AS paidBy
         FROM payouts p LEFT JOIN users u ON u.id = p.paid_by WHERE p.user_id = ? ORDER BY p.id DESC LIMIT 20`
      )
      .all(p.id) as AllowanceDTO['payouts'],
  }));
}

allowanceRouter.get('/', (req: AuthedRequest, res) => {
  res.json({ allowance: listAllowance(req) });
});

allowanceRouter.post('/:userId/pay', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const userId = Number(req.params.userId);
  const paid = db.transaction(() => {
    const cents = owed(userId);
    // The amount on the parent's screen must still be right: a chore approved meanwhile must not be marked paid.
    if (cents === 0 || cents !== Number(req.body.cents)) return false;
    const id = db.prepare('INSERT INTO payouts (user_id, cents, paid_by) VALUES (?, ?, ?)').run(userId, cents, req.user!.id).lastInsertRowid;
    db.prepare('UPDATE earnings SET payout_id = ? WHERE user_id = ? AND cents > 0 AND payout_id IS NULL').run(id, userId);
    return true;
  })();
  if (!paid) {
    res.status(409).json({ error: 'The amount owed has changed. Check the new total and try again.', allowance: listAllowance(req) });
    return;
  }
  res.json({ allowance: listAllowance(req) });
});

/** Undo: the chores in this payment are owed again. */
allowanceRouter.delete('/payouts/:id', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const changes = db.transaction(() => {
    db.prepare('UPDATE earnings SET payout_id = NULL WHERE payout_id = ?').run(id);
    return db.prepare('DELETE FROM payouts WHERE id = ?').run(id).changes;
  })();
  if (changes === 0) {
    res.status(404).json({ error: 'Payment not found.' });
    return;
  }
  res.json({ allowance: listAllowance(req) });
});

/** Takes the money off an entry approved by mistake. The chore still counts for streaks and quests. */
allowanceRouter.delete('/entries/:id', requireRole('admin', 'adult'), (req: AuthedRequest, res) => {
  const info = db.prepare('UPDATE earnings SET cents = 0 WHERE id = ? AND cents > 0 AND payout_id IS NULL').run(Number(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'That entry is already paid or removed.' });
    return;
  }
  res.json({ allowance: listAllowance(req) });
});
