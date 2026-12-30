/**
 * Pure TypeScript Tic Tac Toe engine shared between server and client.
 */

export type TttMark = 0 | 1 | 2;

export interface TicTacToeState {
  kind: 'tictactoe';
  board: TttMark[]; // 9 cells row-major
  turn: 1 | 2;
  winner: 1 | 2 | 'draw' | null;
  winLine: number[];
  lastMove: number | null;
  moveCount: number;
}

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createTicTacToeState(): TicTacToeState {
  return {
    kind: 'tictactoe',
    board: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    turn: 1,
    winner: null,
    winLine: [],
    lastMove: null,
    moveCount: 0,
  };
}

function findWinLine(board: TttMark[], player: 1 | 2): number[] {
  for (const line of WIN_LINES) {
    if (board[line[0]] === player && board[line[1]] === player && board[line[2]] === player) {
      return line;
    }
  }
  return [];
}

export function applyTicTacToeMove(
  state: TicTacToeState,
  index: number,
  player: 1 | 2,
): {ok: true; state: TicTacToeState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  if (!Number.isInteger(index) || index < 0 || index > 8) {
    return {ok: false, reason: 'Invalid cell index'};
  }
  if (state.board[index] !== 0) return {ok: false, reason: 'Cell already occupied'};

  const board = [...state.board] as TttMark[];
  board[index] = player;
  const moveCount = state.moveCount + 1;
  const winLine = findWinLine(board, player);
  const winner: 1 | 2 | 'draw' | null =
    winLine.length > 0 ? player : moveCount >= 9 ? 'draw' : null;

  return {
    ok: true,
    state: {
      kind: 'tictactoe',
      board,
      turn: winner ? player : player === 1 ? 2 : 1,
      winner,
      winLine,
      lastMove: index,
      moveCount,
    },
  };
}

function minimax(board: TttMark[], depth: number, isMax: boolean, bot: 1 | 2): number {
  const opp: 1 | 2 = bot === 1 ? 2 : 1;
  if (findWinLine(board, bot).length > 0) return 10 - depth;
  if (findWinLine(board, opp).length > 0) return depth - 10;
  const empty = board.reduce<number[]>((acc, v, i) => (v === 0 ? [...acc, i] : acc), []);
  if (empty.length === 0) return 0;

  if (isMax) {
    let best = -Infinity;
    for (const i of empty) {
      board[i] = bot;
      best = Math.max(best, minimax(board, depth + 1, false, bot));
      board[i] = 0;
    }
    return best;
  }
  let best = Infinity;
  for (const i of empty) {
    board[i] = opp;
    best = Math.min(best, minimax(board, depth + 1, true, bot));
    board[i] = 0;
  }
  return best;
}

export function getTicTacToeBotMove(
  state: TicTacToeState,
  bot: 1 | 2,
  difficulty: 'easy' | 'medium' | 'hard',
): number {
  const empty = state.board.reduce<number[]>((acc, v, i) => (v === 0 ? [...acc, i] : acc), []);
  if (empty.length === 0) return 0;
  if (difficulty === 'easy') {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  if (difficulty === 'medium' && Math.random() < 0.35) {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  const board = [...state.board] as TttMark[];
  let bestScore = -Infinity;
  let bestMoves: number[] = [empty[0]];
  for (const i of empty) {
    board[i] = bot;
    const score = minimax(board, 0, false, bot);
    board[i] = 0;
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [i];
    } else if (score === bestScore) {
      bestMoves.push(i);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}
