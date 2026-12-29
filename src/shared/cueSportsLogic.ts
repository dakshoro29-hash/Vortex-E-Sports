/**
 * Pure TypeScript physics & rules for shot-based cue/striker games:
 * 1. Carrom (600x600 square board, 9 white + 9 black + 1 red queen, striker)
 * 2. 8 Ball Pool (800x440 table, cue ball + solids 1-7 + 8-ball + stripes 9-15)
 * 3. English Billiards (800x440 table, white + yellow + red balls, classic scoring)
 *
 * Shared identically between server (authoritative validation) and client (60fps replay).
 */

export type CuePlayer = 1 | 2;
export type CueDifficulty = 'easy' | 'medium' | 'hard';

export interface Disc {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: string;
  potted: boolean;
}

export interface ShotRecord {
  seq: number;
  player: CuePlayer;
  angle: number;
  power: number;
  strikerX?: number;
}

/* ---------------- Generic 2D Circle Collision Helpers ---------------- */

function resolveDiscCollision(a: Disc, b: Disc, restitution = 0.92): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const minDist = a.r + b.r;
  if (distSq === 0 || distSq >= minDist * minDist) return false;
  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;

  // Separate overlap
  const overlap = (minDist - dist) * 0.51;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;

  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return true;

  const j = (-(1 + restitution) * velAlongNormal) / 2;
  a.vx -= j * nx;
  a.vy -= j * ny;
  b.vx += j * nx;
  b.vy += j * ny;
  return true;
}

function anyMoving(discs: Disc[], threshold = 4): boolean {
  for (const d of discs) {
    if (!d.potted && Math.hypot(d.vx, d.vy) > threshold) return true;
  }
  return false;
}

/* ============================================================================
 * 1. CARROM (600 x 600 board)
 * ============================================================================ */

export const CARROM_SIZE = 600;
export const CARROM_PAD = 34;
export const CARROM_COIN_R = 13.5;
export const CARROM_STRIKER_R = 18;
export const CARROM_POCKET_R = 26;
export const CARROM_P1_Y = 486;
export const CARROM_P2_Y = 114;
export const CARROM_MIN_X = 122;
export const CARROM_MAX_X = 478;

export const CARROM_POCKETS = [
  {x: CARROM_PAD + 12, y: CARROM_PAD + 12},
  {x: CARROM_SIZE - CARROM_PAD - 12, y: CARROM_PAD + 12},
  {x: CARROM_PAD + 12, y: CARROM_SIZE - CARROM_PAD - 12},
  {x: CARROM_SIZE - CARROM_PAD - 12, y: CARROM_SIZE - CARROM_PAD - 12},
];

export interface CarromState {
  kind: 'carrom';
  /** id 0 = striker, 1..9 = white (P1), 10..18 = black (P2), 19 = queen (red) */
  discs: Disc[];
  turn: CuePlayer;
  winner: CuePlayer | 'draw' | null;
  p1Potted: number;
  p2Potted: number;
  queenState: 'board' | 'pending_p1' | 'pending_p2' | 'p1' | 'p2';
  strikerX: number;
  lastShotNote: string;
  lastShot: ShotRecord | null;
  preShotDiscs: Disc[] | null;
  shotSeq: number;
}

export function createCarromState(): CarromState {
  const cx = CARROM_SIZE / 2;
  const cy = CARROM_SIZE / 2;
  const discs: Disc[] = [];

  // Striker (id 0)
  discs.push({
    id: 0,
    x: cx,
    y: CARROM_P1_Y,
    vx: 0,
    vy: 0,
    r: CARROM_STRIKER_R,
    kind: 'striker',
    potted: false,
  });

  // 19 coins in classic hex cluster (inner ring 6, outer ring 12, queen center)
  const gap = CARROM_COIN_R * 2 + 1.2;
  const whiteSpots: {x: number; y: number}[] = [];
  const blackSpots: {x: number; y: number}[] = [];

  // Inner ring of 6
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i;
    const pt = {x: cx + Math.cos(ang) * gap, y: cy + Math.sin(ang) * gap};
    if (i % 2 === 0) whiteSpots.push(pt);
    else blackSpots.push(pt);
  }
  // Outer ring of 12
  for (let i = 0; i < 12; i++) {
    const ang = (Math.PI / 6) * i;
    const ringR = i % 2 === 0 ? gap * 2 : gap * 1.74;
    const pt = {x: cx + Math.cos(ang) * ringR, y: cy + Math.sin(ang) * ringR};
    if (i % 2 === 0) whiteSpots.push(pt);
    else blackSpots.push(pt);
  }

  for (let i = 0; i < 9; i++) {
    discs.push({id: 1 + i, x: whiteSpots[i].x, y: whiteSpots[i].y, vx: 0, vy: 0, r: CARROM_COIN_R, kind: 'white', potted: false});
  }
  for (let i = 0; i < 9; i++) {
    discs.push({id: 10 + i, x: blackSpots[i].x, y: blackSpots[i].y, vx: 0, vy: 0, r: CARROM_COIN_R, kind: 'black', potted: false});
  }
  // Queen (id 19)
  discs.push({id: 19, x: cx, y: cy, vx: 0, vy: 0, r: CARROM_COIN_R, kind: 'queen', potted: false});

  return {
    kind: 'carrom',
    discs,
    turn: 1,
    winner: null,
    p1Potted: 0,
    p2Potted: 0,
    queenState: 'board',
    strikerX: cx,
    lastShotNote: 'White breaks first — slide striker along your baseline and flick.',
    lastShot: null,
    preShotDiscs: null,
    shotSeq: 0,
  };
}

export function stepCarromPhysics(
  discs: Disc[],
  dt: number,
): {potted: Disc[]; collided: boolean; cushion: boolean} {
  const potted: Disc[] = [];
  let collided = false;
  let cushion = false;
  const friction = Math.pow(0.24, dt);
  const min = CARROM_PAD;
  const max = CARROM_SIZE - CARROM_PAD;

  for (const d of discs) {
    if (d.potted) continue;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= friction;
    d.vy *= friction;
    if (Math.hypot(d.vx, d.vy) < 4) {
      d.vx = 0;
      d.vy = 0;
    }

    // Check pockets first
    let fell = false;
    for (const p of CARROM_POCKETS) {
      if (Math.hypot(d.x - p.x, d.y - p.y) < CARROM_POCKET_R) {
        d.potted = true;
        d.vx = 0;
        d.vy = 0;
        potted.push(d);
        fell = true;
        break;
      }
    }
    if (fell) continue;

    // Walls
    if (d.x - d.r < min) {
      d.x = min + d.r;
      d.vx = Math.abs(d.vx) * 0.82;
      cushion = true;
    } else if (d.x + d.r > max) {
      d.x = max - d.r;
      d.vx = -Math.abs(d.vx) * 0.82;
      cushion = true;
    }
    if (d.y - d.r < min) {
      d.y = min + d.r;
      d.vy = Math.abs(d.vy) * 0.82;
      cushion = true;
    } else if (d.y + d.r > max) {
      d.y = max - d.r;
      d.vy = -Math.abs(d.vy) * 0.82;
      cushion = true;
    }
  }

  for (let i = 0; i < discs.length; i++) {
    if (discs[i].potted) continue;
    for (let j = i + 1; j < discs.length; j++) {
      if (discs[j].potted) continue;
      if (resolveDiscCollision(discs[i], discs[j], 0.9)) {
        collided = true;
      }
    }
  }

  return {potted, collided, cushion};
}

function respotDiscCenter(discs: Disc[], disc: Disc): void {
  disc.potted = false;
  disc.vx = 0;
  disc.vy = 0;
  let x = CARROM_SIZE / 2;
  let y = CARROM_SIZE / 2;
  for (let tries = 0; tries < 24; tries++) {
    const blocked = discs.some((o) => o.id !== disc.id && !o.potted && Math.hypot(o.x - x, o.y - y) < o.r + disc.r + 2);
    if (!blocked) break;
    const ang = tries * 0.9;
    const rad = 16 + tries * 4;
    x = CARROM_SIZE / 2 + Math.cos(ang) * rad;
    y = CARROM_SIZE / 2 + Math.sin(ang) * rad;
  }
  disc.x = x;
  disc.y = y;
}

export function applyCarromShot(
  state: CarromState,
  player: CuePlayer,
  angle: number,
  power: number,
  strikerX: number,
): {ok: true; state: CarromState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  if (!Number.isFinite(angle) || !Number.isFinite(power) || !Number.isFinite(strikerX)) {
    return {ok: false, reason: 'Invalid shot parameters'};
  }

  const clampedX = Math.max(CARROM_MIN_X, Math.min(CARROM_MAX_X, strikerX));
  const clampedPower = Math.max(0.18, Math.min(1, power));
  const baselineY = player === 1 ? CARROM_P1_Y : CARROM_P2_Y;

  const preShotDiscs = state.discs.map((d) =>
    d.id === 0 ? {...d, x: clampedX, y: baselineY, vx: 0, vy: 0, potted: false} : {...d},
  );
  const simDiscs = preShotDiscs.map((d) => ({...d}));
  const striker = simDiscs.find((d) => d.id === 0)!;
  const speed = 260 + clampedPower * 760;
  striker.vx = Math.cos(angle) * speed;
  striker.vy = Math.sin(angle) * speed;

  const pottedAll: Disc[] = [];
  const stepDt = 1 / 120;
  for (let i = 0; i < 650; i++) {
    const res = stepCarromPhysics(simDiscs, stepDt);
    pottedAll.push(...res.potted);
    if (!anyMoving(simDiscs)) break;
  }

  const strikerFoul = pottedAll.some((d) => d.kind === 'striker');
  const myKind = player === 1 ? 'white' : 'black';
  const myPottedCount = pottedAll.filter((d) => d.kind === myKind).length;
  const oppPottedCount = pottedAll.filter((d) => d.kind === (player === 1 ? 'black' : 'white')).length;
  const queenPottedNow = pottedAll.some((d) => d.kind === 'queen');

  let queenState = state.queenState;
  const pendingMine = (player === 1 && queenState === 'pending_p1') || (player === 2 && queenState === 'pending_p2');
  const notes: string[] = [];

  if (queenPottedNow) {
    if (strikerFoul) {
      const q = simDiscs.find((d) => d.id === 19)!;
      respotDiscCenter(simDiscs, q);
      queenState = 'board';
      notes.push('Queen returned (striker fouled)');
    } else if (myPottedCount > 0) {
      queenState = player === 1 ? 'p1' : 'p2';
      notes.push('Queen pocketed and covered!');
    } else {
      queenState = player === 1 ? 'pending_p1' : 'pending_p2';
      notes.push('Queen pocketed — sink your coin next to cover it');
    }
  } else if (pendingMine) {
    if (myPottedCount > 0 && !strikerFoul) {
      queenState = player === 1 ? 'p1' : 'p2';
      notes.push('Queen covered!');
    } else {
      const q = simDiscs.find((d) => d.id === 19)!;
      respotDiscCenter(simDiscs, q);
      queenState = 'board';
      notes.push('Queen returned to center');
    }
  }

  const p1Potted = simDiscs.filter((d) => d.kind === 'white' && d.potted).length;
  const p2Potted = simDiscs.filter((d) => d.kind === 'black' && d.potted).length;

  let winner: CuePlayer | 'draw' | null = null;
  if (p1Potted >= 9) winner = 1;
  else if (p2Potted >= 9) winner = 2;

  const keepTurn = !winner && !strikerFoul && (myPottedCount > 0 || (queenPottedNow && !strikerFoul));
  const nextTurn: CuePlayer = keepTurn ? player : player === 1 ? 2 : 1;

  // Reset striker to next player's baseline
  const strikerOut = simDiscs.find((d) => d.id === 0)!;
  strikerOut.potted = false;
  strikerOut.vx = 0;
  strikerOut.vy = 0;
  strikerOut.x = CARROM_SIZE / 2;
  strikerOut.y = nextTurn === 1 ? CARROM_P1_Y : CARROM_P2_Y;

  if (strikerFoul) notes.push('Foul: striker pocketed');
  else if (myPottedCount > 0) notes.push(`Pocketed ${myPottedCount} ${myKind}`);
  else if (oppPottedCount > 0) notes.push(`Pocketed ${oppPottedCount} opponent coin`);
  if (notes.length === 0) notes.push(`Turn passes to ${nextTurn === 1 ? 'White' : 'Black'}`);

  return {
    ok: true,
    state: {
      kind: 'carrom',
      discs: simDiscs,
      turn: nextTurn,
      winner,
      p1Potted,
      p2Potted,
      queenState,
      strikerX: CARROM_SIZE / 2,
      lastShotNote: notes.join(' · '),
      lastShot: {seq: state.shotSeq + 1, player, angle, power: clampedPower, strikerX: clampedX},
      preShotDiscs,
      shotSeq: state.shotSeq + 1,
    },
  };
}

export function getCarromBotShot(
  state: CarromState,
  botPlayer: CuePlayer,
  difficulty: CueDifficulty,
): {angle: number; power: number; strikerX: number} {
  const myKind = botPlayer === 1 ? 'white' : 'black';
  const myCoins = state.discs.filter((d) => d.kind === myKind && !d.potted);
  const targetCoins =
    state.queenState === 'board' && myCoins.length <= 6
      ? [...myCoins, ...state.discs.filter((d) => d.kind === 'queen' && !d.potted)]
      : myCoins;

  const baselineY = botPlayer === 1 ? CARROM_P1_Y : CARROM_P2_Y;
  const fallbackX = CARROM_SIZE / 2 + (Math.random() - 0.5) * 140;
  if (targetCoins.length === 0) {
    return {angle: botPlayer === 1 ? -Math.PI / 2 : Math.PI / 2, power: 0.7, strikerX: fallbackX};
  }

  let bestScore = Infinity;
  let best = {angle: Math.PI / 2, power: 0.78, strikerX: CARROM_SIZE / 2};
  const jitter = difficulty === 'easy' ? 0.14 : difficulty === 'medium' ? 0.05 : 0.015;

  for (const coin of targetCoins) {
    for (const pocket of CARROM_POCKETS) {
      const dx = coin.x - pocket.x;
      const dy = coin.y - pocket.y;
      const dLen = Math.hypot(dx, dy) || 1;
      // Ghost striker position behind coin
      const gx = coin.x + (dx / dLen) * (CARROM_COIN_R + CARROM_STRIKER_R);
      const gy = coin.y + (dy / dLen) * (CARROM_COIN_R + CARROM_STRIKER_R);
      const fromX = Math.max(CARROM_MIN_X, Math.min(CARROM_MAX_X, gx));
      const ang = Math.atan2(gy - baselineY, gx - fromX);
      const alignErr = Math.abs(Math.cos(ang - Math.atan2(pocket.y - coin.y, pocket.x - coin.x)));
      const dist = Math.hypot(gx - fromX, gy - baselineY) + dLen;
      const score = dist * (1.2 - alignErr * 0.5);
      if (score < bestScore) {
        bestScore = score;
        best = {
          angle: ang + (Math.random() - 0.5) * jitter,
          power: Math.min(0.95, Math.max(0.55, dist / 520)),
          strikerX: fromX,
        };
      }
    }
  }
  return best;
}

/* ============================================================================
 * 2. 8 BALL POOL & ENGLISH BILLIARDS (800 x 440 Table)
 * ============================================================================ */

export const TABLE_W = 800;
export const TABLE_H = 440;
export const TABLE_PAD = 36;
export const BALL_R = 11;
export const POCKET_R = 23;
export const BILLIARDS_WIN_SCORE = 31;

export const TABLE_POCKETS = [
  {x: TABLE_PAD + 4, y: TABLE_PAD + 4},
  {x: TABLE_W / 2, y: TABLE_PAD - 2},
  {x: TABLE_W - TABLE_PAD - 4, y: TABLE_PAD + 4},
  {x: TABLE_PAD + 4, y: TABLE_H - TABLE_PAD - 4},
  {x: TABLE_W / 2, y: TABLE_H - TABLE_PAD + 2},
  {x: TABLE_W - TABLE_PAD - 4, y: TABLE_H - TABLE_PAD - 4},
];

export function stepTablePhysics(
  discs: Disc[],
  dt: number,
): {potted: Disc[]; collided: boolean; cushion: boolean; cueFirstHitId: number | null; hitIds: number[]} {
  const potted: Disc[] = [];
  const hitIds: number[] = [];
  let cueFirstHitId: number | null = null;
  let collided = false;
  let cushion = false;
  const friction = Math.pow(0.28, dt);
  const minX = TABLE_PAD;
  const maxX = TABLE_W - TABLE_PAD;
  const minY = TABLE_PAD;
  const maxY = TABLE_H - TABLE_PAD;

  for (const d of discs) {
    if (d.potted) continue;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= friction;
    d.vy *= friction;
    if (Math.hypot(d.vx, d.vy) < 4) {
      d.vx = 0;
      d.vy = 0;
    }

    let fell = false;
    for (const p of TABLE_POCKETS) {
      if (Math.hypot(d.x - p.x, d.y - p.y) < POCKET_R) {
        d.potted = true;
        d.vx = 0;
        d.vy = 0;
        potted.push(d);
        fell = true;
        break;
      }
    }
    if (fell) continue;

    if (d.x - d.r < minX) {
      d.x = minX + d.r;
      d.vx = Math.abs(d.vx) * 0.84;
      cushion = true;
    } else if (d.x + d.r > maxX) {
      d.x = maxX - d.r;
      d.vx = -Math.abs(d.vx) * 0.84;
      cushion = true;
    }
    if (d.y - d.r < minY) {
      d.y = minY + d.r;
      d.vy = Math.abs(d.vy) * 0.84;
      cushion = true;
    } else if (d.y + d.r > maxY) {
      d.y = maxY - d.r;
      d.vy = -Math.abs(d.vy) * 0.84;
      cushion = true;
    }
  }

  for (let i = 0; i < discs.length; i++) {
    if (discs[i].potted) continue;
    for (let j = i + 1; j < discs.length; j++) {
      if (discs[j].potted) continue;
      if (resolveDiscCollision(discs[i], discs[j], 0.93)) {
        collided = true;
        if (discs[i].id === 0) {
          if (cueFirstHitId === null) cueFirstHitId = discs[j].id;
          if (!hitIds.includes(discs[j].id)) hitIds.push(discs[j].id);
        } else if (discs[j].id === 0) {
          if (cueFirstHitId === null) cueFirstHitId = discs[i].id;
          if (!hitIds.includes(discs[i].id)) hitIds.push(discs[i].id);
        }
      }
    }
  }

  return {potted, collided, cushion, cueFirstHitId, hitIds};
}

function respotBall(discs: Disc[], ball: Disc, tx: number, ty: number): void {
  ball.potted = false;
  ball.vx = 0;
  ball.vy = 0;
  let x = tx;
  let y = ty;
  for (let i = 0; i < 30; i++) {
    const blocked = discs.some(
      (o) => o.id !== ball.id && !o.potted && Math.hypot(o.x - x, o.y - y) < BALL_R * 2.15,
    );
    if (!blocked) break;
    x = Math.max(TABLE_PAD + BALL_R + 4, Math.min(TABLE_W - TABLE_PAD - BALL_R - 4, tx - i * 8));
    y = ty + (i % 2 === 0 ? 1 : -1) * Math.min(60, i * 3);
  }
  ball.x = x;
  ball.y = y;
}

/* ---- 8 Ball Pool ---- */

export type PoolGroup = 'solids' | 'stripes';

export interface Pool8State {
  kind: 'pool8';
  discs: Disc[]; // id 0=cue, 1-7=solids, 8=eight, 9-15=stripes
  turn: CuePlayer;
  winner: CuePlayer | 'draw' | null;
  p1Group: PoolGroup | null;
  p2Group: PoolGroup | null;
  p1Remaining: number;
  p2Remaining: number;
  lastShotNote: string;
  lastShot: ShotRecord | null;
  preShotDiscs: Disc[] | null;
  shotSeq: number;
}

export function createPool8State(): Pool8State {
  const discs: Disc[] = [
    {id: 0, x: 215, y: TABLE_H / 2, vx: 0, vy: 0, r: BALL_R, kind: 'cue', potted: false},
  ];
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  const apexX = 560;
  const apexY = TABLE_H / 2;
  const stepX = BALL_R * Math.sqrt(3) + 1.2;
  const stepY = BALL_R * 2 + 1.2;
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const id = order[idx++];
      const x = apexX + row * stepX;
      const y = apexY + (col - row / 2) * stepY;
      const kind = id === 8 ? 'eight' : id <= 7 ? 'solid' : 'stripe';
      discs.push({id, x, y, vx: 0, vy: 0, r: BALL_R, kind, potted: false});
    }
  }
  return {
    kind: 'pool8',
    discs,
    turn: 1,
    winner: null,
    p1Group: null,
    p2Group: null,
    p1Remaining: 7,
    p2Remaining: 7,
    lastShotNote: 'Open table — break the rack to begin.',
    lastShot: null,
    preShotDiscs: null,
    shotSeq: 0,
  };
}

export function applyPool8Shot(
  state: Pool8State,
  player: CuePlayer,
  angle: number,
  power: number,
): {ok: true; state: Pool8State} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  if (!Number.isFinite(angle) || !Number.isFinite(power)) {
    return {ok: false, reason: 'Invalid shot'};
  }

  const clampedPower = Math.max(0.18, Math.min(1, power));
  const preShotDiscs = state.discs.map((d) => ({...d}));
  const simDiscs = preShotDiscs.map((d) => ({...d}));
  const cue = simDiscs.find((d) => d.id === 0)!;
  const speed = 280 + clampedPower * 780;
  cue.vx = Math.cos(angle) * speed;
  cue.vy = Math.sin(angle) * speed;

  const pottedAll: Disc[] = [];
  const stepDt = 1 / 120;
  for (let i = 0; i < 720; i++) {
    const res = stepTablePhysics(simDiscs, stepDt);
    pottedAll.push(...res.potted);
    if (!anyMoving(simDiscs)) break;
  }

  const scratched = pottedAll.some((d) => d.id === 0);
  const eightPotted = pottedAll.some((d) => d.id === 8);
  const solidPotted = pottedAll.filter((d) => d.id >= 1 && d.id <= 7);
  const stripePotted = pottedAll.filter((d) => d.id >= 9 && d.id <= 15);

  let p1Group = state.p1Group;
  let p2Group = state.p2Group;
  const notes: string[] = [];

  // Assign groups on open table if non-8 balls potted without scratch
  if (!p1Group && !scratched && (solidPotted.length > 0 || stripePotted.length > 0)) {
    const firstKind: PoolGroup = solidPotted.length >= stripePotted.length ? 'solids' : 'stripes';
    if (player === 1) {
      p1Group = firstKind;
      p2Group = firstKind === 'solids' ? 'stripes' : 'solids';
    } else {
      p2Group = firstKind;
      p1Group = firstKind === 'solids' ? 'stripes' : 'solids';
    }
    notes.push(`Player ${player} takes ${firstKind}`);
  }

  const myGroup = player === 1 ? p1Group : p2Group;
  const remainingSolids = simDiscs.filter((d) => d.id >= 1 && d.id <= 7 && !d.potted).length;
  const remainingStripes = simDiscs.filter((d) => d.id >= 9 && d.id <= 15 && !d.potted).length;
  const p1Remaining = p1Group === 'solids' ? remainingSolids : p1Group === 'stripes' ? remainingStripes : 7;
  const p2Remaining = p2Group === 'solids' ? remainingSolids : p2Group === 'stripes' ? remainingStripes : 7;

  let winner: CuePlayer | 'draw' | null = null;
  if (eightPotted) {
    const preEightRemaining =
      myGroup === 'solids'
        ? state.discs.filter((d) => d.id >= 1 && d.id <= 7 && !d.potted).length
        : myGroup === 'stripes'
          ? state.discs.filter((d) => d.id >= 9 && d.id <= 15 && !d.potted).length
          : 7;
    if (preEightRemaining === 0 && !scratched) {
      winner = player;
      notes.push(`8-ball pocketed! Player ${player} wins`);
    } else {
      winner = player === 1 ? 2 : 1;
      notes.push(scratched ? 'Scratched on the 8-ball — opponent wins' : '8-ball pocketed too early — opponent wins');
    }
  }

  if (scratched) {
    respotBall(simDiscs, cue, 215, TABLE_H / 2);
    notes.push('Scratch — cue ball reset');
  }

  const pottedMine =
    !myGroup
      ? solidPotted.length + stripePotted.length > 0
      : myGroup === 'solids'
        ? solidPotted.length > 0
        : stripePotted.length > 0;

  const keepTurn = !winner && !scratched && pottedMine;
  const nextTurn: CuePlayer = keepTurn ? player : player === 1 ? 2 : 1;

  if (notes.length === 0) {
    notes.push(pottedMine ? 'Nice pot — shoot again' : `Turn passes to Player ${nextTurn}`);
  }

  return {
    ok: true,
    state: {
      kind: 'pool8',
      discs: simDiscs,
      turn: nextTurn,
      winner,
      p1Group,
      p2Group,
      p1Remaining,
      p2Remaining,
      lastShotNote: notes.join(' · '),
      lastShot: {seq: state.shotSeq + 1, player, angle, power: clampedPower},
      preShotDiscs,
      shotSeq: state.shotSeq + 1,
    },
  };
}

export function getPool8BotShot(
  state: Pool8State,
  botPlayer: CuePlayer,
  difficulty: CueDifficulty,
): {angle: number; power: number} {
  const cue = state.discs.find((d) => d.id === 0)!;
  const myGroup = botPlayer === 1 ? state.p1Group : state.p2Group;
  let targets = state.discs.filter((d) => {
    if (d.potted || d.id === 0) return false;
    if (!myGroup) return d.id !== 8;
    if (myGroup === 'solids') return d.id >= 1 && d.id <= 7;
    return d.id >= 9 && d.id <= 15;
  });
  if (targets.length === 0) targets = state.discs.filter((d) => d.id === 8 && !d.potted);
  if (targets.length === 0) return {angle: 0, power: 0.6};

  let bestScore = Infinity;
  let bestAngle = 0;
  let bestPower = 0.72;
  const jitter = difficulty === 'easy' ? 0.14 : difficulty === 'medium' ? 0.045 : 0.012;

  for (const ball of targets) {
    for (const p of TABLE_POCKETS) {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const gx = ball.x + (dx / len) * (BALL_R * 2);
      const gy = ball.y + (dy / len) * (BALL_R * 2);
      const ang = Math.atan2(gy - cue.y, gx - cue.x);
      const shotDirDot =
        Math.cos(ang) * ((p.x - ball.x) / len) + Math.sin(ang) * ((p.y - ball.y) / len);
      if (shotDirDot < 0.2) continue;
      const dist = Math.hypot(gx - cue.x, gy - cue.y) + len;
      const score = dist / shotDirDot;
      if (score < bestScore) {
        bestScore = score;
        bestAngle = ang;
        bestPower = Math.min(0.95, Math.max(0.42, dist / 520));
      }
    }
  }

  return {
    angle: bestAngle + (Math.random() - 0.5) * jitter,
    power: bestPower,
  };
}

/* ---- English Billiards (3 Balls: White, Yellow, Red) ---- */

export interface BilliardsState {
  kind: 'billiards';
  /** id 1 = white (P1 cue), id 2 = yellow (P2 cue), id 3 = red */
  discs: Disc[];
  turn: CuePlayer;
  winner: CuePlayer | null;
  p1Score: number;
  p2Score: number;
  targetScore: number;
  lastShotNote: string;
  lastShot: ShotRecord | null;
  preShotDiscs: Disc[] | null;
  shotSeq: number;
}

export function createBilliardsState(): BilliardsState {
  return {
    kind: 'billiards',
    discs: [
      {id: 1, x: 205, y: TABLE_H / 2 + 26, vx: 0, vy: 0, r: BALL_R, kind: 'white', potted: false},
      {id: 2, x: 205, y: TABLE_H / 2 - 26, vx: 0, vy: 0, r: BALL_R, kind: 'yellow', potted: false},
      {id: 3, x: 585, y: TABLE_H / 2, vx: 0, vy: 0, r: BALL_R, kind: 'red', potted: false},
    ],
    turn: 1,
    winner: null,
    p1Score: 0,
    p2Score: 0,
    targetScore: BILLIARDS_WIN_SCORE,
    lastShotNote: 'White plays first — score cannons (+2), pots (+2/+3), and in-offs (+2/+3). First to 31.',
    lastShot: null,
    preShotDiscs: null,
    shotSeq: 0,
  };
}

function stepBilliardsPhysicsInternal(
  discs: Disc[],
  cueId: number,
  dt: number,
): {potted: Disc[]; cueHitIds: number[]; firstHitId: number | null} {
  const potted: Disc[] = [];
  const cueHitIds: number[] = [];
  let firstHitId: number | null = null;
  const friction = Math.pow(0.27, dt);
  const minX = TABLE_PAD;
  const maxX = TABLE_W - TABLE_PAD;
  const minY = TABLE_PAD;
  const maxY = TABLE_H - TABLE_PAD;

  for (const d of discs) {
    if (d.potted) continue;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= friction;
    d.vy *= friction;
    if (Math.hypot(d.vx, d.vy) < 4) {
      d.vx = 0;
      d.vy = 0;
    }

    let fell = false;
    for (const p of TABLE_POCKETS) {
      if (Math.hypot(d.x - p.x, d.y - p.y) < POCKET_R) {
        d.potted = true;
        d.vx = 0;
        d.vy = 0;
        potted.push(d);
        fell = true;
        break;
      }
    }
    if (fell) continue;

    if (d.x - d.r < minX) { d.x = minX + d.r; d.vx = Math.abs(d.vx) * 0.85; }
    else if (d.x + d.r > maxX) { d.x = maxX - d.r; d.vx = -Math.abs(d.vx) * 0.85; }
    if (d.y - d.r < minY) { d.y = minY + d.r; d.vy = Math.abs(d.vy) * 0.85; }
    else if (d.y + d.r > maxY) { d.y = maxY - d.r; d.vy = -Math.abs(d.vy) * 0.85; }
  }

  for (let i = 0; i < discs.length; i++) {
    if (discs[i].potted) continue;
    for (let j = i + 1; j < discs.length; j++) {
      if (discs[j].potted) continue;
      if (resolveDiscCollision(discs[i], discs[j], 0.94)) {
        if (discs[i].id === cueId) {
          if (firstHitId === null) firstHitId = discs[j].id;
          if (!cueHitIds.includes(discs[j].id)) cueHitIds.push(discs[j].id);
        } else if (discs[j].id === cueId) {
          if (firstHitId === null) firstHitId = discs[i].id;
          if (!cueHitIds.includes(discs[i].id)) cueHitIds.push(discs[i].id);
        }
      }
    }
  }

  return {potted, cueHitIds, firstHitId};
}

export function applyBilliardsShot(
  state: BilliardsState,
  player: CuePlayer,
  angle: number,
  power: number,
): {ok: true; state: BilliardsState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};

  const clampedPower = Math.max(0.18, Math.min(1, power));
  const preShotDiscs = state.discs.map((d) => ({...d}));
  const simDiscs = preShotDiscs.map((d) => ({...d}));
  const cueId = player === 1 ? 1 : 2;
  const oppId = player === 1 ? 2 : 1;
  const cue = simDiscs.find((d) => d.id === cueId)!;
  const speed = 260 + clampedPower * 760;
  cue.vx = Math.cos(angle) * speed;
  cue.vy = Math.sin(angle) * speed;

  const pottedAll: Disc[] = [];
  const cueHits = new Set<number>();
  let firstHitId: number | null = null;
  const stepDt = 1 / 120;

  for (let i = 0; i < 720; i++) {
    const res = stepBilliardsPhysicsInternal(simDiscs, cueId, stepDt);
    pottedAll.push(...res.potted);
    if (firstHitId === null && res.firstHitId !== null) firstHitId = res.firstHitId;
    for (const h of res.cueHitIds) cueHits.add(h);
    if (!anyMoving(simDiscs)) break;
  }

  let pts = 0;
  const notes: string[] = [];

  if (cueHits.has(3) && cueHits.has(oppId)) {
    pts += 2;
    notes.push('Cannon (+2)');
  }
  const redPotted = pottedAll.some((d) => d.id === 3);
  const oppPotted = pottedAll.some((d) => d.id === oppId);
  const cuePotted = pottedAll.some((d) => d.id === cueId);

  if (redPotted) {
    pts += 3;
    notes.push('Red potted (+3)');
    respotBall(simDiscs, simDiscs.find((d) => d.id === 3)!, 585, TABLE_H / 2);
  }
  if (oppPotted) {
    pts += 2;
    notes.push('Opponent potted (+2)');
    respotBall(simDiscs, simDiscs.find((d) => d.id === oppId)!, TABLE_W / 2, TABLE_H / 2);
  }
  if (cuePotted) {
    if (firstHitId === 3) {
      pts += 3;
      notes.push('In-off Red (+3)');
    } else if (firstHitId === oppId) {
      pts += 2;
      notes.push('In-off Opponent (+2)');
    } else {
      notes.push('Cue ball dropped');
    }
    respotBall(simDiscs, cue, 205, TABLE_H / 2);
  }

  const p1Score = state.p1Score + (player === 1 ? pts : 0);
  const p2Score = state.p2Score + (player === 2 ? pts : 0);

  let winner: CuePlayer | null = null;
  if (p1Score >= state.targetScore) winner = 1;
  else if (p2Score >= state.targetScore) winner = 2;

  const keepTurn = !winner && pts > 0;
  const nextTurn: CuePlayer = keepTurn ? player : player === 1 ? 2 : 1;

  if (notes.length === 0) notes.push(`No score — ${nextTurn === 1 ? 'White' : 'Yellow'} to play`);

  return {
    ok: true,
    state: {
      kind: 'billiards',
      discs: simDiscs,
      turn: nextTurn,
      winner,
      p1Score,
      p2Score,
      targetScore: state.targetScore,
      lastShotNote: notes.join(' · '),
      lastShot: {seq: state.shotSeq + 1, player, angle, power: clampedPower},
      preShotDiscs,
      shotSeq: state.shotSeq + 1,
    },
  };
}

export function getBilliardsBotShot(
  state: BilliardsState,
  botPlayer: CuePlayer,
  difficulty: CueDifficulty,
): {angle: number; power: number} {
  const cueId = botPlayer === 1 ? 1 : 2;
  const cue = state.discs.find((d) => d.id === cueId)!;
  const red = state.discs.find((d) => d.id === 3)!;
  const opp = state.discs.find((d) => d.id === (botPlayer === 1 ? 2 : 1))!;
  const jitter = difficulty === 'easy' ? 0.16 : difficulty === 'medium' ? 0.05 : 0.015;

  // Prefer potting Red into closest aligned pocket
  let bestScore = Infinity;
  let bestAngle = Math.atan2(red.y - cue.y, red.x - cue.x);
  let bestPower = 0.65;

  for (const target of [red, opp]) {
    for (const p of TABLE_POCKETS) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const len = Math.hypot(dx, dy) || 1;
      const gx = target.x + (dx / len) * (BALL_R * 2);
      const gy = target.y + (dy / len) * (BALL_R * 2);
      const ang = Math.atan2(gy - cue.y, gx - cue.x);
      const dot = Math.cos(ang) * ((p.x - target.x) / len) + Math.sin(ang) * ((p.y - target.y) / len);
      if (dot < 0.25) continue;
      const dist = Math.hypot(gx - cue.x, gy - cue.y) + len;
      const bonus = target.id === 3 ? 0.85 : 1;
      const score = (dist * bonus) / dot;
      if (score < bestScore) {
        bestScore = score;
        bestAngle = ang;
        bestPower = Math.min(0.92, Math.max(0.45, dist / 540));
      }
    }
  }

  return {angle: bestAngle + (Math.random() - 0.5) * jitter, power: bestPower};
}
