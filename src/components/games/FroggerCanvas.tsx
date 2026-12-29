import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface FroggerCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const COLS = 13;
const ROWS = 13;
const CELL = 40;
const VIEW_W = COLS * CELL; // 520
const VIEW_H = ROWS * CELL; // 520
const HOME_COLS = [1, 4, 6, 8, 11];

interface LaneItem {
  x: number;
  w: number;
  color: string;
  accent?: string;
  kind: 'car' | 'truck' | 'racer' | 'log' | 'turtle';
  divePhase?: number;
}

interface LaneDef {
  row: number;
  speed: number; // px/s (signed)
  type: 'road' | 'river';
  items: LaneItem[];
}

function buildLanes(level: number): LaneDef[] {
  const mult = 1 + (level - 1) * 0.14;
  return [
    {
      row: 1,
      speed: 62 * mult,
      type: 'river',
      items: [
        {x: 10, w: 120, color: '#925c36', kind: 'log'},
        {x: 240, w: 140, color: '#854d27', kind: 'log'},
        {x: 450, w: 110, color: '#925c36', kind: 'log'},
      ],
    },
    {
      row: 2,
      speed: -78 * mult,
      type: 'river',
      items: [
        {x: 40, w: 80, color: '#16a34a', kind: 'turtle', divePhase: 0.4},
        {x: 210, w: 80, color: '#16a34a', kind: 'turtle', divePhase: 2.8},
        {x: 390, w: 80, color: '#16a34a', kind: 'turtle', divePhase: 5.1},
      ],
    },
    {
      row: 3,
      speed: 96 * mult,
      type: 'river',
      items: [
        {x: 20, w: 160, color: '#784421', kind: 'log'},
        {x: 280, w: 150, color: '#8c532c', kind: 'log'},
      ],
    },
    {
      row: 4,
      speed: -64 * mult,
      type: 'river',
      items: [
        {x: 30, w: 110, color: '#925c36', kind: 'log'},
        {x: 230, w: 110, color: '#7c4724', kind: 'log'},
        {x: 420, w: 110, color: '#925c36', kind: 'log'},
      ],
    },
    {
      row: 5,
      speed: 82 * mult,
      type: 'river',
      items: [
        {x: 60, w: 76, color: '#15803d', kind: 'turtle', divePhase: 1.2},
        {x: 260, w: 76, color: '#15803d', kind: 'turtle', divePhase: 4.0},
        {x: 430, w: 76, color: '#15803d', kind: 'turtle', divePhase: 2.1},
      ],
    },
    {
      row: 7,
      speed: -118 * mult,
      type: 'road',
      items: [
        {x: 40, w: 58, color: '#ef4444', accent: '#fecaca', kind: 'racer'},
        {x: 290, w: 58, color: '#f97316', accent: '#fed7aa', kind: 'racer'},
      ],
    },
    {
      row: 8,
      speed: 74 * mult,
      type: 'road',
      items: [
        {x: 10, w: 96, color: '#cbd5e1', accent: '#475569', kind: 'truck'},
        {x: 260, w: 96, color: '#e2e8f0', accent: '#334155', kind: 'truck'},
      ],
    },
    {
      row: 9,
      speed: -92 * mult,
      type: 'road',
      items: [
        {x: 80, w: 56, color: '#facc15', accent: '#1e293b', kind: 'car'},
        {x: 260, w: 56, color: '#38bdf8', accent: '#e0f2fe', kind: 'car'},
        {x: 440, w: 56, color: '#f43f5e', accent: '#ffe4e6', kind: 'car'},
      ],
    },
    {
      row: 10,
      speed: 105 * mult,
      type: 'road',
      items: [
        {x: 50, w: 54, color: '#a855f7', accent: '#f3e8ff', kind: 'car'},
        {x: 240, w: 54, color: '#22c55e', accent: '#dcfce7', kind: 'car'},
        {x: 410, w: 54, color: '#eab308', accent: '#fef9c3', kind: 'car'},
      ],
    },
    {
      row: 11,
      speed: -70 * mult,
      type: 'road',
      items: [
        {x: 30, w: 88, color: '#f8fafc', accent: '#b91c1c', kind: 'truck'},
        {x: 300, w: 88, color: '#fde68a', accent: '#92400e', kind: 'truck'},
      ],
    },
  ];
}

export function FroggerCanvas({paused = false, resetKey = 0, onProgress}: FroggerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    level: 1,
    homes: 0,
    best: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_frogger_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const stateRef = useRef({
    frogX: 6 * CELL + CELL / 2,
    frogRow: 12,
    facing: 0, // 0 up, 1 right, 2 down, 3 left
    maxRowReached: 12,
    hopAnim: 0,
    lives: 3,
    score: 0,
    level: 1,
    homesFilled: [false, false, false, false, false],
    lanes: buildLanes(1),
    time: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const saveBest = (score: number) => {
    if (score > loadBest()) {
      try {
        window.localStorage.setItem('playcraft_frogger_best', String(score));
      } catch {
        // ignore storage errors
      }
    }
  };

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.frogX = 6 * CELL + CELL / 2;
    s.frogRow = 12;
    s.facing = 0;
    s.maxRowReached = 12;
    s.hopAnim = 0;
    s.lives = 3;
    s.score = 0;
    s.level = 1;
    s.homesFilled = [false, false, false, false, false];
    s.lanes = buildLanes(1);
    s.time = 0;
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedLives = -1;
    s.finishedReported = false;
    setHud({
      score: 0,
      lives: 3,
      level: 1,
      homes: 0,
      best: loadBest(),
      status: s.status,
    });
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const hop = useCallback((dx: number, dy: number) => {
    const s = stateRef.current;
    if (pausedRef.current || s.status === 'gameover') return;
    if (s.status === 'ready') {
      s.status = 'playing';
    }
    const nextX = s.frogX + dx * CELL;
    const nextRow = s.frogRow + dy;
    if (nextRow < 0 || nextRow >= ROWS) return;
    if (nextX < CELL / 2 || nextX > VIEW_W - CELL / 2) return;

    s.frogX = nextX;
    s.frogRow = nextRow;
    s.hopAnim = 0.14;
    if (dy < 0) s.facing = 0;
    else if (dx > 0) s.facing = 1;
    else if (dy > 0) s.facing = 2;
    else if (dx < 0) s.facing = 3;

    if (s.frogRow < s.maxRowReached && s.frogRow > 0) {
      s.maxRowReached = s.frogRow;
      s.score += 10;
    }
    sfx.hop();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        hop(0, -1);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        hop(0, 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        hop(-1, 0);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        hop(1, 0);
      } else if (e.key === ' ' && stateRef.current.status === 'ready') {
        e.preventDefault();
        stateRef.current.status = 'playing';
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hop]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resetFrog = (s: typeof stateRef.current) => {
      s.frogX = 6 * CELL + CELL / 2;
      s.frogRow = 12;
      s.facing = 0;
      s.maxRowReached = 12;
    };

    const loseLife = (s: typeof stateRef.current): boolean => {
      s.lives -= 1;
      sfx.hurt();
      if (s.lives <= 0) {
        s.status = 'gameover';
        saveBest(s.score);
        return true;
      }
      resetFrog(s);
      return false;
    };

    const isTurtleSubmerged = (item: LaneItem, t: number): boolean => {
      if (item.kind !== 'turtle') return false;
      const cycle = Math.sin(t * 1.15 + (item.divePhase ?? 0));
      return cycle < -0.78;
    };

    const draw = () => {
      const s = stateRef.current;

      // Top bank / home bays
      ctx.fillStyle = '#14532d';
      ctx.fillRect(0, 0, VIEW_W, CELL);
      HOME_COLS.forEach((col, idx) => {
        const bx = col * CELL;
        ctx.fillStyle = '#0f3d21';
        ctx.fillRect(bx + 2, 4, CELL - 4, CELL - 6);
        // Lilypad
        ctx.fillStyle = s.homesFilled[idx] ? '#22c55e' : '#166534';
        ctx.beginPath();
        ctx.arc(bx + CELL / 2, CELL / 2 + 1, 14, 0.2, Math.PI * 2 - 0.2);
        ctx.lineTo(bx + CELL / 2, CELL / 2 + 1);
        ctx.closePath();
        ctx.fill();
        if (s.homesFilled[idx]) {
          ctx.fillStyle = '#a3e635';
          ctx.beginPath();
          ctx.arc(bx + CELL / 2, CELL / 2 + 1, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(bx + CELL / 2 - 3, CELL / 2 - 2, 1.5, 0, Math.PI * 2);
          ctx.arc(bx + CELL / 2 + 3, CELL / 2 - 2, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // River
      const riverGrad = ctx.createLinearGradient(0, CELL, 0, CELL * 6);
      riverGrad.addColorStop(0, '#0c4a6e');
      riverGrad.addColorStop(1, '#0369a1');
      ctx.fillStyle = riverGrad;
      ctx.fillRect(0, CELL, VIEW_W, CELL * 5);

      // Gentle water ripples
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.lineWidth = 2;
      for (let r = 1; r <= 5; r++) {
        for (let i = 0; i < 4; i++) {
          const rx = ((i * 150 + s.time * (r % 2 === 0 ? 22 : -18)) % (VIEW_W + 80) + (VIEW_W + 80)) % (VIEW_W + 80) - 40;
          ctx.beginPath();
          ctx.moveTo(rx, r * CELL + 12);
          ctx.lineTo(rx + 28, r * CELL + 12);
          ctx.stroke();
        }
      }

      // Median & Start sidewalk
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, 6 * CELL, VIEW_W, CELL);
      ctx.fillStyle = '#94a3b8';
      for (let i = 0; i < COLS; i++) {
        ctx.fillRect(i * CELL + 4, 6 * CELL + 6, CELL - 8, CELL - 12);
      }
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 12 * CELL, VIEW_W, CELL);
      ctx.fillStyle = '#475569';
      for (let i = 0; i < COLS; i++) {
        ctx.fillRect(i * CELL + 4, 12 * CELL + 5, CELL - 8, CELL - 10);
      }

      // Highway asphalt
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 7 * CELL, VIEW_W, CELL * 5);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 2;
      ctx.setLineDash([16, 18]);
      for (let r = 8; r <= 11; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(VIEW_W, r * CELL);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Draw lane items
      for (const lane of s.lanes) {
        const y = lane.row * CELL;
        const goingRight = lane.speed > 0;
        for (const item of lane.items) {
          if (item.kind === 'log') {
            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.roundRect(item.x, y + 6, item.w, CELL - 12, 10);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.fillRect(item.x + 12, y + 11, item.w - 24, 5);
            ctx.fillStyle = '#5c3317';
            ctx.beginPath();
            ctx.ellipse(goingRight ? item.x + 8 : item.x + item.w - 8, y + CELL / 2, 4, 9, 0, 0, Math.PI * 2);
            ctx.fill();
          } else if (item.kind === 'turtle') {
            const sub = isTurtleSubmerged(item, s.time);
            ctx.save();
            ctx.globalAlpha = sub ? 0.25 : 1;
            const count = Math.max(2, Math.round(item.w / 26));
            const spacing = item.w / count;
            for (let i = 0; i < count; i++) {
              const cx = item.x + spacing * i + spacing / 2;
              const cy = y + CELL / 2;
              ctx.fillStyle = '#14532d';
              ctx.beginPath();
              ctx.arc(cx, cy, 12, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = item.color;
              ctx.beginPath();
              ctx.arc(cx, cy, 9, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          } else {
            // Vehicle
            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.roundRect(item.x, y + 7, item.w, CELL - 14, 6);
            ctx.fill();
            // Windshield / cabin
            ctx.fillStyle = item.accent ?? '#e2e8f0';
            if (item.kind === 'truck') {
              const cabX = goingRight ? item.x + item.w - 24 : item.x + 4;
              ctx.fillRect(cabX, y + 11, 20, CELL - 22);
            } else {
              ctx.fillRect(item.x + 12, y + 11, item.w - 24, CELL - 22);
            }
            // Headlights
            ctx.fillStyle = '#fef08a';
            const hx = goingRight ? item.x + item.w - 4 : item.x + 1;
            ctx.fillRect(hx, y + 10, 3, 5);
            ctx.fillRect(hx, y + CELL - 15, 3, 5);
          }
        }
      }

      // Draw frog
      const hopScale = 1 + Math.sin((s.hopAnim / 0.14) * Math.PI) * 0.22;
      const fx = s.frogX;
      const fy = s.frogRow * CELL + CELL / 2;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate((s.facing * Math.PI) / 2);
      ctx.scale(hopScale, hopScale);

      // Legs
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.ellipse(-10, 7, 5, 8, 0.35, 0, Math.PI * 2);
      ctx.ellipse(10, 7, 5, 8, -0.35, 0, Math.PI * 2);
      ctx.ellipse(-10, -5, 4, 6, -0.35, 0, Math.PI * 2);
      ctx.ellipse(10, -5, 4, 6, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Body
      ctx.fillStyle = '#84cc16';
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.arc(-5, -9, 3.6, 0, Math.PI * 2);
      ctx.arc(5, -9, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-5, -10, 1.8, 0, Math.PI * 2);
      ctx.arc(5, -10, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status !== 'gameover') {
        s.time += dt;
        if (s.hopAnim > 0) s.hopAnim = Math.max(0, s.hopAnim - dt);

        // Move lanes
        for (const lane of s.lanes) {
          for (const item of lane.items) {
            item.x += lane.speed * dt;
            if (lane.speed > 0 && item.x > VIEW_W + 40) {
              item.x = -item.w - 30;
            } else if (lane.speed < 0 && item.x + item.w < -40) {
              item.x = VIEW_W + 30;
            }
          }
        }

        if (s.status === 'playing') {
          let ended = false;
          const frogLeft = s.frogX - 11;
          const frogRight = s.frogX + 11;

          if (s.frogRow === 0) {
            // Check home bay
            let landedIdx = -1;
            for (let i = 0; i < HOME_COLS.length; i++) {
              const cx = HOME_COLS[i] * CELL + CELL / 2;
              if (Math.abs(s.frogX - cx) < 20 && !s.homesFilled[i]) {
                landedIdx = i;
                break;
              }
            }
            if (landedIdx !== -1) {
              s.homesFilled[landedIdx] = true;
              s.score += 120;
              sfx.coin();
              if (s.homesFilled.every(Boolean)) {
                s.score += 500;
                s.level += 1;
                s.homesFilled = [false, false, false, false, false];
                s.lanes = buildLanes(s.level);
                sfx.powerUp();
              }
              resetFrog(s);
            } else {
              ended = loseLife(s);
            }
          } else {
            const lane = s.lanes.find((l) => l.row === s.frogRow);
            if (lane?.type === 'road') {
              for (const car of lane.items) {
                if (frogRight > car.x + 2 && frogLeft < car.x + car.w - 2) {
                  ended = loseLife(s);
                  break;
                }
              }
            } else if (lane?.type === 'river') {
              let onFloat = false;
              for (const f of lane.items) {
                if (isTurtleSubmerged(f, s.time)) continue;
                if (s.frogX >= f.x - 4 && s.frogX <= f.x + f.w + 4) {
                  onFloat = true;
                  s.frogX += lane.speed * dt;
                  break;
                }
              }
              if (!onFloat || s.frogX < 8 || s.frogX > VIEW_W - 8) {
                ended = loseLife(s);
              }
            }
          }

          const homesCount = s.homesFilled.filter(Boolean).length;
          if (s.score !== s.lastReportedScore || s.lives !== s.lastReportedLives || ended) {
            s.lastReportedScore = s.score;
            s.lastReportedLives = s.lives;
            setHud({
              score: s.score,
              lives: s.lives,
              level: s.level,
              homes: homesCount,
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
    <div className="w-full max-w-[520px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Lv <strong className="text-ink">{hud.level}</strong></span>
        <span>Bays: <strong className="text-ink">{hud.homes}/5</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-stone-700 bg-[#14532d]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block touch-none"
          aria-label="Frogger game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/48 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Frogger</h3>
            <p className="text-sm text-white/90 mt-1 max-w-xs">
              Hop across busy lanes and ride drifting logs to fill all five lilypad bays.
            </p>
            <button
              type="button"
              onClick={() => {
                stateRef.current.status = 'playing';
                setHud((h) => ({...h, status: 'playing'}));
              }}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Crossing
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/62 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Run Complete</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} pts
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">
              Level {hud.level} · Best: {hud.best}
            </p>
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

      {/* Mobile / Click D-pad */}
      <div className="flex flex-col items-center gap-1.5 sm:hidden">
        <button
          type="button"
          onClick={() => hop(0, -1)}
          aria-label="Hop up"
          className="w-12 h-11 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => hop(-1, 0)}
            aria-label="Hop left"
            className="w-12 h-11 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => hop(0, 1)}
            aria-label="Hop down"
            className="w-12 h-11 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => hop(1, 0)}
            aria-label="Hop right"
            className="w-12 h-11 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        Use Arrow Keys or WASD to hop across traffic and rivers
      </p>
    </div>
  );
}
