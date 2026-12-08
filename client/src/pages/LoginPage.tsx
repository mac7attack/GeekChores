import { useEffect, useState } from 'react';
import { KeyRound, Lock, Shield, Sparkles } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import { PinPadModal, type RosterEntry } from '../components/PinPadModal';
import type { UserPublic } from '../../../shared/types';

export function LoginPage() {
  const { householdName, theme, refreshStatus } = useAuth();
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<RosterEntry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ roster: RosterEntry[] }>('/api/auth/roster')
      .then((res) => setRoster(res.roster))
      .finally(() => setLoading(false));
  }, []);

  const performLogin = async (
    member: RosterEntry,
    creds: { pin?: string; password?: string } = {}
  ) => {
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch<{ user: UserPublic }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ userId: member.id, ...creds }),
      });
      setSelected(null);
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCardClick = (member: RosterEntry) => {
    setError(null);
    if (!member.requiresPassword && !member.hasPin) {
      // Instant tap-to-sign-in for kids without a PIN!
      void performLogin(member);
    } else {
      setSelected(member);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-neon">
            <Sparkles className="h-7 w-7 text-white" />
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-white">
            {theme.terminology.appTitle}
          </h1>
          <p className="mt-1 text-base text-sky-300">
            {householdName} · Choose Your {theme.terminology.memberSingular}
          </p>
        </div>

        {loading ? (
          <div className="mt-12 text-center text-slate-400">Scanning crew manifest...</div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {roster.map((member) => (
              <button
                key={member.id}
                onClick={() => handleCardClick(member)}
                disabled={submitting}
                className="hud-card group flex flex-col items-center p-4 text-center transition hover:-translate-y-1 hover:border-sky-400/60 hover:shadow-neon active:scale-[0.98]"
              >
                <div className="relative">
                  <AvatarSvg
                    avatar={member.avatar}
                    size={120}
                    className="ring-2 ring-slate-700/80 transition group-hover:ring-sky-400"
                  />
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-space-950 px-2.5 py-0.5 text-[11px] font-bold text-sky-300 ring-1 ring-sky-400/40">
                    LVL {member.level}
                  </span>
                </div>

                <div className="mt-4 text-lg font-bold text-white">{member.displayName}</div>
                <div className="text-xs text-slate-400">{member.rankTitle}</div>

                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold">
                  {member.role === 'admin' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-amber-300">
                      <Shield className="h-3 w-3" /> Admin
                    </span>
                  )}
                  {member.role === 'adult' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-400/15 px-2 py-0.5 text-indigo-300">
                      <Lock className="h-3 w-3" /> Parent
                    </span>
                  )}
                  {member.role === 'kid' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-emerald-300">
                      {member.hasPin ? (
                        <>
                          <KeyRound className="h-3 w-3" /> PIN
                        </>
                      ) : (
                        'Tap to Go'
                      )}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <PinPadModal
          member={selected}
          error={error}
          submitting={submitting}
          onClose={() => {
            setSelected(null);
            setError(null);
          }}
          onSubmit={(creds) => void performLogin(selected, creds)}
        />
      )}
    </div>
  );
}
