import { Sparkles, Swords, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface LevelUpModalProps {
  newLevel: number;
  newRankTitle: string;
  onClose: () => void;
  onGoToForge?: () => void;
}

export function LevelUpModal({
  newLevel,
  newRankTitle,
  onClose,
  onGoToForge,
}: LevelUpModalProps) {
  const { theme } = useAuth();
  const unlockedForge = newLevel >= 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="hud-card max-w-md border-amber-400/50 p-7 text-center shadow-gold">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 shadow-gold">
          <Trophy className="h-9 w-9" />
        </div>
        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          Rank Promotion
        </div>
        <h2 className="mt-3 text-3xl font-extrabold text-white">Level {newLevel}!</h2>
        <p className="mt-1 text-lg font-semibold text-sky-300">{newRankTitle}</p>

        {unlockedForge && (
          <div className="mt-4 rounded-xl border border-purple-400/40 bg-purple-500/15 p-3.5 text-sm text-purple-100">
            <div className="flex items-center justify-center gap-2 font-bold text-purple-200">
              <Swords className="h-4 w-4" />
              {theme.terminology.forgeName} Unlocked!
            </div>
            <p className="mt-1 text-xs text-purple-200/90">
              Collect all 5 {theme.terminology.forgePartLabel} from {theme.terminology.shopName} and conquer the Snake mini-game to craft your {theme.terminology.signatureWeapon}!
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {unlockedForge && onGoToForge && (
            <button onClick={onGoToForge} className="hud-btn-gold">
              <Swords className="h-4 w-4" />
              Visit {theme.terminology.forgeName}
            </button>
          )}
          <button onClick={onClose} className="hud-btn-primary">
            Continue Mission
          </button>
        </div>
      </div>
    </div>
  );
}
