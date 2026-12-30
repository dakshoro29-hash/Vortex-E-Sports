/**
 * Shared state for real-time 2-player online arcade score races.
 */

export type ArcadeRaceKind =
  | 'pacman'
  | 'mario'
  | 'sonic'
  | 'needforspeed'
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
  | 'minecraft2d';

export interface ArcadeRaceState {
  kind: ArcadeRaceKind;
  turn: 1 | 2;
  p1Score: number;
  p2Score: number;
  p1Lives: number;
  p2Lives: number;
  p1Done: boolean;
  p2Done: boolean;
  winner: 1 | 2 | 'draw' | null;
}

export function createArcadeRaceState(kind: ArcadeRaceKind): ArcadeRaceState {
  return {
    kind,
    turn: 1,
    p1Score: 0,
    p2Score: 0,
    p1Lives: 3,
    p2Lives: 3,
    p1Done: false,
    p2Done: false,
    winner: null,
  };
}

export function applyArcadeProgress(
  state: ArcadeRaceState,
  player: 1 | 2,
  score: number,
  lives: number,
  finished: boolean,
): {ok: true; state: ArcadeRaceState} | {ok: false; reason: string} {
  if (!Number.isFinite(score) || !Number.isFinite(lives)) {
    return {ok: false, reason: 'Invalid score update'};
  }
  const safeScore = Math.max(0, Math.min(999999, Math.round(score)));
  const safeLives = Math.max(0, Math.min(9, Math.round(lives)));

  const next: ArcadeRaceState = {
    ...state,
    p1Score: player === 1 ? Math.max(state.p1Score, safeScore) : state.p1Score,
    p2Score: player === 2 ? Math.max(state.p2Score, safeScore) : state.p2Score,
    p1Lives: player === 1 ? safeLives : state.p1Lives,
    p2Lives: player === 2 ? safeLives : state.p2Lives,
    p1Done: player === 1 ? state.p1Done || finished : state.p1Done,
    p2Done: player === 2 ? state.p2Done || finished : state.p2Done,
  };

  if (next.p1Done && next.p2Done) {
    next.winner =
      next.p1Score > next.p2Score ? 1 : next.p2Score > next.p1Score ? 2 : 'draw';
  }

  return {ok: true, state: next};
}
