/**
 * Pure TypeScript Memory Cards (Concentration) engine shared between
 * the Express/WebSocket server and the React client.
 */

import type {Difficulty, PlayerNum} from './gameLogic';

export const MEMORY_SYMBOLS = [
  'sun',
  'moon',
  'leaf',
  'flame',
  'anchor',
  'compass',
  'crown',
  'gem',
] as const;

export type MemorySymbol = (typeof MEMORY_SYMBOLS)[number];

export interface MemoryCard {
  id: number;
  symbol: MemorySymbol;
  matchedBy: PlayerNum | null;
}

export interface MemoryState {
  kind: 'memory';
  cards: MemoryCard[];
  /** Indices currently flipped face-up during the active turn (0, 1, or 2) */
  revealed: number[];
  /** Last resolved pair so clients can briefly display mismatch before hiding */
  lastPair: {
    indices: [number, number];
    matched: boolean;
    by: PlayerNum;
    seq: number;
  } | null;
  turn: PlayerNum;
  p1Score: number;
  p2Score: number;
  moves: number;
  winner: PlayerNum | 'draw' | null;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createMemoryState(): MemoryState {
  const deck = shuffle([...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS]);
  return {
    kind: 'memory',
    cards: deck.map((symbol, idx) => ({id: idx, symbol, matchedBy: null})),
    revealed: [],
    lastPair: null,
    turn: 1,
    p1Score: 0,
    p2Score: 0,
    moves: 0,
    winner: null,
  };
}

export function applyMemoryFlip(
  state: MemoryState,
  index: number,
  player: PlayerNum,
): {ok: true; state: MemoryState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  if (!Number.isInteger(index) || index < 0 || index >= state.cards.length) {
    return {ok: false, reason: 'Invalid card index'};
  }
  if (state.cards[index].matchedBy !== null) {
    return {ok: false, reason: 'Card already matched'};
  }
  if (state.revealed.includes(index)) {
    return {ok: false, reason: 'Card already flipped'};
  }

  // Start of a new pick (if previous turn left 2 revealed cards, clear them)
  const revealed = state.revealed.length >= 2 ? [index] : [...state.revealed, index];
  if (revealed.length === 1) {
    return {
      ok: true,
      state: {
        ...state,
        revealed,
      },
    };
  }

  // Second card flipped — resolve match immediately
  const [i1, i2] = revealed as [number, number];
  const matched = state.cards[i1].symbol === state.cards[i2].symbol;
  const cards = state.cards.map((c, idx) =>
    matched && (idx === i1 || idx === i2) ? {...c, matchedBy: player} : c,
  );
  const p1Score = state.p1Score + (matched && player === 1 ? 1 : 0);
  const p2Score = state.p2Score + (matched && player === 2 ? 1 : 0);
  const totalMatched = p1Score + p2Score;
  const winner: PlayerNum | 'draw' | null =
    totalMatched >= MEMORY_SYMBOLS.length
      ? p1Score > p2Score
        ? 1
        : p2Score > p1Score
          ? 2
          : 'draw'
      : null;

  return {
    ok: true,
    state: {
      kind: 'memory',
      cards,
      revealed: matched ? [] : [i1, i2],
      lastPair: {
        indices: [i1, i2],
        matched,
        by: player,
        seq: (state.lastPair?.seq ?? 0) + 1,
      },
      turn: winner ? player : matched ? player : player === 1 ? 2 : 1,
      p1Score,
      p2Score,
      moves: state.moves + 1,
      winner,
    },
  };
}

/** Choose a card index for the computer bot using remembered symbol positions */
export function getMemoryBotPick(
  state: MemoryState,
  seen: Map<number, MemorySymbol>,
  difficulty: Difficulty,
): number {
  const available = state.cards
    .filter((c) => c.matchedBy === null && !state.revealed.includes(c.id))
    .map((c) => c.id);
  if (available.length === 0) return 0;

  const recallChance = difficulty === 'easy' ? 0.25 : difficulty === 'medium' ? 0.65 : 0.95;

  // If bot already flipped one card, look for its known pair
  if (state.revealed.length === 1) {
    const firstIdx = state.revealed[0];
    const targetSymbol = state.cards[firstIdx].symbol;
    if (Math.random() < recallChance) {
      for (const idx of available) {
        if (seen.get(idx) === targetSymbol) return idx;
      }
    }
    return available[Math.floor(Math.random() * available.length)];
  }

  // First pick of turn: check if we know any unmatched pair
  if (Math.random() < recallChance) {
    const bySymbol = new Map<MemorySymbol, number[]>();
    for (const idx of available) {
      const sym = seen.get(idx);
      if (!sym) continue;
      const list = bySymbol.get(sym) ?? [];
      list.push(idx);
      if (list.length === 2) return list[0];
      bySymbol.set(sym, list);
    }
  }

  // Otherwise prefer an unseen card for information
  const unseen = available.filter((idx) => !seen.has(idx));
  const pool = unseen.length > 0 && difficulty !== 'easy' ? unseen : available;
  return pool[Math.floor(Math.random() * pool.length)];
}
