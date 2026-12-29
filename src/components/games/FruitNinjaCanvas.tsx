import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface FruitNinjaCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 760;
const VIEW_H = 460;

type FruitKind = 'watermelon' | 'orange' | 'apple' | 'lemon' | 'kiwi' | 'bomb';

interface FruitBody {
  id: number;
  kind: FruitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  spin: number;
  sliced: boolean;
}

interface HalfSlice {
  kind: FruitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  side: -1 | 1;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
}

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const FRUIT_COLORS: Record<FruitKind, {outer: string; inner: string; r: number}> = {
  watermelon: {outer: '#15803d', inner: '#ef4444', r: 30},
  orange: {outer: '#ea580c', inner: '#fb923c', r: 24},
  apple: {outer: '#dc2626', inner: '#fef3c7', r: 22},
  lemon: {outer: '#eab308', inner: '#fef08a', r: 22},
  kiwi: {outer: '#78350f', inner: '#84cc16', r: 21},
  bomb: {outer: '#1e293b', inner: '#ef4444', r: 25},
};

export function FruitNinjaCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: FruitNinjaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    bestCombo: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const stateRef = useRef({
    score: 0,
    lives: 3,
    bestCombo: 0,
    comboCount: 0,
    comboTimer: 0,
    spawnTimer: 0.7,
    nextId: 1,
    elapsed: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    fruits: [] as FruitBody[],
    halves: [] as HalfSlice[],
    drops: [] as Drop[],
    trail: [] as TrailPoint[],
    popups: [] as Popup[],
    dragging: false,
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.score = 0;
    s.lives = 3;
    s.bestCombo = 0;
    s.comboCount = 0;
    s.comboTimer = 0;
    s.spawnTimer = 0.6;
    s.elapsed = 0;
    s.fruits = [];
    s.halves = [];
    s.drops = [];
    s.trail = [];
    s.popups = [];
    s.dragging = false;
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedLives = -1;
    s.finishedReported = false;
    setHud({score: 0, lives: 3, bestCombo: 0, status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  const applySlashPoint = (x: number, y: number) => {
    const s = stateRef.current;
    if (s.status !== 'playing' || pausedRef.current) return;

    s.trail.push({x, y, life: 0.22});
    if (s.trail.length > 26) s.trail.shift();

    for (const f of s.fruits) {
      if (f.sliced) continue;
      if (Math.hypot(f.x - x, f.y - y) <= f.r + 14) {
        f.sliced = true;
        if (f.kind === 'bomb') {
          s.lives--;
          sfx.crash();
          s.popups.push({x: f.x, y: f.y - 10, text: 'BOOM!', color: '#f87171', life: 0.9});
          for (let i = 0; i < 16; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 80 + Math.random() * 200;
            s.drops.push({
              x: f.x,
              y: f.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              color: i % 2 === 0 ? '#f97316' : '#fef08a',
              life: 0.55,
            });
          }
          if (s.lives <= 0) {
            s.status = 'gameover';
          }
          continue;
        }

        // Fruit sliced cleanly!
        sfx.slice();
        s.comboCount++;
        s.comboTimer = 0.45;
        if (s.comboCount > s.bestCombo) s.bestCombo = s.comboCount;
        const bonus = s.comboCount >= 3 ? s.comboCount * 10 : 10;
        s.score += bonus;
        s.popups.push({
          x: f.x,
          y: f.y - 12,
          text: s.comboCount >= 3 ? `${s.comboCount}x +${bonus}` : '+10',
          color: s.comboCount >= 3 ? '#facc15' : '#ffffff',
          life: 0.75,
        });

        const fc = FRUIT_COLORS[f.kind];
        for (const side of [-1, 1] as const) {
          s.halves.push({
            kind: f.kind,
            x: f.x + side * 6,
            y: f.y,
            vx: f.vx + side * (70 + Math.random() * 60),
            vy: f.vy - 80,
            angle: f.angle,
            spin: side * (4 + Math.random() * 4),
            side,
          });
        }
        for (let i = 0; i < 10; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 70 + Math.random() * 170;
          s.drops.push({
            x: f.x,
            y: f.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 40,
            color: fc.inner,
            life: 0.48,
          });
        }
      }
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawFruit = (x: number, y: number, r: number, kind: FruitKind, angle: number, half?: -1 | 1) => {
      const fc = FRUIT_COLORS[kind];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      if (kind === 'bomb') {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        ctx.stroke();
        // Fuse & spark
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -r + 2);
        ctx.quadraticCurveTo(10, -r - 12, 16, -r - 6);
        ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(16, -r - 6, 4.5 + Math.sin(performance.now() * 0.03) * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.font = '700 18px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×', 0, 1);
      } else if (half) {
        ctx.beginPath();
        ctx.arc(0, 0, r, half === -1 ? Math.PI * 0.5 : -Math.PI * 0.5, half === -1 ? Math.PI * 1.5 : Math.PI * 0.5);
        ctx.closePath();
        ctx.fillStyle = fc.outer;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, half === -1 ? Math.PI * 0.5 : -Math.PI * 0.5, half === -1 ? Math.PI * 1.5 : Math.PI * 0.5);
        ctx.closePath();
        ctx.fillStyle = fc.inner;
        ctx.fill();
      } else {
        ctx.fillStyle = fc.outer;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.24, r * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fill();
        if (kind === 'apple' || kind === 'orange') {
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.ellipse(4, -r, 8, 4, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    const draw = () => {
      const s = stateRef.current;

      // Dark bamboo board background
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      for (let x = 0; x < VIEW_W; x += 64) {
        ctx.fillStyle = x % 128 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, 0, 62, VIEW_H);
      }

      // Juice drops
      for (const d of s.drops) {
        ctx.globalAlpha = Math.max(0, d.life * 2);
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Whole fruits
      for (const f of s.fruits) {
        if (!f.sliced) drawFruit(f.x, f.y, f.r, f.kind, f.angle);
      }

      // Split halves
      for (const h of s.halves) {
        drawFruit(h.x, h.y, FRUIT_COLORS[h.kind].r, h.kind, h.angle, h.side);
      }

      // Glowing katana swipe trail
      if (s.trail.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < s.trail.length; i++) {
          const a = s.trail[i - 1];
          const b = s.trail[i];
          const t = i / s.trail.length;
          ctx.strokeStyle = `rgba(240, 249, 255, ${t * Math.min(1, b.life * 5)})`;
          ctx.lineWidth = t * 8;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Popups
      ctx.font = '700 18px "Bricolage Grotesque", sans-serif';
      ctx.textAlign = 'center';
      for (const p of s.popups) {
        ctx.globalAlpha = Math.min(1, p.life * 1.4);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        s.elapsed += dt;
        if (s.comboTimer > 0) {
          s.comboTimer -= dt;
          if (s.comboTimer <= 0) s.comboCount = 0;
        }

        // Wave spawner
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const count = Math.min(4, 1 + Math.floor(Math.random() * 2 + s.elapsed * 0.025));
          const pool: FruitKind[] = ['watermelon', 'orange', 'apple', 'lemon', 'kiwi'];
          for (let i = 0; i < count; i++) {
            const isBomb = s.elapsed > 4 && Math.random() < 0.2;
            const kind: FruitKind = isBomb ? 'bomb' : pool[Math.floor(Math.random() * pool.length)];
            const x = 110 + Math.random() * (VIEW_W - 220);
            const towardCenter = (VIEW_W / 2 - x) * 0.35;
            s.fruits.push({
              id: s.nextId++,
              kind,
              x,
              y: VIEW_H + 30,
              vx: towardCenter + (Math.random() - 0.5) * 140,
              vy: -(520 + Math.random() * 110),
              r: FRUIT_COLORS[kind].r,
              angle: Math.random() * Math.PI * 2,
              spin: (Math.random() - 0.5) * 5,
              sliced: false,
            });
          }
          s.spawnTimer = Math.max(0.85, 1.55 - s.elapsed * 0.012);
        }

        // Physics for fruits
        for (const f of s.fruits) {
          f.vy += 520 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.angle += f.spin * dt;
          if (!f.sliced && f.vy > 0 && f.y > VIEW_H + 55) {
            f.sliced = true;
            if (f.kind !== 'bomb') {
              s.lives--;
              sfx.hurt();
              s.popups.push({x: f.x, y: VIEW_H - 36, text: 'MISSED', color: '#fca5a5', life: 0.7});
              if (s.lives <= 0) {
                s.status = 'gameover';
              }
            }
          }
        }
        s.fruits = s.fruits.filter((f) => !f.sliced);

        // Physics for halves
        for (const h of s.halves) {
          h.vy += 600 * dt;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.angle += h.spin * dt;
        }
        s.halves = s.halves.filter((h) => h.y < VIEW_H + 80);

        // Drops & trail & popups
        for (const d of s.drops) {
          d.vy += 420 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.life -= dt;
        }
        s.drops = s.drops.filter((d) => d.life > 0);
        s.trail = s.trail.filter((pt) => {
          pt.life -= dt;
          return pt.life > 0;
        });
        s.popups = s.popups.filter((p) => {
          p.y -= 40 * dt;
          p.life -= dt;
          return p.life > 0;
        });

        if (
          s.score !== s.lastReportedScore ||
          s.lives !== s.lastReportedLives ||
          s.status === 'gameover'
        ) {
          s.lastReportedScore = s.score;
          s.lastReportedLives = s.lives;
          setHud({score: s.score, lives: s.lives, bestCombo: s.bestCombo, status: s.status});
          if (s.status === 'gameover') {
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

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="w-full max-w-[740px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Best Combo: <strong className="text-ink">{hud.bestCombo}x</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-stone-800 bg-[#3b2416]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block touch-none cursor-crosshair"
          aria-label="Fruit Ninja slicing game"
          onPointerDown={(e) => {
            stateRef.current.dragging = true;
            const pt = toCanvasCoords(e.clientX, e.clientY);
            if (pt) applySlashPoint(pt.x, pt.y);
          }}
          onPointerMove={(e) => {
            if (!stateRef.current.dragging) return;
            const pt = toCanvasCoords(e.clientX, e.clientY);
            if (pt) applySlashPoint(pt.x, pt.y);
          }}
          onPointerUp={() => {
            stateRef.current.dragging = false;
          }}
          onPointerLeave={() => {
            stateRef.current.dragging = false;
          }}
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Fruit Ninja</h3>
            <p className="text-sm text-white/85 mt-1 max-w-sm">
              Swipe across flying fruits to rack up combos while steering clear of spiked bombs.
            </p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Slicing
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Round Over</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">
              Best combo: {hud.bestCombo}x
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

      <p className="text-xs text-ink-muted text-center">
        Click &amp; drag or swipe across fruits to slice · Avoid spiked bombs and missed fruit
      </p>
    </div>
  );
}
