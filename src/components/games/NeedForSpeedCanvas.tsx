import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface NeedForSpeedCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 540;
const VIEW_H = 600;
const ROAD_X = 70;
const ROAD_W = 400;
const LANES = 4;
const LANE_W = ROAD_W / LANES;

interface TrafficCar {
  lane: number;
  y: number;
  speed: number;
  color: string;
  nearMissed: boolean;
}

interface Pickup {
  lane: number;
  y: number;
  kind: 'coin' | 'nitro';
  taken: boolean;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const TRAFFIC_COLORS = ['#3b82f6', '#e2e8f0', '#f59e0b', '#10b981', '#8b5cf6'];

function laneCenterX(lane: number): number {
  return ROAD_X + lane * LANE_W + LANE_W / 2;
}

export function NeedForSpeedCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: NeedForSpeedCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    speed: 140,
    nitro: 60,
    lives: 3,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  const keysRef = useRef<Set<string>>(new Set());
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const stateRef = useRef({
    px: laneCenterX(1),
    py: VIEW_H - 110,
    targetVx: 0,
    tilt: 0,
    roadOffset: 0,
    speed: 320,
    nitro: 60,
    boosting: false,
    score: 0,
    distance: 0,
    lives: 3,
    invuln: 0,
    spawnTimer: 0.7,
    pickupTimer: 1.2,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    traffic: [] as TrafficCar[],
    pickups: [] as Pickup[],
    popups: [] as Popup[],
    lastReportAt: 0,
    lastReportedScore: -1,
    finishedReported: false,
  });

  const resetRace = useCallback((startImmediately: boolean) => {
    const s = stateRef.current;
    s.px = laneCenterX(1);
    s.py = VIEW_H - 110;
    s.tilt = 0;
    s.roadOffset = 0;
    s.speed = 320;
    s.nitro = 60;
    s.boosting = false;
    s.score = 0;
    s.distance = 0;
    s.lives = 3;
    s.invuln = 0;
    s.spawnTimer = 0.7;
    s.pickupTimer = 1.2;
    s.traffic = [];
    s.pickups = [];
    s.popups = [];
    s.status = startImmediately ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.finishedReported = false;
    setHud({score: 0, speed: 140, nitro: 60, lives: 3, status: s.status});
  }, []);

  useEffect(() => {
    resetRace(false);
  }, [resetRace, resetKey]);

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
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D', ' ', 'Shift'].includes(e.key)) {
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

    const drawCar = (
      x: number,
      y: number,
      bodyColor: string,
      isPlayer: boolean,
      tilt = 0,
      boosting = false,
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);

      // Soft shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.roundRect(-21, -38, 46, 82, 11);
      ctx.fill();

      // Tires
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-25, -28, 7, 18);
      ctx.fillRect(18, -28, 7, 18);
      ctx.fillRect(-25, 14, 7, 18);
      ctx.fillRect(18, 14, 7, 18);

      // Body
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(-22, -40, 44, 80, 10);
      ctx.fill();

      // Windshield & cabin
      ctx.fillStyle = isPlayer ? '#0f172a' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-16, -20, 32, 42, 6);
      ctx.fill();

      // Racing stripe for player
      if (isPlayer) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(-3, -38, 6, 17);
        ctx.fillRect(-3, 22, 6, 16);
      }

      // Headlights & taillights
      if (isPlayer) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-17, -40, 9, 4);
        ctx.fillRect(8, -40, 9, 4);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-17, 36, 10, 4);
        ctx.fillRect(7, 36, 10, 4);
        if (boosting) {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(-12, 40);
          ctx.lineTo(-7, 62 + Math.random() * 14);
          ctx.lineTo(-2, 40);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(2, 40);
          ctx.lineTo(7, 62 + Math.random() * 14);
          ctx.lineTo(12, 40);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-17, 36, 9, 4);
        ctx.fillRect(8, 36, 9, 4);
      }

      ctx.restore();
    };

    const draw = () => {
      const s = stateRef.current;

      // Twilight shoulders
      ctx.fillStyle = '#141925';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Asphalt surface
      ctx.fillStyle = '#252b38';
      ctx.fillRect(ROAD_X, 0, ROAD_W, VIEW_H);

      // Shoulder curbs
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ROAD_X - 6, 0, 6, VIEW_H);
      ctx.fillRect(ROAD_X + ROAD_W, 0, 6, VIEW_H);

      // Roadside lamps glow strip
      for (let ly = (s.roadOffset % 160) - 160; ly < VIEW_H + 160; ly += 160) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.beginPath();
        ctx.arc(ROAD_X - 24, ly, 26, 0, Math.PI * 2);
        ctx.arc(ROAD_X + ROAD_W + 24, ly, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(ROAD_X - 24, ly, 4, 0, Math.PI * 2);
        ctx.arc(ROAD_X + ROAD_W + 24, ly, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dashed lane dividers
      ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
      for (let l = 1; l < LANES; l++) {
        const lx = ROAD_X + l * LANE_W - 2;
        for (let y = (s.roadOffset % 64) - 64; y < VIEW_H + 64; y += 64) {
          ctx.fillRect(lx, y, 4, 34);
        }
      }

      // Nitro speed lines
      if (s.boosting) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const sx = ROAD_X + 18 + ((i * 53 + Math.floor(s.roadOffset)) % (ROAD_W - 36));
          const sy = ((i * 97 + s.roadOffset * 2) % VIEW_H);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy + 52);
          ctx.stroke();
        }
      }

      // Pickups
      for (const p of s.pickups) {
        if (p.taken) continue;
        const px = laneCenterX(p.lane);
        if (p.kind === 'coin') {
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, p.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#0ea5e9';
          ctx.beginPath();
          ctx.roundRect(px - 10, p.y - 16, 20, 32, 6);
          ctx.fill();
          ctx.fillStyle = '#e0f2fe';
          ctx.font = '700 12px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('N', px, p.y + 1);
        }
      }

      // Traffic cars
      for (const car of s.traffic) {
        drawCar(laneCenterX(car.lane), car.y, car.color, false);
      }

      // Player car
      if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
        drawCar(s.px, s.py, '#dc2626', true, s.tilt, s.boosting);
      }

      // Floating popups
      ctx.font = '700 14px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      for (const pop of s.popups) {
        ctx.fillStyle = pop.color;
        ctx.globalAlpha = Math.min(1, pop.life);
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const keys = keysRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

        const left = keys.has('arrowleft') || keys.has('a');
        const right = keys.has('arrowright') || keys.has('d');
        const wantBoost = keys.has(' ') || keys.has('shift');

        if (wantBoost && s.nitro > 4) {
          if (!s.boosting) sfx.nitro();
          s.boosting = true;
          s.nitro = Math.max(0, s.nitro - 38 * dt);
        } else {
          s.boosting = false;
          s.nitro = Math.min(100, s.nitro + 5 * dt);
        }

        const baseSpeed = 320 + Math.min(260, s.distance * 0.015);
        s.speed = s.boosting ? baseSpeed + 220 : baseSpeed;
        s.roadOffset += s.speed * dt;
        s.distance += s.speed * dt;
        s.score += Math.round((s.boosting ? 26 : 12) * dt);

        // Smooth steering
        const steerSpeed = s.boosting ? 380 : 320;
        if (left) {
          s.px -= steerSpeed * dt;
          s.tilt += (-0.11 - s.tilt) * Math.min(1, dt * 12);
        } else if (right) {
          s.px += steerSpeed * dt;
          s.tilt += (0.11 - s.tilt) * Math.min(1, dt * 12);
        } else {
          s.tilt += (0 - s.tilt) * Math.min(1, dt * 12);
        }
        s.px = Math.max(ROAD_X + 28, Math.min(ROAD_X + ROAD_W - 28, s.px));

        // Spawn traffic cars cleanly without blocking all 4 lanes
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const lane = Math.floor(Math.random() * LANES);
          const blocked = s.traffic.some((t) => t.lane === lane && t.y < 140);
          if (!blocked) {
            s.traffic.push({
              lane,
              y: -90,
              speed: 140 + Math.random() * 80,
              color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
              nearMissed: false,
            });
          }
          s.spawnTimer = Math.max(0.42, 1.05 - s.distance * 0.00004);
        }

        // Spawn pickups
        s.pickupTimer -= dt;
        if (s.pickupTimer <= 0) {
          const lane = Math.floor(Math.random() * LANES);
          s.pickups.push({
            lane,
            y: -40,
            kind: Math.random() < 0.28 ? 'nitro' : 'coin',
            taken: false,
          });
          s.pickupTimer = 1.6 + Math.random() * 1.4;
        }

        // Update pickups
        for (const p of s.pickups) {
          p.y += s.speed * dt;
          if (!p.taken && Math.hypot(laneCenterX(p.lane) - s.px, p.y - s.py) < 36) {
            p.taken = true;
            if (p.kind === 'coin') {
              s.score += 50;
              s.popups.push({x: s.px, y: s.py - 36, text: '+50', color: '#facc15', life: 0.7});
              sfx.coin();
            } else {
              s.nitro = Math.min(100, s.nitro + 38);
              s.score += 25;
              s.popups.push({x: s.px, y: s.py - 36, text: 'NITRO +38', color: '#38bdf8', life: 0.8});
              sfx.powerUp();
            }
          }
        }
        s.pickups = s.pickups.filter((p) => !p.taken && p.y < VIEW_H + 50);

        // Update traffic & collisions
        for (const car of s.traffic) {
          car.y += (s.speed - car.speed) * dt;
          const cx = laneCenterX(car.lane);
          const dx = Math.abs(cx - s.px);
          const dy = Math.abs(car.y - s.py);

          if (dx < 36 && dy < 70 && s.invuln <= 0) {
            s.lives--;
            s.invuln = 1.6;
            s.boosting = false;
            sfx.crash();
            s.popups.push({x: s.px, y: s.py - 40, text: 'CRASH', color: '#f87171', life: 0.9});
            if (s.lives <= 0) {
              s.status = 'gameover';
            }
          } else if (!car.nearMissed && car.y > s.py + 50 && dx < 72 && dy < 95) {
            car.nearMissed = true;
            s.score += 75;
            s.nitro = Math.min(100, s.nitro + 12);
            s.popups.push({x: s.px, y: s.py - 44, text: 'NEAR MISS +75', color: '#4ade80', life: 0.8});
            sfx.drillHit();
          }
        }
        s.traffic = s.traffic.filter((c) => c.y < VIEW_H + 120);

        // Popups
        s.popups = s.popups.filter((p) => {
          p.y -= 48 * dt;
          p.life -= dt;
          return p.life > 0;
        });

        const roundedScore = Math.floor(s.score);
        if (roundedScore !== s.lastReportedScore || s.status === 'gameover') {
          s.lastReportedScore = roundedScore;
          setHud({
            score: roundedScore,
            speed: Math.round(s.speed * 0.44),
            nitro: Math.round(s.nitro),
            lives: s.lives,
            status: s.status,
          });
          if (s.status === 'gameover') {
            if (!s.finishedReported) {
              s.finishedReported = true;
              s.lastReportAt = now;
              onProgressRef.current?.(roundedScore, 0, true);
            }
          } else if (now - s.lastReportAt > 450) {
            s.lastReportAt = now;
            onProgressRef.current?.(roundedScore, s.lives, false);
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
    <div className="w-full max-w-[540px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between gap-4 text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>{hud.speed} km/h</span>
        <span>Nitro: <strong className="text-sky-600">{hud.nitro}%</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-slate-800 bg-[#141925]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block"
          aria-label="Need for Speed highway racer"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Need for Speed</h3>
            <p className="text-sm text-white/85 mt-1 max-w-xs">
              Weave through twilight highway traffic, thread close near-misses, and fire nitro boosts.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Race
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Wrecked</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <button
              type="button"
              onClick={() => resetRace(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Race Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Touch controls */}
      <div className="flex items-center justify-between sm:hidden px-2">
        <div className="flex gap-2">
          <button
            type="button"
            onTouchStart={() => setTouchKey('arrowleft', true)}
            onTouchEnd={() => setTouchKey('arrowleft', false)}
            aria-label="Steer left"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onTouchStart={() => setTouchKey('arrowright', true)}
            onTouchEnd={() => setTouchKey('arrowright', false)}
            aria-label="Steer right"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
        <button
          type="button"
          onTouchStart={() => setTouchKey(' ', true)}
          onTouchEnd={() => setTouchKey(' ', false)}
          className="px-6 h-12 rounded-lg bg-sky-600 text-white text-sm font-medium active:bg-sky-700"
        >
          Nitro
        </button>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A / D or ← / → to steer · Hold Space or Shift for Nitro Boost
      </p>
    </div>
  );
}
