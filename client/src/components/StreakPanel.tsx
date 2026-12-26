import { Flame } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { StreakDTO } from '../../../shared/types';

export function StreakPanel({ streak }: { streak: StreakDTO }) {
  const { theme } = useAuth();
  const { current, best, doneToday, restDayLeft, next } = streak;
  const mission = theme.terminology.missionSingular.toLowerCase();

  const status = doneToday
    ? 'Today counts!'
    : current === 0
    ? `Finish a ${mission} to start a streak.`
    : restDayLeft
    ? `Finish a ${mission} today to add a day. You have a rest day left this week.`
    : `Finish a ${mission} today to keep it going.`;

  return (
    <div className="mt-4 flex max-w-xl items-center gap-3 rounded-xl border border-orange-400/30 bg-orange-500/10 px-3.5 py-2.5 text-left">
      <Flame className={`h-7 w-7 shrink-0 ${doneToday ? 'text-orange-400' : 'text-slate-500'}`} aria-hidden />
      <div className="min-w-0 text-xs text-slate-300">
        <div className="text-sm font-bold text-white">
          {current > 0 ? `${current}-day streak` : 'No streak yet'}
          {best > current && <span className="ml-2 text-xs font-medium text-slate-400">Best: {best}</span>}
        </div>
        <div>{status}</div>
        {next && current > 0 && (
          <div className="text-orange-200">
            +{next.credits} {theme.terminology.currency} at {next.days} days
          </div>
        )}
      </div>
    </div>
  );
}
