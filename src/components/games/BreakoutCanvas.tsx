import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface BreakoutCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 680;
const VIEW_H = 460;
const BRICK_COLS = 10;
const BRICK_ROWS = 5;
const BRICK_W = 58;
const BRICK_H = 22;
const BRICK_GAP = 6;
const BRICK_LEFT = (VIEW_W - (BRICK_COLS * BRICK_W + (BRICK_COLS - 1) * BRICK_GAP)) / 2;

interface Brick {
  x: number;
  y: number;
  hp: number;
  color: string;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface DropItem {
  x: number;
  y: number;
  kind: 'wide' | 'multi' | 'life';
}

const ROW_COLORS = ['#ef4444', '#f59e0b', '#0ea5e9', '#10b981', '#e2e8f0'];

export function BreakoutCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: BreakoutCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    level: 1,
    lives: 3,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  const keysRef = useRef<Set<string>>(new Set());
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const makeBricks = (level: number): Brick[] => {
    const list: Brick[] = [];
    for (let r = 0; r < BRICK_ROWS; r++) {
      for (let c = 0; c < BRICK_COLS; c++) {
        const strong = level >= 2 && r === 0;
        list.push({
          x: BRICK_LEFT + c * (BRICK_W + BRICK_GAP),
          y: 54 + r * (BRICK_H + BRICK_GAP),
          hp: strong ? 2 : 1,
          color: strong ? '#94a3b8' : ROW_COLORS[r % ROW_COLORS.length],
        });
      }
    }
    return list;
  };

  const stateRef = useRef({
    paddleX: VIEW_W / 2,
    paddleW: 112,
    wideTimer: 0,
    balls: [{x: VIEW_W / 2, y: VIEW_H - 54, vx: 210, vy: -310}] as Ball[],
    bricks: [] as Brick[],
    drops: [] as DropItem[],
    score: 0,
    level: 1,
    lives: 3,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.paddleX = VIEW_W / 2;
    s.paddleW = 112;
    s.wideTimer = 0;
    s.balls = [{x: VIEW_W / 2, y: VIEW_H - 54, vx: 210, vy: -310}];
    s.bricks = makeBricks(1);
    s.drops = [];
    s.score = 0;
    s.level = 1;
    s.lives = 3;
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedLives = -1;
    s.finishedReported = false;
    setHud({score: 0, level: 1, lives: 3, status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) {
        e.preventDefault();
        keysRef.current.add(e.key.toLowerCase());
        if (stateRef.current.status === 'ready') {
          stateRef.current.status = 'playing';
          setHud((h) => ({...h, status: 'playing'}));
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => keysRef.current.clear();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const handlePointerMove = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * VIEW_W;
    const half = stateRef.current.paddleW / 2;
    stateRef.current.paddleX = Math.max(half + 8, Math.min(VIEW_W - half - 8, x));
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = () => {
      const s = stateRef.current;
      ctx.fillStyle = '#181c24';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Bricks
      for (const b of s.bricks) {
        if (b.hp <= 0) continue;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, BRICK_W, BRICK_H, 4);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(b.x + 3, b.y + 3, BRICK_W - 6, 4);
        if (b.hp > 1) {
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Power-ups
      for (const d of s.drops) {
        ctx.fillStyle = d.kind === 'wide' ? '#0ea5e9' : d.kind === 'multi' ? '#f59e0b' : '#10b981';
        ctx.beginPath();
        ctx.roundRect(d.x - 14, d.y - 8, 28, 16, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.kind === 'wide' ? 'W' : d.kind === 'multi' ? '×2' : '+1', d.x, d.y + 0.5);
      }

      // Paddle
      ctx.fillStyle = s.wideTimer > 0 ? '#38bdf8' : '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(s.paddleX - s.paddleW / 2, VIEW_H - 36, s.paddleW, 13, 6);
      ctx.fill();

      // Balls
      for (const ball of s.balls) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const keys = keysRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        if (s.wideTimer > 0) {
          s.wideTimer -= dt;
          if (s.wideTimer <= 0) s.paddleW = 112;
        }

        const half = s.paddleW / 2;
        if (keys.has('arrowleft') || keys.has('a')) {
          s.paddleX = Math.max(half + 8, s.paddleX - 420 * dt);
        }
        if (keys.has('arrowright') || keys.has('d')) {
          s.paddleX = Math.min(VIEW_W - half - 8, s.paddleX + 420 * dt);
        }

        // Power-up drops
        s.drops = s.drops.filter((d) => {
          d.y += 135 * dt;
          if (
            Math.abs(d.x - s.paddleX) < half + 14 &&
            d.y >= VIEW_H - 42 &&
            d.y <= VIEW_H - 18
          ) {
            sfx.powerUp();
            if (d.kind === 'wide') {
              s.paddleW = 160;
              s.wideTimer = 10;
            } else if (d.kind === 'multi' && s.balls.length > 0 && s.balls.length < 4) {
              const ref = s.balls[0];
              s.balls.push({x: ref.x, y: ref.y, vx: -ref.vx, vy: ref.vy});
            } else {
              s.lives = Math.min(5, s.lives + 1);
            }
            return false;
          }
          return d.y < VIEW_H + 20;
        });

        // Update balls
        const aliveBalls: Ball[] = [];
        for (const ball of s.balls) {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          if (ball.x < 8) { ball.x = 8; ball.vx = Math.abs(ball.vx); sfx.wall(); }
          if (ball.x > VIEW_W - 8) { ball.x = VIEW_W - 8; ball.vx = -Math.abs(ball.vx); sfx.wall(); }
          if (ball.y < 8) { ball.y = 8; ball.vy = Math.abs(ball.vy); sfx.wall(); }

          // Paddle bounce
          if (
            ball.vy > 0 &&
            ball.y >= VIEW_H - 44 &&
            ball.y <= VIEW_H - 26 &&
            Math.abs(ball.x - s.paddleX) <= half + 8
          ) {
            const rel = Math.max(-1, Math.min(1, (ball.x - s.paddleX) / half));
            const speed = Math.min(520, Math.hypot(ball.vx, ball.vy) + 8);
            const angle = rel * 1.05;
            ball.vx = Math.sin(angle) * speed;
            ball.vy = -Math.cos(angle) * speed;
            ball.y = VIEW_H - 44;
            sfx.paddle();
          }

          // Brick collisions
          for (const b of s.bricks) {
            if (b.hp <= 0) continue;
            if (
              ball.x + 7 > b.x &&
              ball.x - 7 < b.x + BRICK_W &&
              ball.y + 7 > b.y &&
              ball.y - 7 < b.y + BRICK_H
            ) {
              b.hp--;
              ball.vy *= -1;
              s.score += b.hp === 0 ? 20 : 10;
              sfx.brick();
              if (b.hp === 0 && Math.random() < 0.16) {
                const kinds: DropItem['kind'][] = ['wide', 'multi', 'life'];
                s.drops.push({
                  x: b.x + BRICK_W / 2,
                  y: b.y + BRICK_H / 2,
                  kind: kinds[Math.floor(Math.random() * kinds.length)],
                });
              }
              break;
            }
          }

          if (ball.y <= VIEW_H + 14) aliveBalls.push(ball);
        }

        s.balls = aliveBalls;
        if (s.balls.length === 0) {
          s.lives--;
          sfx.hurt();
          if (s.lives <= 0) {
            s.status = 'gameover';
          } else {
            s.balls = [{x: s.paddleX, y: VIEW_H - 54, vx: 210, vy: -310}];
          }
        }

        // Next wave
        if (s.bricks.every((b) => b.hp <= 0)) {
          s.level++;
          s.score += 250;
          s.bricks = makeBricks(s.level);
          s.balls = [{x: s.paddleX, y: VIEW_H - 54, vx: 230, vy: -330}];
          sfx.win();
        }
      }

      const ended = s.status === 'gameover';
      if (s.score !== s.lastReportedScore || s.lives !== s.lastReportedLives || ended) {
        s.lastReportedScore = s.score;
        s.lastReportedLives = s.lives;
        setHud({score: s.score, level: s.level, lives: s.lives, status: s.status});
        if (ended) {
          if (!s.finishedReported) {
            s.finishedReported = true;
            s.lastReportAt = now;
            onProgressRef.current?.(s.score, 0, true);
          }
        } else if (now - s.lastReportAt > 450 && s.status === 'playing') {
          s.lastReportAt = now;
          onProgressRef.current?.(s.score, s.lives, false);
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="w-full max-w-[680px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Stage: <strong className="text-ink">{hud.level}</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-slate-800 bg-[#181c24]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onPointerMove={(e) => handlePointerMove(e.clientX)}
          onPointerDown={(e) => {
            handlePointerMove(e.clientX);
            if (stateRef.current.status === 'ready') {
              stateRef.current.status = 'playing';
              setHud((h) => ({...h, status: 'playing'}));
            }
          }}
          className="w-full h-auto block touch-none cursor-ew-resize"
          aria-label="Brick Breaker arcade game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Brick Breaker</h3>
            <p className="text-sm text-white/85 mt-1 max-w-sm">
              Shatter enameled rows, aim off paddle edges for sharp angles, and catch falling power-ups.
            </p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Launch Ball
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Out of Balls</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Stage {hud.level}</p>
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

      <p className="text-xs text-ink-muted text-center">
        Move mouse / touch across the board, or use A / D and ← / → keys
      </p>
    </div>
  );
}
