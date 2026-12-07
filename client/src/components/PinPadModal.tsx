import { useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import type { AvatarConfig, UserRole } from '../../../shared/types';
import { AvatarSvg } from './AvatarSvg';

export interface RosterEntry {
  id: number;
  username: string;
  displayName: string;
  role: UserRole;
  hasPin: boolean;
  requiresPassword: boolean;
  level: number;
  rankTitle: string;
  credits: number;
  avatar: AvatarConfig;
}

interface PinPadModalProps {
  member: RosterEntry;
  error: string | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: { pin?: string; password?: string }) => void;
}

export function PinPadModal({
  member,
  error,
  submitting,
  onClose,
  onSubmit,
}: PinPadModalProps) {
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');

  const handleDigit = (digit: string) => {
    if (pin.length >= 4 || submitting) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      onSubmit({ pin: next });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="hud-card relative w-full max-w-sm p-6">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <AvatarSvg avatar={member.avatar} size={96} className="ring-2 ring-sky-400/50" />
          <h3 className="mt-3 text-xl font-bold text-white">{member.displayName}</h3>
          <p className="text-xs text-sky-300">
            Level {member.level} · {member.rankTitle}
          </p>
        </div>

        {member.requiresPassword ? (
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit({ password });
            }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Command Password
              </label>
              <input
                type="password"
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="hud-input"
              />
            </div>
            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
                {error}
              </div>
            )}
            <button type="submit" disabled={submitting || !password} className="hud-btn-primary w-full">
              <Lock className="h-4 w-4" />
              {submitting ? 'Verifying...' : 'Sign In'}
            </button>
          </form>
        ) : (
          <div className="mt-5">
            <div className="mb-2 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
              Enter 4-Digit Explorer PIN
            </div>
            <div className="mb-4 flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-bold ${
                    pin.length > i
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-slate-700 bg-space-950 text-slate-600'
                  }`}
                >
                  {pin.length > i ? '●' : ''}
                </div>
              ))}
            </div>

            {error && (
              <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-center text-sm text-rose-200">
                {error}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="h-14 rounded-xl border border-slate-700 bg-slate-800/80 text-xl font-bold text-white transition hover:border-sky-400 hover:bg-slate-700 active:scale-95"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin('')}
                className="h-14 rounded-xl border border-slate-700 bg-slate-900 text-xs font-semibold text-slate-400 hover:text-white"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-14 rounded-xl border border-slate-700 bg-slate-800/80 text-xl font-bold text-white transition hover:border-sky-400 hover:bg-slate-700 active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="flex h-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              >
                <Delete className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
