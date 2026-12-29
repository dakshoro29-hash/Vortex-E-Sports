import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface SonicCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 800;
const VIEW_H = 440;
const BASE_GROUND = 368;
const WORLD_W = 3600;
const GOAL_X = 3380;

interface Ring {
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  taken: boolean;
  scatter?: number;
}

interface SpringPad {
  x: number;
  y: number;
  power: number;
  bounceAnim: number;
}

interface Badnik {
  x: number;
  y: number;
  vx: number;
  minX: number;
  maxX: number;
  alive: boolean;
}

interface BoostPad {
  x: number;
  y: number;
}

function getTerrainY(x: number): number {
  // Smooth Green Hill rolling slopes + subtle pit gaps
  if (x > 1360 && x < 1470) return 560; // canyon jump with spring
  if (x > 2560 && x < 2670) return 560;
  let y = BASE_GROUND;
  if (x >= 450 && x <= 900) {
    y -= Math.sin(((x - 450) / 450) * Math.PI) * 58;
  } else if (x >= 1680 && x <= 2120) {
    y -= Math.sin(((x - 1680) / 440) * Math.PI) * 72;
  } else if (x >= 2820 && x <= 3200) {
    y -= Math.sin(((x - 2820) / 380) * Math.PI) * 46;
  }
  return y;
}

function createCourse() {
  const rings: Ring[] = [];
  const addArc = (startX: number, count: number, spacing: number, lift = 36, arcH = 0) => {
    for (let i = 0; i < count; i++) {
      const rx = startX + i * spacing;
      const t = count > 1 ? i / (count - 1) : 0.5;
      rings.push({
        x: rx,
        y: Math.min(BASE_GROUND - 30, getTerrainY(rx)) - lift - Math.sin(t * Math.PI) * arcH,
        taken: false,
      });
    }
  };
  addArc(180, 6, 38, 36);
  addArc(510, 8, 42, 42, 24);
  addArc(1050, 5, 42, 34);
  addArc(1320, 6, 36, 95, 58);
  addArc(1740, 8, 42, 42, 22);
  addArc(2260, 5, 40, 36);
  addArc(2520, 6, 36, 100, 60);
  addArc(2860, 7, 42, 40, 20);

  const springs: SpringPad[] = [
    {x: 1320, y: getTerrainY(1320) - 14, power: 680, bounceAnim: 0},
    {x: 2515, y: getTerrainY(2515) - 14, power: 700, bounceAnim: 0},
  ];

  const boosts: BoostPad[] = [
    {x: 340, y: getTerrainY(340) - 8},
    {x: 1580, y: getTerrainY(1580) - 8},
    {x: 2740, y: getTerrainY(2740) - 8},
  ];

  const badniks: Badnik[] = [
    {x: 780, y: getTerrainY(780) - 26, vx: -75, minX: 640, maxX: 960, alive: true},
    {x: 1180, y: getTerrainY(1180) - 26, vx: 80, minX: 1020, maxX: 1290, alive: true},
    {x: 1960, y: getTerrainY(1960) - 26, vx: -85, minX: 1740, maxX: 2200, alive: true},
    {x: 2380, y: getTerrainY(2380) - 26, vx: 82, minX: 2230, maxX: 2490, alive: true},
    {x: 3020, y: getTerrainY(3020) - 26, vx: -88, minX: 2840, maxX: 3260, alive: true},
  ];

  return {rings, springs, boosts, badniks};
}

export function SonicCanvas({paused = false, resetKey = 0, onProgress}: SonicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({score: 0, rings: 0, lives: 3, time: 0, status: 'ready' as 'ready' | 'playing' | 'cleared' | 'gameover'});

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  const keysRef = useRef<Set<string>>(new Set());
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const stateRef = useRef({
    px: 70,
    py: BASE_GROUND - 34,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    spinning: false,
    dashCooldown: 0,
    invuln: 0,
    camX: 0,
    score: 0,
    ringCount: 0,
    lives: 3,
    elapsed: 0,
    status: 'ready' as 'ready' | 'playing' | 'cleared' | 'gameover',
    rings: [] as Ring[],
    springs: [] as SpringPad[],
    boosts: [] as BoostPad[],
    badniks: [] as Badnik[],
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedRings: -1,
    finishedReported: false,
  });

  const respawn = useCallback(() => {
    const s = stateRef.current;
    s.px = Math.max(70, s.px - 220);
    if (getTerrainY(s.px) > 500) s.px = 70;
    s.py = getTerrainY(s.px) - 36;
    s.vx = 0;
    s.vy = 0;
    s.invuln = 1.5;
  }, []);

  const resetCourse = useCallback((autoStart: boolean) => {
    const c = createCourse();
    const s = stateRef.current;
    s.rings = c.rings;
    s.springs = c.springs;
    s.boosts = c.boosts;
    s.badniks = c.badniks;
    s.px = 70;
    s.py = BASE_GROUND - 34;
    s.vx = 0;
    s.vy = 0;
    s.facing = 1;
    s.grounded = true;
    s.spinning = false;
    s.dashCooldown = 0;
    s.invuln = 0;
    s.camX = 0;
    s.score = 0;
    s.ringCount = 0;
    s.lives = 3;
    s.elapsed = 0;
    s.status = autoStart ? 'playing' : 'ready';
    s.lastReportedScore = -1;
    s.lastReportedRings = -1;
    s.finishedReported = false;
    setHud({score: 0, rings: 0, lives: 3, time: 0, status: s.status});
  }, []);

  useEffect(() => {
    resetCourse(false);
  }, [resetCourse, resetKey]);

  const startGame = () => {
    const s = stateRef.current;
    if (s.status === 'ready') {
      s.status = 'playing';
      setHud((h) => ({...h, status: 'playing'}));
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'w', 'W', 'a', 'A', 's', 'S', 'd', 'D', 'Shift'].includes(e.key)) {
        e.preventDefault();
        keysRef.current.add(e.key.toLowerCase());
        if (stateRef.current.status === 'ready') startGame();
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
      if (stateRef.current.status === 'ready') startGame();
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

    const draw = () => {
      const s = stateRef.current;
      const cx = s.camX;

      // Vibrant sunlit sky
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#1e6bd6');
      sky.addColorStop(0.65, '#68b5f5');
      sky.addColorStop(1, '#c8e9ff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Distant emerald mountains
      ctx.fillStyle = '#257c5e';
      for (let i = 0; i < 6; i++) {
        const mx = i * 320 - cx * 0.25;
        ctx.beginPath();
        ctx.moveTo(mx, VIEW_H);
        ctx.lineTo(mx + 140, 210);
        ctx.lineTo(mx + 280, VIEW_H);
        ctx.closePath();
        ctx.fill();
      }

      ctx.save();
      ctx.translate(-cx, 0);

      // Decorative palm trees & background loop ring arch
      ctx.strokeStyle = '#1f5e3e';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(1050, BASE_GROUND - 82, 82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(1050, BASE_GROUND - 82, 82, 0, Math.PI * 2);
      ctx.stroke();

      // Checkered Green Hill terrain
      for (let x = Math.floor(cx / 32) * 32 - 32; x < cx + VIEW_W + 64; x += 32) {
        if (x < 0 || x > WORLD_W) continue;
        const ty = getTerrainY(x);
        if (ty > 500) continue;
        for (let row = 0; row < 5; row++) {
          ctx.fillStyle = (Math.floor(x / 32) + row) % 2 === 0 ? '#7a4424' : '#9c5c33';
          ctx.fillRect(x, ty + 14 + row * 28, 33, 29);
        }
        ctx.fillStyle = '#15803d';
        ctx.fillRect(x, ty, 33, 16);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x, ty, 33, 6);
      }

      // Boost pads
      for (const bp of s.boosts) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(bp.x - 20, bp.y, 40, 8);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(bp.x - 6, bp.y - 2);
        ctx.lineTo(bp.x + 12, bp.y + 4);
        ctx.lineTo(bp.x - 6, bp.y + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Spring pads
      for (const sp of s.springs) {
        const lift = sp.bounceAnim * 10;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(sp.x - 16, sp.y + 8 - lift * 0.4, 32, 8);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(sp.x - 20, sp.y - lift, 40, 10);
      }

      // Spinning golden rings
      const rxScale = 0.42 + 0.58 * Math.abs(Math.cos(performance.now() * 0.006));
      for (const ring of s.rings) {
        if (ring.taken) continue;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, 10 * rxScale, 11, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Badnik robots
      for (const b of s.badniks) {
        if (!b.alive) continue;
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(b.x + 14, b.y + 14, 14, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(b.x + 2, b.y + 14, 24, 10);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(b.x + 6, b.y + 8, 5, 5);
        ctx.fillRect(b.x + 17, b.y + 8, 5, 5);
      }

      // Goal Signpost
      ctx.fillStyle = '#64748b';
      ctx.fillRect(GOAL_X, getTerrainY(GOAL_X) - 96, 8, 96);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(GOAL_X + 4, getTerrainY(GOAL_X) - 96, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOAL', GOAL_X + 4, getTerrainY(GOAL_X) - 96);

      // Speedster hero (cobalt ball when spinning/jumping, brisk runner on ground)
      if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
        const hx = s.px + 14;
        const hy = s.py + 18;
        if (s.spinning || !s.grounded) {
          ctx.fillStyle = '#1d4ed8';
          ctx.beginPath();
          ctx.arc(hx, hy, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 3;
          const spinAng = performance.now() * 0.025 * s.facing;
          ctx.beginPath();
          ctx.arc(hx, hy, 11, spinAng, spinAng + Math.PI * 1.15);
          ctx.stroke();
        } else {
          ctx.save();
          ctx.translate(hx, hy);
          ctx.scale(s.facing, 1);
          // Blue body & quills
          ctx.fillStyle = '#1d4ed8';
          ctx.beginPath();
          ctx.arc(0, -6, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-8, -14);
          ctx.lineTo(-22, -10);
          ctx.lineTo(-10, -2);
          ctx.fill();
          // Face patch
          ctx.fillStyle = '#fde6c4';
          ctx.beginPath();
          ctx.arc(6, -4, 6, 0, Math.PI * 2);
          ctx.fill();
          // Eye
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(4, -11, 5, 7);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(6, -9, 2.5, 4);
          // Fast red sneakers
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-10, 10, 12, 7);
          ctx.fillRect(2, 10, 12, 7);
          ctx.restore();
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const keys = keysRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        s.elapsed += dt;
        if (s.invuln > 0) s.invuln -= dt;
        if (s.dashCooldown > 0) s.dashCooldown -= dt;

        const left = keys.has('arrowleft') || keys.has('a');
        const right = keys.has('arrowright') || keys.has('d');
        const jump = keys.has(' ') || keys.has('arrowup') || keys.has('w');
        const dash = keys.has('shift') || keys.has('arrowdown') || keys.has('s');

        const maxSpd = s.spinning ? 520 : 390;
        if (dash && s.dashCooldown <= 0 && s.grounded) {
          s.spinning = true;
          s.vx = s.facing * 520;
          s.dashCooldown = 0.7;
          sfx.spring();
        }

        if (right) {
          s.vx = Math.min(maxSpd, s.vx + 720 * dt);
          s.facing = 1;
        } else if (left) {
          s.vx = Math.max(-maxSpd, s.vx - 720 * dt);
          s.facing = -1;
        } else {
          s.vx *= Math.pow(0.06, dt);
          if (Math.abs(s.vx) < 25) {
            s.vx = 0;
            s.spinning = false;
          }
        }
        if (Math.abs(s.vx) < 180) s.spinning = false;

        if (jump && s.grounded) {
          s.vy = -520;
          s.grounded = false;
          sfx.jump();
        }

        s.vy += 1220 * dt;
        s.px = Math.max(0, Math.min(WORLD_W - 28, s.px + s.vx * dt));
        s.py += s.vy * dt;

        const groundY = getTerrainY(s.px + 14);
        if (groundY < 500 && s.py + 34 >= groundY && s.vy >= 0 && s.py + 34 - s.vy * dt <= groundY + 26) {
          s.py = groundY - 34;
          s.vy = 0;
          s.grounded = true;
        } else {
          s.grounded = false;
        }

        // Pit fall
        if (s.py > VIEW_H + 70) {
          s.lives--;
          sfx.hurt();
          if (s.lives <= 0) {
            s.status = 'gameover';
          } else {
            respawn();
          }
        }

        // Boost pads
        for (const bp of s.boosts) {
          if (Math.abs(s.px + 14 - bp.x) < 26 && Math.abs(s.py + 34 - bp.y) < 24) {
            s.vx = 560;
            s.facing = 1;
            s.spinning = true;
            sfx.spring();
          }
        }

        // Springs
        for (const sp of s.springs) {
          if (sp.bounceAnim > 0) sp.bounceAnim = Math.max(0, sp.bounceAnim - dt * 5);
          if (Math.abs(s.px + 14 - sp.x) < 26 && Math.abs(s.py + 34 - sp.y) < 20 && s.vy >= 0) {
            s.vy = -sp.power;
            s.grounded = false;
            sp.bounceAnim = 1;
            sfx.spring();
          }
        }

        // Rings (including scattered rings)
        for (const ring of s.rings) {
          if (ring.taken) continue;
          if (ring.scatter) {
            ring.scatter -= dt;
            ring.x += (ring.vx ?? 0) * dt;
            ring.y += (ring.vy ?? 0) * dt;
            ring.vy = (ring.vy ?? 0) + 600 * dt;
            const rt = getTerrainY(ring.x);
            if (ring.y > rt - 10) {
              ring.y = rt - 10;
              ring.vy = -Math.abs(ring.vy) * 0.5;
            }
            if (ring.scatter <= 0) ring.taken = true;
          }
          if (Math.hypot(ring.x - (s.px + 14), ring.y - (s.py + 18)) < 26 && (!ring.scatter || ring.scatter < 2.2)) {
            ring.taken = true;
            s.ringCount++;
            s.score += 25;
            sfx.coin();
          }
        }

        // Badniks
        for (const b of s.badniks) {
          if (!b.alive) continue;
          b.x += b.vx * dt;
          if (b.x < b.minX || b.x > b.maxX) b.vx *= -1;
          b.y = getTerrainY(b.x + 14) - 26;
          if (Math.hypot(b.x + 14 - (s.px + 14), b.y + 14 - (s.py + 18)) < 28) {
            if (!s.grounded || s.spinning) {
              b.alive = false;
              s.vy = -340;
              s.score += 150;
              sfx.capture();
            } else if (s.invuln <= 0) {
              sfx.hurt();
              s.invuln = 1.6;
              if (s.ringCount > 0) {
                const drop = Math.min(8, s.ringCount);
                for (let k = 0; k < drop; k++) {
                  const ang = -Math.PI * 0.85 + (k / Math.max(1, drop - 1)) * Math.PI * 0.7;
                  s.rings.push({
                    x: s.px + 14,
                    y: s.py + 10,
                    vx: Math.cos(ang) * 180,
                    vy: Math.sin(ang) * 260,
                    taken: false,
                    scatter: 2.6,
                  });
                }
                s.ringCount = 0;
              } else {
                s.lives--;
                if (s.lives <= 0) {
                  s.status = 'gameover';
                } else {
                  respawn();
                }
              }
            }
          }
        }

        // Goal check
        if (s.px >= GOAL_X) {
          const timeBonus = Math.max(0, Math.round((60 - s.elapsed) * 20));
          s.score += 1000 + s.ringCount * 50 + timeBonus;
          s.status = 'cleared';
          sfx.win();
        }

        const targetCam = Math.max(0, Math.min(WORLD_W - VIEW_W, s.px - VIEW_W * 0.34));
        s.camX += (targetCam - s.camX) * Math.min(1, dt * 10);

        if (
          s.score !== s.lastReportedScore ||
          s.ringCount !== s.lastReportedRings ||
          s.status !== 'playing' ||
          Math.floor(s.elapsed * 2) !== Math.floor((s.elapsed - dt) * 2)
        ) {
          s.lastReportedScore = s.score;
          s.lastReportedRings = s.ringCount;
          setHud({
            score: s.score,
            rings: s.ringCount,
            lives: s.lives,
            time: Math.floor(s.elapsed),
            status: s.status,
          });
          if (s.status !== 'playing') {
            if (!s.finishedReported) {
              s.finishedReported = true;
              s.lastReportAt = now;
              onProgressRef.current?.(s.score, s.lives, true);
            }
          } else if (now - s.lastReportAt > 450) {
            s.lastReportAt = now;
            onProgressRef.current?.(s.score, s.lives, false);
          }
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [respawn]);

  return (
    <div className="w-full max-w-[740px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Rings: <strong className="text-ink">{hud.rings}</strong></span>
        <span>Time: <strong className="text-ink">{hud.time}s</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-sky-300">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block"
          aria-label="Sonic speed platformer"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/38 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Sonic</h3>
            <p className="text-sm text-white/85 mt-1 max-w-sm">
              Sprint across Green Hill, grab golden rings, bounce off springs, and spin-dash through bots to the goal post.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Run
            </button>
          </div>
        )}

        {(hud.status === 'cleared' || hud.status === 'gameover') && (
          <div className="absolute inset-0 bg-black/58 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">
              {hud.status === 'cleared' ? 'Zone Clear!' : 'Game Over'}
            </p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">
              {hud.rings} rings · {hud.time}s
            </p>
            <button
              type="button"
              onClick={() => resetCourse(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Mobile touch buttons */}
      <div className="flex items-center justify-between sm:hidden px-2">
        <div className="flex gap-2">
          <button
            type="button"
            onTouchStart={() => setTouchKey('arrowleft', true)}
            onTouchEnd={() => setTouchKey('arrowleft', false)}
            aria-label="Move left"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onTouchStart={() => setTouchKey('arrowright', true)}
            onTouchEnd={() => setTouchKey('arrowright', false)}
            aria-label="Move right"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onTouchStart={() => setTouchKey('shift', true)}
            onTouchEnd={() => setTouchKey('shift', false)}
            className="px-4 h-12 rounded-lg bg-ink text-white text-sm font-medium"
          >
            Dash
          </button>
          <button
            type="button"
            onTouchStart={() => setTouchKey(' ', true)}
            onTouchEnd={() => setTouchKey(' ', false)}
            className="px-5 h-12 rounded-lg bg-accent text-white text-sm font-medium"
          >
            Jump
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A / D or Arrows to run · Space / W / ↑ to jump · Shift or S / ↓ to Spin-Dash
      </p>
    </div>
  );
}
