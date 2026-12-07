import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Gift,
  RotateCcw,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import type { CompletionDTO, RewardRedemptionDTO } from '../../../shared/types';

export function ApprovalsPage() {
  const { refreshPendingCount } = useAuth();
  const [completions, setCompletions] = useState<CompletionDTO[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemptionDTO[]>([]);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadQueue = useCallback(async () => {
    try {
      const [compRes, shopRes] = await Promise.all([
        apiFetch<{ completions: CompletionDTO[] }>('/api/chores/completions?status=pending'),
        apiFetch<{ redemptions: RewardRedemptionDTO[] }>('/api/shop'),
      ]);
      setCompletions(compRes.completions);
      setRedemptions(shopRes.redemptions.filter((r) => r.status === 'pending'));
      await refreshPendingCount();
    } finally {
      setLoading(false);
    }
  }, [refreshPendingCount]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleReview = async (id: number, decision: 'approve' | 'reject') => {
    setBusyId(`c-${id}`);
    try {
      await apiFetch(`/api/chores/completions/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, reviewNote: notes[id] || '' }),
      });
      await loadQueue();
    } finally {
      setBusyId(null);
    }
  };

  const handleRedemption = async (id: number, status: 'fulfilled' | 'cancelled') => {
    setBusyId(`r-${id}`);
    try {
      await apiFetch(`/api/shop/redemptions/${id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await loadQueue();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
          <ShieldCheck className="h-6 w-6 text-sky-400" />
          Command Approval Queue
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Inspect photo proofs, approve completed chores, and fulfill redeemed real-life rewards.
        </p>
      </div>

      {/* Chore Submissions */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">
          Mission Submissions ({completions.length})
        </h2>

        {loading ? (
          <div className="hud-card p-6 text-center text-slate-400">Loading queue...</div>
        ) : completions.length === 0 ? (
          <div className="hud-card p-8 text-center text-slate-400">
            All caught up! No pending missions awaiting approval.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {completions.map((item) => (
              <div key={item.id} className="hud-card flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center gap-3">
                    <AvatarSvg avatar={item.userAvatar} size={52} />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white">{item.userDisplayName}</div>
                      <div className="text-sm font-semibold text-sky-300">
                        {item.choreTitle}
                      </div>
                      {item.choreSubtitle && (
                        <div className="text-xs text-slate-400">{item.choreSubtitle}</div>
                      )}
                    </div>
                    <div className="text-right text-xs font-bold">
                      <div className="text-sky-300">+{item.xpReward} XP</div>
                      <div className="text-amber-300">+{item.creditReward} Cr</div>
                    </div>
                  </div>

                  {item.note && (
                    <div className="mt-3 rounded-xl bg-space-950/70 px-3 py-2 text-xs italic text-slate-300">
                      &ldquo;{item.note}&rdquo;
                    </div>
                  )}

                  {item.photoUrl && (
                    <button
                      type="button"
                      onClick={() => setZoomPhoto(item.photoUrl)}
                      className="group relative mt-3 block w-full overflow-hidden rounded-xl border border-sky-400/30 bg-space-950"
                    >
                      <img
                        src={item.photoUrl}
                        alt="Chore proof"
                        className="max-h-56 w-full object-cover transition group-hover:scale-[1.02]"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2.5 py-1 text-xs font-semibold text-white">
                        <ZoomIn className="h-3.5 w-3.5" /> Zoom Photo
                      </span>
                    </button>
                  )}

                  {!item.photoUrl && (
                    <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
                      <Camera className="h-3.5 w-3.5" /> Text / honor submission (no photo attached)
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2.5">
                  <input
                    type="text"
                    value={notes[item.id] || ''}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Optional feedback note (e.g., Great job! or Don't forget under the bed)"
                    className="hud-input py-2 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      disabled={busyId === `c-${item.id}`}
                      onClick={() => void handleReview(item.id, 'reject')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 py-2.5 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Request Redo
                    </button>
                    <button
                      disabled={busyId === `c-${item.id}`}
                      onClick={() => void handleReview(item.id, 'approve')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
                    >
                      <Check className="h-4 w-4" />
                      Approve
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Real-Life Reward Redemptions */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Gift className="h-5 w-5 text-amber-400" />
          Pending Real-Life Rewards ({redemptions.length})
        </h2>

        {redemptions.length === 0 ? (
          <div className="hud-card p-6 text-center text-sm text-slate-400">
            No pending reward redemptions right now.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {redemptions.map((red) => (
              <div key={red.id} className="hud-card flex items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-3">
                  <AvatarSvg avatar={red.userAvatar} size={48} />
                  <div>
                    <div className="font-bold text-white">{red.rewardName}</div>
                    <div className="text-xs text-slate-400">
                      Requested by <strong className="text-sky-300">{red.userDisplayName}</strong> ·{' '}
                      {red.cost} Credits
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busyId === `r-${red.id}`}
                    onClick={() => void handleRedemption(red.id, 'cancelled')}
                    title="Cancel & Refund Credits"
                    className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                  >
                    Refund
                  </button>
                  <button
                    disabled={busyId === `r-${red.id}`}
                    onClick={() => void handleRedemption(red.id, 'fulfilled')}
                    className="rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Fulfilled
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Full-Size Photo Modal */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <button
            onClick={() => setZoomPhoto(null)}
            className="absolute right-5 top-5 rounded-full bg-slate-800 p-2 text-white hover:bg-slate-700"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={zoomPhoto}
            alt="Full size proof"
            className="max-h-[90vh] max-w-[95vw] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
