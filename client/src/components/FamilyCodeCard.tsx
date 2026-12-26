import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { apiFetch } from '../api';

export function FamilyCodeCard({ isSet, onChanged }: { isSet: boolean; onChanged: (message: string) => Promise<void> }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (next: string | null) => {
    const question = next === null
      ? 'Turn off the family code? Anyone who finds this site will see your names.'
      : 'Save this code? Every other device is signed out and must enter it once.';
    if (!window.confirm(question)) return;
    setError(null);
    setBusy(true);
    try {
      await apiFetch('/api/admin/family-code', { method: 'PUT', body: JSON.stringify({ code: next }) });
      setCode('');
      await onChanged(next === null ? 'The family code is off.' : 'Family code saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The code could not be saved.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(code); }} className="hud-card space-y-4 p-5">
      <div>
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <KeyRound className="h-5 w-5 text-emerald-400" /> Family code
        </h2>
        <p className="mt-1 text-sm text-slate-300">
          {isSet
            ? 'On. A new tablet or browser must enter the code once before it shows any names.'
            : 'Off. Anyone who finds this site can see your names and open a kid who has no PIN.'}
        </p>
      </div>
      <div>
        <label htmlFor="new-family-code" className="mb-1 block text-xs font-semibold uppercase text-slate-400">
          {isSet ? 'New code' : 'Choose a code'}
        </label>
        <input id="new-family-code" value={code} onChange={(e) => setCode(e.target.value)} className="hud-input" minLength={6} maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false} required />
        <p className="mt-1 text-xs text-slate-400">
          At least 6 letters or numbers. Two or three unrelated words are hard to guess. Capitals and spaces don't matter.
        </p>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="hud-btn-primary">{isSet ? 'Change code' : 'Turn on'}</button>
        {isSet && <button type="button" disabled={busy} onClick={() => void save(null)} className="hud-btn-ghost">Turn off</button>}
      </div>
    </form>
  );
}
