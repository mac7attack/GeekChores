import { useCallback, useEffect, useState } from 'react';
import { Gamepad2, Trophy } from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { CodeBreaker } from '../games/CodeBreaker';
import { GemCatch } from '../games/GemCatch';
import { MemoryMatch } from '../games/MemoryMatch';
import type { NavTab } from '../components/Navbar';
import { ARCADE_GAMES, type ArcadeGameId, type ArcadeStatusDTO } from '../../../shared/types';

const HOW_TO: Record<ArcadeGameId, string> = {
  memory: 'Find all 8 pairs in as few turns as you can.',
  catch: 'Catch gems and gold for 45 seconds. Dodge the gray rocks marked with an X.',
  code: 'Work out the secret symbols from the clues. You get 8 tries.',
};
const GAMES = { memory: MemoryMatch, catch: GemCatch, code: CodeBreaker };

export function ArcadePage({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const { user, theme } = useAuth();
  const [status, setStatus] = useState<ArcadeStatusDTO | null>(null);
  const [playing, setPlaying] = useState<{ game: ArcadeGameId; playId: number } | null>(null);
  const [result, setResult] = useState<{ game: ArcadeGameId; score: number; personalBest: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await apiFetch<ArcadeStatusDTO>('/api/arcade'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the arcade.');
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (!user || !status) return <p className="px-4 py-12 text-center text-slate-400">{error ?? 'Loading the arcade...'}</p>;
  const mission = theme.terminology.missionSingular.toLowerCase();

  const start = async (game: ArcadeGameId) => {
    setError(null);
    setResult(null);
    try {
      const res = await apiFetch<ArcadeStatusDTO & { playId: number }>('/api/arcade/start', { method: 'POST', body: JSON.stringify({ game }) });
      setStatus(res);
      setPlaying({ game, playId: res.playId });
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the game.');
      void load();
    }
  };

  const finish = async (score: number) => {
    if (!playing) return;
    const { game, playId } = playing;
    setPlaying(null);
    setResult({ game, score, personalBest: false });
    try {
      const res = await apiFetch<ArcadeStatusDTO & { score: number; personalBest: boolean }>('/api/arcade/finish', {
        method: 'POST',
        body: JSON.stringify({ playId, score }),
      });
      setStatus(res);
      setResult({ game, score: res.score, personalBest: res.personalBest });
    } catch (err) {
      setError(`Your score was not saved. ${err instanceof Error ? err.message : ''}`);
    }
  };

  if (playing) {
    const Game = GAMES[playing.game];
    return (
      <div className="mx-auto max-w-xl px-4 py-6">
        <div className="hud-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h1 className="text-xl font-extrabold text-white">{ARCADE_GAMES[playing.game].name}</h1>
            <button onClick={() => setPlaying(null)} className="hud-btn-ghost text-xs">
              Quit game
            </button>
          </div>
          <Game key={playing.playId} onEnd={(score) => void finish(score)} />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
            <Gamepad2 className="h-6 w-6 text-pink-400" aria-hidden /> Arcade
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Each {mission} you finish today earns {status.playsPerChore} plays. Unused plays end at midnight.
          </p>
        </div>
        <p className="rounded-xl border border-pink-400/40 bg-pink-500/10 px-4 py-2 text-sm font-bold text-pink-100">
          {status.playsLeft} {status.playsLeft === 1 ? 'play' : 'plays'} left
        </p>
      </div>

      <div role="status" className="space-y-3">
        {error && <p className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">{error}</p>}
        {result && (
          <div className="hud-card flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-lg font-bold text-white">
              {ARCADE_GAMES[result.game].name}: {result.score} points
              {result.personalBest && <span className="ml-2 text-amber-300">New personal best!</span>}
            </p>
            {status.playsLeft > 0 && (
              <button onClick={() => void start(result.game)} className="hud-btn-gold">
                Play again
              </button>
            )}
          </div>
        )}
      </div>

      {status.playsLeft === 0 && (
        <div className="hud-card flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-slate-200">Finish a {mission} to earn more plays.</p>
          <button onClick={() => onNavigate('missions')} className="hud-btn-primary">
            Go to {theme.terminology.missions}
          </button>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(ARCADE_GAMES) as ArcadeGameId[]).map((game) => (
          <article key={game} className="hud-card flex flex-col p-5">
            <h2 className="text-lg font-bold text-white">{ARCADE_GAMES[game].name}</h2>
            <p className="mt-1 text-sm text-slate-300">{HOW_TO[game]}</p>
            <h3 className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden /> Best scores
            </h3>
            {status.scores[game].length === 0 ? (
              <p className="mt-1 text-sm text-slate-400">No scores yet.</p>
            ) : (
              <ol className="mt-1 space-y-1 text-sm">
                {status.scores[game].slice(0, 5).map((s) => (
                  <li key={s.userId} className={`flex justify-between gap-3 ${s.userId === user.id ? 'font-bold text-white' : 'text-slate-300'}`}>
                    <span className="truncate">{s.displayName}</span>
                    <span>{s.score}</span>
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-auto pt-4">
              <button disabled={status.playsLeft === 0} onClick={() => void start(game)} className="hud-btn-primary w-full">
                Play
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
