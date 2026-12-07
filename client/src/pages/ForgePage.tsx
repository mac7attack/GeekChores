import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Lock,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { apiFetch } from '../api';
import { useAuth } from '../context/AuthContext';
import { AvatarSvg } from '../components/AvatarSvg';
import type { NavTab } from '../components/Navbar';
import {
  BLADE_COLORS,
  type BladeColorId,
  type ForgeStatusDTO,
  type UserPublic,
} from '../../../shared/types';

interface ForgePageProps {
  onNavigate: (tab: NavTab) => void;
}

type Point = { x: number; y: number };
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

const GRID_SIZE = 16;
const CANVAS_PX = 384;
const CELL = CANVAS_PX / GRID_SIZE;

function randomFood(snake: Point[]): Point {
  const occupied = new Set(snake.map((p) => `${p.x},${p.y}`));
  const free: Point[] = [];
  for (let x = 0; x < GRID_SIZE; x++) {
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  if (free.length === 0) return { x: 0, y: 0 };
  return free[Math.floor(Math.random() * free.length)];
}

export function ForgePage({ onNavigate }: ForgePageProps) {
  const { user, theme, setUser } = useAuth();
  const [status, setStatus] = useState<ForgeStatusDTO | null>(null);
  const [loading, setLoading] = useState(true);

  const [bladeColor, setBladeColor] = useState<BladeColorId>(
    user?.avatar.laserSwordColor || 'cobalt'
  );
  const [hiltStyle, setHiltStyle] = useState<'classic' | 'guardian' | 'sleek'>(
    user?.avatar.laserSwordHilt || 'classic'
  );
  const [speedMode, setSpeedMode] = useState<'cadet' | 'hyperdrive'>('cadet');

  // Snake game state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'won' | 'crashed'>('idle');
  const [score, setScore] = useState(0);
  const [forgeMessage, setForgeMessage] = useState<string | null>(null);

  const snakeRef = useRef<Point[]>([
    { x: 6, y: 8 },
    { x: 5, y: 8 },
    { x: 4, y: 8 },
  ]);
  const dirRef = useRef<Dir>('RIGHT');
  const nextDirRef = useRef<Dir>('RIGHT');
  const foodRef = useRef<Point>({ x: 11, y: 8 });
  const scoreRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const data = await apiFetch<ForgeStatusDTO>('/api/forge/status');
      setStatus(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const bladeTheme = theme.bladeColors?.[bladeColor] || BLADE_COLORS[bladeColor];

  const drawBoard = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Space forge grid backdrop
    ctx.fillStyle = '#050816';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, CANVAS_PX);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(CANVAS_PX, i * CELL);
      ctx.stroke();
    }

    // Plasma Crystal Food Node
    const food = foodRef.current;
    const fx = food.x * CELL + CELL / 2;
    const fy = food.y * CELL + CELL / 2;
    ctx.save();
    ctx.shadowColor = bladeTheme.glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = bladeTheme.glow;
    ctx.beginPath();
    ctx.moveTo(fx, fy - CELL * 0.38);
    ctx.lineTo(fx + CELL * 0.32, fy);
    ctx.lineTo(fx, fy + CELL * 0.38);
    ctx.lineTo(fx - CELL * 0.32, fy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = bladeTheme.core;
    ctx.beginPath();
    ctx.arc(fx, fy, CELL * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Plasma Conduit Snake
    const snake = snakeRef.current;
    snake.forEach((seg, idx) => {
      const sx = seg.x * CELL + 2;
      const sy = seg.y * CELL + 2;
      const sz = CELL - 4;
      ctx.save();
      ctx.shadowColor = bladeTheme.glow;
      ctx.shadowBlur = idx === 0 ? 14 : 6;
      ctx.fillStyle = idx === 0 ? bladeTheme.core : bladeTheme.glow;
      ctx.globalAlpha = idx === 0 ? 1 : Math.max(0.45, 1 - idx * 0.03);
      ctx.beginPath();
      ctx.roundRect(sx, sy, sz, sz, idx === 0 ? 7 : 5);
      ctx.fill();
      ctx.restore();
    });
  }, [bladeTheme]);

  useEffect(() => {
    drawBoard();
  }, [drawBoard, gameState]);

  const submitResult = useCallback(
    async (finalScore: number, won: boolean) => {
      try {
        const res = await apiFetch<{
          forged: boolean;
          firstForge: boolean;
          user: UserPublic;
          status: ForgeStatusDTO;
        }>('/api/forge/complete', {
          method: 'POST',
          body: JSON.stringify({
            score: finalScore,
            bladeColor,
            hiltStyle,
          }),
        });
        setUser(res.user);
        setStatus(res.status);
        if (won && res.firstForge) {
          setForgeMessage(
            `EPIC FORGE COMPLETE! Your ${bladeTheme.name} ${theme.terminology.signatureWeapon} is forged and equipped (+100 Bonus XP & +50 ${theme.terminology.currency})!`
          );
        } else if (won) {
          setForgeMessage(
            `${theme.terminology.signatureWeapon} recalibrated to ${bladeTheme.name}! Forge Score: ${finalScore}.`
          );
        }
      } catch (err) {
        setForgeMessage(err instanceof Error ? err.message : 'Forge sync error.');
      }
    },
    [bladeColor, hiltStyle, setUser]
  );

  const changeDirection = useCallback((desired: Dir) => {
    const cur = dirRef.current;
    if (
      (cur === 'UP' && desired === 'DOWN') ||
      (cur === 'DOWN' && desired === 'UP') ||
      (cur === 'LEFT' && desired === 'RIGHT') ||
      (cur === 'RIGHT' && desired === 'LEFT')
    ) {
      return;
    }
    nextDirRef.current = desired;
  }, []);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'playing') return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        changeDirection('UP');
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        changeDirection('DOWN');
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        changeDirection('LEFT');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        changeDirection('RIGHT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, changeDirection]);

  // Game Loop
  useEffect(() => {
    if (gameState !== 'playing' || !status) return;

    const tickMs = speedMode === 'cadet' ? 165 : 110;
    const timer = window.setInterval(() => {
      const snake = [...snakeRef.current];
      const dir = nextDirRef.current;
      dirRef.current = dir;

      const head = snake[0];
      const nextHead: Point = {
        x: head.x + (dir === 'RIGHT' ? 1 : dir === 'LEFT' ? -1 : 0),
        y: head.y + (dir === 'DOWN' ? 1 : dir === 'UP' ? -1 : 0),
      };

      // Wall collision
      if (
        nextHead.x < 0 ||
        nextHead.x >= GRID_SIZE ||
        nextHead.y < 0 ||
        nextHead.y >= GRID_SIZE
      ) {
        setGameState('crashed');
        void submitResult(scoreRef.current, false);
        return;
      }

      const eating = nextHead.x === foodRef.current.x && nextHead.y === foodRef.current.y;
      const bodyToCheck = eating ? snake : snake.slice(0, -1);

      if (bodyToCheck.some((s) => s.x === nextHead.x && s.y === nextHead.y)) {
        setGameState('crashed');
        void submitResult(scoreRef.current, false);
        return;
      }

      snake.unshift(nextHead);
      if (eating) {
        const nextScore = scoreRef.current + 1;
        scoreRef.current = nextScore;
        setScore(nextScore);
        if (nextScore >= status.targetNodes) {
          snakeRef.current = snake;
          drawBoard();
          setGameState('won');
          void submitResult(nextScore, true);
          return;
        }
        foodRef.current = randomFood(snake);
      } else {
        snake.pop();
      }

      snakeRef.current = snake;
      drawBoard();
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [gameState, speedMode, status, drawBoard, submitResult]);

  const startGame = () => {
    snakeRef.current = [
      { x: 6, y: 8 },
      { x: 5, y: 8 },
      { x: 4, y: 8 },
    ];
    dirRef.current = 'RIGHT';
    nextDirRef.current = 'RIGHT';
    foodRef.current = randomFood(snakeRef.current);
    scoreRef.current = 0;
    setScore(0);
    setForgeMessage(null);
    setGameState('playing');
  };

  if (loading || !status || !user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-slate-400">
        Powering up the Laser Sword Forge...
      </div>
    );
  }

  const chargePct = Math.min(100, Math.round((score / status.targetNodes) * 100));

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white">
            <Swords className="h-6 w-6 text-purple-400" />
            {theme.terminology.forgeName}
          </h1>
          <p className="text-sm text-slate-400">
            Reach Level {status.requiredLevel}, collect all 5 {theme.terminology.forgePartLabel}, and play {theme.terminology.forgeGameTitle} to collect {status.targetNodes} {theme.terminology.forgeNodeName}!
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-purple-400/35 bg-purple-500/10 px-4 py-2 text-xs font-bold text-purple-200">
          <Trophy className="h-4 w-4 text-amber-400" />
          High Score: {status.snakeHighScore}
        </div>
      </div>

      {/* Unlock Requirements Blueprint */}
      <div className="grid gap-4 md:grid-cols-2">
        <div
          className={`hud-card p-4 ${
            status.levelMet ? 'border-emerald-400/45' : 'border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Requirement 1 · Explorer Rank
            </span>
            {status.levelMet ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> Unlocked!
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                <Lock className="h-4 w-4" /> Level {status.currentLevel}/{status.requiredLevel}
              </span>
            )}
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-purple-400"
              style={{
                width: `${Math.min(100, Math.round((status.currentLevel / status.requiredLevel) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div
          className={`hud-card p-4 ${
            status.allPartsOwned ? 'border-emerald-400/45' : 'border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Requirement 2 · {theme.terminology.forgePartLabel}
            </span>
            {status.allPartsOwned ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" /> 5/5 Collected!
              </span>
            ) : (
              <button
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:underline"
              >
                <ShoppingBag className="h-3.5 w-3.5" /> Visit Shop
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {status.requiredParts.map((part) => (
              <span
                key={part.id}
                className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                  part.owned
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {part.owned ? '✓' : '○'} {part.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {!status.canForge ? (
        <div className="hud-card flex flex-col items-center p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800 text-slate-400">
            <Lock className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-white">Forge Chamber Sealed</h2>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Complete {theme.terminology.missions.toLowerCase()} to reach{' '}
            <strong>Level {status.requiredLevel}</strong> and collect all{' '}
            <strong>5 {theme.terminology.forgePartLabel}</strong> in {theme.terminology.shopName}{' '}
            to unlock {theme.terminology.forgeGameTitle}!
          </p>
          <div className="mt-5 flex gap-3">
            <button onClick={() => onNavigate('missions')} className="hud-btn-primary">
              Back to {theme.terminology.missions}
            </button>
            <button onClick={() => onNavigate('shop')} className="hud-btn-gold">
              <ShoppingBag className="h-4 w-4" /> Shop {theme.terminology.forgePartLabel}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left: Blade Configuration & Avatar Preview */}
          <div className="hud-card space-y-4 p-5 lg:col-span-2">
            <div className="flex flex-col items-center text-center">
              <AvatarSvg
                avatar={{
                  ...user.avatar,
                  laserSwordForged: true,
                  equippedLaserSword: true,
                  laserSwordColor: bladeColor,
                  laserSwordHilt: hiltStyle,
                }}
                size={164}
                className="ring-2 ring-purple-400/50"
              />
              <div className="mt-2 text-xs font-semibold text-purple-300">
                Forged {theme.terminology.signatureWeapon} Preview
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
                Choose Energy Color
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(BLADE_COLORS) as BladeColorId[]).map((cid) => {
                  const col = theme.bladeColors?.[cid] || BLADE_COLORS[cid];
                  return (
                    <button
                      key={cid}
                      disabled={gameState === 'playing'}
                      onClick={() => setBladeColor(cid)}
                      className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                        bladeColor === cid
                          ? 'bg-slate-700 text-white ring-2 ring-white'
                          : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: col.glow }}
                      />
                      {col.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
                Hilt Style
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['classic', 'guardian', 'sleek'] as const).map((h) => (
                  <button
                    key={h}
                    disabled={gameState === 'playing'}
                    onClick={() => setHiltStyle(h)}
                    className={`rounded-xl py-1.5 text-xs font-bold capitalize ${
                      hiltStyle === h
                        ? 'bg-purple-500 text-white'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase text-slate-400">
                Forge Speed
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={gameState === 'playing'}
                  onClick={() => setSpeedMode('cadet')}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    speedMode === 'cadet'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {theme.terminology.forgeSpeedSlow}
                </button>
                <button
                  disabled={gameState === 'playing'}
                  onClick={() => setSpeedMode('hyperdrive')}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    speedMode === 'hyperdrive'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {theme.terminology.forgeSpeedFast}
                </button>
              </div>
            </div>
          </div>

          {/* Right: Snake Forge Arena */}
          <div className="hud-card flex flex-col items-center p-5 lg:col-span-3">
            {/* Charge Progress Bar */}
            <div className="mb-3 w-full max-w-[384px]">
              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                <span className="text-sky-300">
                  Plasma Core Charge: {score} / {status.targetNodes}
                </span>
                <span className="text-purple-300">{chargePct}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-200 ${bladeTheme.tailwind}`}
                  style={{ width: `${chargePct}%` }}
                />
              </div>
            </div>

            {forgeMessage && (
              <div className="mb-3 w-full max-w-[384px] rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-center text-xs font-bold text-emerald-200">
                <Sparkles className="mr-1 inline h-4 w-4" />
                {forgeMessage}
              </div>
            )}

            {/* Interactive Canvas with Touch Swipe Support */}
            <div className="relative touch-none overflow-hidden rounded-2xl border-2 border-sky-400/40 shadow-neon">
              <canvas
                ref={canvasRef}
                width={CANVAS_PX}
                height={CANVAS_PX}
                className="block h-[310px] w-[310px] sm:h-[384px] sm:w-[384px]"
                onTouchStart={(e) => {
                  const t = e.touches[0];
                  touchStartRef.current = { x: t.clientX, y: t.clientY };
                }}
                onTouchEnd={(e) => {
                  if (!touchStartRef.current || gameState !== 'playing') return;
                  const t = e.changedTouches[0];
                  const dx = t.clientX - touchStartRef.current.x;
                  const dy = t.clientY - touchStartRef.current.y;
                  if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
                  if (Math.abs(dx) > Math.abs(dy)) {
                    changeDirection(dx > 0 ? 'RIGHT' : 'LEFT');
                  } else {
                    changeDirection(dy > 0 ? 'DOWN' : 'UP');
                  }
                }}
              />

              {gameState !== 'playing' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-space-950/80 p-6 text-center backdrop-blur-sm">
                  {gameState === 'won' ? (
                    <>
                      <Sparkles className="h-10 w-10 text-amber-400" />
                      <h3 className="mt-2 text-2xl font-extrabold text-white">
                        {theme.terminology.signatureWeapon} Forged!
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        Your custom {theme.terminology.signatureWeapon.toLowerCase()} is equipped on your avatar! Play again anytime to change colors or beat your score.
                      </p>
                    </>
                  ) : gameState === 'crashed' ? (
                    <>
                      <h3 className="text-2xl font-extrabold text-rose-300">
                        Conduit Overloaded!
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        Collected {score}/{status.targetNodes} {theme.terminology.forgeNodeName.toLowerCase()}. Try again—you&apos;ve got this!
                      </p>
                    </>
                  ) : (
                    <>
                      <Swords className="h-10 w-10 text-sky-400" />
                      <h3 className="mt-2 text-xl font-extrabold text-white">
                        {theme.terminology.forgeGameTitle}
                      </h3>
                      <p className="mt-1 text-xs text-slate-300">
                        Collect {status.targetNodes} glowing {theme.terminology.forgeNodeName.toLowerCase()} without hitting the chamber walls or your own trail!
                      </p>
                    </>
                  )}
                  <button onClick={startGame} className="hud-btn-gold mt-4 px-6 py-3 text-sm">
                    {gameState === 'idle' ? (
                      <>
                        <Play className="h-4 w-4" /> Ignite Forge
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-4 w-4" /> Play Again
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Chunky Tablet-Friendly D-Pad Controls */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <div />
              <button
                type="button"
                onClick={() => changeDirection('UP')}
                className="flex h-14 w-16 items-center justify-center rounded-xl border border-sky-400/35 bg-slate-800/90 text-white active:scale-95 active:bg-sky-500"
                aria-label="Move Up"
              >
                <ArrowUp className="h-6 w-6" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => changeDirection('LEFT')}
                className="flex h-14 w-16 items-center justify-center rounded-xl border border-sky-400/35 bg-slate-800/90 text-white active:scale-95 active:bg-sky-500"
                aria-label="Move Left"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => changeDirection('DOWN')}
                className="flex h-14 w-16 items-center justify-center rounded-xl border border-sky-400/35 bg-slate-800/90 text-white active:scale-95 active:bg-sky-500"
                aria-label="Move Down"
              >
                <ArrowDown className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={() => changeDirection('RIGHT')}
                className="flex h-14 w-16 items-center justify-center rounded-xl border border-sky-400/35 bg-slate-800/90 text-white active:scale-95 active:bg-sky-500"
                aria-label="Move Right"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Use Arrow Keys / WASD, swipe on the board, or tap the D-Pad.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
