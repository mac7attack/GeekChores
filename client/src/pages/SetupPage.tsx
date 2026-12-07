import { useState } from 'react';
import { Rocket, Sparkles } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import { DEFAULT_AVATAR_CONFIG, type UserPublic } from '../../../shared/types';

export function SetupPage() {
  const { refreshStatus } = useAuth();
  const [householdName, setHouseholdName] = useState('Starfarer Base');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hairStyle, setHairStyle] = useState(DEFAULT_AVATAR_CONFIG.hairStyle);
  const [skinColor, setSkinColor] = useState(DEFAULT_AVATAR_CONFIG.skinColor);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError('Please enter an Admin display name.');
      return;
    }
    if (password.length < 4) {
      setError('Password must be at least 4 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
      await apiFetch<{ user: UserPublic }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify({
          householdName,
          displayName,
          password,
          timezone: tz,
          avatar: { hairStyle, skinColor },
        }),
      });
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="hud-card w-full max-w-2xl p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-neon">
            <Rocket className="h-7 w-7 text-white" />
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white">
            Welcome to GeekChores
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-slate-300">
            Launch your family&apos;s galactic chore RPG! Create the Admin Commander account below—20 starter missions and real-life rewards will be pre-loaded automatically.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 grid gap-6 md:grid-cols-5">
          {/* Live Avatar Preview */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-700/70 bg-space-950/60 p-4 md:col-span-2">
            <AvatarSvg
              avatar={{ ...DEFAULT_AVATAR_CONFIG, hairStyle, skinColor }}
              size={148}
              className="ring-2 ring-sky-400/40"
            />
            <div className="mt-4 w-full space-y-2.5">
              <div>
                <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">
                  Skin / Species Tone
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {['#f2c29b', '#e0a378', '#b8764c', '#7a4928', '#5eead4', '#86efac', '#93c5fd'].map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSkinColor(c)}
                        className={`h-6 w-6 rounded-full border-2 ${
                          skinColor === c ? 'border-white scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    )
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">
                  Hair Style
                </div>
                <div className="flex flex-wrap justify-center gap-1">
                  {(['spiky', 'short', 'long', 'bun', 'curly', 'bald'] as const).map((hs) => (
                    <button
                      key={hs}
                      type="button"
                      onClick={() => setHairStyle(hs)}
                      className={`rounded-lg px-2 py-1 text-xs capitalize ${
                        hairStyle === hs
                          ? 'bg-sky-500 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {hs}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Account Details */}
          <div className="space-y-4 md:col-span-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Household / Base Name
              </label>
              <input
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                placeholder="e.g., Starfarer Base"
                className="hud-input"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Admin Commander Name *
              </label>
              <input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g., Dad / Mom / Captain Alex"
                className="hud-input"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Admin Password *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="hud-input"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-400">
                Confirm Password *
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="hud-input"
                required
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="hud-btn-primary w-full py-3 text-base"
            >
              <Sparkles className="h-5 w-5" />
              {submitting ? 'Launching Starbase...' : 'Launch GeekChores'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
