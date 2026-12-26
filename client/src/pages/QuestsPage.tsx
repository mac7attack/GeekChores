import { useCallback, useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { QuestCard } from '../components/QuestCard';
import type { QuestDTO, UserPublic } from '../../../shared/types';

const BLANK = { title: '', description: '', target: 20, days: 7, xpReward: 50, creditReward: 40, prize: '' };
const label = 'mb-1 block text-xs font-semibold text-slate-300';

export function QuestsPage() {
  const { user, theme, setUser } = useAuth();
  const [quests, setQuests] = useState<QuestDTO[] | null>(null);
  const [crew, setCrew] = useState<UserPublic[]>([]);
  const [form, setForm] = useState(BLANK);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [q, u] = await Promise.all([
        apiFetch<{ quests: QuestDTO[] }>('/api/quests'),
        apiFetch<{ users: UserPublic[] }>('/api/users'),
      ]);
      setQuests(q.quests);
      setCrew(u.users);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not load quests.');
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (!user) return null;
  const isManager = user.role !== 'kid';
  const missions = theme.terminology.missions.toLowerCase();
  const active = quests?.filter((q) => q.status === 'active') ?? [];
  const past = quests?.filter((q) => q.status !== 'active') ?? [];
  const set = (patch: Partial<typeof BLANK>) => setForm((f) => ({ ...f, ...patch }));

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ quests: QuestDTO[]; bonuses: { message: string }[]; user: UserPublic }>('/api/quests', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setQuests(res.quests);
      setUser(res.user);
      setMessage(res.bonuses[0]?.message ?? `Quest "${form.title}" started.`);
      setForm(BLANK);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not start the quest.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (quest: QuestDTO) => {
    if (!window.confirm(`Delete the quest "${quest.title}"? Rewards already earned are kept.`)) return;
    try {
      setQuests((await apiFetch<{ quests: QuestDTO[] }>(`/api/quests/${quest.id}`, { method: 'DELETE' })).quests);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not delete the quest.');
    }
  };

  const number = (key: 'target' | 'days' | 'xpReward' | 'creditReward', text: string, min: number, max: number) => (
    <label>
      <span className={label}>{text}</span>
      <input type="number" required min={min} max={max} value={form[key]} onChange={(e) => set({ [key]: Number(e.target.value) })} className="hud-input" />
    </label>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
          <Flag className="h-6 w-6 text-emerald-400" aria-hidden /> Family quests
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Work together. Every {theme.terminology.missionSingular.toLowerCase()} anyone finishes counts toward the goal.
        </p>
      </div>

      <div role="status">
        {message && <p className="rounded-xl border border-sky-400/40 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">{message}</p>}
      </div>

      {quests && active.length === 0 && (
        <p className="hud-card p-6 text-center text-sm text-slate-300">
          {isManager ? 'No quest is running. Start one below.' : 'No quest is running. Ask a parent to start one!'}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {active.map((q) => (
          <QuestCard key={q.id} quest={q} crew={crew} onDelete={isManager ? () => void remove(q) : undefined} />
        ))}
      </div>

      {isManager && (
        <form onSubmit={(e) => void create(e)} className="hud-card space-y-4 p-5">
          <h2 className="text-lg font-bold text-white">Start a quest</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className={label}>Name</span>
              <input required minLength={2} maxLength={80} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Weekend clean-up" className="hud-input" />
            </label>
            <label>
              <span className={label}>Real-life prize (optional)</span>
              <input maxLength={100} value={form.prize} onChange={(e) => set({ prize: e.target.value })} placeholder="Pizza and a movie" className="hud-input" />
            </label>
          </div>
          <label className="block">
            <span className={label}>Details (optional)</span>
            <input maxLength={300} value={form.description} onChange={(e) => set({ description: e.target.value })} className="hud-input" />
          </label>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {number('target', `Goal, in ${missions}`, 1, 1000)}
            {number('days', 'Days, with today', 1, 60)}
            {number('xpReward', 'XP for everyone', 0, 2000)}
            {number('creditReward', `${theme.terminology.currency} for everyone`, 0, 2000)}
          </div>
          <button type="submit" disabled={saving} className="hud-btn-primary">
            {saving ? 'Starting...' : 'Start quest'}
          </button>
        </form>
      )}

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">Past quests</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {past.map((q) => (
              <div key={q.id}>
                <QuestCard quest={q} crew={crew} onDelete={isManager ? () => void remove(q) : undefined} />
                {isManager && (
                  <button
                    onClick={() => {
                      const days = Math.round((Date.parse(q.endsOn) - Date.parse(q.startsOn)) / 86400000) + 1;
                      setForm({ title: q.title, description: q.description, target: q.target, days, xpReward: q.xpReward, creditReward: q.creditReward, prize: q.prize });
                      setMessage(`"${q.title}" is copied into the form. Choose Start quest to run it again.`);
                      window.scrollTo({ top: 0 });
                    }}
                    className="hud-btn-ghost mt-2 text-xs"
                  >
                    Use again
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
