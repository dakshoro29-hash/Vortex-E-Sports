import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface MarioCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const VIEW_W = 800;
const VIEW_H = 440;
const GROUND_Y = 368;
const WORLD_W = 3000;
const FLAG_X = 2780;

interface SolidBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'brick' | 'question' | 'pipe' | 'stair';
  used?: boolean;
}

interface CoinItem {
  x: number;
  y: number;
  taken: boolean;
}

interface PatrolEnemy {
  x: number;
  y: number;
  vx: number;
  minX: number;
  maxX: number;
  alive: boolean;
}

interface FloatPopup {
  x: number;
  y: number;
  text: string;
  life: number;
}

function createLevel() {
  const solids: SolidBlock[] = [
    // Ground spans (with two classic jump gaps)
    {x: 0, y: GROUND_Y, w: 980, h: 72, kind: 'ground'},
    {x: 1090, y: GROUND_Y, w: 720, h: 72, kind: 'ground'},
    {x: 1920, y: GROUND_Y, w: 1080, h: 72, kind: 'ground'},

    // Classic elevated brick & question clusters
    {x: 260, y: 262, w: 40, h: 40, kind: 'question'},
    {x: 380, y: 262, w: 40, h: 40, kind: 'brick'},
    {x: 420, y: 262, w: 40, h: 40, kind: 'question'},
    {x: 460, y: 262, w: 40, h: 40, kind: 'brick'},
    {x: 500, y: 262, w: 40, h: 40, kind: 'question'},
    {x: 540, y: 262, w: 40, h: 40, kind: 'brick'},
    {x: 460, y: 158, w: 40, h: 40, kind: 'question'},

    // Emerald warp pipes
    {x: 680, y: GROUND_Y - 64, w: 58, h: 64, kind: 'pipe'},
    {x: 860, y: GROUND_Y - 94, w: 58, h: 94, kind: 'pipe'},
    {x: 1210, y: GROUND_Y - 80, w: 58, h: 80, kind: 'pipe'},

    // Mid-course bricks & sky coins
    {x: 1380, y: 256, w: 40, h: 40, kind: 'brick'},
    {x: 1420, y: 256, w: 40, h: 40, kind: 'question'},
    {x: 1460, y: 256, w: 40, h: 40, kind: 'brick'},
    {x: 1560, y: 196, w: 120, h: 36, kind: 'brick'},

    // Late brick row & questions
    {x: 2040, y: 262, w: 40, h: 40, kind: 'question'},
    {x: 2120, y: 262, w: 40, h: 40, kind: 'brick'},
    {x: 2160, y: 262, w: 40, h: 40, kind: 'question'},
    {x: 2200, y: 262, w: 40, h: 40, kind: 'brick'},

    // Flagpole staircase
    {x: 2440, y: GROUND_Y - 36, w: 180, h: 36, kind: 'stair'},
    {x: 2476, y: GROUND_Y - 72, w: 144, h: 36, kind: 'stair'},
    {x: 2512, y: GROUND_Y - 108, w: 108, h: 36, kind: 'stair'},
    {x: 2548, y: GROUND_Y - 144, w: 72, h: 36, kind: 'stair'},
    {x: 2584, y: GROUND_Y - 180, w: 36, h: 36, kind: 'stair'},
  ];

  const coins: CoinItem[] = [
    {x: 280, y: 215, taken: false},
    {x: 420, y: 215, taken: false},
    {x: 500, y: 215, taken: false},
    {x: 709, y: GROUND_Y - 115, taken: false},
    {x: 1035, y: 250, taken: false},
    {x: 1590, y: 152, taken: false},
    {x: 1620, y: 152, taken: false},
    {x: 1650, y: 152, taken: false},
    {x: 1865, y: 240, taken: false},
    {x: 2140, y: 210, taken: false},
    {x: 2180, y: 210, taken: false},
    {x: 2220, y: 210, taken: false},
    {x: 2350, y: GROUND_Y - 40, taken: false},
  ];

  const enemies: PatrolEnemy[] = [
    {x: 560, y: GROUND_Y - 30, vx: -62, minX: 310, maxX: 640, alive: true},
    {x: 800, y: GROUND_Y - 30, vx: 58, minX: 745, maxX: 830, alive: true},
    {x: 1360, y: GROUND_Y - 30, vx: -72, minX: 1278, maxX: 1760, alive: true},
    {x: 1620, y: GROUND_Y - 30, vx: 68, minX: 1320, maxX: 1780, alive: true},
    {x: 2100, y: GROUND_Y - 30, vx: -70, minX: 1960, maxX: 2400, alive: true},
    {x: 2310, y: GROUND_Y - 30, vx: 62, minX: 1980, maxX: 2410, alive: true},
  ];

  return {solids, coins, enemies};
}

export function MarioCanvas({paused = false, resetKey = 0, onProgress}: MarioCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({score: 0, coins: 0, lives: 3, status: 'ready' as 'ready' | 'playing' | 'cleared' | 'gameover'});

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  const keysRef = useRef<Set<string>>(new Set());
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const stateRef = useRef({
    px: 80,
    py: GROUND_Y - 40,
    vx: 0,
    vy: 0,
    pw: 28,
    ph: 38,
    facing: 1,
    grounded: false,
    coyote: 0,
    camX: 0,
    score: 0,
    coins: 0,
    lives: 3,
    invuln: 0,
    status: 'ready' as 'ready' | 'playing' | 'cleared' | 'gameover',
    solids: [] as SolidBlock[],
    coinItems: [] as CoinItem[],
    enemies: [] as PatrolEnemy[],
    popups: [] as FloatPopup[],
    lastReportAt: 0,
    lastReportedScore: -1,
    finishedReported: false,
  });

  const respawn = useCallback(() => {
    const s = stateRef.current;
    s.px = 80;
    s.py = GROUND_Y - 40;
    s.vx = 0;
    s.vy = 0;
    s.camX = 0;
    s.invuln = 1.4;
  }, []);

  const resetLevel = useCallback(
    (autoStart: boolean) => {
      const lvl = createLevel();
      const s = stateRef.current;
      s.solids = lvl.solids;
      s.coinItems = lvl.coins;
      s.enemies = lvl.enemies;
      s.popups = [];
      s.score = 0;
      s.coins = 0;
      s.lives = 3;
      s.status = autoStart ? 'playing' : 'ready';
      s.lastReportedScore = -1;
      s.finishedReported = false;
      respawn();
      setHud({score: 0, coins: 0, lives: 3, status: s.status});
    },
    [respawn],
  );

  useEffect(() => {
    resetLevel(false);
  }, [resetKey, resetLevel]);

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
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'w', 'W', 'a', 'A', 'd', 'D', 'Shift'].includes(e.key)) {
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

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      sky.addColorStop(0, '#5ba8f2');
      sky.addColorStop(1, '#9fd0fa');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Parallax clouds
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (let i = 0; i < 8; i++) {
        const cloudX = ((i * 260 - cx * 0.25) % (VIEW_W + 240) + (VIEW_W + 240)) % (VIEW_W + 240) - 100;
        const cloudY = 58 + (i % 3) * 38;
        ctx.beginPath();
        ctx.arc(cloudX, cloudY, 22, 0, Math.PI * 2);
        ctx.arc(cloudX + 22, cloudY - 10, 26, 0, Math.PI * 2);
        ctx.arc(cloudX + 48, cloudY, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rolling background hills
      ctx.fillStyle = '#48a868';
      for (let i = 0; i < 6; i++) {
        const hx = i * 420 - cx * 0.45;
        ctx.beginPath();
        ctx.arc(hx + 160, GROUND_Y + 40, 150, Math.PI, 0);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(-cx, 0);

      // Solids
      for (const b of s.solids) {
        if (b.x + b.w < cx - 40 || b.x > cx + VIEW_W + 40) continue;
        if (b.kind === 'ground') {
          ctx.fillStyle = '#b4532a';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.fillStyle = '#2d8a4e';
          ctx.fillRect(b.x, b.y, b.w, 12);
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          for (let gx = b.x; gx < b.x + b.w; gx += 40) {
            ctx.fillRect(gx, b.y + 12, 1, b.h);
          }
        } else if (b.kind === 'brick' || b.kind === 'stair') {
          ctx.fillStyle = b.kind === 'stair' ? '#92400e' : '#c2542b';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = '#6b2912';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x, b.y, b.w, b.h);
          ctx.beginPath();
          ctx.moveTo(b.x, b.y + b.h / 2);
          ctx.lineTo(b.x + b.w, b.y + b.h / 2);
          ctx.stroke();
        } else if (b.kind === 'question') {
          ctx.fillStyle = b.used ? '#8c7258' : '#f5b727';
          ctx.fillRect(b.x, b.y, b.w, b.h);
          ctx.strokeStyle = b.used ? '#544332' : '#9c6607';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(b.x, b.y, b.w, b.h);
          if (!b.used) {
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 22px "Bricolage Grotesque", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', b.x + b.w / 2, b.y + b.h / 2 + 1);
          }
        } else if (b.kind === 'pipe') {
          ctx.fillStyle = '#15803d';
          ctx.fillRect(b.x + 5, b.y + 16, b.w - 10, b.h - 16);
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(b.x, b.y, b.w, 18);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(b.x + 9, b.y + 2, 10, b.h - 2);
          ctx.strokeStyle = '#0f5128';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x, b.y, b.w, 18);
        }
      }

      // Coins
      const spinScale = 0.55 + 0.45 * Math.abs(Math.cos(performance.now() * 0.005));
      for (const coin of s.coinItems) {
        if (coin.taken) continue;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(coin.x, coin.y, 10 * spinScale, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Flagpole + Castle finish
      ctx.fillStyle = '#374151';
      ctx.fillRect(FLAG_X, GROUND_Y - 220, 6, 220);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(FLAG_X + 3, GROUND_Y - 224, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(FLAG_X + 6, GROUND_Y - 216);
      ctx.lineTo(FLAG_X + 54, GROUND_Y - 196);
      ctx.lineTo(FLAG_X + 6, GROUND_Y - 176);
      ctx.closePath();
      ctx.fill();

      // Finish castle
      ctx.fillStyle = '#a64d2b';
      ctx.fillRect(FLAG_X + 75, GROUND_Y - 110, 96, 110);
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(FLAG_X + 123, GROUND_Y - 28, 22, Math.PI, 0);
      ctx.fillRect(FLAG_X + 101, GROUND_Y - 28, 44, 28);
      ctx.fill();

      // Patrol enemies
      for (const en of s.enemies) {
        if (!en.alive) continue;
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(en.x + 15, en.y + 14, 15, Math.PI, 0);
        ctx.fillRect(en.x, en.y + 14, 30, 12);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(en.x + 5, en.y + 19, 20, 9);
        ctx.fillStyle = '#111827';
        ctx.fillRect(en.x + 7, en.y + 10, 4, 5);
        ctx.fillRect(en.x + 19, en.y + 10, 4, 5);
      }

      // Hero character (crisp red-capped jumper)
      if (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0) {
        ctx.save();
        ctx.translate(s.px + s.pw / 2, s.py + s.ph / 2);
        ctx.scale(s.facing, 1);
        // Overalls
        ctx.fillStyle = '#1d4ed8';
        ctx.fillRect(-10, -2, 20, 16);
        // Shirt
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-11, -10, 22, 11);
        // Head
        ctx.fillStyle = '#fcd5b5';
        ctx.beginPath();
        ctx.arc(0, -13, 9, 0, Math.PI * 2);
        ctx.fill();
        // Cap
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(0, -15, 9.5, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(-2, -16, 14, 3.5);
        // Boots
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-11, 13, 9, 6);
        ctx.fillRect(2, 13, 9, 6);
        ctx.restore();
      }

      // Score popups
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      for (const p of s.popups) {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, p.life)})`;
        ctx.fillText(p.text, p.x, p.y);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;
      const keys = keysRef.current;

      if (s.status === 'playing' && !pausedRef.current) {
        if (s.invuln > 0) s.invuln -= dt;

        const left = keys.has('arrowleft') || keys.has('a');
        const right = keys.has('arrowright') || keys.has('d');
        const sprint = keys.has('shift');
        const jump = keys.has(' ') || keys.has('arrowup') || keys.has('w');

        const maxSpeed = sprint ? 310 : 235;
        if (left) {
          s.vx = Math.max(-maxSpeed, s.vx - 1150 * dt);
          s.facing = -1;
        } else if (right) {
          s.vx = Math.min(maxSpeed, s.vx + 1150 * dt);
          s.facing = 1;
        } else {
          s.vx *= Math.pow(0.002, dt);
          if (Math.abs(s.vx) < 4) s.vx = 0;
        }

        if (s.grounded) s.coyote = 0.11;
        else s.coyote = Math.max(0, s.coyote - dt);

        if (jump && s.coyote > 0) {
          s.vy = -515;
          s.grounded = false;
          s.coyote = 0;
          sfx.jump();
        }

        s.vy += 1260 * dt;

        // Horizontal step & collision
        s.px += s.vx * dt;
        s.px = Math.max(0, Math.min(WORLD_W - s.pw, s.px));
        for (const b of s.solids) {
          if (
            s.px < b.x + b.w &&
            s.px + s.pw > b.x &&
            s.py < b.y + b.h &&
            s.py + s.ph > b.y
          ) {
            if (s.vx > 0) s.px = b.x - s.pw;
            else if (s.vx < 0) s.px = b.x + b.w;
            s.vx = 0;
          }
        }

        // Vertical step & collision
        s.grounded = false;
        s.py += s.vy * dt;
        for (const b of s.solids) {
          if (
            s.px < b.x + b.w &&
            s.px + s.pw > b.x &&
            s.py < b.y + b.h &&
            s.py + s.ph > b.y
          ) {
            if (s.vy > 0) {
              s.py = b.y - s.ph;
              s.vy = 0;
              s.grounded = true;
            } else if (s.vy < 0) {
              s.py = b.y + b.h;
              s.vy = 0;
              if (b.kind === 'question' && !b.used) {
                b.used = true;
                s.coins++;
                s.score += 100;
                s.popups.push({x: b.x + b.w / 2, y: b.y - 8, text: '+100', life: 0.9});
                sfx.coin();
              }
            }
          }
        }

        // Pit fall
        if (s.py > VIEW_H + 60) {
          s.lives--;
          sfx.hurt();
          if (s.lives <= 0) {
            s.status = 'gameover';
          } else {
            respawn();
          }
        }

        // Collect coins
        for (const coin of s.coinItems) {
          if (coin.taken) continue;
          if (Math.hypot(coin.x - (s.px + s.pw / 2), coin.y - (s.py + s.ph / 2)) < 26) {
            coin.taken = true;
            s.coins++;
            s.score += 50;
            s.popups.push({x: coin.x, y: coin.y - 10, text: '+50', life: 0.7});
            sfx.coin();
          }
        }

        // Enemies
        for (const en of s.enemies) {
          if (!en.alive) continue;
          en.x += en.vx * dt;
          if (en.x < en.minX || en.x > en.maxX) en.vx *= -1;
          if (
            s.px < en.x + 28 &&
            s.px + s.pw > en.x + 2 &&
            s.py < en.y + 28 &&
            s.py + s.ph > en.y + 2
          ) {
            if (s.vy > 0 && s.py + s.ph - s.vy * dt <= en.y + 14) {
              en.alive = false;
              s.vy = -340;
              s.score += 200;
              s.popups.push({x: en.x + 15, y: en.y - 8, text: '+200', life: 0.8});
              sfx.capture();
            } else if (s.invuln <= 0) {
              s.lives--;
              sfx.hurt();
              if (s.lives <= 0) {
                s.status = 'gameover';
              } else {
                respawn();
              }
            }
          }
        }

        // Popups
        s.popups = s.popups.filter((p) => {
          p.y -= 42 * dt;
          p.life -= dt;
          return p.life > 0;
        });

        // Goal Flagpole check
        if (s.px + s.pw >= FLAG_X) {
          s.score += 1000 + s.lives * 250;
          s.status = 'cleared';
          sfx.win();
        }

        // Smooth camera follow
        const targetCam = Math.max(0, Math.min(WORLD_W - VIEW_W, s.px - VIEW_W * 0.36));
        s.camX += (targetCam - s.camX) * Math.min(1, dt * 8);

        if (s.score !== s.lastReportedScore || s.status !== 'playing') {
          s.lastReportedScore = s.score;
          setHud({score: s.score, coins: s.coins, lives: s.lives, status: s.status});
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
        <span>Coins: <strong className="text-ink">{hud.coins}</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-sky-200">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          className="w-full h-auto block"
          aria-label="Super Mario Bros platformer"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Super Mario Bros</h3>
            <p className="text-sm text-white/85 mt-1 max-w-sm">
              Bump golden blocks, stomp patrol foes, leap over warp pipes, and reach the flagpole castle.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Course
            </button>
          </div>
        )}

        {(hud.status === 'cleared' || hud.status === 'gameover') && (
          <div className="absolute inset-0 bg-black/58 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">
              {hud.status === 'cleared' ? 'Course Clear!' : 'Game Over'}
            </p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">{hud.coins} coins collected</p>
            <button
              type="button"
              onClick={() => resetLevel(true)}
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
        <button
          type="button"
          onTouchStart={() => setTouchKey(' ', true)}
          onTouchEnd={() => setTouchKey(' ', false)}
          className="px-6 h-12 rounded-lg bg-accent text-white text-sm font-medium active:bg-accent-hover"
        >
          Jump
        </button>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A / D or Arrows to run · Space / W / ↑ to jump · Hold Shift to sprint
      </p>
    </div>
  );
}
