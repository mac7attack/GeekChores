import { useCallback, useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import { ApiError, apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { money, shortDay } from '../format';
import type { AllowanceDTO } from '../../../shared/types';

export function AllowancePage() {
  const { user, theme } = useAuth();
  const [people, setPeople] = useState<AllowanceDTO[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPeople((await apiFetch<{ allowance: AllowanceDTO[] }>('/api/allowance')).allowance);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not load allowance.');
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (!user) return null;
  const isManager = user.role !== 'kid';
  const missions = theme.terminology.missions.toLowerCase();

  const change = async (url: string, options: RequestInit, done: string) => {
    setBusy(true);
    try {
      setPeople((await apiFetch<{ allowance: AllowanceDTO[] }>(url, options)).allowance);
      setMessage(done);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'That did not work.');
      if (err instanceof ApiError) await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
          <Wallet className="h-6 w-6 text-emerald-400" aria-hidden /> Allowance
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {isManager
            ? `This only keeps count. Pay your kids yourself, then mark it paid here. Set an amount when you edit any of the ${missions}.`
            : 'Money you have earned and not been paid yet.'}
        </p>
      </div>

      <div role="status">
        {message && <p className="rounded-xl border border-sky-400/40 bg-sky-500/10 px-4 py-3 text-sm text-sky-100">{message}</p>}
      </div>

      {people?.length === 0 && (
        <p className="hud-card p-6 text-center text-sm text-slate-300">Add a kid under {theme.terminology.commandCenter} to start tracking allowance.</p>
      )}

      {people?.map((p) => (
        <section key={p.userId} className="hud-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">{isManager ? p.displayName : 'To be paid'}</h2>
              <p className="text-3xl font-extrabold text-emerald-300">{money(p.owedCents)}</p>
            </div>
            {isManager && p.owedCents > 0 && (
              <button
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`Mark ${money(p.owedCents)} as paid to ${p.displayName}?`)) return;
                  void change(
                    `/api/allowance/${p.userId}/pay`,
                    { method: 'POST', body: JSON.stringify({ cents: p.owedCents }) },
                    `Marked ${money(p.owedCents)} as paid to ${p.displayName}.`
                  );
                }}
                className="hud-btn-primary"
              >
                Mark {money(p.owedCents)} paid
              </button>
            )}
          </div>

          {p.entries.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-800 text-sm">
              {p.entries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 py-2">
                  <span className="w-14 shrink-0 text-xs text-slate-400">{shortDay(e.day)}</span>
                  <span className="min-w-0 flex-1 text-slate-200">{e.choreTitle}</span>
                  <span className="font-bold text-white">{money(e.cents)}</span>
                  {isManager && (
                    <button
                      disabled={busy}
                      aria-label={`Remove ${money(e.cents)} for ${e.choreTitle}`}
                      onClick={() => {
                        if (!window.confirm(`Remove ${money(e.cents)} for "${e.choreTitle}"? This cannot be undone.`)) return;
                        void change(`/api/allowance/entries/${e.id}`, { method: 'DELETE' }, `Removed ${money(e.cents)}.`);
                      }}
                      className="min-h-[44px] rounded-lg px-3 py-1.5 text-sm text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-400">Nothing waiting to be paid.</p>
          )}

          {p.payouts.length > 0 && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-semibold text-slate-300">Payments</summary>
              <ul className="mt-2 space-y-1.5">
                {p.payouts.map((pay) => (
                  <li key={pay.id} className="flex flex-wrap items-center gap-3 text-slate-300">
                    <span className="font-bold text-white">{money(pay.cents)}</span>
                    <span>
                      {new Date(`${pay.paidAt.replace(' ', 'T')}Z`).toLocaleDateString('en-US', { dateStyle: 'medium' })}
                      {pay.paidBy ? `, marked by ${pay.paidBy}` : ''}
                    </span>
                    {isManager && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(`Undo this ${money(pay.cents)} payment? The amount will be owed again.`)) return;
                          void change(`/api/allowance/payouts/${pay.id}`, { method: 'DELETE' }, `${money(pay.cents)} is owed again.`);
                        }}
                        className="min-h-[44px] rounded-lg px-3 py-1 text-sm text-sky-300 hover:bg-slate-800"
                      >
                        Undo
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      ))}
    </div>
  );
}
