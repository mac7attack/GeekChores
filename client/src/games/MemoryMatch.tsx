import { useEffect, useRef, useState } from 'react';
import { Bot, Crown, Gem, Heart, HelpCircle, Moon, Rocket, Star, Zap } from 'lucide-react';

const ICONS = [
  { Icon: Rocket, name: 'Rocket', color: 'text-sky-300' },
  { Icon: Star, name: 'Star', color: 'text-amber-300' },
  { Icon: Gem, name: 'Gem', color: 'text-cyan-300' },
  { Icon: Crown, name: 'Crown', color: 'text-yellow-400' },
  { Icon: Bot, name: 'Robot', color: 'text-emerald-300' },
  { Icon: Heart, name: 'Heart', color: 'text-rose-400' },
  { Icon: Moon, name: 'Moon', color: 'text-violet-300' },
  { Icon: Zap, name: 'Lightning', color: 'text-orange-300' },
];

export function shuffled<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function MemoryMatch({ onEnd }: { onEnd: (score: number) => void }) {
  const [cards] = useState(() => shuffled([...ICONS.keys(), ...ICONS.keys()]));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [turns, setTurns] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || found.includes(cards[i])) return;
    if (open.length === 0) {
      setOpen([i]);
      return;
    }
    const nextTurns = turns + 1;
    setTurns(nextTurns);
    if (cards[open[0]] === cards[i]) {
      const nextFound = [...found, cards[i]];
      setFound(nextFound);
      setOpen([]);
      if (nextFound.length === ICONS.length) {
        const score = Math.max(100, 1000 - 40 * (nextTurns - ICONS.length));
        timer.current = window.setTimeout(() => onEnd(score), 700);
      }
      return;
    }
    setOpen([open[0], i]);
    timer.current = window.setTimeout(() => setOpen([]), 900);
  };

  return (
    <div>
      <p className="mb-3 text-center text-sm text-slate-300">
        {found.length} of {ICONS.length} pairs in {turns} {turns === 1 ? 'turn' : 'turns'}
      </p>
      <div className="mx-auto grid max-w-sm grid-cols-4 gap-2.5">
        {cards.map((card, i) => {
          const { Icon, name, color } = ICONS[card];
          const matched = found.includes(card);
          const up = matched || open.includes(i);
          return (
            <button
              key={i}
              onClick={() => flip(i)}
              aria-label={up ? `Card ${i + 1}: ${name}${matched ? ', matched' : ''}` : `Card ${i + 1}, face down`}
              className={`flex aspect-square items-center justify-center rounded-xl border-2 transition ${
                matched
                  ? 'border-emerald-400/60 bg-emerald-500/15'
                  : up
                  ? 'border-sky-300 bg-space-800'
                  : 'border-slate-600 bg-slate-800 hover:border-sky-400/60'
              }`}
            >
              {up ? <Icon className={`h-8 w-8 ${color}`} /> : <HelpCircle className="h-6 w-6 text-slate-600" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
