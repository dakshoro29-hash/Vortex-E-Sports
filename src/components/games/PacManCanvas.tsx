import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface PacManCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

// 19 x 19 fully connected arcade maze
// # = wall, . = pellet, o = power orb, ' ' = empty/tunnel, G = ghost house
const MAZE_TEMPLATE = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '   #.#       #.#   ',
  '####.# ## ## #.####',
  '    .  #GGG#  .    ',
  '####.# ##### #.####',
  '   #.#       #.#   ',
  '####.# ##### #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#..... .....#.o#',
  '##.#.#.#####.#.#.##',
  '#....#...#...#....#',
  '###################',
];

const ROWS = MAZE_TEMPLATE.length;
const COLS = MAZE_TEMPLATE[0].length;
const TILE = 28;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;

type Dir = 'up' | 'down' | 'left' | 'right' | 'none';

const DIR_VEC: Record<Dir, {dx: number; dy: number}> = {
  up: {dx: 0, dy: -1},
  down: {dx: 0, dy: 1},
  left: {dx: -1, dy: 0},
  right: {dx: 1, dy: 0},
  none: {dx: 0, dy: 0},
};

interface Ghost {
  x: number;
  y: number;
  dir: Dir;
  color: string;
  homeX: number;
  homeY: number;
  exited: boolean;
  respawnTimer: number;
}

function isWall(c: number, r: number): boolean {
  if (r < 0 || r >= ROWS) return true;
  if (c < 0 || c >= COLS) return r !== 9;
  const ch = MAZE_TEMPLATE[r][c];
  return ch === '#';
}

function buildPellets(): {pellets: Set<string>; powers: Set<string>} {
  const pellets = new Set<string>();
  const powers = new Set<string>();
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = MAZE_TEMPLATE[r][c];
      if (ch === '.') pellets.add(`${c},${r}`);
      else if (ch === 'o') powers.add(`${c},${r}`);
    }
  }
  return {pellets, powers};
}

export function PacManCanvas({paused = false, resetKey = 0, onProgress}: PacManCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({score: 0, lives: 3, level: 1, status: 'ready' as 'ready' | 'playing' | 'gameover'});

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const gameRef = useRef({
    px: 9,
    py: 15,
    dir: 'none' as Dir,
    nextDir: 'left' as Dir,
    mouth: 0,
    score: 0,
    lives: 3,
    level: 1,
    frightTimer: 0,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    pellets: new Set<string>(),
    powers: new Set<string>(),
    ghosts: [] as Ghost[],
    lastReportedScore: -1,
    lastReportedLives: -1,
    lastReportAt: 0,
    finishedReported: false,
    invulnTimer: 0,
  });

  const resetPositions = useCallback(() => {
    const g = gameRef.current;
    g.px = 9;
    g.py = 15;
    g.dir = 'none';
    g.nextDir = 'left';
    g.invulnTimer = 1.2;
    g.ghosts = [
      {x: 9, y: 7, dir: 'left', color: '#ef4444', homeX: 9, homeY: 9, exited: true, respawnTimer: 0},
      {x: 8, y: 9, dir: 'up', color: '#f472b6', homeX: 8, homeY: 9, exited: false, respawnTimer: 0.8},
      {x: 9, y: 9, dir: 'up', color: '#22d3ee', homeX: 9, homeY: 9, exited: false, respawnTimer: 2.0},
      {x: 10, y: 9, dir: 'up', color: '#f59e0b', homeX: 10, homeY: 9, exited: false, respawnTimer: 3.2},
    ];
  }, []);

  const initGame = useCallback(
    (startImmediately: boolean) => {
      const {pellets, powers} = buildPellets();
      const g = gameRef.current;
      g.pellets = pellets;
      g.powers = powers;
      g.score = 0;
      g.lives = 3;
      g.level = 1;
      g.frightTimer = 0;
      g.status = startImmediately ? 'playing' : 'ready';
      g.lastReportedScore = -1;
      g.lastReportedLives = -1;
      g.finishedReported = false;
      resetPositions();
      setHud({score: 0, lives: 3, level: 1, status: g.status});
    },
    [resetPositions],
  );

  useEffect(() => {
    initGame(false);
  }, [initGame, resetKey]);

  const queueDir = useCallback((d: Dir) => {
    const g = gameRef.current;
    if (g.status === 'ready') {
      g.status = 'playing';
      setHud((h) => ({...h, status: 'playing'}));
    }
    if (g.status === 'playing') {
      g.nextDir = d;
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); queueDir('up'); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); queueDir('down'); }
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); queueDir('left'); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); queueDir('right'); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDir]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const canStep = (x: number, y: number, d: Dir) => {
      const {dx, dy} = DIR_VEC[d];
      const tc = Math.round(x) + dx;
      const tr = Math.round(y) + dy;
      return !isWall(tc, tr);
    };

    const draw = () => {
      const g = gameRef.current;
      ctx.fillStyle = '#0d1324';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Walls & ghost house gate
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = MAZE_TEMPLATE[r][c];
          if (ch === '#') {
            ctx.fillStyle = '#1d3b8b';
            ctx.beginPath();
            ctx.roundRect(c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4, 5);
            ctx.fill();
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else if (r === 8 && c === 9) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(c * TILE, r * TILE + TILE / 2 - 2, TILE, 4);
          }
        }
      }

      // Pellets
      ctx.fillStyle = '#f5ebd6';
      for (const key of g.pellets) {
        const [c, r] = key.split(',').map(Number);
        ctx.beginPath();
        ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Power orbs (gentle pulse)
      const pulse = 5.5 + Math.sin(performance.now() * 0.008) * 1.4;
      ctx.fillStyle = '#fbbf24';
      for (const key of g.powers) {
        const [c, r] = key.split(',').map(Number);
        ctx.beginPath();
        ctx.arc(c * TILE + TILE / 2, r * TILE + TILE / 2, pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pac-Man
      const pcx = g.px * TILE + TILE / 2;
      const pcy = g.py * TILE + TILE / 2;
      const angleMap: Record<Dir, number> = {
        right: 0,
        down: Math.PI / 2,
        left: Math.PI,
        up: -Math.PI / 2,
        none: 0,
      };
      const baseAngle = angleMap[g.dir === 'none' ? g.nextDir : g.dir];
      const open = 0.08 + Math.abs(Math.sin(g.mouth)) * 0.34;
      if (g.invulnTimer <= 0 || Math.floor(g.invulnTimer * 10) % 2 === 0) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(pcx, pcy);
        ctx.arc(pcx, pcy, TILE * 0.41, baseAngle + open * Math.PI, baseAngle + (2 - open) * Math.PI);
        ctx.closePath();
        ctx.fill();
      }

      // Ghosts
      for (const gh of g.ghosts) {
        const gx = gh.x * TILE + TILE / 2;
        const gy = gh.y * TILE + TILE / 2;
        const r = TILE * 0.38;
        const frightened = g.frightTimer > 0 && gh.exited;
        const flash = frightened && g.frightTimer < 2 && Math.floor(g.frightTimer * 8) % 2 === 0;
        ctx.fillStyle = frightened ? (flash ? '#f8fafc' : '#2563eb') : gh.color;
        ctx.beginPath();
        ctx.arc(gx, gy - 2, r, Math.PI, 0);
        ctx.lineTo(gx + r, gy + r);
        ctx.lineTo(gx + r * 0.4, gy + r * 0.65);
        ctx.lineTo(gx, gy + r);
        ctx.lineTo(gx - r * 0.4, gy + r * 0.65);
        ctx.lineTo(gx - r, gy + r);
        ctx.closePath();
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx - 3.5, gy - 2.5, 2.8, 0, Math.PI * 2);
        ctx.arc(gx + 3.5, gy - 2.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(gx - 3.5 + DIR_VEC[gh.dir].dx * 1, gy - 2.5 + DIR_VEC[gh.dir].dy * 1, 1.3, 0, Math.PI * 2);
        ctx.arc(gx + 3.5 + DIR_VEC[gh.dir].dx * 1, gy - 2.5 + DIR_VEC[gh.dir].dy * 1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const g = gameRef.current;

      if (g.status === 'playing' && !pausedRef.current) {
        g.mouth += dt * 10;
        if (g.invulnTimer > 0) g.invulnTimer -= dt;
        if (g.frightTimer > 0) g.frightTimer = Math.max(0, g.frightTimer - dt);

        // Player movement with smooth grid snap
        const speed = 4.6 + Math.min(1.8, (g.level - 1) * 0.25);
        const rx = Math.round(g.px);
        const ry = Math.round(g.py);
        const nearCenter = Math.abs(g.px - rx) < 0.16 && Math.abs(g.py - ry) < 0.16;

        if (nearCenter && g.nextDir !== 'none' && canStep(rx, ry, g.nextDir)) {
          if (g.dir !== g.nextDir) {
            g.px = rx;
            g.py = ry;
            g.dir = g.nextDir;
          }
        }

        if (g.dir !== 'none') {
          const {dx, dy} = DIR_VEC[g.dir];
          if (nearCenter && !canStep(rx, ry, g.dir)) {
            g.px = rx;
            g.py = ry;
          } else {
            g.px += dx * speed * dt;
            g.py += dy * speed * dt;
          }
          // Tunnel wrap
          if (g.px < -0.5) g.px = COLS - 0.5;
          if (g.px > COLS - 0.5) g.px = -0.5;
        }

        // Eat pellets & power orbs
        const cKey = `${Math.round(g.px)},${Math.round(g.py)}`;
        if (g.pellets.delete(cKey)) {
          g.score += 10;
          sfx.chomp();
        }
        if (g.powers.delete(cKey)) {
          g.score += 50;
          g.frightTimer = 7.0;
          sfx.powerUp();
        }

        // Level clear
        if (g.pellets.size === 0 && g.powers.size === 0) {
          g.level++;
          g.score += 250;
          const fresh = buildPellets();
          g.pellets = fresh.pellets;
          g.powers = fresh.powers;
          sfx.win();
          resetPositions();
        }

        // Ghosts movement
        const gSpeedBase = (g.frightTimer > 0 ? 2.4 : 3.4) + Math.min(1.6, (g.level - 1) * 0.25);
        for (const gh of g.ghosts) {
          if (!gh.exited) {
            gh.respawnTimer -= dt;
            if (gh.respawnTimer <= 0) {
              gh.x = 9;
              gh.y = 7;
              gh.dir = Math.random() < 0.5 ? 'left' : 'right';
              gh.exited = true;
            }
            continue;
          }
          const gx = Math.round(gh.x);
          const gy = Math.round(gh.y);
          const gNear = Math.abs(gh.x - gx) < 0.14 && Math.abs(gh.y - gy) < 0.14;
          if (gNear) {
            const reverse: Record<Dir, Dir> = {up: 'down', down: 'up', left: 'right', right: 'left', none: 'none'};
            const options: Dir[] = (['up', 'down', 'left', 'right'] as Dir[]).filter(
              (d) => !isWall(gx + DIR_VEC[d].dx, gy + DIR_VEC[d].dy) && !(gy === 7 && gx === 9 && d === 'down'),
            );
            const nonRev = options.filter((d) => d !== reverse[gh.dir]);
            const choices = nonRev.length > 0 ? nonRev : options;
            if (choices.length > 0) {
              if (g.frightTimer > 0 || Math.random() < 0.28) {
                gh.dir = choices[Math.floor(Math.random() * choices.length)];
              } else {
                // Chase Pac-Man heuristically
                choices.sort((a, b) => {
                  const da = Math.hypot(gx + DIR_VEC[a].dx - g.px, gy + DIR_VEC[a].dy - g.py);
                  const db = Math.hypot(gx + DIR_VEC[b].dx - g.px, gy + DIR_VEC[b].dy - g.py);
                  return da - db;
                });
                gh.dir = choices[0];
              }
            }
          }
          gh.x += DIR_VEC[gh.dir].dx * gSpeedBase * dt;
          gh.y += DIR_VEC[gh.dir].dy * gSpeedBase * dt;
          if (gh.x < -0.5) gh.x = COLS - 0.5;
          if (gh.x > COLS - 0.5) gh.x = -0.5;

          // Collision with Pac-Man
          if (Math.hypot(gh.x - g.px, gh.y - g.py) < 0.62) {
            if (g.frightTimer > 0) {
              g.score += 200;
              gh.x = gh.homeX;
              gh.y = gh.homeY;
              gh.exited = false;
              gh.respawnTimer = 2.6;
              sfx.capture();
            } else if (g.invulnTimer <= 0) {
              g.lives--;
              sfx.hurt();
              if (g.lives <= 0) {
                g.status = 'gameover';
              } else {
                resetPositions();
              }
            }
          }
        }

        // Sync HUD & live race progress
        if (g.score !== g.lastReportedScore || g.lives !== g.lastReportedLives || g.status === 'gameover') {
          g.lastReportedScore = g.score;
          g.lastReportedLives = g.lives;
          setHud({score: g.score, lives: g.lives, level: g.level, status: g.status});
          if (g.status === 'gameover') {
            if (!g.finishedReported) {
              g.finishedReported = true;
              g.lastReportAt = now;
              onProgressRef.current?.(g.score, g.lives, true);
            }
          } else if (now - g.lastReportAt > 450) {
            g.lastReportAt = now;
            onProgressRef.current?.(g.score, g.lives, false);
          }
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [resetPositions]);

  return (
    <div className="w-full max-w-[540px] mx-auto select-none space-y-4">
      <div className="flex items-center justify-between text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Level: <strong className="text-ink">{hud.level}</strong></span>
        <span>Lives: <strong className="text-ink">{hud.lives}</strong></span>
      </div>

      <div className="relative rounded-xl overflow-hidden shadow-md border border-slate-800 bg-[#0d1324]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-auto block"
          aria-label="Pac-Man maze game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/45 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Pac-Man</h3>
            <p className="text-sm text-white/80 mt-1 max-w-xs">
              Clear every pellet and use golden power orbs to chase ghosts.
            </p>
            <button
              type="button"
              onClick={() => queueDir('left')}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Maze
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Game Over</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <button
              type="button"
              onClick={() => initGame(true)}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
          </div>
        )}
      </div>

      {/* Touch & mouse D-pad */}
      <div className="flex flex-col items-center gap-1.5 sm:hidden">
        <button
          type="button"
          onClick={() => queueDir('up')}
          aria-label="Move up"
          className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => queueDir('left')}
            aria-label="Move left"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDir('down')}
            aria-label="Move down"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => queueDir('right')}
            aria-label="Move right"
            className="w-12 h-12 rounded-lg border border-line bg-surface flex items-center justify-center active:bg-surface-muted"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        Use Arrow Keys or WASD to steer through the maze · Side tunnel wraps across
      </p>
    </div>
  );
}
