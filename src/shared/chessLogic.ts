/**
 * Pure TypeScript Chess engine with complete legal move generation,
 * castling, en passant, promotion, check/checkmate/stalemate detection,
 * and alpha-beta bot opponent.
 */

export type ChessDifficulty = 'easy' | 'medium' | 'hard';
export type ChessPlayer = 1 | 2; // 1 = White (uppercase), 2 = Black (lowercase)

export interface ChessCoord {
  r: number;
  c: number;
}

export interface ChessMove {
  from: ChessCoord;
  to: ChessCoord;
  promotion?: 'Q' | 'R' | 'B' | 'N';
}

export interface ChessCastlingRights {
  wk: boolean;
  wq: boolean;
  bk: boolean;
  bq: boolean;
}

export interface ChessState {
  kind: 'chess';
  /** 8x8 board. '' empty, P/N/B/R/Q/K White, p/n/b/r/q/k Black */
  board: string[][];
  turn: ChessPlayer;
  winner: ChessPlayer | 'draw' | null;
  endReason: 'checkmate' | 'stalemate' | 'draw50' | 'insufficient' | null;
  inCheck: boolean;
  castling: ChessCastlingRights;
  enPassant: ChessCoord | null;
  lastMove: {from: ChessCoord; to: ChessCoord; san: string} | null;
  capturedByP1: string[];
  capturedByP2: string[];
  halfMoveClock: number;
  moveCount: number;
}

export const CHESS_SIZE = 8;

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export function createChessState(): ChessState {
  const board = [
    ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
    ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
    ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'],
  ];
  return {
    kind: 'chess',
    board,
    turn: 1,
    winner: null,
    endReason: null,
    inCheck: false,
    castling: {wk: true, wq: true, bk: true, bq: true},
    enPassant: null,
    lastMove: null,
    capturedByP1: [],
    capturedByP2: [],
    halfMoveClock: 0,
    moveCount: 0,
  };
}

export function chessOwner(piece: string): ChessPlayer | null {
  if (!piece) return null;
  return piece === piece.toUpperCase() ? 1 : 2;
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function findKing(board: string[][], player: ChessPlayer): ChessCoord | null {
  const target = player === 1 ? 'K' : 'k';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return {r, c};
    }
  }
  return null;
}

function isSquareAttacked(board: string[][], r: number, c: number, byPlayer: ChessPlayer): boolean {
  const pawn = byPlayer === 1 ? 'P' : 'p';
  const knight = byPlayer === 1 ? 'N' : 'n';
  const bishop = byPlayer === 1 ? 'B' : 'b';
  const rook = byPlayer === 1 ? 'R' : 'r';
  const queen = byPlayer === 1 ? 'Q' : 'q';
  const king = byPlayer === 1 ? 'K' : 'k';

  // Pawn attacks
  const pr = byPlayer === 1 ? r + 1 : r - 1;
  if (inBounds(pr, c - 1) && board[pr][c - 1] === pawn) return true;
  if (inBounds(pr, c + 1) && board[pr][c + 1] === pawn) return true;

  // Knight attacks
  const kMoves = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of kMoves) {
    const nr = r + dr;
    const nc = c + dc;
    if (inBounds(nr, nc) && board[nr][nc] === knight) return true;
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc] === king) return true;
    }
  }

  // Straight sliders (rook/queen)
  const straight = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of straight) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === rook || p === queen) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal sliders (bishop/queen)
  const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diag) {
    let nr = r + dr;
    let nc = c + dc;
    while (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p === bishop || p === queen) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: string[][], player: ChessPlayer): boolean {
  const k = findKing(board, player);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, player === 1 ? 2 : 1);
}

function generatePseudoMoves(state: ChessState, player: ChessPlayer): ChessMove[] {
  const {board, castling, enPassant} = state;
  const opp: ChessPlayer = player === 1 ? 2 : 1;
  const moves: ChessMove[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (chessOwner(piece) !== player) continue;
      const type = piece.toUpperCase();

      if (type === 'P') {
        const dir = player === 1 ? -1 : 1;
        const startRow = player === 1 ? 6 : 1;
        const promoRow = player === 1 ? 0 : 7;

        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          if (r1 === promoRow) {
            moves.push({from: {r, c}, to: {r: r1, c}, promotion: 'Q'});
            moves.push({from: {r, c}, to: {r: r1, c}, promotion: 'R'});
            moves.push({from: {r, c}, to: {r: r1, c}, promotion: 'B'});
            moves.push({from: {r, c}, to: {r: r1, c}, promotion: 'N'});
          } else {
            moves.push({from: {r, c}, to: {r: r1, c}});
            const r2 = r + dir * 2;
            if (r === startRow && !board[r2][c]) {
              moves.push({from: {r, c}, to: {r: r2, c}});
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (!inBounds(r1, nc)) continue;
          const target = board[r1][nc];
          const isEnPassant = enPassant && enPassant.r === r1 && enPassant.c === nc;
          if ((target && chessOwner(target) === opp) || isEnPassant) {
            if (r1 === promoRow) {
              moves.push({from: {r, c}, to: {r: r1, c: nc}, promotion: 'Q'});
              moves.push({from: {r, c}, to: {r: r1, c: nc}, promotion: 'R'});
              moves.push({from: {r, c}, to: {r: r1, c: nc}, promotion: 'B'});
              moves.push({from: {r, c}, to: {r: r1, c: nc}, promotion: 'N'});
            } else {
              moves.push({from: {r, c}, to: {r: r1, c: nc}});
            }
          }
        }
      } else if (type === 'N') {
        const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of jumps) {
          const nr = r + dr;
          const nc = c + dc;
          if (!inBounds(nr, nc)) continue;
          if (chessOwner(board[nr][nc]) !== player) {
            moves.push({from: {r, c}, to: {r: nr, c: nc}});
          }
        }
      } else if (type === 'B' || type === 'R' || type === 'Q') {
        const dirs: [number, number][] = [];
        if (type === 'B' || type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        if (type === 'R' || type === 'Q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr;
          let nc = c + dc;
          while (inBounds(nr, nc)) {
            const own = chessOwner(board[nr][nc]);
            if (own === player) break;
            moves.push({from: {r, c}, to: {r: nr, c: nc}});
            if (own === opp) break;
            nr += dr;
            nc += dc;
          }
        }
      } else if (type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            if (chessOwner(board[nr][nc]) !== player) {
              moves.push({from: {r, c}, to: {r: nr, c: nc}});
            }
          }
        }
        // Castling
        const homeRow = player === 1 ? 7 : 0;
        if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
          const canK = player === 1 ? castling.wk : castling.bk;
          const canQ = player === 1 ? castling.wq : castling.bq;
          if (
            canK &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            board[homeRow][7] === (player === 1 ? 'R' : 'r') &&
            !isSquareAttacked(board, homeRow, 5, opp) &&
            !isSquareAttacked(board, homeRow, 6, opp)
          ) {
            moves.push({from: {r, c}, to: {r: homeRow, c: 6}});
          }
          if (
            canQ &&
            !board[homeRow][3] &&
            !board[homeRow][2] &&
            !board[homeRow][1] &&
            board[homeRow][0] === (player === 1 ? 'R' : 'r') &&
            !isSquareAttacked(board, homeRow, 3, opp) &&
            !isSquareAttacked(board, homeRow, 2, opp)
          ) {
            moves.push({from: {r, c}, to: {r: homeRow, c: 2}});
          }
        }
      }
    }
  }
  return moves;
}

function applyRawMove(state: ChessState, move: ChessMove): {board: string[][]; captured: string; isEnPassant: boolean; isCastle: boolean} {
  const board = state.board.map((row) => [...row]);
  const piece = board[move.from.r][move.from.c];
  let captured = board[move.to.r][move.to.c];
  let isEnPassant = false;
  let isCastle = false;

  board[move.from.r][move.from.c] = '';

  if (piece.toUpperCase() === 'P' && state.enPassant && move.to.r === state.enPassant.r && move.to.c === state.enPassant.c && !captured) {
    const capRow = move.from.r;
    captured = board[capRow][move.to.c];
    board[capRow][move.to.c] = '';
    isEnPassant = true;
  }

  if (piece.toUpperCase() === 'K' && Math.abs(move.to.c - move.from.c) === 2) {
    isCastle = true;
    const row = move.from.r;
    if (move.to.c === 6) {
      board[row][5] = board[row][7];
      board[row][7] = '';
    } else {
      board[row][3] = board[row][0];
      board[row][0] = '';
    }
  }

  let placed = piece;
  if (piece.toUpperCase() === 'P' && (move.to.r === 0 || move.to.r === 7)) {
    const promo = move.promotion ?? 'Q';
    placed = piece === 'P' ? promo : promo.toLowerCase();
  }
  board[move.to.r][move.to.c] = placed;

  return {board, captured, isEnPassant, isCastle};
}

export function getChessLegalMoves(state: ChessState, player: ChessPlayer = state.turn): ChessMove[] {
  if (state.winner) return [];
  const pseudo = generatePseudoMoves(state, player);
  return pseudo.filter((m) => {
    const {board} = applyRawMove(state, m);
    return !isKingInCheck(board, player);
  });
}

function hasInsufficientMaterial(board: string[][]): boolean {
  const pieces: string[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.toUpperCase() !== 'K') pieces.push(p.toUpperCase());
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0] === 'N' || pieces[0] === 'B')) return true;
  return false;
}

function formatMoveLabel(piece: string, move: ChessMove, captured: string, isCastle: boolean, check: boolean): string {
  const dest = `${FILES[move.to.c]}${8 - move.to.r}`;
  if (isCastle) return (move.to.c === 6 ? 'O-O' : 'O-O-O') + (check ? '+' : '');
  const type = piece.toUpperCase();
  const prefix = type === 'P' ? (captured ? FILES[move.from.c] : '') : type;
  const x = captured ? '×' : '';
  const promo = move.promotion && type === 'P' && (move.to.r === 0 || move.to.r === 7) ? `=${move.promotion}` : '';
  return `${prefix}${x}${dest}${promo}${check ? '+' : ''}`;
}

export function applyChessMove(
  state: ChessState,
  from: ChessCoord,
  to: ChessCoord,
  player: ChessPlayer,
  promotion?: 'Q' | 'R' | 'B' | 'N',
): {ok: true; state: ChessState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};

  const legal = getChessLegalMoves(state, player);
  const match = legal.find(
    (m) =>
      m.from.r === from.r &&
      m.from.c === from.c &&
      m.to.r === to.r &&
      m.to.c === to.c &&
      (!promotion || !m.promotion || m.promotion === promotion),
  );
  if (!match) return {ok: false, reason: 'Illegal chess move'};

  const piece = state.board[from.r][from.c];
  const {board, captured, isCastle} = applyRawMove(state, match);
  const castling = {...state.castling};
  if (piece === 'K') { castling.wk = false; castling.wq = false; }
  if (piece === 'k') { castling.bk = false; castling.bq = false; }
  if (from.r === 7 && from.c === 0) castling.wq = false;
  if (from.r === 7 && from.c === 7) castling.wk = false;
  if (from.r === 0 && from.c === 0) castling.bq = false;
  if (from.r === 0 && from.c === 7) castling.bk = false;
  if (to.r === 7 && to.c === 0) castling.wq = false;
  if (to.r === 7 && to.c === 7) castling.wk = false;
  if (to.r === 0 && to.c === 0) castling.bq = false;
  if (to.r === 0 && to.c === 7) castling.bk = false;

  const enPassant: ChessCoord | null =
    piece.toUpperCase() === 'P' && Math.abs(to.r - from.r) === 2
      ? {r: (from.r + to.r) / 2, c: from.c}
      : null;

  const capturedByP1 = player === 1 && captured ? [...state.capturedByP1, captured] : state.capturedByP1;
  const capturedByP2 = player === 2 && captured ? [...state.capturedByP2, captured] : state.capturedByP2;
  const nextTurn: ChessPlayer = player === 1 ? 2 : 1;
  const inCheck = isKingInCheck(board, nextTurn);
  const halfMoveClock = piece.toUpperCase() === 'P' || captured ? 0 : state.halfMoveClock + 1;

  const nextState: ChessState = {
    kind: 'chess',
    board,
    turn: nextTurn,
    winner: null,
    endReason: null,
    inCheck,
    castling,
    enPassant,
    lastMove: {
      from,
      to,
      san: formatMoveLabel(piece, match, captured, isCastle, inCheck),
    },
    capturedByP1,
    capturedByP2,
    halfMoveClock,
    moveCount: state.moveCount + 1,
  };

  const oppMoves = getChessLegalMoves(nextState, nextTurn);
  if (oppMoves.length === 0) {
    if (inCheck) {
      nextState.winner = player;
      nextState.endReason = 'checkmate';
      nextState.lastMove = {
        ...nextState.lastMove!,
        san: nextState.lastMove!.san.replace(/\+$/, '#'),
      };
    } else {
      nextState.winner = 'draw';
      nextState.endReason = 'stalemate';
    }
  } else if (halfMoveClock >= 100) {
    nextState.winner = 'draw';
    nextState.endReason = 'draw50';
  } else if (hasInsufficientMaterial(board)) {
    nextState.winner = 'draw';
    nextState.endReason = 'insufficient';
  }

  return {ok: true, state: nextState};
}

const PIECE_VALUES: Record<string, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

function evaluateChessBoard(state: ChessState, botPlayer: ChessPlayer): number {
  if (state.winner === botPlayer) return 99999;
  if (state.winner && state.winner !== 'draw') return -99999;
  if (state.winner === 'draw') return 0;

  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = state.board[r][c];
      if (!p) continue;
      const own = chessOwner(p)!;
      const type = p.toUpperCase();
      let val = PIECE_VALUES[type] ?? 0;
      const centerDist = Math.abs(r - 3.5) + Math.abs(c - 3.5);
      if (type === 'P') {
        val += (own === 1 ? 7 - r : r) * 8;
        val += Math.max(0, 3 - Math.abs(c - 3.5)) * 4;
      } else if (type === 'N' || type === 'B') {
        val += Math.max(0, 4.5 - centerDist) * 7;
      } else if (type === 'Q') {
        val += Math.max(0, 4 - centerDist) * 2;
      }
      score += own === botPlayer ? val : -val;
    }
  }
  return score;
}

export function getChessBotMove(
  state: ChessState,
  botPlayer: ChessPlayer,
  difficulty: ChessDifficulty,
): ChessMove | null {
  const moves = getChessLegalMoves(state, botPlayer);
  if (moves.length === 0) return null;
  if (difficulty === 'easy') {
    const captures = moves.filter((m) => Boolean(state.board[m.to.r][m.to.c]));
    if (captures.length > 0 && Math.random() < 0.6) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  const maxDepth = difficulty === 'medium' ? 2 : 3;

  // Order captures first for faster alpha-beta pruning
  const ordered = (list: ChessMove[], board: string[][]) =>
    [...list].sort((a, b) => {
      const ca = board[a.to.r][a.to.c] ? PIECE_VALUES[board[a.to.r][a.to.c].toUpperCase()] ?? 0 : 0;
      const cb = board[b.to.r][b.to.c] ? PIECE_VALUES[board[b.to.r][b.to.c].toUpperCase()] ?? 0 : 0;
      return cb - ca;
    });

  // Only keep Queen promotions in bot search to save branching
  const prunePromos = (list: ChessMove[]) =>
    list.filter((m) => !m.promotion || m.promotion === 'Q');

  function alphabeta(st: ChessState, depth: number, alpha: number, beta: number, maximizing: boolean): number {
    if (depth === 0 || st.winner) return evaluateChessBoard(st, botPlayer);
    const legal = ordered(prunePromos(getChessLegalMoves(st, st.turn)), st.board);
    if (legal.length === 0) return evaluateChessBoard(st, botPlayer);

    if (maximizing) {
      let best = -Infinity;
      for (const m of legal) {
        const res = applyChessMove(st, m.from, m.to, st.turn, m.promotion);
        if (!res.ok) continue;
        best = Math.max(best, alphabeta(res.state, depth - 1, alpha, beta, false));
        alpha = Math.max(alpha, best);
        if (alpha >= beta) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of legal) {
        const res = applyChessMove(st, m.from, m.to, st.turn, m.promotion);
        if (!res.ok) continue;
        best = Math.min(best, alphabeta(res.state, depth - 1, alpha, beta, true));
        beta = Math.min(beta, best);
        if (alpha >= beta) break;
      }
      return best;
    }
  }

  let bestScore = -Infinity;
  let bestMoves: ChessMove[] = [];
  for (const m of ordered(prunePromos(moves), state.board)) {
    const res = applyChessMove(state, m.from, m.to, botPlayer, m.promotion);
    if (!res.ok) continue;
    const sc = alphabeta(res.state, maxDepth - 1, -Infinity, Infinity, false);
    if (sc > bestScore + 1) {
      bestScore = sc;
      bestMoves = [m];
    } else if (Math.abs(sc - bestScore) <= 1) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)] ?? moves[0];
}
