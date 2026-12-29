import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, RotateCcw, RotateCw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface TetrisCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const COLS = 10;
const ROWS = 20;
const CELL = 26;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;
const SIDE_W = 130;
const CANVAS_W = BOARD_W + SIDE_W;
const CANVAS_H = BOARD_H;

const SHAPES: Record<string, {color: string; cells: number[][]}> = {
  I: {color: '#06b6d4', cells: [[0, 1], [1, 1], [2, 1], [3, 1]]},
  O: {color: '#facc15', cells: [[1, 0], [2, 0], [1, 1], [2, 1]]},
  T: {color: '#a855f7', cells: [[1, 0], [0, 1], [1, 1], [2, 1]]},
  S: {color: '#22c55e', cells: [[1, 0], [2, 0], [0, 1], [1, 1]]},
  Z: {color: '#ef4444', cells: [[0, 0], [1, 0], [1, 1], [2, 1]]},
  J: {color: '#3b82f6', cells: [[0, 0], [0, 1], [1, 1], [2, 1]]},
  L: {color: '#f97316', cells: [[2, 0], [0, 1], [1, 1], [2, 1]]},
};

const PIECE_KEYS = Object.keys(SHAPES);

interface ActivePiece {
  key: string;
  color: string;
  cells: [number, number][];
  x: number;
  y: number;
}

function makeBag(): string[] {
  const bag = [...PIECE_KEYS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function rotateCells(cells: [number, number][]): [number, number][] {
  // Pivot around piece center-ish (1.5 or 1)
  return cells.map(([x, y]) => [2 - y, x]);
}

function createEmptyGrid(): (string | null)[][] {
  return Array.from({length: ROWS}, () => Array(COLS).fill(null));
}

export function TetrisCanvas({
  paused = false,
  resetKey = 0,
  onProgress,
}: TetrisCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lines: 0,
    level: 1,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
  });

  const pausedRef = useRef(paused);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  onProgressRef.current = onProgress;

  const stateRef = useRef({
    grid: createEmptyGrid(),
    bag: [] as string[],
    nextKey: 'T',
    current: null as ActivePiece | null,
    dropTimer: 0,
    score: 0,
    lines: 0,
    level: 1,
    status: 'ready' as 'ready' | 'playing' | 'gameover',
    lastReportAt: 0,
    lastReportedScore: -1,
    finishedReported: false,
  });

  const pullNextKey = (s: typeof stateRef.current): string => {
    if (s.bag.length === 0) s.bag = makeBag();
    return s.bag.pop()!;
  };

  const collides = (grid: (string | null)[][], cells: [number, number][], ox: number, oy: number) => {
    for (const [cx, cy] of cells) {
      const gx = ox + cx;
      const gy = oy + cy;
      if (gx < 0 || gx >= COLS || gy >= ROWS) return true;
      if (gy >= 0 && grid[gy][gx] !== null) return true;
    }
    return false;
  };

  const spawnPiece = useCallback((s: typeof stateRef.current) => {
    const key = s.nextKey;
    s.nextKey = pullNextKey(s);
    const shape = SHAPES[key];
    const piece: ActivePiece = {
      key,
      color: shape.color,
      cells: shape.cells.map(([x, y]) => [x, y] as [number, number]),
      x: 3,
      y: 0,
    };
    if (collides(s.grid, piece.cells, piece.x, piece.y)) {
      s.status = 'gameover';
      s.current = null;
      return;
    }
    s.current = piece;
  }, []);

  const resetGame = useCallback(
    (startNow: boolean) => {
      const s = stateRef.current;
      s.grid = createEmptyGrid();
      s.bag = makeBag();
      s.nextKey = pullNextKey(s);
      s.current = null;
      s.dropTimer = 0;
      s.score = 0;
      s.lines = 0;
      s.level = 1;
      s.status = startNow ? 'playing' : 'ready';
      s.lastReportAt = 0;
      s.lastReportedScore = -1;
      s.finishedReported = false;
      spawnPiece(s);
      setHud({score: 0, lines: 0, level: 1, status: s.status});
    },
    [spawnPiece],
  );

  useEffect(() => {
    resetGame(false);
  }, [resetGame, resetKey]);

  const lockPiece = useCallback(
    (s: typeof stateRef.current) => {
      if (!s.current) return;
      for (const [cx, cy] of s.current.cells) {
        const gx = s.current.x + cx;
        const gy = s.current.y + cy;
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
          s.grid[gy][gx] = s.current.color;
        }
      }
      // Clear filled lines
      let cleared = 0;
      const kept = s.grid.filter((row) => {
        const full = row.every((cell) => cell !== null);
        if (full) cleared++;
        return !full;
      });
      while (kept.length < ROWS) kept.unshift(Array(COLS).fill(null));
      s.grid = kept;

      if (cleared > 0) {
        const points = [0, 100, 300, 500, 800][cleared] ?? 800;
        s.score += points * s.level;
        s.lines += cleared;
        s.level = 1 + Math.floor(s.lines / 8);
        sfx.lineClear();
      } else {
        sfx.drop();
      }
      spawnPiece(s);
    },
    [spawnPiece],
  );

  const act = useCallback(
    (action: 'left' | 'right' | 'down' | 'rotate' | 'drop') => {
      const s = stateRef.current;
      if (s.status === 'ready') {
        s.status = 'playing';
        setHud((h) => ({...h, status: 'playing'}));
      }
      if (s.status !== 'playing' || pausedRef.current || !s.current) return;

      if (action === 'left' && !collides(s.grid, s.current.cells, s.current.x - 1, s.current.y)) {
        s.current.x -= 1;
      } else if (action === 'right' && !collides(s.grid, s.current.cells, s.current.x + 1, s.current.y)) {
        s.current.x += 1;
      } else if (action === 'down') {
        if (!collides(s.grid, s.current.cells, s.current.x, s.current.y + 1)) {
          s.current.y += 1;
          s.score += 1;
        } else {
          lockPiece(s);
        }
        s.dropTimer = 0;
      } else if (action === 'rotate' && s.current.key !== 'O') {
        const rot = rotateCells(s.current.cells);
        for (const kick of [0, -1, 1, -2, 2]) {
          if (!collides(s.grid, rot, s.current.x + kick, s.current.y)) {
            s.current.cells = rot;
            s.current.x += kick;
            sfx.rotate();
            break;
          }
        }
      } else if (action === 'drop') {
        let steps = 0;
        while (!collides(s.grid, s.current.cells, s.current.x, s.current.y + 1)) {
          s.current.y += 1;
          steps++;
        }
        s.score += steps * 2;
        lockPiece(s);
        s.dropTimer = 0;
      }
    },
    [lockPiece],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); act('left'); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); act('right'); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); act('down'); }
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); act('rotate'); }
      else if (e.key === ' ') { e.preventDefault(); act('drop'); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [act]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawBlock = (x: number, y: number, color: string, size = CELL, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, size - 3, size - 3, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 3, y + 3, size - 6, 4);
      ctx.restore();
    };

    const draw = () => {
      const s = stateRef.current;

      // Board background
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, BOARD_W, BOARD_H);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * CELL, 0);
        ctx.lineTo(c * CELL, BOARD_H);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(BOARD_W, r * CELL);
        ctx.stroke();
      }

      // Locked cells
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const color = s.grid[r][c];
          if (color) drawBlock(c * CELL, r * CELL, color);
        }
      }

      // Active piece + ghost landing preview
      if (s.current) {
        let ghostY = s.current.y;
        while (!collides(s.grid, s.current.cells, s.current.x, ghostY + 1)) ghostY++;
        for (const [cx, cy] of s.current.cells) {
          drawBlock((s.current.x + cx) * CELL, (ghostY + cy) * CELL, s.current.color, CELL, 0.2);
          drawBlock((s.current.x + cx) * CELL, (s.current.y + cy) * CELL, s.current.color);
        }
      }

      // Side panel
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(BOARD_W, 0, SIDE_W, BOARD_H);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('NEXT', BOARD_W + 18, 30);

      const nextShape = SHAPES[s.nextKey];
      for (const [cx, cy] of nextShape.cells) {
        drawBlock(BOARD_W + 24 + cx * 20, 44 + cy * 20, nextShape.color, 20);
      }

      ctx.fillStyle = '#94a3b8';
      ctx.fillText('SCORE', BOARD_W + 18, 138);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText(String(s.score), BOARD_W + 18, 162);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText('LINES', BOARD_W + 18, 212);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText(String(s.lines), BOARD_W + 18, 236);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 11px "IBM Plex Mono", monospace';
      ctx.fillText('LEVEL', BOARD_W + 18, 286);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText(String(s.level), BOARD_W + 18, 310);
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (s.status === 'playing' && !pausedRef.current && s.current) {
        const dropInterval = Math.max(0.11, 0.72 - (s.level - 1) * 0.065);
        s.dropTimer += dt;
        if (s.dropTimer >= dropInterval) {
          s.dropTimer = 0;
          if (!collides(s.grid, s.current.cells, s.current.x, s.current.y + 1)) {
            s.current.y += 1;
          } else {
            lockPiece(s);
          }
        }
      }

      const ended = s.status === 'gameover';
      if (s.score !== s.lastReportedScore || ended) {
        s.lastReportedScore = s.score;
        setHud({score: s.score, lines: s.lines, level: s.level, status: s.status});
        if (ended) {
          if (!s.finishedReported) {
            s.finishedReported = true;
            s.lastReportAt = now;
            onProgressRef.current?.(s.score, 0, true);
          }
        } else if (now - s.lastReportAt > 450 && s.status === 'playing') {
          s.lastReportAt = now;
          onProgressRef.current?.(s.score, 1, false);
        }
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [lockPiece]);

  return (
    <div className="w-full max-w-[420px] mx-auto select-none space-y-4">
      <div className="relative rounded-xl overflow-hidden shadow-md border border-slate-800 bg-[#0f172a]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-auto block"
          aria-label="Tetris block-stacking game"
        />

        {hud.status === 'ready' && (
          <div className="absolute inset-0 bg-black/52 flex flex-col items-center justify-center p-6 text-center text-white">
            <h3 className="font-display text-2xl font-semibold">Tetris</h3>
            <p className="text-sm text-white/85 mt-1 max-w-xs">
              Rotate, stack, and clear complete horizontal rows before the blocks reach the top.
            </p>
            <button
              type="button"
              onClick={() => act('down')}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
            >
              Start Game
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-black/68 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">Topped Out</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} points
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">{hud.lines} lines cleared</p>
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

      {/* Touch controls */}
      <div className="flex items-center justify-between sm:hidden px-1">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => act('left')}
            aria-label="Move left"
            className="w-11 h-11 rounded-lg border border-line bg-surface flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => act('down')}
            aria-label="Soft drop"
            className="w-11 h-11 rounded-lg border border-line bg-surface flex items-center justify-center"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => act('right')}
            aria-label="Move right"
            className="w-11 h-11 rounded-lg border border-line bg-surface flex items-center justify-center"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => act('rotate')}
            aria-label="Rotate piece"
            className="w-11 h-11 rounded-lg bg-ink text-white flex items-center justify-center"
          >
            <RotateCw className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => act('drop')}
            className="px-3.5 h-11 rounded-lg bg-accent text-white text-xs font-medium"
          >
            Drop
          </button>
        </div>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A / D or ← / → to move · W / ↑ to rotate · S / ↓ soft drop · Space hard drop
      </p>
    </div>
  );
}
