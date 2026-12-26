import { useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';
import type {
  ApprovalMode,
  AssignmentType,
  ChoreDTO,
  RecurrenceType,
  UserPublic,
} from '../../../shared/types';

export interface ChoreFormPayload {
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  xpReward: number;
  creditReward: number;
  allowanceCents: number;
  assignmentType: AssignmentType;
  recurrence: RecurrenceType;
  approvalMode: ApprovalMode;
  allHousehold: boolean;
  assignedUserIds: number[];
}

interface ChoreFormModalProps {
  initialChore?: ChoreDTO | null;
  users: UserPublic[];
  submitting: boolean;
  onClose: () => void;
  onSave: (payload: ChoreFormPayload) => Promise<void>;
}

const ICONS = [
  'sparkles',
  'bed',
  'utensils',
  'droplets',
  'shirt',
  'heart',
  'trash',
  'wind',
  'shield',
  'book',
  'sun',
  'package',
  'leaf',
  'flame',
  'users',
  'rocket',
];

export function ChoreFormModal({
  initialChore,
  users,
  submitting,
  onClose,
  onSave,
}: ChoreFormModalProps) {
  const [title, setTitle] = useState(initialChore?.title || '');
  const [subtitle, setSubtitle] = useState(initialChore?.subtitle || '');
  const [description, setDescription] = useState(initialChore?.description || '');
  const [icon, setIcon] = useState(initialChore?.icon || 'sparkles');
  const [xpReward, setXpReward] = useState(initialChore?.xpReward ?? 30);
  const [creditReward, setCreditReward] = useState(initialChore?.creditReward ?? 25);
  const [allowance, setAllowance] = useState(((initialChore?.allowanceCents ?? 0) / 100).toFixed(2));
  const [assignmentType, setAssignmentType] = useState<AssignmentType>(
    initialChore?.assignmentType || 'single'
  );
  const [recurrence, setRecurrence] = useState<RecurrenceType>(
    initialChore?.recurrence || 'daily'
  );
  const [approvalMode, setApprovalMode] = useState<ApprovalMode>(
    initialChore?.approvalMode || 'approval'
  );
  const [allHousehold, setAllHousehold] = useState(initialChore?.allHousehold ?? false);
  const [assignedUserIds, setAssignedUserIds] = useState<number[]>(
    initialChore && !initialChore.allHousehold
      ? initialChore.assignedUserIds
      : users[0]
      ? [users[0].id]
      : []
  );
  const [error, setError] = useState<string | null>(null);

  const toggleUser = (uid: number) => {
    if (assignmentType === 'single') {
      setAssignedUserIds([uid]);
      return;
    }
    setAssignedUserIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const moveUser = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= assignedUserIds.length) return;
    const copy = [...assignedUserIds];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setAssignedUserIds(copy);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 2) {
      setError('Please enter a mission title.');
      return;
    }
    const useAll = assignmentType !== 'single' && allHousehold;
    if (!useAll && assignedUserIds.length === 0) {
      setError('Select at least one crew member (or Entire Household).');
      return;
    }
    try {
      await onSave({
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        icon,
        xpReward: Number(xpReward) || 0,
        creditReward: Number(creditReward) || 0,
        allowanceCents: Math.round((Number(allowance) || 0) * 100),
        assignmentType,
        recurrence,
        approvalMode,
        allHousehold: useAll,
        assignedUserIds: useAll ? [] : assignedUserIds,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save chore');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
      <div className="hud-card relative my-8 w-full max-w-xl p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="text-xl font-bold text-white">
          {initialChore ? 'Edit Mission' : 'Create New Mission'}
        </h3>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Mission Title *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Clear the Mess Hall"
                className="hud-input"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Real-World Chore Subtitle
              </label>
              <input
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g., Clear & Wipe Dinner Table"
                className="hud-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
              Instructions / Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Details on what counts as complete..."
              className="hud-input"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                XP Reward
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={xpReward}
                onChange={(e) => setXpReward(Number(e.target.value))}
                className="hud-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Credits Reward
              </label>
              <input
                type="number"
                min={0}
                max={2000}
                value={creditReward}
                onChange={(e) => setCreditReward(Number(e.target.value))}
                className="hud-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Icon Badge
              </label>
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="hud-input"
              >
                {ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="chore-allowance" className="mb-1 block text-xs font-semibold uppercase text-slate-400">
              Allowance ($)
            </label>
            <input
              id="chore-allowance"
              type="number"
              min={0}
              max={100}
              step={0.01}
              value={allowance}
              onChange={(e) => setAllowance(e.target.value)}
              className="hud-input sm:max-w-[10rem]"
            />
            <p className="mt-1 text-xs text-slate-400">
              Each kid who finishes earns this much. Leave it at 0 for no money. Changes apply to later completions.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Assignment Mode
              </label>
              <select
                value={assignmentType}
                onChange={(e) => {
                  const next = e.target.value as AssignmentType;
                  setAssignmentType(next);
                  if (next === 'single') {
                    setAllHousehold(false);
                    setAssignedUserIds((prev) => (prev[0] ? [prev[0]] : users[0] ? [users[0].id] : []));
                  }
                }}
                className="hud-input"
              >
                <option value="single">Single Explorer</option>
                <option value="multi">Multiple Explorers</option>
                <option value="rotating">Rotating Duty</option>
                <option value="family">Family Squad Chore</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Schedule
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrenceType)}
                className="hud-input"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="one_time">One-Time</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Verification
              </label>
              <select
                value={approvalMode}
                onChange={(e) => setApprovalMode(e.target.value as ApprovalMode)}
                className="hud-input"
              >
                <option value="none">Instant Complete</option>
                <option value="approval">Parent Approval</option>
                <option value="photo">Photo + Approval</option>
              </select>
            </div>
          </div>

          {/* Mode explanation helper */}
          <div className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
            {assignmentType === 'single' && 'Assigned to one crew member.'}
            {assignmentType === 'multi' &&
              'Each assigned member can complete this mission independently for their own reward.'}
            {assignmentType === 'rotating' &&
              'Rotates to the next member in order each time the mission is completed and approved.'}
            {assignmentType === 'family' &&
              'Team mission! Every assigned member must finish their part before everyone receives the XP & Credits.'}
          </div>

          {/* Crew Assignment */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-400">
                Assign To Crew
              </label>
              {assignmentType !== 'single' && (
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-sky-300">
                  <input
                    type="checkbox"
                    checked={allHousehold}
                    onChange={(e) => setAllHousehold(e.target.checked)}
                    className="h-4 w-4 rounded accent-sky-500"
                  />
                  Entire Household (Auto-includes new members)
                </label>
              )}
            </div>

            {!allHousehold && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  {users.map((u) => {
                    const selected = assignedUserIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => toggleUser(u.id)}
                        className={`rounded-xl border px-3 py-1.5 text-sm font-medium transition ${
                          selected
                            ? 'border-sky-400 bg-sky-500/25 text-white'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        {u.displayName}
                        <span className="ml-1.5 text-[10px] uppercase opacity-70">
                          {u.role}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Rotation order controls */}
                {assignmentType === 'rotating' && assignedUserIds.length > 1 && (
                  <div className="rounded-xl border border-slate-700/80 bg-space-950/70 p-2.5">
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Rotation Order
                    </div>
                    <div className="space-y-1">
                      {assignedUserIds.map((uid, idx) => {
                        const member = users.find((u) => u.id === uid);
                        return (
                          <div
                            key={uid}
                            className="flex items-center justify-between rounded-lg bg-slate-900/90 px-2.5 py-1 text-xs"
                          >
                            <span>
                              <span className="mr-2 font-bold text-sky-400">#{idx + 1}</span>
                              {member?.displayName || `User ${uid}`}
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => moveUser(idx, -1)}
                                disabled={idx === 0}
                                className="rounded p-1 hover:bg-slate-800 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveUser(idx, 1)}
                                disabled={idx === assignedUserIds.length - 1}
                                className="rounded p-1 hover:bg-slate-800 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={onClose} className="hud-btn-ghost">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="hud-btn-primary">
              {submitting ? 'Saving...' : initialChore ? 'Save Changes' : 'Create Mission'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
