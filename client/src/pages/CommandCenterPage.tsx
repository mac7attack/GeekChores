import { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Gift,
  Palette,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { money } from '../format';
import { AvatarSvg } from '../components/AvatarSvg';
import { ChoreFormModal, type ChoreFormPayload } from '../components/ChoreFormModal';
import type {
  ChoreDTO,
  HouseholdSettingsDTO,
  RealRewardDTO,
  UserPublic,
  UserRole,
} from '../../../shared/types';

import { FamilyCodeCard } from '../components/FamilyCodeCard';

export function CommandCenterPage() {
  const { user, theme, refreshStatus } = useAuth();
  const [subTab, setSubTab] = useState<'chores' | 'crew' | 'rewards' | 'settings'>('chores');
  const [chores, setChores] = useState<ChoreDTO[]>([]);
  const [users, setUsers] = useState<UserPublic[]>([]);
  const [rewards, setRewards] = useState<RealRewardDTO[]>([]);
  const [settings, setSettings] = useState<HouseholdSettingsDTO | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Chore modal
  const [choreModalOpen, setChoreModalOpen] = useState(false);
  const [editingChore, setEditingChore] = useState<ChoreDTO | null>(null);
  const [savingChore, setSavingChore] = useState(false);

  // Add User form
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('kid');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPin, setNewUserPin] = useState('');

  // Bonus XP/Credits modal state
  const [bonusUser, setBonusUser] = useState<UserPublic | null>(null);
  const [bonusXp, setBonusXp] = useState(50);
  const [bonusCredits, setBonusCredits] = useState(30);
  const [bonusReason, setBonusReason] = useState('Great teamwork!');

  // Add Reward form
  const [newRewardName, setNewRewardName] = useState('');
  const [newRewardDesc, setNewRewardDesc] = useState('');
  const [newRewardPrice, setNewRewardPrice] = useState(120);

  // Settings form
  const [householdName, setHouseholdName] = useState('');
  const [timezone, setTimezone] = useState('');
  const [updateStandardChores, setUpdateStandardChores] = useState(true);
  const [switchingThemeId, setSwitchingThemeId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  };

  const loadAll = useCallback(async () => {
    const [choresRes, usersRes, shopRes, setRes] = await Promise.all([
      apiFetch<{ chores: ChoreDTO[] }>('/api/chores?includeAll=1'),
      apiFetch<{ users: UserPublic[] }>('/api/users?includeInactive=1'),
      apiFetch<{ realRewards: RealRewardDTO[] }>('/api/shop'),
      apiFetch<HouseholdSettingsDTO>('/api/admin/settings'),
    ]);
    setChores(choresRes.chores);
    setUsers(usersRes.users);
    setRewards(shopRes.realRewards);
    setSettings(setRes);
    setHouseholdName(setRes.householdName);
    setTimezone(setRes.timezone);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!user) return null;
  const isAdmin = user.role === 'admin';
  const activeUsers = users.filter((u) => u.active);

  const handleSaveChore = async (payload: ChoreFormPayload) => {
    setSavingChore(true);
    try {
      if (editingChore) {
        await apiFetch(`/api/chores/${editingChore.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast(`Updated "${payload.title}"!`);
      } else {
        await apiFetch('/api/chores', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast(`Created mission "${payload.title}"!`);
      }
      setChoreModalOpen(false);
      setEditingChore(null);
      await loadAll();
    } finally {
      setSavingChore(false);
    }
  };

  const handleToggleChore = async (chore: ChoreDTO) => {
    await apiFetch(`/api/chores/${chore.id}`, {
      method: 'PUT',
      body: JSON.stringify({ active: !chore.active, archived: false }),
    });
    await loadAll();
  };

  const handleAdvanceRotation = async (chore: ChoreDTO) => {
    await apiFetch(`/api/chores/${chore.id}`, {
      method: 'PUT',
      body: JSON.stringify({ advanceRotation: true }),
    });
    showToast(`Rotated "${chore.title}" to next explorer.`);
    await loadAll();
  };

  const handleDeleteChore = async (chore: ChoreDTO) => {
    if (!window.confirm(`Delete mission "${chore.title}"?`)) return;
    await apiFetch(`/api/chores/${chore.id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          displayName: newUserName,
          role: newUserRole,
          password: newUserRole === 'kid' ? undefined : newUserPassword,
          pin: newUserPin.trim() || undefined,
        }),
      });
      setNewUserName('');
      setNewUserPassword('');
      setNewUserPin('');
      showToast('New crew member added!');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create user.');
    }
  };

  const handleDeleteUser = async (target: UserPublic) => {
    if (!window.confirm(`Remove ${target.displayName} from the household?`)) return;
    try {
      await apiFetch(`/api/users/${target.id}`, { method: 'DELETE' });
      showToast(`Removed ${target.displayName}.`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete user.');
    }
  };

  const handleGrantBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusUser) return;
    try {
      await apiFetch(`/api/users/${bonusUser.id}/bonus`, {
        method: 'POST',
        body: JSON.stringify({
          xp: Number(bonusXp) || 0,
          credits: Number(bonusCredits) || 0,
          reason: bonusReason,
        }),
      });
      showToast(`Awarded bonus to ${bonusUser.displayName}!`);
      setBonusUser(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bonus failed.');
    }
  };

  const handleCreateReward = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/shop/rewards', {
        method: 'POST',
        body: JSON.stringify({
          name: newRewardName,
          description: newRewardDesc,
          price: Number(newRewardPrice) || 100,
        }),
      });
      setNewRewardName('');
      setNewRewardDesc('');
      setNewRewardPrice(120);
      showToast('Real-life reward created!');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create reward.');
    }
  };

  const handleDeleteReward = async (reward: RealRewardDTO) => {
    if (!window.confirm(`Delete reward "${reward.name}"?`)) return;
    await apiFetch(`/api/shop/rewards/${reward.id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ householdName, timezone }),
      });
      await Promise.all([loadAll(), refreshStatus()]);
      showToast('Household settings updated!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  };

  const handleActivateTheme = async (themeIdToActivate: string, themeName: string) => {
    setSwitchingThemeId(themeIdToActivate);
    try {
      const res = await apiFetch<{ updatedChoresCount?: number }>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          themeId: themeIdToActivate,
          updateStandardChores,
        }),
      });
      await Promise.all([loadAll(), refreshStatus()]);
      showToast(
        `Switched to "${themeName}"!${
          res.updatedChoresCount ? ` Updated ${res.updatedChoresCount} standard chore titles.` : ''
        }`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not switch theme.');
    } finally {
      setSwitchingThemeId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {toast && (
        <div className="fixed bottom-5 right-5 z-40 rounded-2xl border border-sky-400/50 bg-space-900/95 px-4 py-3 text-sm font-semibold text-sky-100 shadow-neon">
          {toast}
        </div>
      )}

      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
          <Wrench className="h-6 w-6 text-sky-400" />
          {theme.terminology.commandCenter}
        </h1>
        <p className="text-sm text-slate-400">
          Manage missions, crew roster, real-life rewards, and household theme configuration.
        </p>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSubTab('chores')}
          className={subTab === 'chores' ? 'hud-btn-primary text-sm' : 'hud-btn-ghost text-sm'}
        >
          <Sparkles className="h-4 w-4" /> Missions ({chores.length})
        </button>
        <button
          onClick={() => setSubTab('crew')}
          className={subTab === 'crew' ? 'hud-btn-primary text-sm' : 'hud-btn-ghost text-sm'}
        >
          <Users className="h-4 w-4" /> Crew Roster ({users.length})
        </button>
        <button
          onClick={() => setSubTab('rewards')}
          className={subTab === 'rewards' ? 'hud-btn-primary text-sm' : 'hud-btn-ghost text-sm'}
        >
          <Gift className="h-4 w-4" /> Real-Life Rewards ({rewards.length})
        </button>
        {isAdmin && (
          <button
            onClick={() => setSubTab('settings')}
            className={subTab === 'settings' ? 'hud-btn-primary text-sm' : 'hud-btn-ghost text-sm'}
          >
            <Settings className="h-4 w-4" /> Base &amp; Themes
          </button>
        )}
      </div>

      {/* === MISSIONS TAB === */}
      {subTab === 'chores' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">
              20 standard chores are pre-populated—edit, toggle, or create custom missions anytime.
            </p>
            <button
              onClick={() => {
                setEditingChore(null);
                setChoreModalOpen(true);
              }}
              className="hud-btn-primary text-sm"
            >
              <Plus className="h-4 w-4" /> New Mission
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {chores.map((chore) => (
              <div
                key={chore.id}
                className={`hud-card flex flex-col justify-between p-4 ${
                  !chore.active || chore.archived ? 'opacity-60' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-white">{chore.title}</h3>
                        {chore.isStandard && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                            Standard
                          </span>
                        )}
                        {chore.archived && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            Completed 1-Time
                          </span>
                        )}
                      </div>
                      {chore.subtitle && (
                        <div className="text-xs text-sky-300">{chore.subtitle}</div>
                      )}
                    </div>
                    <div className="text-right text-xs font-bold">
                      <span className="text-sky-300">+{chore.xpReward} XP</span>
                      <span className="mx-1 text-slate-600">·</span>
                      <span className="text-amber-300">+{chore.creditReward} Cr</span>
                      {chore.allowanceCents > 0 && <span className="text-emerald-300">{money(chore.allowanceCents)}</span>}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold uppercase text-slate-300">
                    <span className="rounded bg-slate-800 px-2 py-0.5">{chore.assignmentType}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5">{chore.recurrence}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5">
                      {chore.approvalMode === 'none'
                        ? 'Instant'
                        : chore.approvalMode === 'photo'
                        ? 'Photo + Approval'
                        : 'Approval'}
                    </span>
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 text-sky-300">
                      {chore.allHousehold
                        ? 'Entire Household'
                        : `${chore.assignedUserIds.length} Assigned`}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  {chore.assignmentType === 'rotating' && (
                    <button
                      onClick={() => void handleAdvanceRotation(chore)}
                      title="Advance to next person in rotation"
                      className="hud-btn-ghost px-2.5 py-1.5 text-xs"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Next Turn
                    </button>
                  )}
                  <button
                    onClick={() => void handleToggleChore(chore)}
                    className="hud-btn-ghost px-2.5 py-1.5 text-xs"
                  >
                    {chore.active && !chore.archived ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    onClick={() => {
                      setEditingChore(chore);
                      setChoreModalOpen(true);
                    }}
                    className="hud-btn-ghost px-2.5 py-1.5 text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => void handleDeleteChore(chore)}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === CREW ROSTER TAB === */}
      {subTab === 'crew' && isAdmin && settings && !settings.familyCodeSet && (
        <div className="hud-card flex flex-wrap items-center justify-between gap-3 border-amber-400/50 p-4 text-sm text-amber-100">
          <span>Anyone who finds this site can see these names. A family code hides them.</span>
          <button type="button" onClick={() => setSubTab('settings')} className="hud-btn-gold text-sm">
            Set a family code
          </button>
        </div>
      )}

      {subTab === 'crew' && (
        <div className="grid gap-6 lg:grid-cols-3">
          {isAdmin && (
            <form onSubmit={(e) => void handleCreateUser(e)} className="hud-card space-y-3.5 p-5">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <UserPlus className="h-5 w-5 text-sky-400" />
                Add Family Member
              </h2>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                  Name *
                </label>
                <input
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="e.g., Maya or Mom"
                  className="hud-input"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                  Role
                </label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                  className="hud-input"
                >
                  <option value="kid">Kid (Junior Explorer)</option>
                  <option value="adult">Adult / Parent (Can manage chores &amp; approve)</option>
                  <option value="admin">Admin Commander (Full access)</option>
                </select>
              </div>

              {newUserRole !== 'kid' ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                    Password *
                  </label>
                  <input
                    type="password"
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="hud-input"
                    required
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                    Optional 4-Digit PIN (Leave blank for 1-tap login)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={newUserPin}
                    onChange={(e) => setNewUserPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="e.g., 1234 or leave empty"
                    className="hud-input"
                  />
                </div>
              )}

              <button type="submit" className="hud-btn-primary w-full">
                <Plus className="h-4 w-4" /> Add to Crew
              </button>
            </form>
          )}

          <div className={`space-y-3 ${isAdmin ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
            {users.map((member) => (
              <div
                key={member.id}
                className="hud-card flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-3.5">
                  <AvatarSvg avatar={member.avatar} size={58} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{member.displayName}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                        {member.role}
                      </span>
                      {member.role === 'kid' && (
                        <span className="text-[11px] text-slate-400">
                          {member.hasPin ? '🔒 PIN enabled' : '👆 1-Tap Login'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      Level {member.level} ({member.rankTitle}) · {member.xp} XP ·{' '}
                      <span className="text-amber-300">{member.credits} Credits</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setBonusUser(member)}
                    className="hud-btn-gold px-3 py-1.5 text-xs"
                  >
                    + Bonus XP / Cr
                  </button>
                  {isAdmin && member.id !== user.id && (
                    <button
                      onClick={() => void handleDeleteUser(member)}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                      title="Delete user"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === REAL-LIFE REWARDS TAB === */}
      {subTab === 'rewards' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={(e) => void handleCreateReward(e)} className="hud-card space-y-3.5 p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Gift className="h-5 w-5 text-amber-400" />
              Add Real-Life Reward
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Reward Name *
              </label>
              <input
                value={newRewardName}
                onChange={(e) => setNewRewardName(e.target.value)}
                placeholder="e.g., Stay Up 30 Min Late"
                className="hud-input"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Description
              </label>
              <input
                value={newRewardDesc}
                onChange={(e) => setNewRewardDesc(e.target.value)}
                placeholder="Details or rules for this reward"
                className="hud-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Credit Cost
              </label>
              <input
                type="number"
                min={1}
                value={newRewardPrice}
                onChange={(e) => setNewRewardPrice(Number(e.target.value))}
                className="hud-input"
              />
            </div>
            <button type="submit" className="hud-btn-gold w-full">
              <Plus className="h-4 w-4" /> Add Reward
            </button>
          </form>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
            {rewards.map((rw) => (
              <div key={rw.id} className="hud-card flex items-start justify-between gap-3 p-4">
                <div>
                  <div className="font-bold text-white">{rw.name}</div>
                  <p className="mt-1 text-xs text-slate-400">{rw.description}</p>
                  <div className="mt-2 inline-block rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                    {rw.price} Credits
                  </div>
                </div>
                <button
                  onClick={() => void handleDeleteReward(rw)}
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* === SETTINGS & FUTURE THEMES TAB === */}
      {subTab === 'settings' && isAdmin && settings && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={(e) => void handleSaveSettings(e)} className="hud-card space-y-4 p-5">
            <h2 className="text-base font-bold text-white">Household Configuration</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Household / Base Name
              </label>
              <input
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                className="hud-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Reset Timezone (IANA, e.g. America/New_York)
              </label>
              <input
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="hud-input"
              />
            </div>
            <button type="submit" className="hud-btn-primary">
              Save Settings
            </button>
          </form>

          <FamilyCodeCard
            isSet={settings.familyCodeSet}
            onChanged={async (message) => {
              await loadAll();
              showToast(message);
            }}
          />

          <div className="hud-card space-y-4 p-5">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Palette className="h-5 w-5 text-purple-400" />
                Drop-In Theme Packs ({settings.availableThemes.length} Installed)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Switch themes anytime—everyone keeps their XP, levels, {theme.terminology.currency.toLowerCase()}, and unlocked gear! Drop any new standardized JSON file into <code className="text-sky-300">themes/</code> (or <code className="text-sky-300">/data/themes/</code>) to add more themes automatically.
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700/80 bg-space-950/60 px-3 py-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={updateStandardChores}
                onChange={(e) => setUpdateStandardChores(e.target.checked)}
                className="h-4 w-4 accent-sky-500"
              />
              Also update the 20 standard chore titles to match the selected theme
            </label>

            <div className="space-y-2.5">
              {settings.availableThemes.map((t) => {
                const isActive = t.id === settings.themeId;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition ${
                      isActive
                        ? 'border-sky-400/70 bg-sky-500/15'
                        : 'border-slate-700/80 bg-space-950/60 hover:border-slate-500'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-white/40"
                          style={{ backgroundColor: t.palette.accentPrimary }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full ring-1 ring-white/40"
                          style={{ backgroundColor: t.palette.accentSecondary }}
                        />
                        <span className="font-bold text-white">{t.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                          {t.source === 'custom' ? 'Custom Drop-In' : t.avatarStyle}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-400">{t.tagline}</div>
                    </div>

                    {isActive ? (
                      <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                        Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={switchingThemeId === t.id}
                        onClick={() => void handleActivateTheme(t.id, t.name)}
                        className="hud-btn-primary px-3.5 py-1.5 text-xs"
                      >
                        {switchingThemeId === t.id ? 'Activating...' : 'Activate'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Chore Create / Edit Modal */}
      {choreModalOpen && (
        <ChoreFormModal
          initialChore={editingChore}
          users={activeUsers}
          submitting={savingChore}
          onClose={() => {
            setChoreModalOpen(false);
            setEditingChore(null);
          }}
          onSave={handleSaveChore}
        />
      )}

      {/* Bonus XP / Credits Modal */}
      {bonusUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={(e) => void handleGrantBonus(e)}
            className="hud-card w-full max-w-sm space-y-4 p-6"
          >
            <h3 className="text-lg font-bold text-white">
              Award Bonus to {bonusUser.displayName}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                  Bonus XP
                </label>
                <input
                  type="number"
                  value={bonusXp}
                  onChange={(e) => setBonusXp(Number(e.target.value))}
                  className="hud-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                  Bonus Credits
                </label>
                <input
                  type="number"
                  value={bonusCredits}
                  onChange={(e) => setBonusCredits(Number(e.target.value))}
                  className="hud-input"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Reason
              </label>
              <input
                value={bonusReason}
                onChange={(e) => setBonusReason(e.target.value)}
                className="hud-input"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBonusUser(null)}
                className="hud-btn-ghost"
              >
                Cancel
              </button>
              <button type="submit" className="hud-btn-gold">
                Award Bonus
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
