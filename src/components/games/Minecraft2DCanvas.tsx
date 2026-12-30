import {useCallback, useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUp, Check, Hammer, Layers, RotateCcw} from 'lucide-react';
import {sfx} from '../../lib/audio';

interface Minecraft2DCanvasProps {
  paused?: boolean;
  resetKey?: number;
  onProgress?: (score: number, lives: number, finished: boolean) => void;
}

const WORLD_W = 56;
const WORLD_H = 26;
const TILE = 30;
const VIEW_W = 620;
const VIEW_H = 400;

const BLOCK_AIR = 0;
const BLOCK_GRASS = 1;
const BLOCK_DIRT = 2;
const BLOCK_STONE = 3;
const BLOCK_WOOD = 4;
const BLOCK_LEAVES = 5;
const BLOCK_PLANKS = 6;
const BLOCK_COAL = 7;
const BLOCK_IRON = 8;
const BLOCK_GOLD = 9;
const BLOCK_DIAMOND = 10;
const BLOCK_TORCH = 11;
const BLOCK_BEDROCK = 12;

type BlockId = number;

const BLOCK_META: Record<BlockId, {name: string; color: string; top?: string; pts: number; solid: boolean}> = {
  [BLOCK_AIR]: {name: 'Air', color: 'transparent', pts: 0, solid: false},
  [BLOCK_GRASS]: {name: 'Grass', color: '#7c5333', top: '#4d9b39', pts: 5, solid: true},
  [BLOCK_DIRT]: {name: 'Dirt', color: '#7c5333', pts: 5, solid: true},
  [BLOCK_STONE]: {name: 'Stone', color: '#6b7280', pts: 12, solid: true},
  [BLOCK_WOOD]: {name: 'Wood', color: '#6f472b', pts: 10, solid: true},
  [BLOCK_LEAVES]: {name: 'Leaves', color: '#2f7d32', pts: 4, solid: true},
  [BLOCK_PLANKS]: {name: 'Planks', color: '#b8834d', pts: 8, solid: true},
  [BLOCK_COAL]: {name: 'Coal', color: '#52525b', pts: 20, solid: true},
  [BLOCK_IRON]: {name: 'Iron', color: '#737373', pts: 35, solid: true},
  [BLOCK_GOLD]: {name: 'Gold', color: '#71717a', pts: 60, solid: true},
  [BLOCK_DIAMOND]: {name: 'Diamond', color: '#64748b', pts: 120, solid: true},
  [BLOCK_TORCH]: {name: 'Torch', color: '#f59e0b', pts: 5, solid: false},
  [BLOCK_BEDROCK]: {name: 'Bedrock', color: '#1f2937', pts: 0, solid: true},
};

const HOTBAR_ITEMS: {slot: number; block: BlockId | 'pick'; label: string; color: string}[] = [
  {slot: 1, block: 'pick', label: 'Pickaxe', color: '#38bdf8'},
  {slot: 2, block: BLOCK_DIRT, label: 'Dirt', color: '#7c5333'},
  {slot: 3, block: BLOCK_WOOD, label: 'Wood', color: '#6f472b'},
  {slot: 4, block: BLOCK_PLANKS, label: 'Planks', color: '#b8834d'},
  {slot: 5, block: BLOCK_STONE, label: 'Stone', color: '#6b7280'},
  {slot: 6, block: BLOCK_TORCH, label: 'Torch', color: '#f59e0b'},
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

interface FloatingTag {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

function generateWorld(): BlockId[][] {
  const grid: BlockId[][] = Array.from({length: WORLD_H}, () =>
    Array<BlockId>(WORLD_W).fill(BLOCK_AIR),
  );
  const heights: number[] = [];
  const seed = Math.random() * 100;

  for (let x = 0; x < WORLD_W; x++) {
    const wave =
      Math.sin((x + seed) * 0.21) * 1.9 + Math.cos((x + seed * 0.5) * 0.11) * 1.3;
    const h = Math.max(6, Math.min(12, Math.round(9 + wave)));
    heights.push(h);

    for (let y = h; y < WORLD_H; y++) {
      if (y === WORLD_H - 1) grid[y][x] = BLOCK_BEDROCK;
      else if (y === h) grid[y][x] = BLOCK_GRASS;
      else if (y < h + 3) grid[y][x] = BLOCK_DIRT;
      else {
        const r = Math.random();
        if (y > 18 && r < 0.055) grid[y][x] = BLOCK_DIAMOND;
        else if (y > 15 && r < 0.09) grid[y][x] = BLOCK_GOLD;
        else if (y > 12 && r < 0.12) grid[y][x] = BLOCK_IRON;
        else if (r < 0.1) grid[y][x] = BLOCK_COAL;
        else grid[y][x] = BLOCK_STONE;
      }
    }
  }

  // Carve a couple of cozy underground caves
  for (let i = 0; i < 4; i++) {
    const cx = 8 + Math.floor(Math.random() * (WORLD_W - 16));
    const cy = 14 + Math.floor(Math.random() * 6);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 3) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx > 1 && tx < WORLD_W - 2 && ty > heights[tx] + 2 && ty < WORLD_H - 2) {
            grid[ty][tx] = BLOCK_AIR;
          }
        }
      }
    }
  }

  // Grow oak trees on surface
  for (let x = 4; x < WORLD_W - 4; x += 6 + Math.floor(Math.random() * 4)) {
    const sy = heights[x];
    const trunkH = 3 + Math.floor(Math.random() * 2);
    for (let t = 1; t <= trunkH; t++) {
      if (sy - t >= 2) grid[sy - t][x] = BLOCK_WOOD;
    }
    const topY = sy - trunkH;
    for (let dy = -2; dy <= 0; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.abs(dx) === 2 && dy === -2) continue;
        const lx = x + dx;
        const ly = topY + dy;
        if (lx >= 0 && lx < WORLD_W && ly >= 0 && ly < WORLD_H && grid[ly][lx] === BLOCK_AIR) {
          grid[ly][lx] = BLOCK_LEAVES;
        }
      }
    }
  }

  return grid;
}

function makeStarterInv(): Record<BlockId, number> {
  return {
    [BLOCK_DIRT]: 8,
    [BLOCK_WOOD]: 2,
    [BLOCK_PLANKS]: 4,
    [BLOCK_STONE]: 4,
    [BLOCK_COAL]: 1,
    [BLOCK_IRON]: 0,
    [BLOCK_GOLD]: 0,
    [BLOCK_DIAMOND]: 0,
    [BLOCK_TORCH]: 4,
  };
}

export function Minecraft2DCanvas({paused = false, resetKey = 0, onProgress}: Minecraft2DCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeSlot, setActiveSlot] = useState(0); // index in HOTBAR_ITEMS
  const [mode, setMode] = useState<'mine' | 'place'>('mine');
  const [inv, setInv] = useState<Record<BlockId, number>>(makeStarterInv);
  const [hud, setHud] = useState({
    score: 0,
    best: 0,
    mined: 0,
    finished: false,
  });

  const pausedRef = useRef(paused);
  const activeSlotRef = useRef(activeSlot);
  const modeRef = useRef(mode);
  const onProgressRef = useRef(onProgress);
  pausedRef.current = paused;
  activeSlotRef.current = activeSlot;
  modeRef.current = mode;
  onProgressRef.current = onProgress;

  const keysRef = useRef({left: false, right: false, jump: false});
  const hoverTileRef = useRef<{tx: number; ty: number} | null>(null);

  const loadBest = () => {
    try {
      return Number(window.localStorage.getItem('playcraft_mc2d_best') || '0') || 0;
    } catch {
      return 0;
    }
  };

  const saveBest = (score: number) => {
    if (score > loadBest()) {
      try {
        window.localStorage.setItem('playcraft_mc2d_best', String(score));
      } catch {
        // ignore storage errors
      }
    }
  };

  const stateRef = useRef({
    world: generateWorld(),
    inv: makeStarterInv(),
    px: (WORLD_W / 2) * TILE,
    py: 4 * TILE,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    walkPhase: 0,
    swingAnim: 0,
    camX: 0,
    camY: 0,
    timeOfDay: 0.15,
    score: 0,
    mined: 0,
    particles: [] as Particle[],
    tags: [] as FloatingTag[],
    finished: false,
    finishedReported: false,
    lastReportedScore: -1,
    lastReportAt: 0,
  });

  const syncInventory = useCallback(() => {
    setInv({...stateRef.current.inv});
  }, []);

  const resetWorld = useCallback(() => {
    const s = stateRef.current;
    s.world = generateWorld();
    s.inv = makeStarterInv();
    // Spawn above surface near center
    const midX = Math.floor(WORLD_W / 2);
    let spawnRow = 4;
    for (let y = 0; y < WORLD_H; y++) {
      if (BLOCK_META[s.world[y][midX]]?.solid) {
        spawnRow = Math.max(1, y - 2);
        break;
      }
    }
    s.px = midX * TILE + TILE / 2;
    s.py = spawnRow * TILE;
    s.vx = 0;
    s.vy = 0;
    s.onGround = false;
    s.score = 0;
    s.mined = 0;
    s.particles = [];
    s.tags = [];
    s.timeOfDay = 0.15;
    s.finished = false;
    s.finishedReported = false;
    s.lastReportedScore = -1;
    s.lastReportAt = 0;
    setInv({...s.inv});
    setHud({score: 0, best: loadBest(), mined: 0, finished: false});
  }, []);

  useEffect(() => {
    resetWorld();
  }, [resetWorld, resetKey]);

  const finishRun = useCallback(() => {
    const s = stateRef.current;
    if (s.finished) return;
    s.finished = true;
    saveBest(s.score);
    setHud({
      score: s.score,
      best: Math.max(loadBest(), s.score),
      mined: s.mined,
      finished: true,
    });
    if (!s.finishedReported) {
      s.finishedReported = true;
      onProgressRef.current?.(s.score, 0, true);
    }
    sfx.win();
  }, []);

  const craftItem = useCallback(
    (recipe: 'planks' | 'torch' | 'gold' | 'diamond') => {
      const s = stateRef.current;
      if (s.finished) return;
      if (recipe === 'planks' && (s.inv[BLOCK_WOOD] ?? 0) >= 1) {
        s.inv[BLOCK_WOOD] -= 1;
        s.inv[BLOCK_PLANKS] = (s.inv[BLOCK_PLANKS] ?? 0) + 4;
        s.score += 25;
        s.tags.push({x: s.px, y: s.py - 28, text: '+4 Planks (+25)', color: '#fde047', life: 1});
        sfx.craft();
      } else if (recipe === 'torch' && (s.inv[BLOCK_WOOD] ?? 0) >= 1 && (s.inv[BLOCK_COAL] ?? 0) >= 1) {
        s.inv[BLOCK_WOOD] -= 1;
        s.inv[BLOCK_COAL] -= 1;
        s.inv[BLOCK_TORCH] = (s.inv[BLOCK_TORCH] ?? 0) + 3;
        s.score += 40;
        s.tags.push({x: s.px, y: s.py - 28, text: '+3 Torches (+40)', color: '#fdba74', life: 1});
        sfx.craft();
      } else if (recipe === 'gold' && (s.inv[BLOCK_GOLD] ?? 0) >= 1) {
        s.inv[BLOCK_GOLD] -= 1;
        s.score += 80;
        s.tags.push({x: s.px, y: s.py - 28, text: 'Gold Ingot +80', color: '#facc15', life: 1});
        sfx.craft();
      } else if (recipe === 'diamond' && (s.inv[BLOCK_DIAMOND] ?? 0) >= 1) {
        s.inv[BLOCK_DIAMOND] -= 1;
        s.score += 150;
        s.tags.push({x: s.px, y: s.py - 28, text: 'Diamond Gem +150', color: '#67e8f9', life: 1});
        sfx.powerUp();
      } else {
        sfx.drillMiss();
        return;
      }
      syncInventory();
    },
    [syncInventory],
  );

  const interactAtTile = useCallback(
    (tx: number, ty: number, forceAction?: 'mine' | 'place') => {
      const s = stateRef.current;
      if (pausedRef.current || s.finished) return;
      if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return;

      const distTiles = Math.hypot(
        tx * TILE + TILE / 2 - s.px,
        ty * TILE + TILE / 2 - s.py,
      ) / TILE;
      if (distTiles > 4.6) return;

      const slotItem = HOTBAR_ITEMS[activeSlotRef.current];
      const action = forceAction ?? (slotItem.block === 'pick' ? 'mine' : modeRef.current);

      if (action === 'mine') {
        const block = s.world[ty][tx];
        if (block === BLOCK_AIR || block === BLOCK_BEDROCK) return;
        const meta = BLOCK_META[block];
        const dropBlock = block === BLOCK_GRASS ? BLOCK_DIRT : block;
        s.world[ty][tx] = BLOCK_AIR;
        s.inv[dropBlock] = (s.inv[dropBlock] ?? 0) + 1;
        s.score += meta.pts;
        s.mined += 1;
        s.swingAnim = 1;
        sfx.mine();

        // Chip particles
        for (let i = 0; i < 7; i++) {
          s.particles.push({
            x: tx * TILE + TILE / 2,
            y: ty * TILE + TILE / 2,
            vx: (Math.random() - 0.5) * 140,
            vy: -40 - Math.random() * 110,
            color: meta.top && i < 2 ? meta.top : meta.color,
            life: 0.45,
          });
        }
        if (meta.pts >= 20) {
          s.tags.push({
            x: tx * TILE + TILE / 2,
            y: ty * TILE,
            text: `+${meta.pts} ${meta.name}`,
            color: block === BLOCK_DIAMOND ? '#67e8f9' : block === BLOCK_GOLD ? '#fde047' : '#ffffff',
            life: 0.85,
          });
        }
        syncInventory();
      } else {
        // Place block
        const placeBlockId = slotItem.block === 'pick' ? BLOCK_PLANKS : slotItem.block;
        if ((s.inv[placeBlockId] ?? 0) <= 0) return;
        if (s.world[ty][tx] !== BLOCK_AIR) return;

        // Don't trap player inside solid block
        if (BLOCK_META[placeBlockId].solid) {
          const left = s.px - 9;
          const right = s.px + 9;
          const top = s.py - 20;
          const bot = s.py + 22;
          const bl = tx * TILE;
          const br = bl + TILE;
          const bt = ty * TILE;
          const bb = bt + TILE;
          if (right > bl && left < br && bot > bt && top < bb) return;
        }

        s.world[ty][tx] = placeBlockId;
        s.inv[placeBlockId] -= 1;
        s.score += 3;
        s.swingAnim = 1;
        sfx.placeBlock();
        syncInventory();
      }
    },
    [syncInventory],
  );

  const handleCanvasPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * VIEW_W + stateRef.current.camX;
    const my = ((e.clientY - rect.top) / rect.height) * VIEW_H + stateRef.current.camY;
    hoverTileRef.current = {tx: Math.floor(mx / TILE), ty: Math.floor(my / TILE)};
  }, []);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * VIEW_W + stateRef.current.camX;
      const my = ((e.clientY - rect.top) / rect.height) * VIEW_H + stateRef.current.camY;
      const tx = Math.floor(mx / TILE);
      const ty = Math.floor(my / TILE);
      hoverTileRef.current = {tx, ty};

      if (e.button === 2) {
        interactAtTile(tx, ty, 'place');
      } else {
        interactAtTile(tx, ty);
      }
    },
    [interactAtTile],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        keysRef.current.jump = true;
      } else if (e.key === 'm' || e.key === 'M') {
        setMode((m) => (m === 'mine' ? 'place' : 'mine'));
      } else if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        setActiveSlot(idx);
        if (idx === 0) setMode('mine');
        else setMode('place');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keysRef.current.jump = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const isSolid = (s: typeof stateRef.current, tx: number, ty: number) => {
      if (tx < 0 || tx >= WORLD_W || ty < 0 || ty >= WORLD_H) return true;
      return Boolean(BLOCK_META[s.world[ty][tx]]?.solid);
    };

    const drawBlock = (block: BlockId, sx: number, sy: number) => {
      const meta = BLOCK_META[block];
      if (block === BLOCK_TORCH) {
        // Warm glow halo
        const glow = ctx.createRadialGradient(
          sx + TILE / 2,
          sy + TILE / 2 - 4,
          2,
          sx + TILE / 2,
          sy + TILE / 2 - 4,
          TILE * 2.2,
        );
        glow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
        glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(sx - TILE * 1.5, sy - TILE * 1.5, TILE * 4, TILE * 4);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx + 13, sy + 12, 4, 16);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(sx + 11, sy + 6, 8, 8);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(sx + 13, sy + 8, 4, 4);
        return;
      }

      ctx.fillStyle = meta.color;
      ctx.fillRect(sx, sy, TILE, TILE);

      if (meta.top) {
        ctx.fillStyle = meta.top;
        ctx.fillRect(sx, sy, TILE, 8);
        ctx.fillRect(sx + 4, sy + 8, 6, 3);
        ctx.fillRect(sx + 18, sy + 8, 7, 3);
      }

      // Grain & ore details
      if (block === BLOCK_STONE) {
        ctx.fillStyle = '#52525b';
        ctx.fillRect(sx + 4, sy + 6, 8, 5);
        ctx.fillRect(sx + 16, sy + 18, 9, 5);
      } else if (block === BLOCK_WOOD) {
        ctx.fillStyle = '#4f311c';
        ctx.fillRect(sx + 6, sy, 3, TILE);
        ctx.fillRect(sx + 20, sy, 3, TILE);
      } else if (block === BLOCK_PLANKS) {
        ctx.fillStyle = '#8d6238';
        ctx.fillRect(sx, sy + 9, TILE, 2);
        ctx.fillRect(sx, sy + 20, TILE, 2);
      } else if (block === BLOCK_LEAVES) {
        ctx.fillStyle = '#3f9d42';
        ctx.fillRect(sx + 4, sy + 4, 8, 6);
        ctx.fillRect(sx + 18, sy + 16, 7, 7);
      } else if (block === BLOCK_COAL) {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(sx + 5, sy + 6, 7, 6);
        ctx.fillRect(sx + 17, sy + 16, 7, 7);
      } else if (block === BLOCK_IRON) {
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(sx + 6, sy + 7, 6, 5);
        ctx.fillRect(sx + 17, sy + 17, 7, 5);
      } else if (block === BLOCK_GOLD) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(sx + 6, sy + 6, 6, 6);
        ctx.fillRect(sx + 16, sy + 16, 8, 6);
      } else if (block === BLOCK_DIAMOND) {
        ctx.fillStyle = '#22d3ee';
        ctx.fillRect(sx + 6, sy + 6, 6, 6);
        ctx.fillRect(sx + 17, sy + 15, 7, 7);
        ctx.fillStyle = '#cffafe';
        ctx.fillRect(sx + 7, sy + 7, 3, 3);
      }

      ctx.strokeStyle = 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
    };

    const draw = () => {
      const s = stateRef.current;

      // Sky gradient cycling day/night
      const daylight = (Math.sin(s.timeOfDay * Math.PI * 2) + 1) / 2;
      const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      if (daylight > 0.35) {
        sky.addColorStop(0, '#38bdf8');
        sky.addColorStop(1, '#bae6fd');
      } else {
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(1, '#312e81');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);

      // Sun / Moon
      const celestialY = 64 + Math.cos(s.timeOfDay * Math.PI * 2) * 28;
      ctx.fillStyle = daylight > 0.35 ? '#fef08a' : '#e2e8f0';
      ctx.fillRect(490, celestialY, 34, 34);

      // Blocky clouds
      ctx.fillStyle = daylight > 0.35 ? 'rgba(255,255,255,0.85)' : 'rgba(148,163,184,0.35)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 220 - s.camX * 0.25) % (VIEW_W + 180) + (VIEW_W + 180)) % (VIEW_W + 180) - 90;
        const cy = 48 + (i % 2) * 28;
        ctx.fillRect(cx, cy, 68, 16);
        ctx.fillRect(cx + 14, cy - 10, 38, 12);
      }

      // Visible world tiles
      const startCol = Math.max(0, Math.floor(s.camX / TILE));
      const endCol = Math.min(WORLD_W - 1, Math.ceil((s.camX + VIEW_W) / TILE));
      const startRow = Math.max(0, Math.floor(s.camY / TILE));
      const endRow = Math.min(WORLD_H - 1, Math.ceil((s.camY + VIEW_H) / TILE));

      for (let y = startRow; y <= endRow; y++) {
        for (let x = startCol; x <= endCol; x++) {
          const b = s.world[y][x];
          if (b === BLOCK_AIR) {
            if (y >= 11) {
              ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
              ctx.fillRect(x * TILE - s.camX, y * TILE - s.camY, TILE, TILE);
            }
            continue;
          }
          drawBlock(b, x * TILE - s.camX, y * TILE - s.camY);
        }
      }

      // Hover reach outline
      const ht = hoverTileRef.current;
      if (ht && ht.tx >= 0 && ht.tx < WORLD_W && ht.ty >= 0 && ht.ty < WORLD_H) {
        const distTiles = Math.hypot(
          ht.tx * TILE + TILE / 2 - s.px,
          ht.ty * TILE + TILE / 2 - s.py,
        ) / TILE;
        if (distTiles <= 4.6) {
          ctx.strokeStyle = modeRef.current === 'place' ? '#fde047' : '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(
            ht.tx * TILE - s.camX + 1,
            ht.ty * TILE - s.camY + 1,
            TILE - 2,
            TILE - 2,
          );
        }
      }

      // Player character (blocky explorer)
      const px = s.px - s.camX;
      const py = s.py - s.camY;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(s.facing, 1);
      const stride = Math.abs(s.vx) > 10 && s.onGround ? Math.sin(s.walkPhase) * 5 : 0;
      // Legs
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(-6 + stride * 0.5, 4, 5, 18);
      ctx.fillRect(1 - stride * 0.5, 4, 5, 18);
      // Shirt
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(-8, -10, 16, 15);
      // Head
      ctx.fillStyle = '#f5cba7';
      ctx.fillRect(-8, -24, 16, 14);
      // Hair
      ctx.fillStyle = '#4a2e1b';
      ctx.fillRect(-8, -25, 16, 5);
      // Eye
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(2, -18, 3, 3);
      // Arm + tool
      ctx.save();
      ctx.translate(4, -6);
      ctx.rotate(-0.4 + s.swingAnim * 1.3);
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(0, 0, 5, 12);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(3, 9, 10, 4);
      ctx.restore();
      ctx.restore();

      // Particles
      for (const p of s.particles) {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - s.camX, p.y - s.camY, 5, 5);
      }

      // Floating tags
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      for (const t of s.tags) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, t.life);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(t.text, t.x - s.camX + 1, t.y - s.camY + 1);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x - s.camX, t.y - s.camY);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;
      const s = stateRef.current;

      if (!pausedRef.current && !s.finished) {
        s.timeOfDay = (s.timeOfDay + dt * 0.008) % 1;
        if (s.swingAnim > 0) s.swingAnim = Math.max(0, s.swingAnim - dt * 6);

        // Horizontal movement
        const speed = 185;
        if (keysRef.current.left && !keysRef.current.right) {
          s.vx = -speed;
          s.facing = -1;
          s.walkPhase += dt * 12;
        } else if (keysRef.current.right && !keysRef.current.left) {
          s.vx = speed;
          s.facing = 1;
          s.walkPhase += dt * 12;
        } else {
          s.vx = 0;
        }

        // Jump
        if (keysRef.current.jump && s.onGround) {
          s.vy = -370;
          s.onGround = false;
          sfx.jump();
        }

        s.vy = Math.min(540, s.vy + 1040 * dt);

        // Move X with solid collision
        const nextX = s.px + s.vx * dt;
        const leftT = Math.floor((nextX - 9) / TILE);
        const rightT = Math.floor((nextX + 9) / TILE);
        const topT = Math.floor((s.py - 20) / TILE);
        const botT = Math.floor((s.py + 20) / TILE);
        let hitX = false;
        if (s.vx < 0 && (isSolid(s, leftT, topT) || isSolid(s, leftT, botT))) hitX = true;
        if (s.vx > 0 && (isSolid(s, rightT, topT) || isSolid(s, rightT, botT))) hitX = true;
        if (!hitX) s.px = Math.max(TILE, Math.min((WORLD_W - 1) * TILE, nextX));

        // Move Y with solid collision
        const nextY = s.py + s.vy * dt;
        const lx = Math.floor((s.px - 8) / TILE);
        const rx = Math.floor((s.px + 8) / TILE);
        s.onGround = false;
        if (s.vy > 0) {
          const footT = Math.floor((nextY + 22) / TILE);
          if (isSolid(s, lx, footT) || isSolid(s, rx, footT)) {
            s.py = footT * TILE - 22;
            s.vy = 0;
            s.onGround = true;
          } else {
            s.py = nextY;
          }
        } else if (s.vy < 0) {
          const headT = Math.floor((nextY - 22) / TILE);
          if (isSolid(s, lx, headT) || isSolid(s, rx, headT)) {
            s.py = (headT + 1) * TILE + 22;
            s.vy = 0;
          } else {
            s.py = nextY;
          }
        }

        // Camera follow smoothly
        const targetCamX = Math.max(0, Math.min(WORLD_W * TILE - VIEW_W, s.px - VIEW_W / 2));
        const targetCamY = Math.max(0, Math.min(WORLD_H * TILE - VIEW_H, s.py - VIEW_H / 2));
        s.camX += (targetCamX - s.camX) * Math.min(1, dt * 8);
        s.camY += (targetCamY - s.camY) * Math.min(1, dt * 8);

        // Particles & tags
        for (const p of s.particles) {
          p.vy += 420 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
        }
        s.particles = s.particles.filter((p) => p.life > 0);
        for (const t of s.tags) {
          t.y -= 28 * dt;
          t.life -= dt;
        }
        s.tags = s.tags.filter((t) => t.life > 0);

        if (s.score !== s.lastReportedScore) {
          s.lastReportedScore = s.score;
          setHud({
            score: s.score,
            best: Math.max(loadBest(), s.score),
            mined: s.mined,
            finished: false,
          });
          if (now - s.lastReportAt > 500) {
            s.lastReportAt = now;
            onProgressRef.current?.(s.score, 3, false);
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
    <div className="w-full max-w-[620px] mx-auto select-none space-y-3">
      {/* Compact HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-mono tabular-nums px-1">
        <span>Score: <strong className="text-ink">{hud.score}</strong></span>
        <span>Blocks: <strong className="text-ink">{hud.mined}</strong></span>
        <span>Best: <strong className="text-ink">{hud.best}</strong></span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'mine' ? 'place' : 'mine'))}
            className={`px-2.5 py-1 rounded-md border text-xs font-sans font-medium flex items-center gap-1 cursor-pointer ${
              mode === 'mine'
                ? 'bg-sky-600 text-white border-sky-700'
                : 'bg-amber-600 text-white border-amber-700'
            }`}
          >
            {mode === 'mine' ? <Hammer className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            <span>{mode === 'mine' ? 'Mine Mode' : 'Place Mode'}</span>
          </button>
          <button
            type="button"
            onClick={finishRun}
            disabled={hud.finished}
            className="px-2.5 py-1 rounded-md bg-emerald-brand hover:opacity-90 disabled:opacity-50 text-white text-xs font-sans font-medium flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Submit Score</span>
          </button>
        </div>
      </div>

      {/* Main Sandbox Canvas */}
      <div className="relative rounded-xl overflow-hidden shadow-md border border-stone-700 bg-[#38bdf8]">
        <canvas
          ref={canvasRef}
          width={VIEW_W}
          height={VIEW_H}
          onPointerMove={handleCanvasPointerMove}
          onPointerDown={handleCanvasPointerDown}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-auto block cursor-crosshair touch-none"
          aria-label="2D Minecraft sandbox world"
        />

        {hud.finished && (
          <div className="absolute inset-0 bg-black/62 flex flex-col items-center justify-center p-6 text-center text-white">
            <p className="font-mono text-xs text-amber-300">World Saved &amp; Scored</p>
            <h3 className="font-display text-3xl font-semibold mt-1 tabular-nums">
              {hud.score} pts
            </h3>
            <p className="text-sm text-white/80 mt-1 tabular-nums">
              {hud.mined} blocks mined · Best: {hud.best}
            </p>
            <button
              type="button"
              onClick={resetWorld}
              className="mt-4 px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>New World</span>
            </button>
          </div>
        )}
      </div>

      {/* Hotbar */}
      <div className="grid grid-cols-6 gap-1.5">
        {HOTBAR_ITEMS.map((item, idx) => {
          const active = activeSlot === idx;
          const count = item.block === 'pick' ? '∞' : inv[item.block] ?? 0;
          return (
            <button
              key={item.slot}
              type="button"
              onClick={() => {
                setActiveSlot(idx);
                setMode(item.block === 'pick' ? 'mine' : 'place');
              }}
              className={`px-2 py-2 rounded-lg border text-xs flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'border-accent bg-surface shadow-xs'
                  : 'border-line bg-surface-muted hover:bg-surface'
              }`}
            >
              <span
                className="w-4 h-4 rounded-xs border border-black/20"
                style={{backgroundColor: item.color}}
              />
              <span className="font-medium text-ink truncate max-w-full">{item.label}</span>
              <span className="font-mono text-[10px] text-ink-muted tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Quick Craft Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <span className="text-ink-muted">Craft:</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => craftItem('planks')}
            className="px-2.5 py-1 rounded-md border border-line bg-surface hover:bg-surface-muted cursor-pointer"
          >
            4 Planks <span className="text-ink-subtle">(1 Wood)</span>
          </button>
          <button
            type="button"
            onClick={() => craftItem('torch')}
            className="px-2.5 py-1 rounded-md border border-line bg-surface hover:bg-surface-muted cursor-pointer"
          >
            3 Torches <span className="text-ink-subtle">(1W+1C)</span>
          </button>
          <button
            type="button"
            onClick={() => craftItem('gold')}
            className="px-2.5 py-1 rounded-md border border-line bg-surface hover:bg-surface-muted cursor-pointer"
          >
            Gold Ingot <span className="text-ink-subtle">({inv[BLOCK_GOLD] ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => craftItem('diamond')}
            className="px-2.5 py-1 rounded-md border border-line bg-surface hover:bg-surface-muted cursor-pointer"
          >
            Diamond <span className="text-ink-subtle">({inv[BLOCK_DIAMOND] ?? 0})</span>
          </button>
        </div>
      </div>

      {/* Mobile movement buttons */}
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.left = true;
          }}
          onPointerUp={() => {
            keysRef.current.left = false;
          }}
          onPointerLeave={() => {
            keysRef.current.left = false;
          }}
          aria-label="Walk left"
          className="py-2.5 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.jump = true;
          }}
          onPointerUp={() => {
            keysRef.current.jump = false;
          }}
          onPointerLeave={() => {
            keysRef.current.jump = false;
          }}
          aria-label="Jump"
          className="py-2.5 rounded-lg bg-accent text-white flex items-center justify-center active:bg-accent-hover cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.right = true;
          }}
          onPointerUp={() => {
            keysRef.current.right = false;
          }}
          onPointerLeave={() => {
            keysRef.current.right = false;
          }}
          aria-label="Walk right"
          className="py-2.5 rounded-lg bg-surface-muted border border-line flex items-center justify-center active:bg-line cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      <p className="text-xs text-ink-muted text-center">
        A/D move · Space jump · Left-click mine · Right-click or M to place blocks · Keys 1–6 hotbar
      </p>
    </div>
  );
}
