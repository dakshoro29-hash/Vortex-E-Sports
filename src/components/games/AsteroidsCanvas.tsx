import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface AsteroidsCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 680;
const VIEW_H = 480;

interface Asteroid {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  spin: number;
  verts: number[];
}

interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

function makeAsteroid(x: number, y: number, r: number): Asteroid {
  const verts: number[] = [];
  for (let i = 0; i < 9; i++) {
    verts.push(0.76 + Math.random() * 0.34);
  }
  const ang = Math.random() * Math.PI * 2;
  const spd = r > 30 ? 55 + Math.random() * 45 : r > 18 ? 90 + Math.random() * 60 : 125 + Math.random() * 75;
  return {
    x,
    y,
    vx: Math.cos(ang) * spd,
    vy: Math.sin(ang) * spd,
    r,
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 1.4,
    verts,
  };
}

function wrap(v: number, max: number): number {
  return (v + max) % max;
}

export function AsteroidsCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: AsteroidsCanvasProps) {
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

  const spawnWave = (wave: number): Asteroid[] => {
    const count = 3 + Math.min(5, wave);
    const list: Asteroid[] = [];
    for (let i = 0; i < count; i++) {
      let x = Math.random() * VIEW_W;
      let y = Math.random() * VIEW_H;
      if (Math.hypot(x - VIEW_W / 2, y - VIEW_H / 2) < 150) {
        x = (x + 260) % VIEW_W;
      }
      list.push(makeAsteroid(x, y, 36));
    }
    return list;
  };

  const stateRef = useRef({
    shipX: VIEW_W / 2,
    shipY: VIEW_H / 2,
    shipVx: 0,
    shipVy: 0,
    shipAngle: -Math.PI / 2,
    invuln: 1.5,
    fireCooldown: 0,
    score: 0,
    wave: 1,
    lives: 3,
    asteroids: [] as Asteroid[],
    shots: [] as Shot[],
    sparks: [] as Spark[],
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.shipX = VIEW_W / 2;
    s.shipY = VIEW_H / 2;
    s.shipVx = 0;
    s.shipVy = 0;
    s.shipAngle = -Math.PI / 2;
    s.invuln = 1.6;
    s.fireCooldown = 0;
    s.score = 0;
    s.wave = 1;
    s.lives = 3;
    s.asteroids = spawnWave(1);
    s.shots = [];
    s.sparks = [];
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
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'A', 'd', 'D', 'w', 'W', ' ', 'Shift'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'Shift' && !e.repeat && stateRef.current.status === 'playing') {
          stateRef.current.shipX = Math.random() * VIEW_W;
          stateRef.current.shipY = Math.random() * VIEW_H;
          stateRef.current.shipVx = 0;
          stateRef.current.shipVy = 0;
          stateRef.current.invuln = 0.8;
          sfx.spring();
        }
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

    const addBurst = (s: typeof stateRef.current, x: number, y: number) => {
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        s.sparks.push({x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0.45});
      }
    };

    const draw = () => {
      const s = stateRef.current;
      const keys = keysRef.current;
      ctx.fillStyle = '#0f1219';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Subtle starfield
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let i = 0; i < 32; i++) {
        ctx.fillRect((i * 113) % VIEW_W, (i * 71) % VIEW_H, 1.5, 1.5);
      }

      // Asteroids
      ctx.strokeStyle = '#cbd5e1';
      ctx.fillStyle = '#1e2430';
      ctx.lineWidth = 2;
      for (const a of s.asteroids) {
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.beginPath();
        a.verts.forEach((m, idx) => {
          const ang = (idx / a.verts.length) * Math.PI * 2;
          const px = Math.cos(ang) * a.r * m;
          const py = Math.sin(ang) * a.r * m;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Sparks
      ctx.fillStyle = '#f8fafc';
      for (const sp of s.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.fillRect(sp.x - 1.5, sp.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      // Shots
      ctx.fillStyle = '#38bdf8';
      for (const sh of s.shots) {
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ship
      if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
        ctx.save();
        ctx.translate(s.shipX, s.shipY);
        ctx.rotate(s.shipAngle);
        ctx.strokeStyle = '#f8fafc';
        ctx.fillStyle = '#0f1219';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-13, -11);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-13, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (keys.has('arrowup') || keys.has('w')) {
          ctx.strokeStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(-10, -5);
          ctx.lineTo(-22 - Math.random() * 6, 0);
          ctx.lineTo(-10, 5);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const keys = keysRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        if (s.invuln > 0) s.invuln -= dt;
        if (s.fireCooldown > 0) s.fireCooldown -= dt;

        if (keys.has('arrowleft') || keys.has('a')) s.shipAngle -= 3.9 * dt;
        if (keys.has('arrowright') || keys.has('d')) s.shipAngle += 3.9 * dt;
        if (keys.has('arrowup') || keys.has('w')) {
          s.shipVx += Math.cos(s.shipAngle) * 290 * dt;
          s.shipVy += Math.sin(s.shipAngle) * 290 * dt;
        }
        // Subtle inertia damping
        const drag = Math.pow(0.45, dt);
        s.shipVx *= drag;
        s.shipVy *= drag;
        s.shipX = wrap(s.shipX + s.shipVx * dt, VIEW_W);
        s.shipY = wrap(s.shipY + s.shipVy * dt, VIEW_H);

        if (keys.has(' ') && s.fireCooldown <= 0) {
          s.shots.push({
            x: s.shipX + Math.cos(s.shipAngle) * 18,
            y: s.shipY + Math.sin(s.shipAngle) * 18,
            vx: Math.cos(s.shipAngle) * 520 + s.shipVx * 0.25,
            vy: Math.sin(s.shipAngle) * 520 + s.shipVy * 0.25,
            life: 1.0,
          });
          s.fireCooldown = 0.22;
          sfx.laser();
        }

        // Move asteroids
        for (const a of s.asteroids) {
          a.x = wrap(a.x + a.vx * dt, VIEW_W);
          a.y = wrap(a.y + a.vy * dt, VIEW_H);
          a.angle += a.spin * dt;
        }

        // Move shots & hit asteroids
        const spawned: Asteroid[] = [];
        const destroyed = new Set<Asteroid>();
        s.shots = s.shots.filter((sh) => {
          sh.x = wrap(sh.x + sh.vx * dt, VIEW_W);
          sh.y = wrap(sh.y + sh.vy * dt, VIEW_H);
          sh.life -= dt;
          if (sh.life <= 0) return false;
          for (const a of s.asteroids) {
            if (destroyed.has(a)) continue;
            if (Math.hypot(a.x - sh.x, a.y - sh.y) < a.r) {
              destroyed.add(a);
              addBurst(s, a.x, a.y);
              sfx.boom();
              s.score += a.r > 30 ? 20 : a.r > 18 ? 50 : 100;
              if (a.r > 16) {
                spawned.push(makeAsteroid(a.x, a.y, a.r * 0.56));
                spawned.push(makeAsteroid(a.x, a.y, a.r * 0.56));
              }
              return false;
            }
          }
          return true;
        });
        if (destroyed.size > 0) {
          s.asteroids = s.asteroids.filter((a) => !destroyed.has(a)).concat(spawned);
        }

        // Ship collision
        if (s.invuln <= 0) {
          for (const a of s.asteroids) {
            if (Math.hypot(a.x - s.shipX, a.y - s.shipY) < a.r + 10) {
              s.lives--;
              addBurst(s, s.shipX, s.shipY);
              sfx.crash();
              if (s.lives <= 0) {
                s.status = 'gameover';
              } else {
                s.shipX = VIEW_W / 2;
                s.shipY = VIEW_H / 2;
                s.shipVx = 0;
                s.shipVy = 0;
                s.invuln = 2.0;
              }
              break;
            }
          }
        }

        // Sparks
        s.sparks = s.sparks.filter((sp) => {
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt;
          return sp.life > 0;
        });

        // Next wave
        if (s.asteroids.length === 0) {
          s.wave++;
          s.score += 200;
          s.asteroids = spawnWave(s.wave);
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

      <div className="relative rounded-xl overflow-hidden shadow-md border border-slate-800 bg-[#0f1219]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block"
          aria-label="Asteroids vector space shooter"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Asteroids</h3>
            <p className="text-sm text-white/85 mt-1 max-w-sm">
              Drift through wrapping deep space, split incoming rock clusters, and hit Shift to hyperspace out of danger.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Launch Ship
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Ship Destroyed</p>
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

      <div className="flex items-center justify-between sm:hidden px-1">
        <div className="flex gap-1.5">
          <button type="button" onTouchStart={() => setTouchKey('arrowleft', true)} onTouchEnd={() => setTouchKey('arrowleft', false)} className="px-3 h-11 rounded-lg border border-line bg-surface text-xs font-medium">
            Turn L
          </button>
          <button type="button" onTouchStart={() => setTouchKey('arrowright', true)} onTouchEnd={() => setTouchKey('arrowright', false)} className="px-3 h-11 rounded-lg border border-line bg-surface text-xs font-medium">
            Turn R
          </button>
        </div>
        <div className="flex gap-1.5">
          <button type="button" onTouchStart={() => setTouchKey('arrowup', true)} onTouchEnd={() => setTouchKey('arrowup', false)} className="px-3.5 h-11 rounded-lg bg-ink text-white text-xs font-medium">
            Thrust
          </button>
          <button type="button" onTouchStart={() => setTouchKey(' ', true)} onTouchEnd={() => setTouchKey(' ', false)} className="px-4 h-11 rounded-lg bg-accent text-white text-xs font-medium">
            Fire
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A / D or ← / → to rotate · W / ↑ thrust · Space fire · Shift hyperspace jump
      </p>
    </div>
  );
}
