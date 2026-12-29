import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface SpaceInvadersCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 680;
const VIEW_H = 480;

interface Invader {
  x: number;
  y: number;
  row: number;
  alive: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vy: number;
  fromPlayer: boolean;
}

interface Bunker {
  x: number;
  y: number;
  hp: number;
}

export function SpaceInvadersCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: SpaceInvadersCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    wave: 1,
    lives: 3,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  const keysRef = useRef<Set<string>>(new Set());
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const createWave = (wave: number): Invader[] => {
    const list: Invader[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 9; c++) {
        list.push({
          x: 88 + c * 56,
          y: 66 + r * 40 + Math.min(48, (wave - 1) * 12),
          row: r,
          alive: true,
        });
      }
    }
    return list;
  };

  const createBunkers = (): Bunker[] => {
    const list: Bunker[] = [];
    for (const bx of [130, 310, 490]) {
      for (let i = 0; i < 3; i++) {
        list.push({x: bx + i * 24, y: VIEW_H - 102, hp: 3});
      }
    }
    return list;
  };

  const stateRef = useRef({
    px: VIEW_W / 2,
    lives: 3,
    score: 0,
    wave: 1,
    invDir: 1,
    stepTimer: 0,
    animFrame: 0,
    fireCooldown: 0,
    enemyFireTimer: 1.0,
    ufoX: -80,
    ufoTimer: 9,
    invaders: [] as Invader[],
    bullets: [] as Bullet[],
    bunkers: [] as Bunker[],
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.px = VIEW_W / 2;
    s.lives = 3;
    s.score = 0;
    s.wave = 1;
    s.invDir = 1;
    s.stepTimer = 0;
    s.fireCooldown = 0;
    s.enemyFireTimer = 1.0;
    s.ufoX = -80;
    s.ufoTimer = 8;
    s.invaders = createWave(1);
    s.bullets = [];
    s.bunkers = createBunkers();
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedLives = -1;
    s.finishedReported = false;
    setHud({score: 0, wave: 1, lives: 3, status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const startGame = () => {
    if (stateRef.current.status === 'ready') {
      stateRef.current.status = 'playing';
      setHud((h) => ({...h, status: 'playing'}));
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D', ' ', 'ArrowUp', 'w', 'W'].includes(e.key)) {
        e.preventDefault();
        keysRef.current.add(e.key.toLowerCase());
        startGame();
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

  const setTouchKey = (key: string, down: boolean) => {
    if (down) {
      keysRef.current.add(key);
      startGame();
    } else {
      keysRef.current.delete(key);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawInvader = (x: number, y: number, row: number, frame: number) => {
      const colors = ['#f8fafc', '#38bdf8', '#22d3ee', '#34d399'];
      ctx.fillStyle = colors[row % colors.length];
      ctx.fillRect(x - 12, y - 8, 24, 14);
      ctx.fillRect(x - 16, y - 4, 32, 8);
      if (frame === 0) {
        ctx.fillRect(x - 16, y + 6, 6, 6);
        ctx.fillRect(x + 10, y + 6, 6, 6);
      } else {
        ctx.fillRect(x - 10, y + 6, 6, 6);
        ctx.fillRect(x + 4, y + 6, 6, 6);
      }
      ctx.fillStyle = '#091020';
      ctx.fillRect(x - 8, y - 4, 4, 4);
      ctx.fillRect(x + 4, y - 4, 4, 4);
    };

    const draw = () => {
      const s = stateRef.current;
      ctx.fillStyle = '#091020';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Subtle star dots
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 24; i++) {
        ctx.fillRect((i * 89) % VIEW_W, (i * 53) % (VIEW_H - 90), 2, 2);
      }

      // Bonus UFO saucer
      if (s.ufoX > -60 && s.ufoX < VIEW_W + 60) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.ellipse(s.ufoX, 34, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.arc(s.ufoX, 29, 9, Math.PI, 0);
        ctx.fill();
      }

      // Invaders
      for (const inv of s.invaders) {
        if (inv.alive) drawInvader(inv.x, inv.y, inv.row, s.animFrame);
      }

      // Bunkers
      for (const b of s.bunkers) {
        if (b.hp <= 0) continue;
        ctx.fillStyle = b.hp === 3 ? '#10b981' : b.hp === 2 ? '#059669' : '#047857';
        ctx.fillRect(b.x, b.y, 22, 18);
      }

      // Player cannon
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(s.px - 22, VIEW_H - 44, 44, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(s.px - 4, VIEW_H - 56, 8, 14);

      // Bullets
      for (const b of s.bullets) {
        ctx.fillStyle = b.fromPlayer ? '#facc15' : '#f87171';
        ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const keys = keysRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        if (s.fireCooldown > 0) s.fireCooldown -= dt;

        const left = keys.has('arrowleft') || keys.has('a');
        const right = keys.has('arrowright') || keys.has('d');
        const fire = keys.has(' ') || keys.has('arrowup') || keys.has('w');

        if (left) s.px = Math.max(30, s.px - 320 * dt);
        if (right) s.px = Math.min(VIEW_W - 30, s.px + 320 * dt);

        if (fire && s.fireCooldown <= 0) {
          s.bullets.push({x: s.px, y: VIEW_H - 58, vy: -520, fromPlayer: true});
          s.fireCooldown = 0.28;
          sfx.laser();
        }

        // UFO saucer
        s.ufoTimer -= dt;
        if (s.ufoTimer <= 0 && s.ufoX < -60) {
          s.ufoX = -50;
          s.ufoTimer = 14;
        }
        if (s.ufoX >= -60) {
          s.ufoX += 115 * dt;
          if (s.ufoX > VIEW_W + 70) s.ufoX = -80;
        }

        // Invaders march
        const alive = s.invaders.filter((i) => i.alive);
        const stepSpeed = Math.max(0.14, 0.56 - (36 - alive.length) * 0.011 - (s.wave - 1) * 0.05);
        s.stepTimer += dt;
        if (s.stepTimer >= stepSpeed && alive.length > 0) {
          s.stepTimer = 0;
          s.animFrame = s.animFrame === 0 ? 1 : 0;
          const minX = Math.min(...alive.map((i) => i.x));
          const maxX = Math.max(...alive.map((i) => i.x));
          if ((s.invDir > 0 && maxX > VIEW_W - 44) || (s.invDir < 0 && minX < 44)) {
            s.invDir *= -1;
            for (const inv of alive) inv.y += 18;
          } else {
            for (const inv of alive) inv.x += s.invDir * 16;
          }
          if (alive.some((i) => i.y > VIEW_H - 115)) {
            s.status = 'gameover';
            sfx.boom();
          }
        }

        // Enemy fire
        s.enemyFireTimer -= dt;
        if (s.enemyFireTimer <= 0 && alive.length > 0) {
          const shooter = alive[Math.floor(Math.random() * alive.length)];
          s.bullets.push({x: shooter.x, y: shooter.y + 12, vy: 250 + s.wave * 18, fromPlayer: false});
          s.enemyFireTimer = Math.max(0.45, 1.25 - s.wave * 0.08);
        }

        // Bullet collisions
        const nextBullets: Bullet[] = [];
        for (const b of s.bullets) {
          b.y += b.vy * dt;
          if (b.y < -12 || b.y > VIEW_H + 12) continue;

          // Bunkers
          let hit = false;
          for (const bk of s.bunkers) {
            if (bk.hp > 0 && b.x > bk.x && b.x < bk.x + 22 && b.y > bk.y && b.y < bk.y + 18) {
              bk.hp--;
              hit = true;
              break;
            }
          }
          if (hit) continue;

          if (b.fromPlayer) {
            if (s.ufoX > -50 && Math.abs(b.x - s.ufoX) < 24 && Math.abs(b.y - 34) < 14) {
              s.score += 150;
              s.ufoX = -80;
              sfx.powerUp();
              continue;
            }
            for (const inv of s.invaders) {
              if (inv.alive && Math.abs(b.x - inv.x) < 18 && Math.abs(b.y - inv.y) < 14) {
                inv.alive = false;
                s.score += (4 - inv.row) * 10;
                sfx.brick();
                hit = true;
                break;
              }
            }
            if (!hit) nextBullets.push(b);
          } else {
            if (Math.abs(b.x - s.px) < 22 && Math.abs(b.y - (VIEW_H - 40)) < 14) {
              s.lives--;
              sfx.boom();
              if (s.lives <= 0) s.status = 'gameover';
              continue;
            }
            nextBullets.push(b);
          }
        }
        s.bullets = nextBullets;

        // Next wave
        if (s.invaders.every((i) => !i.alive)) {
          s.wave++;
          s.score += 200;
          s.invaders = createWave(s.wave);
          s.bunkers = createBunkers();
          sfx.win();
        }
      }

      const ended = s.status === 'gameover';
      if (s.score !== s.lastReportedScore || s.lives !== s.lastReportedLives || ended) {
        s.lastReportedScore = s.score;
        s.lastReportedLives = s.lives;
        setHud({score: s.score, wave: s.wave, lives: s.lives, status: s.status});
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
        <span>Wave: <strong className="text-ink">{hud.wave}</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-slate-800 bg-[#091020]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block"
          aria-label="Space Invaders arcade game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Space Invaders</h3>
            <p className="text-sm text-white/85 mt-1 max-w-sm">
              Defend the emerald bunkers, clear descending invader formations, and snipe the red saucer for +150 bonus points.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Defense
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Earth Breached</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Wave {hud.wave}</p>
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

      <div className="flex items-center justify-between sm:hidden px-2">
        <div className="flex gap-2">
          <button type="button" onTouchStart={() => setTouchKey('arrowleft', true)} onTouchEnd={() => setTouchKey('arrowleft', false)} aria-label="Move left" className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button type="button" onTouchStart={() => setTouchKey('arrowright', true)} onTouchEnd={() => setTouchKey('arrowright', false)} aria-label="Move right" className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center">
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
        <button type="button" onTouchStart={() => setTouchKey(' ', true)} onTouchEnd={() => setTouchKey(' ', false)} className="px-6 h-12 rounded-lg bg-accent text-white text-sm font-medium">
          Fire
        </button>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A / D or ← / → to move · Space / W / ↑ to fire plasma laser
      </p>
    </div>
  );
}
