import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface DoodleJumpCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 460;
const VIEW_H = 540;
const PLAT_W = 72;
const PLAT_H = 14;
const GRAVITY = 940;
const JUMP_VY = -515;
const SPRING_VY = -820;

type PlatKind = 'solid' | 'moving' | 'fragile';

interface Platform {
  x: number;
  y: number;
  w: number;
  kind: PlatKind;
  vx: number;
  spring: boolean;
  broken: boolean;
}

function makeInitialPlatforms(): Platform[] {
  const plats: Platform[] = [
    {x: VIEW_W / 2 - 48, y: VIEW_H - 42, w: 96, kind: 'solid', vx: 0, spring: false, broken: false},
  ];
  for (let y = VIEW_H - 110; y > -60; y -= 62) {
    plats.push(spawnPlatform(y, 0));
  }
  return plats;
}

function spawnPlatform(y: number, score: number): Platform {
  const roll = Math.random();
  const moveChance = Math.min(0.42, 0.1 + score / 2600);
  const fragileChance = Math.min(0.28, 0.08 + score / 3200);
  let kind: PlatKind = 'solid';
  if (roll < moveChance) kind = 'moving';
  else if (roll < moveChance + fragileChance) kind = 'fragile';
  const x = 16 + Math.random() * (VIEW_W - PLAT_W - 32);
  const vx = kind === 'moving' ? (Math.random() < 0.5 ? -1 : 1) * (65 + Math.random() * 55) : 0;
  const spring = kind !== 'fragile' && Math.random() < 0.14;
  return {x, y, w: PLAT_W, kind, vx, spring, broken: false};
}

export function DoodleJumpCanvas({paused = false, resetKey = 0, onProgress}: DoodleJumpCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    best: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const keysRef = useRef({left: false, right: false});

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_doodle_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const saveBest = (score: number) => {
    if (score > loadBest()) {
      try {
        window.localStorage.setItem('playcraft_doodle_best', String(score));
      } catch {
        // ignore storage errors
      }
    }
  };

  const stateRef = useRef({
    px: VIEW_W / 2,
    py: VIEW_H - 90,
    vx: 0,
    vy: JUMP_VY,
    facing: 1,
    squash: 0,
    maxHeight: 0,
    bonus: 0,
    score: 0,
    platforms: makeInitialPlatforms(),
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.px = VIEW_W / 2;
    s.py = VIEW_H - 90;
    s.vx = 0;
    s.vy = JUMP_VY;
    s.facing = 1;
    s.squash = 0;
    s.maxHeight = 0;
    s.bonus = 0;
    s.score = 0;
    s.platforms = makeInitialPlatforms();
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.finishedReported = false;
    setHud({score: 0, best: loadBest(), status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        keysRef.current.left = true;
        if (stateRef.current.status === 'ready') stateRef.current.status = 'playing';
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        keysRef.current.right = true;
        if (stateRef.current.status === 'ready') stateRef.current.status = 'playing';
      } else if (e.key === ' ' && stateRef.current.status === 'ready') {
        e.preventDefault();
        stateRef.current.status = 'playing';
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = () => {
      const s = stateRef.current;

      // Graph-paper notebook background
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1;
      for (let x = 0; x < VIEW_W; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, VIEW_H);
        ctx.stroke();
      }
      for (let y = 0; y < VIEW_H; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(VIEW_W, y);
        ctx.stroke();
      }

      // Platforms
      for (const p of s.platforms) {
        if (p.broken) continue;
        if (p.kind === 'solid') ctx.fillStyle = '#22c55e';
        else if (p.kind === 'moving') ctx.fillStyle = '#0ea5e9';
        else ctx.fillStyle = '#d97706';

        ctx.strokeStyle = p.kind === 'solid' ? '#15803d' : p.kind === 'moving' ? '#0369a1' : '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, PLAT_H, 6);
        ctx.fill();
        ctx.stroke();

        if (p.kind === 'fragile') {
          ctx.beginPath();
          ctx.moveTo(p.x + p.w * 0.45, p.y);
          ctx.lineTo(p.x + p.w * 0.55, p.y + PLAT_H);
          ctx.stroke();
        }

        if (p.spring) {
          const sx = p.x + p.w / 2;
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx - 10, p.y - 8, 20, 8);
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(sx - 10, p.y - 8, 20, 8);
        }
      }

      // Jumper character
      const sy = 1 - s.squash * 0.2;
      const sx = 1 + s.squash * 0.16;
      ctx.save();
      ctx.translate(s.px, s.py);
      ctx.scale(s.facing * sx, sy);

      // Feet
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-10, 14, 7, 6);
      ctx.fillRect(3, 14, 7, 6);

      // Body
      ctx.fillStyle = '#84cc16';
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -18, 28, 34, [14, 14, 6, 6]);
      ctx.fill();
      ctx.stroke();

      // Snout
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.roundRect(10, -8, 12, 8, 4);
      ctx.fill();
      ctx.stroke();

      // Striped tunic
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(-13, 3, 26, 12);

      // Eyes
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -6, 2.6, 0, Math.PI * 2);
      ctx.arc(7, -6, 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status !== 'gameover') {
        if (s.squash > 0) s.squash = Math.max(0, s.squash - dt * 5);

        // Move platforms
        for (const p of s.platforms) {
          if (p.kind === 'moving') {
            p.x += p.vx * dt;
            if (p.x < 10) {
              p.x = 10;
              p.vx = Math.abs(p.vx);
            } else if (p.x + p.w > VIEW_W - 10) {
              p.x = VIEW_W - 10 - p.w;
              p.vx = -Math.abs(p.vx);
            }
          }
        }

        if (s.status === 'ready') {
          s.py = VIEW_H - 96 + Math.sin(now * 0.006) * 26;
        } else if (s.status === 'playing') {
          const accel = 1650;
          const maxVx = 310;
          if (keysRef.current.left && !keysRef.current.right) {
            s.vx = Math.max(-maxVx, s.vx - accel * dt);
            s.facing = -1;
          } else if (keysRef.current.right && !keysRef.current.left) {
            s.vx = Math.min(maxVx, s.vx + accel * dt);
            s.facing = 1;
          } else {
            s.vx *= Math.pow(0.08, dt);
          }

          s.px += s.vx * dt;
          if (s.px < -12) s.px = VIEW_W + 12;
          else if (s.px > VIEW_W + 12) s.px = -12;

          const prevBottom = s.py + 18;
          s.vy += GRAVITY * dt;
          s.py += s.vy * dt;
          const nextBottom = s.py + 18;

          // Land on platforms while falling
          if (s.vy > 0) {
            for (const p of s.platforms) {
              if (p.broken) continue;
              const withinX = s.px + 12 >= p.x && s.px - 12 <= p.x + p.w;
              if (withinX && prevBottom <= p.y + 8 && nextBottom >= p.y) {
                if (p.kind === 'fragile') {
                  p.broken = true;
                  s.vy = JUMP_VY * 0.92;
                  sfx.brick();
                } else if (p.spring) {
                  s.vy = SPRING_VY;
                  s.bonus += 40;
                  sfx.spring();
                } else {
                  s.vy = JUMP_VY;
                  sfx.hop();
                }
                s.squash = 1;
                break;
              }
            }
          }

          // Scroll camera upward
          if (s.py < VIEW_H * 0.42) {
            const shift = VIEW_H * 0.42 - s.py;
            s.py += shift;
            s.maxHeight += shift;
            for (const p of s.platforms) {
              p.y += shift;
            }
            s.platforms = s.platforms.filter((p) => p.y < VIEW_H + 30);
            let highestY = s.platforms.reduce((min, p) => Math.min(min, p.y), VIEW_H);
            while (highestY > -60) {
              const gap = 54 + Math.min(34, s.score / 85) + Math.random() * 18;
              highestY -= gap;
              s.platforms.push(spawnPlatform(highestY, s.score));
            }
          }

          s.score = Math.floor(s.maxHeight / 8) + s.bonus;
          let ended = false;
          if (s.py > VIEW_H + 40) {
            s.status = 'gameover';
            saveBest(s.score);
            sfx.hurt();
            ended = true;
          }

          if (s.score !== s.lastReportedScore || ended) {
            s.lastReportedScore = s.score;
            setHud({
              score: s.score,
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
              onProgressRef.current?.(s.score, 1, false);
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
    <div className="w-full max-w-[460px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Altitude: <strong className="text-ink">{hud.score}</strong></span>
        <span>Best: <strong className="text-ink">{hud.best}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-stone-300 bg-[#fefce8]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block touch-none"
          aria-label="Doodle Jump game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-stone-900/35 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Doodle Jump</h3>
            <p className="text-sm text-white/95 mt-1 max-w-xs">
              Bounce higher across solid, moving, and spring platforms. Wrap across left and right edges!
            </p>
            <button
              type="button"
              onClick={() => {
                stateRef.current.status = 'playing';
                setHud((h) => ({...h, status: 'playing'}));
              }}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Jumping
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/58 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Fallen</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} pts
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Best: {hud.best}</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Jump Again</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:hidden">
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.left = true;
            if (stateRef.current.status === 'ready') stateRef.current.status = 'playing';
          }}
          onPointerUp={() => {
            keysRef.current.left = false;
          }}
          onPointerLeave={() => {
            keysRef.current.left = false;
          }}
          aria-label="Steer left"
          className="py-3 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.right = true;
            if (stateRef.current.status === 'ready') stateRef.current.status = 'playing';
          }}
          onPointerUp={() => {
            keysRef.current.right = false;
          }}
          onPointerLeave={() => {
            keysRef.current.right = false;
          }}
          aria-label="Steer right"
          className="py-3 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      <p className="text-xs text-ink-muted text-center">
        Use A / D or Left / Right Arrow keys to steer — edges wrap around
      </p>
    </div>
  );
}
