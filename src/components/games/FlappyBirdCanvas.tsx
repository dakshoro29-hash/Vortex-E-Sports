import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface FlappyBirdCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 520;
const VIEW_H = 520;
const GROUND_Y = 468;
const BIRD_X = 140;
const BIRD_R = 16;
const PIPE_W = 64;
const PIPE_GAP = 146;

interface PipePair {
  x: number;
  gapY: number;
  passed: boolean;
}

export function FlappyBirdCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: FlappyBirdCanvasProps) {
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

  const stateRef = useRef({
    birdY: 230,
    vy: 0,
    wingPhase: 0,
    scroll: 0,
    score: 0,
    lives: 3,
    invuln: 0,
    spawnTimer: 1.15,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    pipes: [] as PipePair[],
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedLives: -1,
    finishedReported: false,
  });

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_flappy_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    s.birdY = 230;
    s.vy = 0;
    s.wingPhase = 0;
    s.scroll = 0;
    s.score = 0;
    s.lives = 3;
    s.invuln = 0;
    s.spawnTimer = 1.15;
    s.pipes = [];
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

  const flap = useCallback(() => {
    const s = stateRef.current;
    if (pausedRef.current) return;
    if (s.status === 'ready') {
      s.status = 'playing';
      s.vy = -345;
      sfx.flap();
      setHud((h) => ({...h, status: 'playing'}));
    } else if (s.status === 'playing') {
      s.vy = -345;
      sfx.flap();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flap]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const loseLife = (s: typeof stateRef.current): boolean => {
      s.lives--;
      sfx.hurt();
      if (s.lives <= 0) {
        s.status = 'gameover';
        const prevBest = loadBest();
        if (s.score > prevBest) {
          try {
            window.localStorage.setItem('playcraft_flappy_best', String(s.score));
          } catch {
            // ignore storage errors
          }
        }
        return true;
      }
      s.birdY = 210;
      s.vy = -210;
      s.invuln = 1.6;
      return false;
    };

    const draw = () => {
      const s = stateRef.current;

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#5ec2f6');
      sky.addColorStop(1, '#c8f0ff');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Soft clouds
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 190 - s.scroll * 0.2) % (VIEW_W + 180) + (VIEW_W + 180)) % (VIEW_W + 180) - 90;
        const cy = 85 + (i % 2) * 48;
        ctx.beginPath();
        ctx.arc(cx, cy, 20, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy - 8, 24, 0, Math.PI * 2);
        ctx.arc(cx + 46, cy, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rolling hills
      ctx.fillStyle = '#7dd39d';
      for (let i = 0; i < 4; i++) {
        const hx = ((i * 220 - s.scroll * 0.4) % (VIEW_W + 220) + (VIEW_W + 220)) % (VIEW_W + 220) - 110;
        ctx.beginPath();
        ctx.arc(hx + 80, GROUND_Y + 26, 110, Math.PI, 0);
        ctx.fill();
      }

      // Pipes
      for (const p of s.pipes) {
        const topH = p.gapY - PIPE_GAP / 2;
        const botY = p.gapY + PIPE_GAP / 2;

        ctx.fillStyle = '#16a34a';
        ctx.fillRect(p.x, 0, PIPE_W, topH);
        ctx.fillRect(p.x, botY, PIPE_W, GROUND_Y - botY);

        // Pipe rims
        ctx.fillStyle = '#15803d';
        ctx.fillRect(p.x - 5, topH - 22, PIPE_W + 10, 22);
        ctx.fillRect(p.x - 5, botY, PIPE_W + 10, 22);

        // Specular highlight
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(p.x + 8, 0, 10, topH - 22);
        ctx.fillRect(p.x + 8, botY + 22, 10, GROUND_Y - botY - 22);
      }

      // Ground
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, GROUND_Y, VIEW_W, 14);
      ctx.fillStyle = '#d6b26f';
      ctx.fillRect(0, GROUND_Y + 14, VIEW_W, VIEW_H - GROUND_Y - 14);
      ctx.fillStyle = '#b99352';
      for (let gx = -(s.scroll % 40); gx < VIEW_W + 40; gx += 40) {
        ctx.fillRect(gx, GROUND_Y + 14, 18, 8);
      }

      // Bird
      if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
        const tilt = Math.max(-0.45, Math.min(0.85, s.vy / 520));
        ctx.save();
        ctx.translate(BIRD_X, s.birdY);
        ctx.rotate(tilt);

        // Body
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, BIRD_R + 3, BIRD_R, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Wing
        const wingLift = Math.sin(s.wingPhase) * 6;
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(-5, 2 + wingLift * 0.4, 9, 6, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eye
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(8, -5, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(9.5, -5, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(14, -1);
        ctx.lineTo(26, 3);
        ctx.lineTo(14, 7);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current) {
        s.wingPhase += dt * (s.status === 'playing' ? 14 : 6);
        if (s.status === 'ready') {
          s.scroll += 90 * dt;
          s.birdY = 230 + Math.sin(now * 0.005) * 8;
        } else if (s.status === 'playing') {
          if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);

          const speed = 175 + Math.min(85, s.score * 3);
          s.scroll += speed * dt;
          s.vy += 980 * dt;
          s.birdY += s.vy * dt;

          // Spawn pipes
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const gapY = 128 + Math.random() * (GROUND_Y - 256);
            s.pipes.push({x: VIEW_W + 20, gapY, passed: false});
            s.spawnTimer = Math.max(1.25, 1.8 - s.score * 0.015);
          }

          // Update pipes & score
          let ended = false;
          for (const p of s.pipes) {
            p.x -= speed * dt;
            if (!p.passed && p.x + PIPE_W < BIRD_X) {
              p.passed = true;
              s.score++;
              sfx.coin();
            }

            if (s.invuln <= 0) {
              const withinX = BIRD_X + BIRD_R - 3 > p.x && BIRD_X - BIRD_R + 3 < p.x + PIPE_W;
              const hitTop = s.birdY - BIRD_R + 3 < p.gapY - PIPE_GAP / 2;
              const hitBot = s.birdY + BIRD_R - 3 > p.gapY + PIPE_GAP / 2;
              if (withinX && (hitTop || hitBot)) {
                ended = loseLife(s) || ended;
              }
            }
          }
          s.pipes = s.pipes.filter((p) => p.x + PIPE_W > -20);

          // Ceiling / ground
          if (s.birdY < BIRD_R) {
            s.birdY = BIRD_R;
            s.vy = 0;
          } else if (s.birdY + BIRD_R >= GROUND_Y) {
            if (s.invuln <= 0) {
              ended = loseLife(s) || ended;
            } else {
              s.birdY = GROUND_Y - BIRD_R;
              s.vy = -220;
            }
          }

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
    <div className="w-full max-w-[520px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Pipes: <strong className="text-ink">{hud.score}</strong></span>
        <span>Best: <strong className="text-ink">{hud.best}</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-sky-200 bg-[#5ec2f6]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onPointerDown={flap}
          className="w-full h-auto block cursor-pointer touch-none"
          aria-label="Flappy Bird game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/28 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Flappy Bird</h3>
            <p className="text-sm text-white/90 mt-1 max-w-xs">
              Tap, click, or press Space to thread between emerald pipes and beat your personal best.
            </p>
            <button
              type="button"
              onClick={flap}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Tap to Fly
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/58 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Flight Ended</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} pipes
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Best: {hud.best}</p>
            <button
              type="button"
              onClick={() => resetGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Fly Again</span>
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-ink-muted text-center">
        Press Space / ↑ / W or click / tap anywhere on the sky to flap
      </p>
    </div>
  );
}
