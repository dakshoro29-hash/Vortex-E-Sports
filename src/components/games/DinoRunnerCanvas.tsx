import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowUp, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface DinoRunnerCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 620;
const VIEW_H = 340;
const GROUND_Y = 278;
const DINO_X = 86;

interface Obstacle {
  x: number;
  w: number;
  h: number;
  y: number; // bottom Y
  kind: 'cactus1' | 'cactus2' | 'bird';
  wingPhase: number;
}

export function DinoRunnerCanvas({paused = false, resetKey = 0, onProgress}: DinoRunnerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    best: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const duckRef = useRef(false);

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_dino_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const saveBest = (score: number) => {
    if (score > loadBest()) {
      try {
        window.localStorage.setItem('playcraft_dino_best', String(score));
      } catch {
        // ignore storage errors
      }
    }
  };

  const stateRef = useRef({
    dinoY: GROUND_Y,
    vy: 0,
    onGround: true,
    legPhase: 0,
    scroll: 0,
    distance: 0,
    score: 0,
    lives: 3,
    invuln: 0,
    spawnTimer: 1.1,
    obstacles: [] as Obstacle[],
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.dinoY = GROUND_Y;
    s.vy = 0;
    s.onGround = true;
    s.legPhase = 0;
    s.scroll = 0;
    s.distance = 0;
    s.score = 0;
    s.lives = 3;
    s.invuln = 0;
    s.spawnTimer = 1.1;
    s.obstacles = [];
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedLives = -1;
    s.finishedReported = false;
    setHud({score: 0, lives: 3, best: loadBest(), status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const jump = useCallback(() => {
    const s = stateRef.current;
    if (pausedRef.current || s.status === 'gameover') return;
    if (s.status === 'ready') {
      s.status = 'playing';
      s.vy = -590;
      s.onGround = false;
      sfx.jump();
      setHud((h) => ({...h, status: 'playing'}));
    } else if (s.onGround) {
      s.vy = -590;
      s.onGround = false;
      sfx.jump();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        jump();
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        duckRef.current = true;
        if (!stateRef.current.onGround) {
          stateRef.current.vy = Math.max(stateRef.current.vy, 480);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        duckRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [jump]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const loseLife = (s: typeof stateRef.current): boolean => {
      s.lives -= 1;
      sfx.hurt();
      if (s.lives <= 0) {
        s.status = 'gameover';
        saveBest(s.score);
        return true;
      }
      s.invuln = 1.5;
      return false;
    };

    const draw = () => {
      const s = stateRef.current;
      // Subtle day-to-dusk warmth cycle
      const dusk = (Math.sin(s.score * 0.008 - Math.PI / 2) + 1) / 2;
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      if (dusk < 0.5) {
        sky.addColorStop(0, '#fef3c7');
        sky.addColorStop(1, '#ffedd5');
      } else {
        sky.addColorStop(0, '#fde68a');
        sky.addColorStop(1, '#fed7aa');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Sun
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(510, 74, 26, 0, Math.PI * 2);
      ctx.fill();

      // Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 210 - s.scroll * 0.14) % (VIEW_W + 180) + (VIEW_W + 180)) % (VIEW_W + 180) - 90;
        const cy = 62 + (i % 2) * 34;
        ctx.beginPath();
        ctx.roundRect(cx, cy, 58, 16, 8);
        ctx.fill();
      }

      // Distant mesas
      ctx.fillStyle = '#e7c9a1';
      for (let i = 0; i < 4; i++) {
        const mx = ((i * 230 - s.scroll * 0.28) % (VIEW_W + 240) + (VIEW_W + 240)) % (VIEW_W + 240) - 120;
        ctx.beginPath();
        ctx.moveTo(mx, GROUND_Y);
        ctx.lineTo(mx + 26, GROUND_Y - 46 - (i % 2) * 18);
        ctx.lineTo(mx + 96, GROUND_Y - 46 - (i % 2) * 18);
        ctx.lineTo(mx + 124, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }

      // Ground
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, GROUND_Y, VIEW_W, 3);
      ctx.fillStyle = '#d6b26f';
      ctx.fillRect(0, GROUND_Y + 3, VIEW_W, VIEW_H - GROUND_Y - 3);
      ctx.fillStyle = '#a16207';
      for (let gx = -(s.scroll % 48); gx < VIEW_W + 48; gx += 48) {
        ctx.fillRect(gx, GROUND_Y + 14, 14, 3);
        ctx.fillRect(gx + 22, GROUND_Y + 26, 8, 3);
      }

      // Obstacles
      for (const o of s.obstacles) {
        if (o.kind === 'bird') {
          const flap = Math.sin(o.wingPhase) * 9;
          ctx.fillStyle = '#9a3412';
          ctx.beginPath();
          ctx.ellipse(o.x + o.w / 2, o.y - o.h / 2, 18, 8, 0, 0, Math.PI * 2);
          ctx.fill();
          // Wings
          ctx.beginPath();
          ctx.moveTo(o.x + 12, o.y - o.h / 2);
          ctx.lineTo(o.x + 22, o.y - o.h / 2 - 14 + flap);
          ctx.lineTo(o.x + 30, o.y - o.h / 2);
          ctx.closePath();
          ctx.fill();
          // Beak
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(o.x + 4, o.y - o.h / 2 - 2);
          ctx.lineTo(o.x - 10, o.y - o.h / 2 + 2);
          ctx.lineTo(o.x + 4, o.y - o.h / 2 + 5);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#15803d';
          const count = o.kind === 'cactus2' ? 2 : 1;
          for (let i = 0; i < count; i++) {
            const bx = o.x + i * 24 + 5;
            const bh = i === 1 ? o.h * 0.78 : o.h;
            ctx.beginPath();
            ctx.roundRect(bx, GROUND_Y - bh, 12, bh, [6, 6, 0, 0]);
            ctx.fill();
            // Cactus arms
            ctx.fillRect(bx - 6, GROUND_Y - bh + 12, 6, 5);
            ctx.fillRect(bx - 6, GROUND_Y - bh + 5, 5, 10);
            ctx.fillRect(bx + 12, GROUND_Y - bh + 18, 6, 5);
            ctx.fillRect(bx + 13, GROUND_Y - bh + 10, 5, 11);
          }
        }
      }

      // Dino
      if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
        const ducking = duckRef.current && s.onGround;
        const dx = DINO_X;
        const dy = s.dinoY;
        ctx.fillStyle = '#1e293b';

        if (ducking) {
          // Low crouching stance
          ctx.beginPath();
          ctx.roundRect(dx - 22, dy - 30, 54, 22, 8);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(dx + 22, dy - 22, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          const step = Math.sin(s.legPhase) > 0 ? 4 : -4;
          ctx.fillRect(dx - 8 + step, dy - 10, 7, 10);
          ctx.fillRect(dx + 6 - step, dy - 10, 7, 10);
        } else {
          // Standing T-Rex
          ctx.beginPath();
          ctx.roundRect(dx - 16, dy - 42, 30, 26, 8);
          ctx.fill();
          // Tail
          ctx.beginPath();
          ctx.moveTo(dx - 14, dy - 26);
          ctx.lineTo(dx - 30, dy - 34);
          ctx.lineTo(dx - 14, dy - 18);
          ctx.closePath();
          ctx.fill();
          // Head
          ctx.beginPath();
          ctx.roundRect(dx - 2, dy - 60, 28, 22, 6);
          ctx.fill();
          // Eye
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(dx + 14, dy - 52, 2.6, 0, Math.PI * 2);
          ctx.fill();
          // Tiny arm
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(dx + 12, dy - 32, 9, 4);
          // Legs
          const stride = s.onGround ? Math.sin(s.legPhase) * 5 : 0;
          ctx.fillRect(dx - 10, dy - 16, 7, 16 + Math.max(-4, stride));
          ctx.fillRect(dx + 4, dy - 16, 7, 16 + Math.max(-4, -stride));
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status !== 'gameover') {
        if (s.status === 'ready') {
          s.scroll += 150 * dt;
          s.legPhase += dt * 10;
        } else if (s.status === 'playing') {
          if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

          const speed = 290 + Math.min(260, s.score * 0.34);
          s.scroll += speed * dt;
          s.distance += speed * dt;
          s.score = Math.floor(s.distance / 18);
          s.legPhase += dt * (speed / 24);

          // Physics
          s.vy += 1720 * dt;
          s.dinoY += s.vy * dt;
          if (s.dinoY >= GROUND_Y) {
            s.dinoY = GROUND_Y;
            s.vy = 0;
            s.onGround = true;
          }

          // Spawn obstacles
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const canBird = s.score >= 80;
            const roll = Math.random();
            if (canBird && roll < 0.28) {
              const high = Math.random() < 0.55;
              s.obstacles.push({
                x: VIEW_W + 30,
                w: 38,
                h: 22,
                y: high ? GROUND_Y - 38 : GROUND_Y - 12,
                kind: 'bird',
                wingPhase: 0,
              });
            } else {
              const dbl = roll > 0.62;
              s.obstacles.push({
                x: VIEW_W + 30,
                w: dbl ? 44 : 22,
                h: dbl ? 44 : 38 + Math.random() * 14,
                y: GROUND_Y,
                kind: dbl ? 'cactus2' : 'cactus1',
                wingPhase: 0,
              });
            }
            s.spawnTimer = Math.max(0.72, 1.45 - s.score * 0.0012 + Math.random() * 0.35);
          }

          // Dino hitbox
          const ducking = duckRef.current && s.onGround;
          const dLeft = DINO_X - 12;
          const dRight = DINO_X + (ducking ? 26 : 16);
          const dTop = s.dinoY - (ducking ? 26 : 52);
          const dBot = s.dinoY - 2;

          let ended = false;
          for (const o of s.obstacles) {
            o.x -= speed * dt;
            if (o.kind === 'bird') o.wingPhase += dt * 13;
            if (s.invuln <= 0) {
              const hit =
                dRight > o.x + 5 &&
                dLeft < o.x + o.w - 5 &&
                dBot > o.y - o.h + 4 &&
                dTop < o.y - 4;
              if (hit) {
                ended = loseLife(s) || ended;
              }
            }
          }
          s.obstacles = s.obstacles.filter((o) => o.x + o.w > -20);

          if (s.score !== s.lastReportedScore || s.lives !== s.lastReportedLives || ended) {
            s.lastReportedScore = s.score;
            s.lastReportedLives = s.lives;
            setHud({
              score: s.score,
              lives: s.lives,
              best: Math.max(loadBest(), s.score),
              status: ended ? 'gameover' : s.status,
            });
            if (ended) {
              if (!s.finishedReported) {
                s.finishedReported = true;
                s.lastReportAt = now;
                onProgressRef.current?.(s.score, 0, true);
              }
            } else if (now - s.lastReportAt > 450) {
              s.lastReportAt = now;
              onProgressRef.current?.(s.score, s.lives, false);
            }
          }
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="w-full max-w-[620px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Distance: <strong className="text-ink">{hud.score}m</strong></span>
        <span>Best: <strong className="text-ink">{hud.best}m</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-amber-300 bg-[#fef3c7]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onPointerDown={jump}
          className="w-full h-auto block cursor-pointer touch-none"
          aria-label="Dino Runner game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-stone-900/35 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Dino Runner</h3>
            <p className="text-sm text-white/95 mt-1 max-w-xs">
              Jump cacti and duck under swooping desert birds as the pace climbs.
            </p>
            <button
              type="button"
              onClick={jump}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Running
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/58 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Run Ended</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} m
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Best: {hud.best} m</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Run Again</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:hidden">
        <button
          type="button"
          onPointerDown={() => {
            duckRef.current = true;
          }}
          onPointerUp={() => {
            duckRef.current = false;
          }}
          onPointerLeave={() => {
            duckRef.current = false;
          }}
          className="py-3 rounded-lg bg-surface-muted border border-line text-sm font-medium flex items-center justify-center gap-1.5 active:bg-line cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
          <span>Duck</span>
        </button>
        <button
          type="button"
          onPointerDown={jump}
          className="py-3 rounded-lg bg-accent text-white text-sm font-medium flex items-center justify-center gap-1.5 active:bg-accent-hover cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
          <span>Jump</span>
        </button>
      </div>

      <p className="text-xs text-ink-muted text-center">
        Press Space / ↑ / W to jump · Hold ↓ / S to duck under flying birds
      </p>
    </div>
  );
}
