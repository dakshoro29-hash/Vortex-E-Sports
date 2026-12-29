import {useCallback, useEffect, useRef, useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface PinballCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 460;
const VIEW_H = 560;
const LANE_X = 414; // divider separating plunger lane
const PLAY_R = 410;
const PLAY_L = 18;
const BALL_R = 10;
const GRAVITY = 680;

interface Bumper {
  x: number;
  y: number;
  r: number;
  color: string;
  pts: number;
  hitFlash: number;
}

interface DropTarget {
  x: number;
  y: number;
  w: number;
  h: number;
  down: boolean;
}

function makeBumpers(): Bumper[] {
  return [
    {x: 152, y: 170, r: 28, color: '#f59e0b', pts: 50, hitFlash: 0},
    {x: 276, y: 170, r: 28, color: '#ef4444', pts: 50, hitFlash: 0},
    {x: 214, y: 256, r: 26, color: '#38bdf8', pts: 75, hitFlash: 0},
  ];
}

function makeTargets(): DropTarget[] {
  return [
    {x: 28, y: 210, w: 12, h: 32, down: false},
    {x: 28, y: 254, w: 12, h: 32, down: false},
    {x: 28, y: 298, w: 12, h: 32, down: false},
  ];
}

function closestPointOnSeg(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): {x: number; y: number; t: number} {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return {x: ax + abx * t, y: ay + aby * t, t};
}

export function PinballCanvas({paused = false, resetKey = 0, onProgress}: PinballCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    balls: 3,
    mult: 1,
    best: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const inputRef = useRef({left: false, right: false, launch: false});

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_pinball_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const saveBest = (score: number) => {
    if (score > loadBest()) {
      try {
        window.localStorage.setItem('playcraft_pinball_best', String(score));
      } catch {
        // ignore storage errors
      }
    }
  };

  const stateRef = useRef({
    bx: 432,
    by: 486,
    vx: 0,
    vy: 0,
    inLane: true,
    plungerCharge: 0,
    trail: [] as {x: number; y: number}[],
    leftAngle: 0.48,
    rightAngle: Math.PI - 0.48,
    prevLeftDown: false,
    prevRightDown: false,
    bumpers: makeBumpers(),
    targets: makeTargets(),
    rollovers: [false, false, false],
    score: 0,
    balls: 3,
    mult: 1,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    lastReportedBalls: -1,
    finishedReported: false,
  });

  const resetBall = (s: typeof stateRef.current) => {
    s.bx = 432;
    s.by = 486;
    s.vx = 0;
    s.vy = 0;
    s.inLane = true;
    s.plungerCharge = 0;
    s.trail = [];
  };

  const resetGame = useCallback((startNow: boolean) => {
    const s = stateRef.current;
    resetBall(s);
    s.bumpers = makeBumpers();
    s.targets = makeTargets();
    s.rollovers = [false, false, false];
    s.score = 0;
    s.balls = 3;
    s.mult = 1;
    s.leftAngle = 0.48;
    s.rightAngle = Math.PI - 0.48;
    s.status = startNow ? 'playing' : 'ready';
    s.lastReportAt = 0;
    s.lastReportedScore = -1;
    s.lastReportedBalls = -1;
    s.finishedReported = false;
    setHud({score: 0, balls: 3, mult: 1, best: loadBest(), status: s.status});
  }, []);

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const launchBall = useCallback((power = 0.92) => {
    const s = stateRef.current;
    if (pausedRef.current || s.status === 'gameover') return;
    if (s.status === 'ready') {
      s.status = 'playing';
      setHud((h) => ({...h, status: 'playing'}));
    }
    if (s.inLane && s.by > 440) {
      const p = Math.max(0.55, Math.min(1, power));
      s.vy = -(760 + p * 310 + Math.random() * 45);
      s.vx = -22;
      sfx.spring();
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        if (!inputRef.current.left && stateRef.current.status === 'playing') sfx.flipper();
        inputRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === '/') {
        e.preventDefault();
        if (!inputRef.current.right && stateRef.current.status === 'playing') sfx.flipper();
        inputRef.current.right = true;
      } else if (e.key === ' ') {
        e.preventDefault();
        if (stateRef.current.status === 'ready') {
          stateRef.current.status = 'playing';
          setHud((h) => ({...h, status: 'playing'}));
        }
        inputRef.current.launch = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'z' || e.key === 'Z') {
        inputRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === '/') {
        inputRef.current.right = false;
      } else if (e.key === ' ') {
        if (inputRef.current.launch) {
          launchBall(Math.max(0.65, stateRef.current.plungerCharge));
          stateRef.current.plungerCharge = 0;
        }
        inputRef.current.launch = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [launchBall]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const LEFT_PIVOT = {x: 122, y: 486};
    const RIGHT_PIVOT = {x: 306, y: 486};
    const FLIP_LEN = 74;

    const bounceSegment = (
      s: typeof stateRef.current,
      ax: number,
      ay: number,
      bx: number,
      by: number,
      restitution: number,
      extraKick = 0,
    ): boolean => {
      const cp = closestPointOnSeg(s.bx, s.by, ax, ay, bx, by);
      const dx = s.bx - cp.x;
      const dy = s.by - cp.y;
      const dist = Math.hypot(dx, dy);
      if (dist < BALL_R + 5) {
        const nx = dist > 0.0001 ? dx / dist : 0;
        const ny = dist > 0.0001 ? dy / dist : -1;
        s.bx = cp.x + nx * (BALL_R + 5.2);
        s.by = cp.y + ny * (BALL_R + 5.2);
        const vn = s.vx * nx + s.vy * ny;
        if (vn < 0) {
          s.vx -= (1 + restitution) * vn * nx;
          s.vy -= (1 + restitution) * vn * ny;
        }
        if (extraKick > 0) {
          s.vx += nx * extraKick;
          s.vy += ny * extraKick;
        }
        return true;
      }
      return false;
    };

    const draw = () => {
      const s = stateRef.current;

      // Walnut cabinet frame
      ctx.fillStyle = '#4a2e1b';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Deep slate-indigo felt playfield
      const felt = ctx.createLinearGradient(0, 14, 0, VIEW_H - 14);
      felt.addColorStop(0, '#0f172a');
      felt.addColorStop(0.55, '#1e293b');
      felt.addColorStop(1, '#0f172a');
      ctx.fillStyle = felt;
      ctx.beginPath();
      ctx.roundRect(14, 14, VIEW_W - 28, VIEW_H - 28, 22);
      ctx.fill();

      // Subtle center medallion ring
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(214, 340, 74, 0, Math.PI * 2);
      ctx.stroke();

      // Top rollover lanes
      for (let i = 0; i < 3; i++) {
        const lx = 138 + i * 76;
        ctx.fillStyle = s.rollovers[i] ? '#facc15' : 'rgba(148,163,184,0.28)';
        ctx.beginPath();
        ctx.roundRect(lx - 12, 64, 24, 10, 5);
        ctx.fill();
        if (i < 2) {
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.roundRect(lx + 34, 48, 8, 34, 4);
          ctx.fill();
        }
      }

      // Drop targets on left wall
      for (const t of s.targets) {
        ctx.fillStyle = t.down ? '#334155' : '#f43f5e';
        ctx.fillRect(t.x, t.y, t.w, t.h);
      }

      // Plunger lane divider
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(LANE_X, 130);
      ctx.lineTo(LANE_X, VIEW_H - 16);
      ctx.stroke();

      // Top curved arch guide
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(VIEW_W / 2, 118, 218, Math.PI + 0.12, -0.05);
      ctx.stroke();

      // Side gutters leading into flippers
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(PLAY_L + 4, 412);
      ctx.lineTo(LEFT_PIVOT.x, LEFT_PIVOT.y);
      ctx.moveTo(PLAY_R - 4, 412);
      ctx.lineTo(RIGHT_PIVOT.x, RIGHT_PIVOT.y);
      ctx.stroke();

      // Slingshot triangles
      ctx.fillStyle = '#7c2d12';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(64, 348);
      ctx.lineTo(64, 408);
      ctx.lineTo(116, 434);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(364, 348);
      ctx.lineTo(364, 408);
      ctx.lineTo(312, 434);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pop bumpers
      for (const b of s.bumpers) {
        const flash = b.hitFlash > 0;
        if (flash) {
          ctx.fillStyle = `${b.color}44`;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r + 12, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = flash ? '#ffffff' : b.color;
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.pts), b.x, b.y);
      }

      // Plunger spring
      const plungerTop = 498 + s.plungerCharge * 32;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const sy = plungerTop + i * ((542 - plungerTop) / 4);
        ctx.beginPath();
        ctx.moveTo(422, sy);
        ctx.lineTo(442, sy + 5);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(421, plungerTop - 8, 22, 8);

      // Flippers
      const drawFlipper = (px: number, py: number, angle: number) => {
        const tx = px + Math.cos(angle) * FLIP_LEN;
        const ty = py + Math.sin(angle) * FLIP_LEN;
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
      };
      drawFlipper(LEFT_PIVOT.x, LEFT_PIVOT.y, s.leftAngle);
      drawFlipper(RIGHT_PIVOT.x, RIGHT_PIVOT.y, s.rightAngle);

      // Ball trail
      for (let i = 0; i < s.trail.length; i++) {
        const pt = s.trail[i];
        ctx.fillStyle = `rgba(226, 232, 240, ${(i / s.trail.length) * 0.25})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BALL_R * (0.4 + (i / s.trail.length) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      // Chrome steel ball
      const ballGrad = ctx.createRadialGradient(s.bx - 3, s.by - 3, 2, s.bx, s.by, BALL_R);
      ballGrad.addColorStop(0, '#ffffff');
      ballGrad.addColorStop(0.5, '#cbd5e1');
      ballGrad.addColorStop(1, '#475569');
      ctx.fillStyle = ballGrad;
      ctx.beginPath();
      ctx.arc(s.bx, s.by, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current && s.status === 'playing') {
        const subSteps = 3;
        const h = dt / subSteps;

        // Flipper targets
        const leftTarget = inputRef.current.left ? -0.42 : 0.48;
        const rightTarget = inputRef.current.right ? Math.PI + 0.42 : Math.PI - 0.48;
        const leftRising = inputRef.current.left && !s.prevLeftDown;
        const rightRising = inputRef.current.right && !s.prevRightDown;
        s.prevLeftDown = inputRef.current.left;
        s.prevRightDown = inputRef.current.right;

        if (inputRef.current.launch && s.inLane) {
          s.plungerCharge = Math.min(1, s.plungerCharge + dt * 1.4);
        }

        for (let step = 0; step < subSteps; step++) {
          const prevLA = s.leftAngle;
          const prevRA = s.rightAngle;
          s.leftAngle += (leftTarget - s.leftAngle) * Math.min(1, h * 28);
          s.rightAngle += (rightTarget - s.rightAngle) * Math.min(1, h * 28);
          const lSpeed = (s.leftAngle - prevLA) / h;
          const rSpeed = (s.rightAngle - prevRA) / h;

          if (!s.inLane || s.by < 486 || s.vy < 0) {
            s.vy += GRAVITY * h;
            s.bx += s.vx * h;
            s.by += s.vy * h;
          }

          // Top rounded arch deflection
          if (s.by < 140) {
            const dx = s.bx - VIEW_W / 2;
            const dy = s.by - 208;
            const dist = Math.hypot(dx, dy);
            const maxR = 204;
            if (dist > maxR && s.by < 140) {
              const nx = -dx / dist;
              const ny = -dy / dist;
              s.bx = VIEW_W / 2 - nx * maxR;
              s.by = 208 - ny * maxR;
              const vn = s.vx * nx + s.vy * ny;
              if (vn < 0) {
                s.vx -= 1.65 * vn * nx;
                s.vy -= 1.65 * vn * ny;
              }
            }
          }

          // Outer cabinet bounds
          if (s.bx - BALL_R < PLAY_L) {
            s.bx = PLAY_L + BALL_R;
            s.vx = Math.abs(s.vx) * 0.72;
          }
          if (s.bx + BALL_R > VIEW_W - 14) {
            s.bx = VIEW_W - 14 - BALL_R;
            s.vx = -Math.abs(s.vx) * 0.72;
          }
          if (s.by - BALL_R < 18) {
            s.by = 18 + BALL_R;
            s.vy = Math.abs(s.vy) * 0.7;
          }

          // Plunger lane exit / one-way gate
          if (s.inLane && s.bx < LANE_X - 10) {
            s.inLane = false;
          }
          if (!s.inLane && s.by > 125 && s.bx + BALL_R > LANE_X - 2) {
            s.bx = LANE_X - 2 - BALL_R;
            s.vx = -Math.abs(s.vx) * 0.72;
          } else if (s.inLane && s.by > 125 && s.bx - BALL_R < LANE_X + 2) {
            s.bx = LANE_X + 2 + BALL_R;
            s.vx = Math.abs(s.vx) * 0.5;
          }
          // Plunger floor
          if (s.inLane && s.by > 486) {
            s.by = 486;
            s.vy = 0;
            s.vx = 0;
          }

          // Top rollover lanes
          for (let i = 0; i < 3; i++) {
            const lx = 138 + i * 76;
            if (Math.abs(s.bx - lx) < 16 && Math.abs(s.by - 68) < 14 && !s.rollovers[i]) {
              s.rollovers[i] = true;
              s.score += 30 * s.mult;
              sfx.coin();
              if (s.rollovers.every(Boolean)) {
                s.rollovers = [false, false, false];
                s.mult = Math.min(5, s.mult + 1);
                s.score += 150;
                sfx.powerUp();
              }
            }
          }

          // Bumpers
          for (const b of s.bumpers) {
            if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - h);
            const dx = s.bx - b.x;
            const dy = s.by - b.y;
            const dist = Math.hypot(dx, dy);
            if (dist < BALL_R + b.r) {
              const nx = dist > 0.001 ? dx / dist : 0;
              const ny = dist > 0.001 ? dy / dist : -1;
              s.bx = b.x + nx * (BALL_R + b.r + 0.5);
              s.by = b.y + ny * (BALL_R + b.r + 0.5);
              const speed = Math.max(380, Math.hypot(s.vx, s.vy) * 1.05);
              s.vx = nx * speed;
              s.vy = ny * speed;
              b.hitFlash = 0.14;
              s.score += b.pts * s.mult;
              sfx.bumper();
            }
          }

          // Drop targets
          for (const t of s.targets) {
            if (t.down) continue;
            if (
              s.bx - BALL_R < t.x + t.w &&
              s.bx + BALL_R > t.x &&
              s.by + BALL_R > t.y &&
              s.by - BALL_R < t.y + t.h
            ) {
              t.down = true;
              s.vx = Math.abs(s.vx) + 120;
              s.score += 60 * s.mult;
              sfx.stone();
              if (s.targets.every((tg) => tg.down)) {
                s.score += 250;
                s.targets.forEach((tg) => {
                  tg.down = false;
                });
                sfx.powerUp();
              }
            }
          }

          // Gutters & slingshots
          bounceSegment(s, PLAY_L + 4, 412, LEFT_PIVOT.x, LEFT_PIVOT.y, 0.55);
          bounceSegment(s, PLAY_R - 4, 412, RIGHT_PIVOT.x, RIGHT_PIVOT.y, 0.55);
          if (bounceSegment(s, 64, 408, 116, 434, 0.9, 175)) {
            s.score += 20 * s.mult;
            sfx.wall();
          }
          if (bounceSegment(s, 364, 408, 312, 434, 0.9, 175)) {
            s.score += 20 * s.mult;
            sfx.wall();
          }

          // Flippers
          const lx2 = LEFT_PIVOT.x + Math.cos(s.leftAngle) * FLIP_LEN;
          const ly2 = LEFT_PIVOT.y + Math.sin(s.leftAngle) * FLIP_LEN;
          const rx2 = RIGHT_PIVOT.x + Math.cos(s.rightAngle) * FLIP_LEN;
          const ry2 = RIGHT_PIVOT.y + Math.sin(s.rightAngle) * FLIP_LEN;
          if (bounceSegment(s, LEFT_PIVOT.x, LEFT_PIVOT.y, lx2, ly2, 0.72, lSpeed < -0.5 || leftRising ? 280 : 0)) {
            if (lSpeed < -0.5 || leftRising) {
              s.vy = Math.min(s.vy, -560);
              s.vx += 90;
              sfx.paddle();
            }
          }
          if (bounceSegment(s, RIGHT_PIVOT.x, RIGHT_PIVOT.y, rx2, ry2, 0.72, rSpeed > 0.5 || rightRising ? 280 : 0)) {
            if (rSpeed > 0.5 || rightRising) {
              s.vy = Math.min(s.vy, -560);
              s.vx -= 90;
              sfx.paddle();
            }
          }

          // Cap runaway velocity
          const spd = Math.hypot(s.vx, s.vy);
          if (spd > 980) {
            s.vx = (s.vx / spd) * 980;
            s.vy = (s.vy / spd) * 980;
          }
        }

        // Update trail
        s.trail.push({x: s.bx, y: s.by});
        if (s.trail.length > 9) s.trail.shift();

        // Drain check
        let ended = false;
        if (!s.inLane && s.by > VIEW_H + 18) {
          s.balls -= 1;
          sfx.hurt();
          if (s.balls <= 0) {
            s.status = 'gameover';
            saveBest(s.score);
            ended = true;
          } else {
            s.mult = 1;
            resetBall(s);
          }
        }

        if (s.score !== s.lastReportedScore || s.balls !== s.lastReportedBalls || ended) {
          s.lastReportedScore = s.score;
          s.lastReportedBalls = s.balls;
          setHud({
            score: s.score,
            balls: Math.max(0, s.balls),
            mult: s.mult,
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
            onProgressRef.current?.(s.score, Math.max(0, s.balls), false);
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
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Mult: <strong className="text-ink">×{hud.mult}</strong></span>
        <span>Balls: <strong className="text-ink">{hud.balls}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-amber-950 bg-[#4a2e1b]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block touch-none"
          aria-label="Pinball game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/48 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Pinball</h3>
            <p className="text-sm text-white/90 mt-1 max-w-xs">
              Launch the steel ball, ring all three top lanes to raise your multiplier, and keep it alive with dual flippers.
            </p>
            <button
              type="button"
              onClick={() => {
                stateRef.current.status = 'playing';
                setHud((h) => ({...h, status: 'playing'}));
                launchBall(0.9);
              }}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Launch Ball
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/62 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Tilt Complete</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} pts
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">Best: {hud.best}</p>
            <button
              type="button"
              onClick={() => {
                resetGame(true);
                launchBall(0.9);
              }}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Flipper & Launch controls */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onPointerDown={() => {
            if (!inputRef.current.left && stateRef.current.status === 'playing') sfx.flipper();
            inputRef.current.left = true;
          }}
          onPointerUp={() => {
            inputRef.current.left = false;
          }}
          onPointerLeave={() => {
            inputRef.current.left = false;
          }}
          className="py-2.5 rounded-lg bg-surface-muted border border-line text-xs font-medium active:bg-line cursor-pointer"
        >
          Left (A / ←)
        </button>
        <button
          type="button"
          onClick={() => launchBall(0.92)}
          className="py-2.5 rounded-lg bg-accent text-white text-xs font-medium active:bg-accent-hover cursor-pointer"
        >
          Launch (Space)
        </button>
        <button
          type="button"
          onPointerDown={() => {
            if (!inputRef.current.right && stateRef.current.status === 'playing') sfx.flipper();
            inputRef.current.right = true;
          }}
          onPointerUp={() => {
            inputRef.current.right = false;
          }}
          onPointerLeave={() => {
            inputRef.current.right = false;
          }}
          className="py-2.5 rounded-lg bg-surface-muted border border-line text-xs font-medium active:bg-line cursor-pointer"
        >
          Right (D / →)
        </button>
      </div>
    </div>
  );
}
