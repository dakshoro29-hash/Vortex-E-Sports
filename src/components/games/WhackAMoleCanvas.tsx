import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface WhackAMoleCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 520;
const VIEW_H = 520;
const ROUND_TIME = 45;

type MoleKind = 'normal' | 'gold' | 'bomb';

interface Hole {
  cx: number;
  cy: number;
  kind: MoleKind | null;
  progress: number; // 0 hidden -> 1 fully up
  phase: 'hidden' | 'up' | 'wait' | 'down' | 'bonked';
  timer: number;
}

interface PopText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

function makeHoles(): Hole[] {
  const holes: Hole[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      holes.push({
        cx: 100 + c * 160,
        cy: 112 + r * 150,
        kind: null,
        progress: 0,
        phase: 'hidden',
        timer: 0,
      });
    }
  }
  return holes;
}

export function WhackAMoleCanvas({paused = false, resetKey = 0, onProgress}: WhackAMoleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    timeLeft: ROUND_TIME,
    combo: 0,
    best: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_whack_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const saveBest = (score: number) => {
    if (score > loadBest()) {
      try {
        window.localStorage.setItem('playcraft_whack_best', String(score));
      } catch {
        // ignore storage errors
      }
    }
  };

  const stateRef = useRef({
    holes: makeHoles(),
    pops: [] as PopText[],
    mallet: {x: 260, y: 260, swing: 0},
    score: 0,
    lives: 3,
    combo: 0,
    timeLeft: ROUND_TIME,
    spawnTimer: 0.4,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    lastReportedSec: -1,
    finishedReported: false,
  });

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.holes = makeHoles();
    s.pops = [];
    s.mallet = {x: 260, y: 260, swing: 0};
    s.score = 0;
    s.lives = 3;
    s.combo = 0;
    s.timeLeft = ROUND_TIME;
    s.spawnTimer = 0.4;
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedLives = -1;
    s.lastReportedSec = -1;
    s.finishedReported = false;
    setHud({
      score: 0,
      lives: 3,
      timeLeft: ROUND_TIME,
      combo: 0,
      best: loadBest(),
      status: s.status,
    });
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const handlePointer = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    const s = stateRef.current;
    s.mallet.x = x;
    s.mallet.y = y;

    if (pausedRef.current || s.status !== 'playing') return;
    s.mallet.swing = 1;

    let hitSomething = false;
    for (const h of s.holes) {
      if (h.phase === 'hidden' || h.phase === 'bonked' || h.progress < 0.25 || !h.kind) continue;
      const dx = x - h.cx;
      const dy = y - (h.cy - h.progress * 32);
      if (Math.hypot(dx, dy) <= 50) {
        hitSomething = true;
        if (h.kind === 'bomb') {
          s.lives -= 1;
          s.combo = 0;
          h.phase = 'bonked';
          h.timer = 0.28;
          sfx.boom();
          s.pops.push({x: h.cx, y: h.cy - 44, text: '-1 ♥', color: '#f87171', life: 0.7});
        } else {
          s.combo += 1;
          const mult = s.combo >= 6 ? 2 : s.combo >= 3 ? 1.5 : 1;
          const base = h.kind === 'gold' ? 40 : 15;
          const pts = Math.round(base * mult);
          s.score += pts;
          h.phase = 'bonked';
          h.timer = 0.24;
          if (h.kind === 'gold') sfx.coin();
          else sfx.bonk();
          s.pops.push({
            x: h.cx,
            y: h.cy - 52,
            text: `+${pts}${mult > 1 ? ` ×${mult}` : ''}`,
            color: h.kind === 'gold' ? '#fde047' : '#ffffff',
            life: 0.72,
          });
        }
        break;
      }
    }
    if (!hitSomething) {
      s.combo = 0;
      sfx.drillMiss();
    }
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

      // Walnut border + turf lawn
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      const turfGrad = ctx.createLinearGradient(0, 18, 0, VIEW_H - 18);
      turfGrad.addColorStop(0, '#4ade80');
      turfGrad.addColorStop(1, '#16a34a');
      ctx.fillStyle = turfGrad;
      ctx.beginPath();
      ctx.roundRect(18, 18, VIEW_W - 36, VIEW_H - 36, 16);
      ctx.fill();

      // Subtle lawn stripes
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 6; i += 2) {
        ctx.fillRect(18, 18 + i * 81, VIEW_W - 36, 81);
      }

      // Draw 3x3 holes + moles
      for (const h of s.holes) {
        // Dark pit back
        ctx.fillStyle = '#3b2414';
        ctx.beginPath();
        ctx.ellipse(h.cx, h.cy + 14, 52, 22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Mole clipped above the hole lip
        if (h.progress > 0.02 && h.kind) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(h.cx - 58, h.cy - 95, 116, 116);
          ctx.clip();

          const my = h.cy + 16 - h.progress * 58;
          const squish = h.phase === 'bonked' ? 0.72 : 1;

          ctx.save();
          ctx.translate(h.cx, my);
          ctx.scale(1 / Math.sqrt(squish), squish);

          if (h.kind === 'bomb') {
            ctx.fillStyle = '#1f2937';
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 12, 28, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Spikes / spark
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(0, -16);
            ctx.lineTo(0, -28);
            ctx.stroke();
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(0, -30, 5, 0, Math.PI * 2);
            ctx.fill();
            // Angry eyes
            ctx.fillStyle = '#f87171';
            ctx.beginPath();
            ctx.arc(-9, 8, 4, 0, Math.PI * 2);
            ctx.arc(9, 8, 4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const fur = h.kind === 'gold' ? '#eab308' : '#7c4a2d';
            const muzzle = h.kind === 'gold' ? '#fef08a' : '#d6a47c';
            ctx.fillStyle = fur;
            ctx.strokeStyle = h.kind === 'gold' ? '#a16207' : '#3b2414';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(-28, -14, 56, 70, [28, 28, 6, 6]);
            ctx.fill();
            ctx.stroke();

            if (h.kind === 'gold') {
              // Small crown
              ctx.fillStyle = '#fde047';
              ctx.strokeStyle = '#92400e';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(-14, -14);
              ctx.lineTo(-14, -26);
              ctx.lineTo(-5, -19);
              ctx.lineTo(0, -28);
              ctx.lineTo(5, -19);
              ctx.lineTo(14, -26);
              ctx.lineTo(14, -14);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }

            // Muzzle
            ctx.fillStyle = muzzle;
            ctx.beginPath();
            ctx.ellipse(0, 12, 16, 12, 0, 0, Math.PI * 2);
            ctx.fill();

            // Nose
            ctx.fillStyle = '#be123c';
            ctx.beginPath();
            ctx.ellipse(0, 7, 7, 5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Eyes
            ctx.fillStyle = '#0f172a';
            if (h.phase === 'bonked') {
              ctx.lineWidth = 2.5;
              ctx.strokeStyle = '#0f172a';
              ctx.beginPath();
              ctx.moveTo(-14, -2);
              ctx.lineTo(-6, 4);
              ctx.moveTo(-6, -2);
              ctx.lineTo(-14, 4);
              ctx.moveTo(6, -2);
              ctx.lineTo(14, 4);
              ctx.moveTo(14, -2);
              ctx.lineTo(6, 4);
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.arc(-10, -2, 3.8, 0, Math.PI * 2);
              ctx.arc(10, -2, 3.8, 0, Math.PI * 2);
              ctx.fill();
            }

            // Buck teeth
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-5, 16, 4, 6);
            ctx.fillRect(1, 16, 4, 6);
          }

          ctx.restore();
          ctx.restore();
        }

        // Front dirt mound rim
        ctx.fillStyle = '#784824';
        ctx.beginPath();
        ctx.ellipse(h.cx, h.cy + 26, 56, 14, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#5c3317';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(h.cx, h.cy + 15, 52, 20, 0, 0.08, Math.PI - 0.08);
        ctx.stroke();
      }

      // Floating hit popups
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      for (const p of s.pops) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / 0.72);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(p.text, p.x + 1, p.y + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }

      // Mallet swing visual
      if (s.mallet.swing > 0) {
        ctx.save();
        ctx.translate(s.mallet.x + 18, s.mallet.y + 12);
        ctx.rotate(-0.45 + (1 - s.mallet.swing) * 0.9);
        ctx.globalAlpha = Math.min(1, s.mallet.swing * 1.6);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-4, -36, 8, 44);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.roundRect(-20, -48, 40, 22, 6);
        ctx.fill();
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status === 'playing') {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        if (s.mallet.swing > 0) s.mallet.swing = Math.max(0, s.mallet.swing - dt * 5.2);

        const elapsed = ROUND_TIME - s.timeLeft;
        const speedMult = 1 + elapsed / 55;

        // Spawn moles
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          const hidden = s.holes.filter((h) => h.phase === 'hidden');
          if (hidden.length > 0) {
            const pick = hidden[Math.floor(Math.random() * hidden.length)];
            const roll = Math.random();
            pick.kind = roll < 0.16 ? 'bomb' : roll < 0.34 ? 'gold' : 'normal';
            pick.phase = 'up';
            pick.progress = 0;
            pick.timer = Math.max(0.55, (pick.kind === 'gold' ? 0.95 : 1.25) / speedMult);
          }
          s.spawnTimer = Math.max(0.28, 0.72 / speedMult);
        }

        for (const h of s.holes) {
          if (h.phase === 'up') {
            h.progress = Math.min(1, h.progress + dt * 5.4 * speedMult);
            if (h.progress >= 1) h.phase = 'wait';
          } else if (h.phase === 'wait') {
            h.timer -= dt;
            if (h.timer <= 0) h.phase = 'down';
          } else if (h.phase === 'down') {
            h.progress = Math.max(0, h.progress - dt * 4.2 * speedMult);
            if (h.progress <= 0) {
              h.phase = 'hidden';
              h.kind = null;
            }
          } else if (h.phase === 'bonked') {
            h.timer -= dt;
            if (h.timer <= 0) {
              h.phase = 'hidden';
              h.progress = 0;
              h.kind = null;
            }
          }
        }

        for (const p of s.pops) {
          p.y -= 42 * dt;
          p.life -= dt;
        }
        s.pops = s.pops.filter((p) => p.life > 0);

        let ended = false;
        if (s.lives <= 0 || s.timeLeft <= 0) {
          s.status = 'gameover';
          saveBest(s.score);
          ended = true;
        }

        const sec = Math.ceil(s.timeLeft);
        if (
          s.score !== s.lastReportedScore ||
          s.lives !== s.lastReportedLives ||
          sec !== s.lastReportedSec ||
          ended
        ) {
          s.lastReportedScore = s.score;
          s.lastReportedLives = s.lives;
          s.lastReportedSec = sec;
          setHud({
            score: s.score,
            lives: Math.max(0, s.lives),
            timeLeft: sec,
            combo: s.combo,
            best: Math.max(loadBest(), s.score),
            status: ended ? 'gameover' : s.status,
          });
          if (ended) {
            if (!s.finishedReported) {
              s.finishedReported = true;
              s.lastReportAt = now;
              onProgressRef.current?.(s.score, Math.max(0, s.lives), true);
            }
          } else if (now - s.lastReportAt > 450) {
            s.lastReportAt = now;
            onProgressRef.current?.(s.score, Math.max(0, s.lives), false);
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
        <span>Time: <strong className="text-ink">{hud.timeLeft}s</strong></span>
        <span>Combo: <strong className="text-ink">{hud.combo}</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-amber-900 bg-[#5c3a21]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onPointerDown={handlePointer}
          className="w-full h-auto block cursor-crosshair touch-none"
          aria-label="Whack-a-Mole game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Whack-a-Mole</h3>
            <p className="text-sm text-white/90 mt-1 max-w-xs">
              Tap brown moles (+15) and golden crown moles (+40). Skip the spiked bomb moles!
            </p>
            <button
              type="button"
              onClick={() => {
                stateRef.current.status = 'playing';
                setHud((h) => ({...h, status: 'playing'}));
              }}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Blitz
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/62 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">
              {hud.lives <= 0 ? 'Out of Lives' : 'Time Up'}
            </p>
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
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-ink-muted text-center">
        Click or tap popping moles fast to stack combo multipliers within 45 seconds
      </p>
    </div>
  );
}
