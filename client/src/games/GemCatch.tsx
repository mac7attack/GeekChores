import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';

const W = 360;
const H = 440;
const SECONDS = 45;
const CATCHER = 76;

interface Item {
  x: number;
  y: number;
  speed: number;
  kind: 'gem' | 'gold' | 'rock';
}

export function GemCatch({ onEnd }: { onEnd: (score: number) => void }) {
  const { theme } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ score: 0, lives: 3, left: SECONDS });
  const end = useRef(onEnd);
  end.current = onEnd;
  const palette = useRef(theme.palette);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const { accentPrimary, accentSecondary, accentGold } = palette.current;
    const held = new Set<string>();
    let items: Item[] = [];
    let x = W / 2;
    let score = 0;
    let lives = 3;
    let clock = 0;
    let nextDrop = 0.4;
    let last = performance.now();
    let frame = 0;

    const polygon = (cx: number, cy: number, r: number, sides: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.fill();
    };

    const tick = (now: number) => {
      // A hidden tab stops the frames, so a long gap must not skip the game ahead.
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      clock += dt;
      if (held.has('ArrowLeft') || held.has('a')) x -= 380 * dt;
      if (held.has('ArrowRight') || held.has('d')) x += 380 * dt;
      x = Math.max(CATCHER / 2, Math.min(W - CATCHER / 2, x));

      nextDrop -= dt;
      if (nextDrop <= 0) {
        const roll = Math.random();
        items.push({
          x: 20 + Math.random() * (W - 40),
          y: -16,
          speed: 130 + clock * 4 + Math.random() * 60,
          kind: roll < 0.1 ? 'gold' : roll < 0.36 ? 'rock' : 'gem',
        });
        nextDrop = Math.max(0.28, 0.75 - clock * 0.01);
      }
      items = items.filter((item) => {
        item.y += item.speed * dt;
        if (item.y > H - 46 && item.y < H - 14 && Math.abs(item.x - x) < CATCHER / 2 + 8) {
          if (item.kind === 'rock') lives--;
          else score += item.kind === 'gold' ? 30 : 10;
          return false;
        }
        return item.y < H + 20;
      });

      ctx.fillStyle = '#050816';
      ctx.fillRect(0, 0, W, H);
      for (const item of items) {
        if (item.kind === 'rock') {
          polygon(item.x, item.y, 15, 7, '#94a3b8');
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(item.x - 5, item.y - 5);
          ctx.lineTo(item.x + 5, item.y + 5);
          ctx.moveTo(item.x + 5, item.y - 5);
          ctx.lineTo(item.x - 5, item.y + 5);
          ctx.stroke();
        } else if (item.kind === 'gold') {
          polygon(item.x, item.y, 15, 5, accentGold);
        } else {
          polygon(item.x, item.y, 13, 4, accentPrimary);
        }
      }
      ctx.fillStyle = accentSecondary;
      ctx.beginPath();
      ctx.roundRect(x - CATCHER / 2, H - 30, CATCHER, 16, 8);
      ctx.fill();

      const left = Math.max(0, Math.ceil(SECONDS - clock));
      setHud((h) => (h.score === score && h.lives === lives && h.left === left ? h : { score, lives, left }));
      if (lives <= 0 || clock >= SECONDS) {
        end.current(score);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    const down = (e: KeyboardEvent) => {
      if (e.key.startsWith('Arrow')) e.preventDefault();
      held.add(e.key);
    };
    const up = (e: KeyboardEvent) => held.delete(e.key);
    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      x = ((e.clientX - box.left) / box.width) * W;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerdown', move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', move);
    };
  }, []);

  return (
    <div className="mx-auto max-w-[360px]">
      <div className="mb-2 flex justify-between text-sm font-bold text-white">
        <span>Score {hud.score}</span>
        <span>{hud.lives} {hud.lives === 1 ? 'life' : 'lives'}</span>
        <span>{hud.left}s</span>
      </div>
      <canvas ref={canvasRef} width={W} height={H} className="block w-full touch-none rounded-xl border-2 border-sky-400/40" />
      <p className="mt-2 text-center text-xs text-slate-400">Slide a finger, move the mouse, or use the left and right arrow keys.</p>
    </div>
  );
}
