import { useCallback, useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import { PhotoUploadModal } from '../components/PhotoUploadModal';
import { QuestCard } from '../components/QuestCard';
import { StreakPanel } from '../components/StreakPanel';
import { money } from '../format';
import { LevelUpModal } from '../components/LevelUpModal';
import type { NavTab } from '../components/Navbar';
import type {
  ActivityEventDTO,
  ChoreDTO,
  QuestDTO,
  UserPublic,
} from '../../../shared/types';

interface DashboardPageProps {
  onNavigate: (tab: NavTab) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { user, theme, setUser, refreshPendingCount } = useAuth();
  const [chores, setChores] = useState<ChoreDTO[]>([]);
  const [crew, setCrew] = useState<UserPublic[]>([]);
  const [activity, setActivity] = useState<ActivityEventDTO[]>([]);
  const [quests, setQuests] = useState<QuestDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyChoreId, setBusyChoreId] = useState<number | null>(null);
  const [modalChore, setModalChore] = useState<ChoreDTO | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [levelUp, setLevelUp] = useState<{ level: number; rank: string } | null>(null);
  const [filter, setFilter] = useState<'mine' | 'family' | 'all'>('mine');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      const [choresRes, usersRes, actRes, questsRes] = await Promise.all([
        apiFetch<{ chores: ChoreDTO[] }>('/api/chores'),
        apiFetch<{ users: UserPublic[] }>('/api/users'),
        apiFetch<{ activity: ActivityEventDTO[] }>('/api/admin/activity'),
        apiFetch<{ quests: QuestDTO[] }>('/api/quests'),
      ]);
      setChores(choresRes.chores);
      setCrew(usersRes.users);
      setActivity(actRes.activity);
      setQuests(questsRes.quests.filter((q) => q.status === 'active'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!user) return null;

  const userMap = new Map(crew.map((u) => [u.id, u]));

  const submitChore = async (chore: ChoreDTO, file: File | null, note: string) => {
    setBusyChoreId(chore.id);
    try {
      const formData = new FormData();
      if (file) formData.append('photo', file);
      if (note) formData.append('note', note);

      const res = await apiFetch<{
        status: string;
        user: UserPublic;
        grant: { leveledUp: boolean; newLevel: number; newRankTitle: string } | null;
        familyCompleted: boolean;
        bonuses: string[];
      }>(`/api/chores/${chore.id}/complete`, {
        method: 'POST',
        body: formData,
      });

      setUser(res.user);
      setModalChore(null);
      if (res.status === 'pending') {
        showToast(`Submitted "${chore.title}" for Command approval!`);
      } else if (chore.assignmentType === 'family' && !res.familyCompleted) {
        showToast(`Great teamwork! Waiting for the rest of the squad to finish "${chore.title}".`);
      } else {
        showToast(
          `${theme.terminology.missionSingular} complete! +${chore.xpReward} XP & +${chore.creditReward} ${theme.terminology.currency}!`
        );
      }
      if (res.bonuses.length > 0) showToast(res.bonuses.join(' '));

      if (res.grant?.leveledUp) {
        setLevelUp({ level: res.grant.newLevel, rank: res.grant.newRankTitle });
      }

      await Promise.all([loadData(), refreshPendingCount()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not complete mission.');
    } finally {
      setBusyChoreId(null);
    }
  };

  const handleActionClick = (chore: ChoreDTO) => {
    if (chore.approvalMode === 'photo' || chore.approvalMode === 'approval') {
      setModalChore(chore);
    } else {
      void submitChore(chore, null, '');
    }
  };

  const xpRange = Math.max(1, user.nextLevelXp - user.currentLevelXp);
  const xpPct = Math.min(100, Math.round(((user.xp - user.currentLevelXp) / xpRange) * 100));

  const myMissions = chores.filter(
    (c) =>
      c.assignmentType !== 'family' &&
      c.myStatus !== 'not_assigned'
  );
  const familyMissions = chores.filter((c) => c.assignmentType === 'family');

  const visibleChores =
    filter === 'mine'
      ? myMissions
      : filter === 'family'
      ? familyMissions
      : chores;

  const leaderboard = [...crew].sort((a, b) => b.xp - a.xp);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 rounded-2xl border border-sky-400/50 bg-space-900/95 px-4 py-3 text-sm font-semibold text-sky-100 shadow-neon">
          {toast}
        </div>
      )}

      {/* Hero Explorer HUD */}
      <section className="hud-card relative overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <button onClick={() => onNavigate('avatar')} className="group relative shrink-0">
            <AvatarSvg
              avatar={user.avatar}
              size={128}
              className="ring-2 ring-sky-400/50 transition group-hover:scale-[1.03]"
            />
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-sky-500 px-2.5 py-0.5 text-xs font-bold uppercase text-white">
              Customize
            </span>
          </button>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                {user.displayName}
              </h1>
              <span className="rounded-full bg-sky-500/20 px-3 py-1 text-xs font-bold text-sky-300 ring-1 ring-sky-400/40">
                Level {user.level} · {user.rankTitle}
              </span>
              {user.avatar.laserSwordForged && (
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/20 px-2.5 py-1 text-xs font-bold text-purple-200 ring-1 ring-purple-400/40">
                  <Swords className="h-3.5 w-3.5" /> {theme.terminology.signatureWeapon} Forged
                </span>
              )}
            </div>

            {/* XP Bar */}
            <div className="mt-4 max-w-xl">
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                <span className="text-sky-300">
                  <Zap className="mr-1 inline h-3.5 w-3.5" />
                  {user.xp} XP
                </span>
                <span className="text-slate-400">
                  {user.nextLevelXp - user.xp} XP to Level {user.level + 1}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800/90 ring-1 ring-slate-700">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-indigo-400 transition-all duration-500"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>

            <StreakPanel streak={user.streak} />

            {/* Quick CTA pills */}
            <div className="mt-4 flex flex-wrap justify-center gap-2.5 sm:justify-start">
              <button
                onClick={() => onNavigate('shop')}
                className="hud-btn-gold px-3.5 py-2 text-xs"
              >
                <Coins className="h-4 w-4" />
                Spend {user.credits} {theme.terminology.currency}
              </button>
              <button
                onClick={() => onNavigate('forge')}
                className="hud-btn-ghost border-purple-400/40 bg-purple-500/15 px-3.5 py-2 text-xs text-purple-200 hover:bg-purple-500/25"
              >
                <Swords className="h-4 w-4" />
                {user.avatar.laserSwordForged
                  ? `${theme.terminology.forgeName} (Replay Snake)`
                  : `${theme.terminology.forgeName} (${user.level >= 5 ? 'Level Ready!' : 'Unlocks Lvl 5'})`}
              </button>
            </div>
          </div>
        </div>
      </section>

      {quests.length > 0 && (
        <section className={`grid gap-4 ${quests.length > 1 ? 'md:grid-cols-2' : ''}`} aria-label="Family quests">
          {quests.map((q) => (
            <QuestCard key={q.id} quest={q} crew={crew} />
          ))}
        </section>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Missions Column */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-white">Active {theme.terminology.missions}</h2>
            <div className="flex gap-1.5 rounded-xl bg-space-900/90 p-1 ring-1 ring-slate-800">
              {(
                [
                  ['mine', `My ${theme.terminology.missions} (${myMissions.length})`],
                  ['family', `${theme.terminology.familyMission} (${familyMissions.length})`],
                  ['all', `All (${chores.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`min-h-[44px] rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                    filter === key
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="hud-card p-8 text-center text-slate-400">
              Loading mission board...
            </div>
          ) : visibleChores.length === 0 ? (
            <div className="hud-card p-8 text-center text-slate-400">
              No missions in this view yet. Ask a Parent or Admin to assign some on the Command Bridge!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {visibleChores.map((chore) => {
                const turnUser =
                  chore.currentRotationUserId
                    ? userMap.get(chore.currentRotationUserId)
                    : null;

                return (
                  <div
                    key={chore.id}
                    className={`hud-card flex flex-col justify-between p-4 transition ${
                      chore.myStatus === 'approved'
                        ? 'border-emerald-500/30 opacity-75'
                        : chore.myStatus === 'rejected'
                        ? 'border-rose-500/50'
                        : 'hover:border-sky-400/45'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-white">{chore.title}</h3>
                          {chore.subtitle && (
                            <div className="text-xs font-medium text-sky-300">
                              {chore.subtitle}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="rounded-lg bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-300">
                            +{chore.xpReward} XP
                          </span>
                          <span className="rounded-lg bg-amber-400/15 px-2 py-0.5 text-xs font-bold text-amber-300">
                            +{chore.creditReward} {theme.terminology.currencyShort}
                          </span>
                          {chore.allowanceCents > 0 && (
                            <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300">
                              {money(chore.allowanceCents)}
                            </span>
                          )}
                        </div>
                      </div>

                      {chore.description && (
                        <p className="mt-2 text-xs text-slate-400">{chore.description}</p>
                      )}

                      {/* Badges */}
                      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-bold uppercase tracking-wide">
                        <span className="rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">
                          {chore.recurrence === 'one_time' ? '1-Time' : chore.recurrence}
                        </span>
                        {chore.assignmentType === 'rotating' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-0.5 text-indigo-300">
                            <RefreshCw className="h-3 w-3" />
                            Rotating
                          </span>
                        )}
                        {chore.assignmentType === 'family' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/20 px-2 py-0.5 text-purple-200">
                            <Users className="h-3 w-3" />
                            Squad Chore
                          </span>
                        )}
                        {chore.approvalMode === 'photo' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-cyan-500/20 px-2 py-0.5 text-cyan-200">
                            <Camera className="h-3 w-3" />
                            Photo Proof
                          </span>
                        )}
                        {chore.approvalMode === 'approval' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-amber-200">
                            <Clock className="h-3 w-3" />
                            Approval
                          </span>
                        )}
                      </div>

                      {/* Rotating turn indicator */}
                      {chore.assignmentType === 'rotating' && turnUser && (
                        <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-space-950/70 px-2.5 py-1.5 text-xs">
                          <AvatarSvg avatar={turnUser.avatar} size={24} />
                          <span className="text-slate-300">
                            On Duty:{' '}
                            <strong className="text-white">{turnUser.displayName}</strong>
                          </span>
                        </div>
                      )}

                      {/* Family Squad progress */}
                      {chore.assignmentType === 'family' && chore.familyProgress && (
                        <div className="mt-3 rounded-xl border border-purple-400/25 bg-purple-950/25 p-2.5">
                          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-purple-200">
                            <span>
                              Squad Progress: {chore.familyProgress.completedUserIds.length}/
                              {chore.familyProgress.requiredUserIds.length}
                            </span>
                            {chore.familyProgress.rewarded ? (
                              <span className="text-emerald-300">Reward Paid!</span>
                            ) : (
                              <span className="text-purple-300">All must finish!</span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {chore.familyProgress.requiredUserIds.map((uid) => {
                              const m = userMap.get(uid);
                              const done = chore.familyProgress!.completedUserIds.includes(uid);
                              const pend = chore.familyProgress!.pendingUserIds.includes(uid);
                              return (
                                <span
                                  key={uid}
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                                    done
                                      ? 'bg-emerald-500/25 text-emerald-200'
                                      : pend
                                      ? 'bg-amber-500/25 text-amber-200'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {done ? '✓' : pend ? '⏳' : '○'}{' '}
                                  {m?.displayName || `Crew #${uid}`}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {chore.myStatus === 'rejected' && (
                        <div className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-rose-500/15 px-2.5 py-2 text-xs text-rose-200">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>
                            Redo requested
                            {chore.myRejectionNote ? `: "${chore.myRejectionNote}"` : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Button */}
                    <div className="mt-4">
                      {chore.myStatus === 'approved' ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-2.5 text-sm font-bold text-emerald-300">
                          <CheckCircle2 className="h-4 w-4" />
                          Mission Complete!
                        </div>
                      ) : chore.myStatus === 'pending' ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/15 py-2.5 text-sm font-semibold text-amber-200">
                          <Clock className="h-4 w-4" />
                          Awaiting Approval
                        </div>
                      ) : chore.myStatus === 'not_my_turn' ? (
                        <div className="rounded-xl bg-slate-800/70 py-2.5 text-center text-xs font-semibold text-slate-400">
                          Waiting for your turn in rotation
                        </div>
                      ) : chore.myStatus === 'not_assigned' ? (
                        <div className="rounded-xl bg-slate-800/50 py-2.5 text-center text-xs text-slate-500">
                          Assigned to other crew
                        </div>
                      ) : (
                        <button
                          disabled={busyChoreId === chore.id}
                          onClick={() => handleActionClick(chore)}
                          className="hud-btn-primary w-full py-2.5 text-sm"
                        >
                          {chore.approvalMode === 'photo' ? (
                            <>
                              <Camera className="h-4 w-4" />
                              {chore.myStatus === 'rejected'
                                ? 'Retake Photo & Resubmit'
                                : 'Snap Photo to Complete'}
                            </>
                          ) : chore.approvalMode === 'approval' ? (
                            <>
                              <Sparkles className="h-4 w-4" />
                              {chore.myStatus === 'rejected'
                                ? 'Resubmit for Approval'
                                : 'Submit for Approval'}
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-4 w-4" />
                              Complete Mission
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Sidebar: Leaderboard + Galactic Feed */}
        <div className="space-y-6">
          <div className="hud-card p-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Trophy className="h-4 w-4 text-amber-400" />
              {theme.terminology.crewLabel} Leaderboard
            </h3>
            <div className="mt-3 space-y-2.5">
              {leaderboard.map((member, idx) => (
                <div
                  key={member.id}
                  className={`flex items-center gap-3 rounded-xl p-2 ${
                    member.id === user.id
                      ? 'bg-sky-500/15 ring-1 ring-sky-400/40'
                      : 'bg-space-950/50'
                  }`}
                >
                  <span className="w-5 text-center text-xs font-extrabold text-amber-300">
                    #{idx + 1}
                  </span>
                  <AvatarSvg avatar={member.avatar} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white">
                      {member.displayName}
                    </div>
                    <div className="text-xs text-slate-400">
                      Lvl {member.level} · {member.xp} XP
                    </div>
                  </div>
                  <div className="text-right text-xs font-bold text-amber-300">
                    {member.credits} {theme.terminology.currencyShort}
                    {member.streak.current > 1 && (
                      <div className="flex items-center justify-end gap-0.5 text-orange-300">
                        <Flame className="h-3 w-3" aria-hidden /> {member.streak.current} days
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="hud-card p-5">
            <h3 className="flex items-center gap-2 text-base font-bold text-white">
              <Sparkles className="h-4 w-4 text-sky-400" />
              Galactic Log
            </h3>
            <div className="mt-3 max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {activity.length === 0 ? (
                <p className="text-xs text-slate-500">No transmissions yet.</p>
              ) : (
                activity.slice(0, 15).map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-800/90 bg-space-950/60 p-2.5 text-xs text-slate-300"
                  >
                    <div>{ev.message}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {modalChore && (
        <PhotoUploadModal
          chore={modalChore}
          submitting={busyChoreId === modalChore.id}
          onClose={() => setModalChore(null)}
          onSubmit={(file, note) => submitChore(modalChore, file, note)}
        />
      )}

      {levelUp && (
        <LevelUpModal
          newLevel={levelUp.level}
          newRankTitle={levelUp.rank}
          onClose={() => setLevelUp(null)}
          onGoToForge={() => {
            setLevelUp(null);
            onNavigate('forge');
          }}
        />
      )}
    </div>
  );
}
