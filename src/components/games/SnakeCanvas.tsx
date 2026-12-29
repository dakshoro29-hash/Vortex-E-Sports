import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface SnakeCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const GRID = 20;
const TILE = 24;
const SIZE = GRID * TILE;

type Dir = 'up' | 'down' | 'left' | 'right';
interface Cell {
  x: number;
  y: number;
}

const OPPOSITE: Record<Dir, Dir> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const VEC: Record<Dir, {dx: number; dy: number}> = {
  up: {dx: 0, dy: -1},
  down: {dx: 0, dy: 1},
  left: {dx: -1, dy: 0},
  right: {dx: 1, dy: 0},
};

export function SnakeCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: SnakeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    length: 3,
    best: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_snake_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const stateRef = useRef({
    snake: [{x: 10, y: 10}, {x: 9, y: 10}, {x: 8, y: 10}] as Cell[],
    dir: 'right' as Dir,
    queue: [] as Dir[],
    food: {x: 15, y: 10} as Cell,
    bonus: null as (Cell & {ttl: number}) | null,
    stepTimer: 0,
    score: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    finishedReported: false,
  });

  const randomFreeCell = (snake: Cell[]): Cell => {
    const taken = new Set(snake.map((c) => `${c.x},${c.y}`));
    for (let i = 0; i < 200; i++) {
      const x = Math.floor(Math.random() * GRID);
      const y = Math.floor(Math.random() * GRID);
      if (!taken.has(`${x},${y}`)) return {x, y};
    }
    return {x: 0, y: 0};
  };

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.snake = [{x: 10, y: 10}, {x: 9, y: 10}, {x: 8, y: 10}];
    s.dir = 'right';
    s.queue = [];
    s.food = randomFreeCell(s.snake);
    s.bonus = null;
    s.stepTimer = 0;
    s.score = 0;
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.finishedReported = false;
    setHud({score: 0, length: 3, best: loadBest(), status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const queueDir = useCallback((next: Dir) => {
    const s = stateRef.current;
    if (s.status === 'ready') {
      s.status = 'playing';
      setHud((h) => ({...h, status: 'playing'}));
    }
    if (s.status !== 'playing') return;
    const prev = s.queue.length > 0 ? s.queue[s.queue.length - 1] : s.dir;
    if (next !== prev && next !== OPPOSITE[prev] && s.queue.length < 2) {
      s.queue.push(next);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); queueDir('up'); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); queueDir('down'); }
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); queueDir('left'); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); queueDir('right'); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDir]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = () => {
      const s = stateRef.current;

      // Subtle checkerboard dark slate ground
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#1b2420' : '#202b26';
          ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
        }
      }

      // Apple
      const fx = s.food.x * TILE + TILE / 2;
      const fy = s.food.y * TILE + TILE / 2;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(fx, fy + 1, TILE * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(fx + 3, fy - 7, 4, 2.5, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Golden bonus apple
      if (s.bonus) {
        const bx = s.bonus.x * TILE + TILE / 2;
        const by = s.bonus.y * TILE + TILE / 2;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(bx, by, TILE * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snake body
      s.snake.forEach((seg, idx) => {
        const isHead = idx === 0;
        ctx.fillStyle = isHead ? '#34d399' : idx % 2 === 0 ? '#10b981' : '#059669';
        ctx.beginPath();
        ctx.roundRect(seg.x * TILE + 2, seg.y * TILE + 2, TILE - 4, TILE - 4, isHead ? 7 : 5);
        ctx.fill();

        if (isHead) {
          const {dx, dy} = VEC[s.dir];
          ctx.fillStyle = '#064e3b';
          const ex = seg.x * TILE + TILE / 2 + dx * 4;
          const ey = seg.y * TILE + TILE / 2 + dy * 4;
          if (dx !== 0) {
            ctx.beginPath();
            ctx.arc(ex, ey - 4, 2, 0, Math.PI * 2);
            ctx.arc(ex, ey + 4, 2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(ex - 4, ey, 2, 0, Math.PI * 2);
            ctx.arc(ex + 4, ey, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        if (s.bonus) {
          s.bonus.ttl -= dt;
          if (s.bonus.ttl <= 0) s.bonus = null;
        }
        const stepEvery = Math.max(0.075, 0.145 - s.snake.length * 0.0022);
        s.stepTimer += dt;
        if (s.stepTimer >= stepEvery) {
          s.stepTimer = 0;
          if (s.queue.length > 0) s.dir = s.queue.shift()!;
          const {dx, dy} = VEC[s.dir];
          const head = s.snake[0];
          const next: Cell = {x: head.x + dx, y: head.y + dy};

          const hitWall = next.x < 0 || next.x >= GRID || next.y < 0 || next.y >= GRID;
          const hitSelf = s.snake.some((seg) => seg.x === next.x && seg.y === next.y);
          if (hitWall || hitSelf) {
            s.status = 'gameover';
            sfx.crash();
            const prevBest = loadBest();
            if (s.score > prevBest) {
              try {
                window.localStorage.setItem('playcraft_snake_best', String(s.score));
              } catch {
                // ignore
              }
            }
          } else {
            s.snake.unshift(next);
            if (next.x === s.food.x && next.y === s.food.y) {
              s.score += 10;
              sfx.chomp();
              s.food = randomFreeCell(s.snake);
              if (!s.bonus && Math.random() < 0.25) {
                s.bonus = {...randomFreeCell(s.snake), ttl: 6.5};
              }
            } else if (s.bonus && next.x === s.bonus.x && next.y === s.bonus.y) {
              s.score += 40;
              sfx.coin();
              s.bonus = null;
            } else {
              s.snake.pop();
            }
          }
        }
      }

      const ended = s.status === 'gameover';
      if (s.score !== s.lastReportedScore || ended) {
        s.lastReportedScore = s.score;
        setHud({
          score: s.score,
          length: s.snake.length,
          best: Math.max(loadBest(), s.score),
          status: s.status,
        });
        if (ended) {
          if (!s.finishedReported) {
            s.finishedReported = true;
            s.lastReportAt = now;
            onProgressRef.current?.(s.score, 0, true);
          }
        } else if (now - s.lastReportAt > 450 && s.status === 'playing') {
          s.lastReportAt = now;
          onProgressRef.current?.(s.score, 1, false);
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="w-full max-w-[490px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Length: <strong className="text-ink">{hud.length}</strong></span>
        <span>Best: <strong className="text-ink">{hud.best}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-emerald-950 bg-[#1b2420]">
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className="w-full h-auto block"
          aria-label="Snake retro arcade game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Snake</h3>
            <p className="text-sm text-white/85 mt-1 max-w-xs">
              Eat vermilion apples and golden bonus fruit without crossing walls or your own tail.
            </p>
            <button
              type="button"
              onClick={() => queueDir('right')}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Game
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Game Over</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Best: {hud.best}</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Touch D-pad */}
      <div className="flex flex-col items-center gap-1.5 sm:hidden">
        <button type="button" onClick={() => queueDir('up')} aria-label="Up" className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center">
          <ArrowUp className="w-5 h-5" />
        </button>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => queueDir('left')} aria-label="Left" className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => queueDir('down')} aria-label="Down" className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center">
            <ArrowDown className="w-5 h-5" />
          </button>
          <button type="button" onClick={() => queueDir('right')} aria-label="Right" className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center">
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        Use Arrow Keys or WASD to steer · Golden fruit awards +40 bonus points
      </p>
    </div>
  );
}
