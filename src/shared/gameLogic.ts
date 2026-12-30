/**
 * Pure TypeScript game engines shared between the Express/WebSocket server
 * and the React client. Contains zero DOM, React, or asset imports.
 */

import {createArcadeRaceState, type ArcadeRaceState} from './arcadeRaceLogic';
import {createChessState, type ChessState} from './chessLogic';
import {
  createBilliardsState,
  createCarromState,
  createPool8State,
  type BilliardsState,
  type CarromState,
  type Pool8State,
} from './cueSportsLogic';
import {createGuessWhoState, type GuessWhoState} from './guessWhoLogic';
import {createMemoryState, type MemoryState} from './memoryLogic';
import {createTicTacToeState, type TicTacToeState} from './tictactoeLogic';

export * from './arcadeRaceLogic';
export * from './chessLogic';
export * from './cueSportsLogic';
export * from './guessWhoLogic';
export * from './memoryLogic';
export * from './tictactoeLogic';

export type GameId =
  | 'connect4'
  | 'airpaddle'
  | 'checkers'
  | 'gomoku'
  | 'reversi'
  | 'chess'
  | 'carrom'
  | 'pool8'
  | 'billiards'
  | 'pacman'
  | 'mario'
  | 'sonic'
  | 'needforspeed'
  | 'memory'
  | 'guesswho'
  | 'fruitninja'
  | 'flappybird'
  | 'tetris'
  | 'snake'
  | 'invaders'
  | 'breakout'
  | 'asteroids'
  | 'frogger'
  | 'whackamole'
  | 'doodlejump'
  | 'dinorunner'
  | 'pinball'
  | 'tictactoe'
  | 'minecraft2d';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type PlayerNum = 1 | 2;

export interface CellCoord {
  r: number;
  c: number;
}

/* ============================================================================
 * 1. CONNECT FOUR (6 rows x 7 cols)
 * ============================================================================ */

export const C4_ROWS = 6;
export const C4_COLS = 7;

export interface Connect4State {
  kind: 'connect4';
  board: number[][];
  turn: PlayerNum;
  winner: PlayerNum | 'draw' | null;
  winCells: CellCoord[];
  lastMove: CellCoord | null;
  moveCount: number;
}

export function createConnect4State(): Connect4State {
  return {
    kind: 'connect4',
    board: Array.from({length: C4_ROWS}, () => Array(C4_COLS).fill(0)),
    turn: 1,
    winner: null,
    winCells: [],
    lastMove: null,
    moveCount: 0,
  };
}

function findConnect4Win(board: number[][], player: number): CellCoord[] {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      if (board[r][c] !== player) continue;
      for (const [dr, dc] of dirs) {
        const cells: CellCoord[] = [{r, c}];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS || board[nr][nc] !== player) {
            break;
          }
          cells.push({r: nr, c: nc});
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return [];
}

export function getConnect4DropRow(board: number[][], col: number): number {
  if (col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

export function applyConnect4Move(
  state: Connect4State,
  col: number,
  player: PlayerNum,
): {ok: true; state: Connect4State} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  const row = getConnect4DropRow(state.board, col);
  if (row === -1) return {ok: false, reason: 'Column is full'};

  const board = state.board.map((r) => [...r]);
  board[row][col] = player;
  const moveCount = state.moveCount + 1;
  const winCells = findConnect4Win(board, player);
  const winner: PlayerNum | 'draw' | null =
    winCells.length > 0 ? player : moveCount >= C4_ROWS * C4_COLS ? 'draw' : null;

  return {
    ok: true,
    state: {
      kind: 'connect4',
      board,
      turn: winner ? player : player === 1 ? 2 : 1,
      winner,
      winCells,
      lastMove: {r: row, c: col},
      moveCount,
    },
  };
}

function scoreC4Window(window: number[], player: number): number {
  const opp = player === 1 ? 2 : 1;
  let mine = 0;
  let theirs = 0;
  let empty = 0;
  for (const v of window) {
    if (v === player) mine++;
    else if (v === opp) theirs++;
    else empty++;
  }
  if (mine === 4) return 1000;
  if (mine === 3 && empty === 1) return 14;
  if (mine === 2 && empty === 2) return 4;
  if (theirs === 3 && empty === 1) return -18;
  return 0;
}

function evaluateC4Board(board: number[][], player: PlayerNum): number {
  let score = 0;
  const centerCol = Math.floor(C4_COLS / 2);
  for (let r = 0; r < C4_ROWS; r++) {
    if (board[r][centerCol] === player) score += 6;
  }
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += scoreC4Window([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]], player);
    }
  }
  for (let c = 0; c < C4_COLS; c++) {
    for (let r = 0; r <= C4_ROWS - 4; r++) {
      score += scoreC4Window([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]], player);
    }
  }
  for (let r = 0; r <= C4_ROWS - 4; r++) {
    for (let c = 0; c <= C4_COLS - 4; c++) {
      score += scoreC4Window(
        [board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]],
        player,
      );
      score += scoreC4Window(
        [board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]],
        player,
      );
    }
  }
  return score;
}

function c4Minimax(
  board: number[][],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botPlayer: PlayerNum,
): {score: number; col: number} {
  const opp: PlayerNum = botPlayer === 1 ? 2 : 1;
  const validCols = [3, 2, 4, 1, 5, 0, 6].filter((c) => getConnect4DropRow(board, c) !== -1);

  if (findConnect4Win(board, botPlayer).length > 0) return {score: 100000 + depth, col: validCols[0] ?? 3};
  if (findConnect4Win(board, opp).length > 0) return {score: -100000 - depth, col: validCols[0] ?? 3};
  if (validCols.length === 0) return {score: 0, col: 3};
  if (depth === 0) return {score: evaluateC4Board(board, botPlayer), col: validCols[0]};

  let bestCol = validCols[0];
  if (maximizing) {
    let value = -Infinity;
    for (const col of validCols) {
      const row = getConnect4DropRow(board, col);
      board[row][col] = botPlayer;
      const result = c4Minimax(board, depth - 1, alpha, beta, false, botPlayer);
      board[row][col] = 0;
      if (result.score > value) {
        value = result.score;
        bestCol = col;
      }
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return {score: value, col: bestCol};
  } else {
    let value = Infinity;
    for (const col of validCols) {
      const row = getConnect4DropRow(board, col);
      board[row][col] = opp;
      const result = c4Minimax(board, depth - 1, alpha, beta, true, botPlayer);
      board[row][col] = 0;
      if (result.score < value) {
        value = result.score;
        bestCol = col;
      }
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return {score: value, col: bestCol};
  }
}

export function getConnect4BotMove(
  state: Connect4State,
  botPlayer: PlayerNum,
  difficulty: Difficulty,
): number {
  const validCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => getConnect4DropRow(state.board, c) !== -1);
  if (validCols.length === 0) return 0;

  if (difficulty === 'easy') {
    for (const col of validCols) {
      const copy = state.board.map((r) => [...r]);
      const row = getConnect4DropRow(copy, col);
      copy[row][col] = botPlayer;
      if (findConnect4Win(copy, botPlayer).length > 0) return col;
    }
    if (Math.random() < 0.65) {
      return validCols[Math.floor(Math.random() * validCols.length)];
    }
  }

  const depth = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 3 : 4;
  const boardCopy = state.board.map((r) => [...r]);
  return c4Minimax(boardCopy, depth, -Infinity, Infinity, true, botPlayer).col;
}

/* ============================================================================
 * 2. CHECKERS (8 x 8 Draughts with forced captures & multi-jump)
 * ============================================================================ */

export const CHK_SIZE = 8;

export interface CheckersMove {
  from: CellCoord;
  to: CellCoord;
  capture?: CellCoord;
}

export interface CheckersState {
  kind: 'checkers';
  /** 0 empty, 1 P1 man (moves up), 2 P2 man (moves down), 3 P1 king, 4 P2 king */
  board: number[][];
  turn: PlayerNum;
  winner: PlayerNum | 'draw' | null;
  mustContinueFrom: CellCoord | null;
  lastMove: {from: CellCoord; to: CellCoord; captured?: CellCoord} | null;
  p1Count: number;
  p2Count: number;
  movesSinceCapture: number;
}

export function createCheckersState(): CheckersState {
  const board = Array.from({length: CHK_SIZE}, () => Array(CHK_SIZE).fill(0));
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < CHK_SIZE; c++) {
      if ((r + c) % 2 === 1) board[r][c] = 2;
    }
  }
  for (let r = 5; r < 8; r++) {
    for (let c = 0; c < CHK_SIZE; c++) {
      if ((r + c) % 2 === 1) board[r][c] = 1;
    }
  }
  return {
    kind: 'checkers',
    board,
    turn: 1,
    winner: null,
    mustContinueFrom: null,
    lastMove: null,
    p1Count: 12,
    p2Count: 12,
    movesSinceCapture: 0,
  };
}

export function checkersPieceOwner(val: number): PlayerNum | null {
  if (val === 1 || val === 3) return 1;
  if (val === 2 || val === 4) return 2;
  return null;
}

export function isCheckersKing(val: number): boolean {
  return val === 3 || val === 4;
}

function getPieceDirs(val: number): [number, number][] {
  if (val === 1) return [[-1, -1], [-1, 1]];
  if (val === 2) return [[1, -1], [1, 1]];
  if (val === 3 || val === 4) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  return [];
}

function getPieceCaptures(board: number[][], r: number, c: number): CheckersMove[] {
  const val = board[r][c];
  const owner = checkersPieceOwner(val);
  if (!owner) return [];
  const moves: CheckersMove[] = [];
  for (const [dr, dc] of getPieceDirs(val)) {
    const mr = r + dr;
    const mc = c + dc;
    const jr = r + dr * 2;
    const jc = c + dc * 2;
    if (jr < 0 || jr >= CHK_SIZE || jc < 0 || jc >= CHK_SIZE) continue;
    const midOwner = checkersPieceOwner(board[mr][mc]);
    if (midOwner && midOwner !== owner && board[jr][jc] === 0) {
      moves.push({from: {r, c}, to: {r: jr, c: jc}, capture: {r: mr, c: mc}});
    }
  }
  return moves;
}

export function getCheckersLegalMoves(state: CheckersState, player: PlayerNum = state.turn): CheckersMove[] {
  if (state.winner) return [];
  if (state.mustContinueFrom && state.turn === player) {
    return getPieceCaptures(state.board, state.mustContinueFrom.r, state.mustContinueFrom.c);
  }
  const captures: CheckersMove[] = [];
  const normals: CheckersMove[] = [];
  for (let r = 0; r < CHK_SIZE; r++) {
    for (let c = 0; c < CHK_SIZE; c++) {
      const val = state.board[r][c];
      if (checkersPieceOwner(val) !== player) continue;
      const pieceCaps = getPieceCaptures(state.board, r, c);
      captures.push(...pieceCaps);
      if (captures.length === 0) {
        for (const [dr, dc] of getPieceDirs(val)) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < CHK_SIZE && nc >= 0 && nc < CHK_SIZE && state.board[nr][nc] === 0) {
            normals.push({from: {r, c}, to: {r: nr, c: nc}});
          }
        }
      }
    }
  }
  return captures.length > 0 ? captures : normals;
}

export function applyCheckersMove(
  state: CheckersState,
  from: CellCoord,
  to: CellCoord,
  player: PlayerNum,
): {ok: true; state: CheckersState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};

  const legal = getCheckersLegalMoves(state, player);
  const match = legal.find(
    (m) => m.from.r === from.r && m.from.c === from.c && m.to.r === to.r && m.to.c === to.c,
  );
  if (!match) return {ok: false, reason: 'Illegal move'};

  const board = state.board.map((r) => [...r]);
  let val = board[from.r][from.c];
  board[from.r][from.c] = 0;
  if (match.capture) {
    board[match.capture.r][match.capture.c] = 0;
  }

  let promoted = false;
  if (val === 1 && to.r === 0) {
    val = 3;
    promoted = true;
  } else if (val === 2 && to.r === CHK_SIZE - 1) {
    val = 4;
    promoted = true;
  }
  board[to.r][to.c] = val;

  let p1Count = 0;
  let p2Count = 0;
  for (let r = 0; r < CHK_SIZE; r++) {
    for (let c = 0; c < CHK_SIZE; c++) {
      const own = checkersPieceOwner(board[r][c]);
      if (own === 1) p1Count++;
      if (own === 2) p2Count++;
    }
  }

  const nextCaptures =
    match.capture && !promoted ? getPieceCaptures(board, to.r, to.c) : [];
  const mustContinueFrom = nextCaptures.length > 0 ? {r: to.r, c: to.c} : null;
  const nextTurn: PlayerNum = mustContinueFrom ? player : player === 1 ? 2 : 1;
  const movesSinceCapture = match.capture ? 0 : state.movesSinceCapture + 1;

  const provisional: CheckersState = {
    kind: 'checkers',
    board,
    turn: nextTurn,
    winner: null,
    mustContinueFrom,
    lastMove: {from, to, captured: match.capture},
    p1Count,
    p2Count,
    movesSinceCapture,
  };

  if (p1Count === 0) {
    provisional.winner = 2;
  } else if (p2Count === 0) {
    provisional.winner = 1;
  } else if (movesSinceCapture >= 60) {
    provisional.winner = 'draw';
  } else if (getCheckersLegalMoves(provisional, nextTurn).length === 0) {
    provisional.winner = nextTurn === 1 ? 2 : 1;
  }

  return {ok: true, state: provisional};
}

function evaluateCheckers(state: CheckersState, botPlayer: PlayerNum): number {
  if (state.winner === botPlayer) return 10000;
  if (state.winner && state.winner !== 'draw') return -10000;
  if (state.winner === 'draw') return 0;
  let score = 0;
  for (let r = 0; r < CHK_SIZE; r++) {
    for (let c = 0; c < CHK_SIZE; c++) {
      const v = state.board[r][c];
      if (!v) continue;
      const own = checkersPieceOwner(v);
      const isK = isCheckersKing(v);
      const advance = own === 1 ? 7 - r : r;
      const centerBonus = c >= 2 && c <= 5 ? 0.5 : 0;
      const val = (isK ? 16 : 10 + advance * 0.55) + centerBonus;
      score += own === botPlayer ? val : -val;
    }
  }
  return score;
}

export function getCheckersBotMove(
  state: CheckersState,
  botPlayer: PlayerNum,
  difficulty: Difficulty,
): CheckersMove | null {
  const moves = getCheckersLegalMoves(state, botPlayer);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];
  if (difficulty === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  const depth = difficulty === 'medium' ? 2 : 3;

  function search(st: CheckersState, d: number, maximizing: boolean): number {
    if (d === 0 || st.winner) return evaluateCheckers(st, botPlayer);
    const legal = getCheckersLegalMoves(st, st.turn);
    if (legal.length === 0) return evaluateCheckers(st, botPlayer);
    let best = maximizing ? -Infinity : Infinity;
    for (const m of legal) {
      const res = applyCheckersMove(st, m.from, m.to, st.turn);
      if (!res.ok) continue;
      const nextMax = res.state.turn === botPlayer;
      const sc = search(res.state, d - 1, nextMax);
      best = maximizing ? Math.max(best, sc) : Math.min(best, sc);
    }
    return best;
  }

  let bestScore = -Infinity;
  let bestMoves: CheckersMove[] = [moves[0]];
  for (const m of moves) {
    const res = applyCheckersMove(state, m.from, m.to, botPlayer);
    if (!res.ok) continue;
    const sc = search(res.state, depth - 1, res.state.turn === botPlayer);
    if (sc > bestScore + 0.01) {
      bestScore = sc;
      bestMoves = [m];
    } else if (Math.abs(sc - bestScore) <= 0.01) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

/* ============================================================================
 * 3. GOMOKU (13 x 13 Five in a Row)
 * ============================================================================ */

export const GOM_SIZE = 13;

export interface GomokuState {
  kind: 'gomoku';
  board: number[][];
  turn: PlayerNum;
  winner: PlayerNum | 'draw' | null;
  winCells: CellCoord[];
  lastMove: CellCoord | null;
  moveCount: number;
}

export function createGomokuState(): GomokuState {
  return {
    kind: 'gomoku',
    board: Array.from({length: GOM_SIZE}, () => Array(GOM_SIZE).fill(0)),
    turn: 1,
    winner: null,
    winCells: [],
    lastMove: null,
    moveCount: 0,
  };
}

function findGomokuWin(board: number[][], r: number, c: number, player: number): CellCoord[] {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const line: CellCoord[] = [{r, c}];
    for (let k = 1; k < 5; k++) {
      const nr = r + dr * k;
      const nc = c + dc * k;
      if (nr < 0 || nr >= GOM_SIZE || nc < 0 || nc >= GOM_SIZE || board[nr][nc] !== player) break;
      line.push({r: nr, c: nc});
    }
    for (let k = 1; k < 5; k++) {
      const nr = r - dr * k;
      const nc = c - dc * k;
      if (nr < 0 || nr >= GOM_SIZE || nc < 0 || nc >= GOM_SIZE || board[nr][nc] !== player) break;
      line.unshift({r: nr, c: nc});
    }
    if (line.length >= 5) return line.slice(0, 5);
  }
  return [];
}

export function applyGomokuMove(
  state: GomokuState,
  r: number,
  c: number,
  player: PlayerNum,
): {ok: true; state: GomokuState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  if (r < 0 || r >= GOM_SIZE || c < 0 || c >= GOM_SIZE) return {ok: false, reason: 'Out of bounds'};
  if (state.board[r][c] !== 0) return {ok: false, reason: 'Intersection occupied'};

  const board = state.board.map((row) => [...row]);
  board[r][c] = player;
  const moveCount = state.moveCount + 1;
  const winCells = findGomokuWin(board, r, c, player);
  const winner: PlayerNum | 'draw' | null =
    winCells.length >= 5 ? player : moveCount >= GOM_SIZE * GOM_SIZE ? 'draw' : null;

  return {
    ok: true,
    state: {
      kind: 'gomoku',
      board,
      turn: winner ? player : player === 1 ? 2 : 1,
      winner,
      winCells,
      lastMove: {r, c},
      moveCount,
    },
  };
}

function scoreGomokuLine(board: number[][], r: number, c: number, player: number): number {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  let total = 0;
  for (const [dr, dc] of dirs) {
    let count = 1;
    let openEnds = 0;
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < GOM_SIZE && nc >= 0 && nc < GOM_SIZE && board[nr][nc] === player) {
      count++;
      nr += dr;
      nc += dc;
    }
    if (nr >= 0 && nr < GOM_SIZE && nc >= 0 && nc < GOM_SIZE && board[nr][nc] === 0) openEnds++;
    nr = r - dr;
    nc = c - dc;
    while (nr >= 0 && nr < GOM_SIZE && nc >= 0 && nc < GOM_SIZE && board[nr][nc] === player) {
      count++;
      nr -= dr;
      nc -= dc;
    }
    if (nr >= 0 && nr < GOM_SIZE && nc >= 0 && nc < GOM_SIZE && board[nr][nc] === 0) openEnds++;

    if (count >= 5) total += 100000;
    else if (count === 4 && openEnds === 2) total += 12000;
    else if (count === 4 && openEnds === 1) total += 2200;
    else if (count === 3 && openEnds === 2) total += 1600;
    else if (count === 3 && openEnds === 1) total += 180;
    else if (count === 2 && openEnds === 2) total += 140;
    else if (count === 2 && openEnds === 1) total += 20;
  }
  return total;
}

export function getGomokuBotMove(
  state: GomokuState,
  botPlayer: PlayerNum,
  difficulty: Difficulty,
): CellCoord {
  const center = Math.floor(GOM_SIZE / 2);
  if (state.moveCount === 0) return {r: center, c: center};
  const opp: PlayerNum = botPlayer === 1 ? 2 : 1;

  const candidates: CellCoord[] = [];
  for (let r = 0; r < GOM_SIZE; r++) {
    for (let c = 0; c < GOM_SIZE; c++) {
      if (state.board[r][c] !== 0) continue;
      let near = false;
      for (let dr = -2; dr <= 2 && !near; dr++) {
        for (let dc = -2; dc <= 2 && !near; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GOM_SIZE && nc >= 0 && nc < GOM_SIZE && state.board[nr][nc] !== 0) {
            near = true;
          }
        }
      }
      if (near) candidates.push({r, c});
    }
  }
  if (candidates.length === 0) return {r: center, c: center};

  if (difficulty === 'easy' && Math.random() < 0.45) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  let bestScore = -Infinity;
  let best = candidates[0];
  for (const cand of candidates) {
    const attack = scoreGomokuLine(state.board, cand.r, cand.c, botPlayer);
    const defend = scoreGomokuLine(state.board, cand.r, cand.c, opp);
    const dist = Math.abs(cand.r - center) + Math.abs(cand.c - center);
    const defendWeight = difficulty === 'hard' ? 1.05 : 0.9;
    const score = attack * 1.1 + defend * defendWeight - dist * 1.5;
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

/* ============================================================================
 * 4. REVERSI / OTHELLO (8 x 8)
 * ============================================================================ */

export const REV_SIZE = 8;

export interface ReversiState {
  kind: 'reversi';
  board: number[][];
  turn: PlayerNum;
  winner: PlayerNum | 'draw' | null;
  lastMove: CellCoord | null;
  flippedCells: CellCoord[];
  p1Count: number;
  p2Count: number;
  lastPassBy: PlayerNum | null;
}

export function createReversiState(): ReversiState {
  const board = Array.from({length: REV_SIZE}, () => Array(REV_SIZE).fill(0));
  board[3][3] = 2;
  board[3][4] = 1;
  board[4][3] = 1;
  board[4][4] = 2;
  return {
    kind: 'reversi',
    board,
    turn: 1,
    winner: null,
    lastMove: null,
    flippedCells: [],
    p1Count: 2,
    p2Count: 2,
    lastPassBy: null,
  };
}

const REV_DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

export function getReversiFlips(board: number[][], r: number, c: number, player: PlayerNum): CellCoord[] {
  if (r < 0 || r >= REV_SIZE || c < 0 || c >= REV_SIZE || board[r][c] !== 0) return [];
  const opp = player === 1 ? 2 : 1;
  const allFlips: CellCoord[] = [];
  for (const [dr, dc] of REV_DIRS) {
    const line: CellCoord[] = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < REV_SIZE && nc >= 0 && nc < REV_SIZE && board[nr][nc] === opp) {
      line.push({r: nr, c: nc});
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < REV_SIZE && nc >= 0 && nc < REV_SIZE && board[nr][nc] === player) {
      allFlips.push(...line);
    }
  }
  return allFlips;
}

export function getReversiValidMoves(board: number[][], player: PlayerNum): CellCoord[] {
  const moves: CellCoord[] = [];
  for (let r = 0; r < REV_SIZE; r++) {
    for (let c = 0; c < REV_SIZE; c++) {
      if (getReversiFlips(board, r, c, player).length > 0) {
        moves.push({r, c});
      }
    }
  }
  return moves;
}

export function applyReversiMove(
  state: ReversiState,
  r: number,
  c: number,
  player: PlayerNum,
): {ok: true; state: ReversiState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  const flips = getReversiFlips(state.board, r, c, player);
  if (flips.length === 0) return {ok: false, reason: 'Move flips no discs'};

  const board = state.board.map((row) => [...row]);
  board[r][c] = player;
  for (const f of flips) board[f.r][f.c] = player;

  let p1Count = 0;
  let p2Count = 0;
  for (let row = 0; row < REV_SIZE; row++) {
    for (let col = 0; col < REV_SIZE; col++) {
      if (board[row][col] === 1) p1Count++;
      else if (board[row][col] === 2) p2Count++;
    }
  }

  const opp: PlayerNum = player === 1 ? 2 : 1;
  const oppMoves = getReversiValidMoves(board, opp);
  const myMoves = getReversiValidMoves(board, player);
  let turn: PlayerNum = opp;
  let lastPassBy: PlayerNum | null = null;
  let winner: PlayerNum | 'draw' | null = null;

  if (oppMoves.length === 0 && myMoves.length === 0) {
    winner = p1Count > p2Count ? 1 : p2Count > p1Count ? 2 : 'draw';
  } else if (oppMoves.length === 0) {
    turn = player;
    lastPassBy = opp;
  }

  return {
    ok: true,
    state: {
      kind: 'reversi',
      board,
      turn,
      winner,
      lastMove: {r, c},
      flippedCells: flips,
      p1Count,
      p2Count,
      lastPassBy,
    },
  };
}

const REV_WEIGHTS = [
  [120, -25, 20,  5,  5, 20, -25, 120],
  [-25, -40, -5, -5, -5, -5, -40, -25],
  [ 20,  -5, 15,  3,  3, 15,  -5,  20],
  [  5,  -5,  3,  3,  3,  3,  -5,   5],
  [  5,  -5,  3,  3,  3,  3,  -5,   5],
  [ 20,  -5, 15,  3,  3, 15,  -5,  20],
  [-25, -40, -5, -5, -5, -5, -40, -25],
  [120, -25, 20,  5,  5, 20, -25, 120],
];

export function getReversiBotMove(
  state: ReversiState,
  botPlayer: PlayerNum,
  difficulty: Difficulty,
): CellCoord | null {
  const moves = getReversiValidMoves(state.board, botPlayer);
  if (moves.length === 0) return null;
  if (difficulty === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  const opp: PlayerNum = botPlayer === 1 ? 2 : 1;
  let bestScore = -Infinity;
  let best = moves[0];
  for (const m of moves) {
    const res = applyReversiMove(state, m.r, m.c, botPlayer);
    if (!res.ok) continue;
    let score = REV_WEIGHTS[m.r][m.c] + res.state.flippedCells.length * 1.5;
    if (difficulty === 'hard') {
      const oppMoves = getReversiValidMoves(res.state.board, opp);
      score -= oppMoves.length * 4;
      for (const om of oppMoves) {
        if ((om.r === 0 || om.r === 7) && (om.c === 0 || om.c === 7)) score -= 90;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/* ============================================================================
 * 5. AIR PADDLE DUEL (Real-time Arcade Court, 800 x 500)
 * ============================================================================ */

export const COURT_W = 800;
export const COURT_H = 500;
export const PADDLE_W = 14;
export const PADDLE_H = 92;
export const PADDLE_MARGIN = 26;
export const PUCK_RADIUS = 10;
export const PADDLE_WIN_SCORE = 7;

export interface AirPaddleState {
  kind: 'airpaddle';
  p1Y: number;
  p2Y: number;
  puckX: number;
  puckY: number;
  puckVx: number;
  puckVy: number;
  p1Score: number;
  p2Score: number;
  phase: 'serve' | 'playing' | 'ended';
  serveTimer: number;
  serveDir: 1 | -1;
  winner: PlayerNum | null;
  rally: number;
  lastEvent: 'none' | 'paddle' | 'wall' | 'score';
}

export function createAirPaddleState(): AirPaddleState {
  return {
    kind: 'airpaddle',
    p1Y: COURT_H / 2,
    p2Y: COURT_H / 2,
    puckX: COURT_W / 2,
    puckY: COURT_H / 2,
    puckVx: 0,
    puckVy: 0,
    p1Score: 0,
    p2Score: 0,
    phase: 'serve',
    serveTimer: 1.0,
    serveDir: 1,
    winner: null,
    rally: 0,
    lastEvent: 'none',
  };
}

export function clampPaddleY(y: number): number {
  const min = PADDLE_H / 2 + 8;
  const max = COURT_H - PADDLE_H / 2 - 8;
  return Math.max(min, Math.min(max, y));
}

export function stepAirPaddle(
  state: AirPaddleState,
  dt: number,
  p1TargetY: number | null,
  p2TargetY: number | null,
): AirPaddleState {
  if (state.phase === 'ended') return {...state, lastEvent: 'none'};

  const next = {...state, lastEvent: 'none' as AirPaddleState['lastEvent']};
  const maxMove = 540 * dt;

  if (p1TargetY !== null) {
    const target = clampPaddleY(p1TargetY);
    const diff = target - next.p1Y;
    next.p1Y += Math.abs(diff) <= maxMove ? diff : Math.sign(diff) * maxMove;
  }
  if (p2TargetY !== null) {
    const target = clampPaddleY(p2TargetY);
    const diff = target - next.p2Y;
    next.p2Y += Math.abs(diff) <= maxMove ? diff : Math.sign(diff) * maxMove;
  }

  if (next.phase === 'serve') {
    next.serveTimer -= dt;
    next.puckX = COURT_W / 2;
    next.puckY = COURT_H / 2;
    if (next.serveTimer <= 0) {
      next.phase = 'playing';
      const angle = (Math.random() - 0.5) * 0.65;
      const speed = 390;
      next.puckVx = next.serveDir * Math.cos(angle) * speed;
      next.puckVy = Math.sin(angle) * speed;
      next.rally = 0;
    }
    return next;
  }

  next.puckX += next.puckVx * dt;
  next.puckY += next.puckVy * dt;

  // Top/bottom bounce
  if (next.puckY - PUCK_RADIUS < 8) {
    next.puckY = 8 + PUCK_RADIUS;
    next.puckVy = Math.abs(next.puckVy);
    next.lastEvent = 'wall';
  } else if (next.puckY + PUCK_RADIUS > COURT_H - 8) {
    next.puckY = COURT_H - 8 - PUCK_RADIUS;
    next.puckVy = -Math.abs(next.puckVy);
    next.lastEvent = 'wall';
  }

  // Left paddle collision (Player 1)
  const p1Right = PADDLE_MARGIN + PADDLE_W;
  if (
    next.puckVx < 0 &&
    next.puckX - PUCK_RADIUS <= p1Right &&
    next.puckX >= PADDLE_MARGIN - 4 &&
    Math.abs(next.puckY - next.p1Y) <= PADDLE_H / 2 + PUCK_RADIUS
  ) {
    const rel = Math.max(-1, Math.min(1, (next.puckY - next.p1Y) / (PADDLE_H / 2)));
    next.rally++;
    const speed = Math.min(720, Math.hypot(next.puckVx, next.puckVy) + 26);
    const angle = rel * 0.92;
    next.puckVx = Math.cos(angle) * speed;
    next.puckVy = Math.sin(angle) * speed;
    next.puckX = p1Right + PUCK_RADIUS;
    next.lastEvent = 'paddle';
  }

  // Right paddle collision (Player 2)
  const p2Left = COURT_W - PADDLE_MARGIN - PADDLE_W;
  if (
    next.puckVx > 0 &&
    next.puckX + PUCK_RADIUS >= p2Left &&
    next.puckX <= COURT_W - PADDLE_MARGIN + 4 &&
    Math.abs(next.puckY - next.p2Y) <= PADDLE_H / 2 + PUCK_RADIUS
  ) {
    const rel = Math.max(-1, Math.min(1, (next.puckY - next.p2Y) / (PADDLE_H / 2)));
    next.rally++;
    const speed = Math.min(720, Math.hypot(next.puckVx, next.puckVy) + 26);
    const angle = rel * 0.92;
    next.puckVx = -Math.cos(angle) * speed;
    next.puckVy = Math.sin(angle) * speed;
    next.puckX = p2Left - PUCK_RADIUS;
    next.lastEvent = 'paddle';
  }

  // Scoring
  if (next.puckX < -PUCK_RADIUS) {
    next.p2Score++;
    next.lastEvent = 'score';
    if (next.p2Score >= PADDLE_WIN_SCORE) {
      next.phase = 'ended';
      next.winner = 2;
    } else {
      next.phase = 'serve';
      next.serveTimer = 0.9;
      next.serveDir = -1;
      next.puckVx = 0;
      next.puckVy = 0;
    }
  } else if (next.puckX > COURT_W + PUCK_RADIUS) {
    next.p1Score++;
    next.lastEvent = 'score';
    if (next.p1Score >= PADDLE_WIN_SCORE) {
      next.phase = 'ended';
      next.winner = 1;
    } else {
      next.phase = 'serve';
      next.serveTimer = 0.9;
      next.serveDir = 1;
      next.puckVx = 0;
      next.puckVy = 0;
    }
  }

  return next;
}

export type AnyGameState =
  | Connect4State
  | CheckersState
  | GomokuState
  | ReversiState
  | AirPaddleState
  | ChessState
  | CarromState
  | Pool8State
  | BilliardsState
  | ArcadeRaceState
  | MemoryState
  | GuessWhoState
  | TicTacToeState;

export function createInitialGameState(gameId: GameId): AnyGameState {
  switch (gameId) {
    case 'connect4':
      return createConnect4State();
    case 'checkers':
      return createCheckersState();
    case 'gomoku':
      return createGomokuState();
    case 'reversi':
      return createReversiState();
    case 'airpaddle':
      return createAirPaddleState();
    case 'chess':
      return createChessState();
    case 'carrom':
      return createCarromState();
    case 'pool8':
      return createPool8State();
    case 'billiards':
      return createBilliardsState();
    case 'pacman':
      return createArcadeRaceState('pacman');
    case 'mario':
      return createArcadeRaceState('mario');
    case 'sonic':
      return createArcadeRaceState('sonic');
    case 'needforspeed':
      return createArcadeRaceState('needforspeed');
    case 'fruitninja':
      return createArcadeRaceState('fruitninja');
    case 'flappybird':
      return createArcadeRaceState('flappybird');
    case 'memory':
      return createMemoryState();
    case 'guesswho':
      return createGuessWhoState();
    case 'tetris':
      return createArcadeRaceState('tetris');
    case 'snake':
      return createArcadeRaceState('snake');
    case 'invaders':
      return createArcadeRaceState('invaders');
    case 'breakout':
      return createArcadeRaceState('breakout');
    case 'asteroids':
      return createArcadeRaceState('asteroids');
    case 'frogger':
      return createArcadeRaceState('frogger');
    case 'whackamole':
      return createArcadeRaceState('whackamole');
    case 'doodlejump':
      return createArcadeRaceState('doodlejump');
    case 'dinorunner':
      return createArcadeRaceState('dinorunner');
    case 'pinball':
      return createArcadeRaceState('pinball');
    case 'tictactoe':
      return createTicTacToeState();
    case 'minecraft2d':
      return createArcadeRaceState('minecraft2d');
  }
}
