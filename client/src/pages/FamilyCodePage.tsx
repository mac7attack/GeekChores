import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';

/** Shown on a tablet or browser that hasn't had the family code yet. It must not reveal any names. */
export function FamilyCodePage() {
  const { theme, refreshStatus } = useAuth();
  const [asParent, setAsParent] = useState(false);
  const [code, setCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch(asParent ? '/api/auth/login' : '/api/auth/family-code', {
        method: 'POST',
        body: JSON.stringify(asParent ? { username, password } : { code }),
      });
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4">
      <form onSubmit={(e) => void submit(e)} className="hud-card w-full max-w-sm space-y-4 p-6">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-neon">
            <KeyRound className="h-7 w-7 text-white" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold text-white">{theme.terminology.appTitle}</h1>
          <p className="mt-1 text-sm text-slate-300">
            {asParent
              ? 'Signing in also sets up this device for the family.'
              : 'Ask a parent to type the family code. This device only needs it once.'}
          </p>
        </div>

        {asParent ? (
          <>
            <div>
              <label htmlFor="parent-username" className="mb-1 block text-sm font-semibold text-slate-300">Username</label>
              <input id="parent-username" value={username} onChange={(e) => setUsername(e.target.value)} className="hud-input" autoComplete="username" autoCapitalize="none" autoCorrect="off" required />
            </div>
            <div>
              <label htmlFor="parent-password" className="mb-1 block text-sm font-semibold text-slate-300">Password</label>
              <input id="parent-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="hud-input" autoComplete="current-password" required />
            </div>
          </>
        ) : (
          <div>
            <label htmlFor="family-code" className="mb-1 block text-sm font-semibold text-slate-300">Family code</label>
            <input id="family-code" value={code} onChange={(e) => setCode(e.target.value)} className="hud-input text-lg" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={64} required />
          </div>
        )}

        {error && <p role="alert" className="text-sm font-semibold text-rose-300">{error}</p>}

        <button type="submit" disabled={busy} className="hud-btn-primary min-h-[44px] w-full">
          {busy ? 'Checking...' : asParent ? 'Sign in' : 'Unlock this device'}
        </button>
        <button
          type="button"
          onClick={() => { setAsParent(!asParent); setError(null); }}
          className="min-h-[44px] w-full text-sm font-semibold text-sky-300 hover:text-sky-200"
        >
          {asParent ? 'Use the family code' : 'Forgot the code? Sign in as a parent'}
        </button>
      </form>
    </div>
  );
}
