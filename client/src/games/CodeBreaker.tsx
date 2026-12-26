import { useState } from 'react';
import { Circle, Diamond, Heart, Hexagon, Square, Star, Triangle } from 'lucide-react';

// Each symbol has its own shape as well as its own color.
const SYMBOLS = [
  { Icon: Circle, name: 'Circle', color: 'text-sky-400' },
  { Icon: Square, name: 'Square', color: 'text-rose-400' },
  { Icon: Triangle, name: 'Triangle', color: 'text-emerald-400' },
  { Icon: Star, name: 'Star', color: 'text-amber-300' },
  { Icon: Hexagon, name: 'Hexagon', color: 'text-violet-400' },
  { Icon: Heart, name: 'Heart', color: 'text-pink-300' },
];
const LENGTH = 4;
const TRIES = 8;

function check(secret: number[], guess: number[]): { exact: number; near: number } {
  const exact = guess.filter((g, i) => g === secret[i]).length;
  const shared = SYMBOLS.reduce((n, _s, id) => n + Math.min(secret.filter((x) => x === id).length, guess.filter((x) => x === id).length), 0);
  return { exact, near: shared - exact };
}

function Row({ symbols }: { symbols: number[] }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: LENGTH }, (_, i) => {
        const s = SYMBOLS[symbols[i]];
        return (
          <span key={i} className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-600 bg-slate-800">
            {s ? <s.Icon className={`h-6 w-6 fill-current ${s.color}`} aria-label={s.name} /> : <Diamond className="h-3 w-3 text-slate-600" aria-label="Empty" />}
          </span>
        );
      })}
    </div>
  );
}

export function CodeBreaker({ onEnd }: { onEnd: (score: number) => void }) {
  const [secret] = useState(() => Array.from({ length: LENGTH }, () => Math.floor(Math.random() * SYMBOLS.length)));
  const [guesses, setGuesses] = useState<number[][]>([]);
  const [current, setCurrent] = useState<number[]>([]);
  const solved = guesses.length > 0 && check(secret, guesses[guesses.length - 1]).exact === LENGTH;
  const over = solved || guesses.length === TRIES;

  return (
    <div className="mx-auto max-w-sm">
      <p className="mb-3 text-center text-sm text-slate-300">
        Find the secret row of {LENGTH} symbols. Symbols can repeat.
      </p>
      <ol className="space-y-2" aria-live="polite">
        {guesses.map((g, i) => {
          const { exact, near } = check(secret, g);
          return (
            <li key={i} className="flex items-center gap-3">
              <Row symbols={g} />
              <span className="text-xs leading-tight text-slate-300">
                <strong className="text-emerald-300">{exact}</strong> in place
                <br />
                <strong className="text-amber-300">{near}</strong> wrong spot
              </span>
            </li>
          );
        })}
      </ol>

      {over ? (
        <div className="mt-4 text-center">
          <p className="mb-2 font-bold text-white">{solved ? 'Code cracked!' : 'Out of tries. The code was:'}</p>
          {!solved && (
            <div className="mb-3 flex justify-center">
              <Row symbols={secret} />
            </div>
          )}
          <button onClick={() => onEnd(solved ? 1000 - (guesses.length - 1) * 120 : 0)} className="hud-btn-primary">
            See score
          </button>
        </div>
      ) : (
        <div className="mt-4 border-t border-slate-700 pt-4">
          <div className="flex items-center gap-3">
            <Row symbols={current} />
            <span className="text-xs text-slate-400">
              Try {guesses.length + 1} of {TRIES}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-6 gap-1.5">
            {SYMBOLS.map((s, id) => (
              <button
                key={s.name}
                disabled={current.length === LENGTH}
                onClick={() => setCurrent([...current, id])}
                aria-label={`Add ${s.name.toLowerCase()}`}
                className="flex h-12 items-center justify-center rounded-lg border border-slate-600 bg-space-800 hover:border-sky-300 disabled:opacity-50"
              >
                <s.Icon className={`h-6 w-6 fill-current ${s.color}`} />
              </button>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button disabled={current.length === 0} onClick={() => setCurrent(current.slice(0, -1))} className="hud-btn-ghost flex-1">
              Undo
            </button>
            <button
              disabled={current.length < LENGTH}
              onClick={() => {
                setGuesses([...guesses, current]);
                setCurrent([]);
              }}
              className="hud-btn-primary flex-1"
            >
              Check
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
