import { Flag, Gift, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { shortDay } from '../format';
import type { QuestDTO, UserPublic } from '../../../shared/types';

interface QuestCardProps {
  quest: QuestDTO;
  crew: UserPublic[];
  onDelete?: () => void;
}

export function QuestCard({ quest, crew, onDelete }: QuestCardProps) {
  const { theme } = useAuth();
  const names = new Map(crew.map((u) => [u.id, u.displayName]));
  const shown = Math.min(quest.progress, quest.target);
  const missions = theme.terminology.missions.toLowerCase();

  return (
    <article className={`hud-card p-4 ${quest.status === 'ended' ? 'opacity-70' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-white">
            <Flag className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
            {quest.title}
          </h3>
          {quest.description && <p className="mt-1 text-sm text-slate-300">{quest.description}</p>}
        </div>
        {onDelete && (
          <button
            onClick={onDelete}
            aria-label={`Delete quest ${quest.title}`}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap justify-between gap-x-4 text-xs font-semibold">
        <span className="text-emerald-200">
          {shown} of {quest.target} {missions}
        </span>
        <span className="text-slate-400">
          {quest.status === 'complete'
            ? 'Complete!'
            : quest.status === 'ended'
            ? `Ended ${shortDay(quest.endsOn)}`
            : `Ends ${shortDay(quest.endsOn)}`}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={quest.title}
        aria-valuenow={shown}
        aria-valuemin={0}
        aria-valuemax={quest.target}
        className="mt-1.5 h-3 overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-700"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-500"
          style={{ width: `${(shown / quest.target) * 100}%` }}
        />
      </div>

      {quest.contributions.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {quest.contributions.map((c) => (
            <li key={c.userId} className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-slate-200">
              {names.get(c.userId) ?? 'Former member'} {c.count}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-xs text-amber-200">
        Everyone earns +{quest.xpReward} XP and +{quest.creditReward} {theme.terminology.currency}
      </p>
      {quest.prize && (
        <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-amber-200">
          <Gift className="h-3.5 w-3.5" aria-hidden /> Prize: {quest.prize}
        </p>
      )}
    </article>
  );
}
