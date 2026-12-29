/**
 * Pure TypeScript Guess the Person deduction engine shared between
 * the Express/WebSocket server and the React client.
 */

import type {Difficulty, PlayerNum} from './gameLogic';

export type HairColor = 'dark' | 'blond' | 'red' | 'silver';
export type ShirtColor = 'blue' | 'red' | 'green' | 'amber';
export type HairStyle = 'short' | 'long' | 'curly' | 'bun';

export interface CharacterTraits {
  id: number;
  name: string;
  hairColor: HairColor;
  hairStyle: HairStyle;
  skinTone: string;
  shirtColor: ShirtColor;
  glasses: boolean;
  hat: boolean;
  beard: boolean;
  earrings: boolean;
  smiling: boolean;
}

export const CHARACTERS: CharacterTraits[] = [
  {id: 0, name: 'Maya', hairColor: 'dark', hairStyle: 'long', skinTone: '#e0ac82', shirtColor: 'red', glasses: true, hat: false, beard: false, earrings: true, smiling: true},
  {id: 1, name: 'Liam', hairColor: 'blond', hairStyle: 'short', skinTone: '#f2c9a6', shirtColor: 'blue', glasses: false, hat: true, beard: true, earrings: false, smiling: true},
  {id: 2, name: 'Noah', hairColor: 'dark', hairStyle: 'curly', skinTone: '#8d5524', shirtColor: 'green', glasses: true, hat: false, beard: true, earrings: false, smiling: false},
  {id: 3, name: 'Clara', hairColor: 'red', hairStyle: 'bun', skinTone: '#f5d2b8', shirtColor: 'amber', glasses: false, hat: false, beard: false, earrings: true, smiling: true},
  {id: 4, name: 'Owen', hairColor: 'silver', hairStyle: 'short', skinTone: '#ecc4a0', shirtColor: 'blue', glasses: true, hat: true, beard: true, earrings: false, smiling: false},
  {id: 5, name: 'Sora', hairColor: 'dark', hairStyle: 'bun', skinTone: '#e9c19c', shirtColor: 'green', glasses: false, hat: false, beard: false, earrings: true, smiling: true},
  {id: 6, name: 'Leo', hairColor: 'red', hairStyle: 'curly', skinTone: '#f3ccb0', shirtColor: 'red', glasses: false, hat: true, beard: false, earrings: false, smiling: true},
  {id: 7, name: 'Nadia', hairColor: 'dark', hairStyle: 'curly', skinTone: '#a56b43', shirtColor: 'amber', glasses: true, hat: false, beard: false, earrings: true, smiling: false},
  {id: 8, name: 'Arthur', hairColor: 'silver', hairStyle: 'short', skinTone: '#f0c6a4', shirtColor: 'red', glasses: true, hat: false, beard: false, earrings: false, smiling: true},
  {id: 9, name: 'Freya', hairColor: 'blond', hairStyle: 'long', skinTone: '#f6d6be', shirtColor: 'blue', glasses: false, hat: true, beard: false, earrings: true, smiling: false},
  {id: 10, name: 'Mateo', hairColor: 'dark', hairStyle: 'short', skinTone: '#c68652', shirtColor: 'amber', glasses: false, hat: false, beard: true, earrings: false, smiling: true},
  {id: 11, name: 'Iris', hairColor: 'silver', hairStyle: 'long', skinTone: '#e8c1a2', shirtColor: 'green', glasses: false, hat: true, beard: false, earrings: false, smiling: true},
  {id: 12, name: 'Felix', hairColor: 'blond', hairStyle: 'curly', skinTone: '#f4cfb4', shirtColor: 'green', glasses: true, hat: false, beard: true, earrings: false, smiling: false},
  {id: 13, name: 'Priya', hairColor: 'red', hairStyle: 'long', skinTone: '#b97b4c', shirtColor: 'blue', glasses: true, hat: false, beard: false, earrings: true, smiling: true},
  {id: 14, name: 'Zane', hairColor: 'silver', hairStyle: 'curly', skinTone: '#7d4e2d', shirtColor: 'amber', glasses: false, hat: true, beard: true, earrings: false, smiling: true},
  {id: 15, name: 'Hannah', hairColor: 'blond', hairStyle: 'bun', skinTone: '#f2ccb0', shirtColor: 'red', glasses: false, hat: false, beard: false, earrings: false, smiling: false},
];

export type GuessQuestionId =
  | 'glasses'
  | 'hat'
  | 'beard'
  | 'earrings'
  | 'smiling'
  | 'hair_dark'
  | 'hair_blond'
  | 'hair_red'
  | 'hair_silver'
  | 'style_long'
  | 'style_curly'
  | 'shirt_blue'
  | 'shirt_red'
  | 'shirt_green'
  | 'shirt_amber';

export interface GuessQuestionDef {
  id: GuessQuestionId;
  label: string;
  test: (c: CharacterTraits) => boolean;
}

export const GUESS_QUESTIONS: GuessQuestionDef[] = [
  {id: 'glasses', label: 'Wears glasses?', test: (c) => c.glasses},
  {id: 'hat', label: 'Wears a hat?', test: (c) => c.hat},
  {id: 'beard', label: 'Has facial hair?', test: (c) => c.beard},
  {id: 'earrings', label: 'Wears earrings?', test: (c) => c.earrings},
  {id: 'smiling', label: 'Is smiling?', test: (c) => c.smiling},
  {id: 'hair_dark', label: 'Dark hair?', test: (c) => c.hairColor === 'dark'},
  {id: 'hair_blond', label: 'Blond hair?', test: (c) => c.hairColor === 'blond'},
  {id: 'hair_red', label: 'Red hair?', test: (c) => c.hairColor === 'red'},
  {id: 'hair_silver', label: 'Silver hair?', test: (c) => c.hairColor === 'silver'},
  {id: 'style_long', label: 'Long hair?', test: (c) => c.hairStyle === 'long'},
  {id: 'style_curly', label: 'Curly hair?', test: (c) => c.hairStyle === 'curly'},
  {id: 'shirt_blue', label: 'Blue shirt?', test: (c) => c.shirtColor === 'blue'},
  {id: 'shirt_red', label: 'Red shirt?', test: (c) => c.shirtColor === 'red'},
  {id: 'shirt_green', label: 'Green shirt?', test: (c) => c.shirtColor === 'green'},
  {id: 'shirt_amber', label: 'Amber shirt?', test: (c) => c.shirtColor === 'amber'},
];

export interface GuessLogEntry {
  by: PlayerNum;
  kind: 'question' | 'guess';
  text: string;
  answer: boolean;
}

export interface GuessWhoState {
  kind: 'guesswho';
  turn: PlayerNum;
  p1SecretId: number;
  p2SecretId: number;
  p1Eliminated: number[];
  p2Eliminated: number[];
  p1Asked: GuessQuestionId[];
  p2Asked: GuessQuestionId[];
  log: GuessLogEntry[];
  winner: PlayerNum | 'draw' | null;
}

export function createGuessWhoState(): GuessWhoState {
  const p1SecretId = Math.floor(Math.random() * CHARACTERS.length);
  let p2SecretId = Math.floor(Math.random() * CHARACTERS.length);
  if (p2SecretId === p1SecretId) {
    p2SecretId = (p1SecretId + 5) % CHARACTERS.length;
  }
  return {
    kind: 'guesswho',
    turn: 1,
    p1SecretId,
    p2SecretId,
    p1Eliminated: [],
    p2Eliminated: [],
    p1Asked: [],
    p2Asked: [],
    log: [],
    winner: null,
  };
}

export function applyGuessWhoQuestion(
  state: GuessWhoState,
  questionId: GuessQuestionId,
  player: PlayerNum,
): {ok: true; state: GuessWhoState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  const q = GUESS_QUESTIONS.find((item) => item.id === questionId);
  if (!q) return {ok: false, reason: 'Unknown question'};

  const asked = player === 1 ? state.p1Asked : state.p2Asked;
  if (asked.includes(questionId)) return {ok: false, reason: 'Question already asked'};

  const targetSecretId = player === 1 ? state.p2SecretId : state.p1SecretId;
  const target = CHARACTERS[targetSecretId];
  const answer = q.test(target);

  const prevElim = new Set(player === 1 ? state.p1Eliminated : state.p2Eliminated);
  for (const ch of CHARACTERS) {
    if (q.test(ch) !== answer) prevElim.add(ch.id);
  }
  const nextElim = Array.from(prevElim);
  const entry: GuessLogEntry = {by: player, kind: 'question', text: q.label, answer};
  const nextLog: GuessLogEntry[] = [entry, ...state.log].slice(0, 18);

  return {
    ok: true,
    state: {
      ...state,
      turn: player === 1 ? 2 : 1,
      p1Eliminated: player === 1 ? nextElim : state.p1Eliminated,
      p2Eliminated: player === 2 ? nextElim : state.p2Eliminated,
      p1Asked: player === 1 ? [...state.p1Asked, questionId] : state.p1Asked,
      p2Asked: player === 2 ? [...state.p2Asked, questionId] : state.p2Asked,
      log: nextLog,
    },
  };
}

export function applyGuessWhoFinalGuess(
  state: GuessWhoState,
  characterId: number,
  player: PlayerNum,
): {ok: true; state: GuessWhoState} | {ok: false; reason: string} {
  if (state.winner) return {ok: false, reason: 'Game already ended'};
  if (state.turn !== player) return {ok: false, reason: 'Not your turn'};
  const ch = CHARACTERS[characterId];
  if (!ch) return {ok: false, reason: 'Invalid person'};

  const targetSecretId = player === 1 ? state.p2SecretId : state.p1SecretId;
  const correct = characterId === targetSecretId;
  const winner: PlayerNum = correct ? player : player === 1 ? 2 : 1;
  const entry: GuessLogEntry = {by: player, kind: 'guess', text: `Guessed ${ch.name}`, answer: correct};
  const nextLog: GuessLogEntry[] = [entry, ...state.log].slice(0, 18);

  return {
    ok: true,
    state: {
      ...state,
      winner,
      log: nextLog,
    },
  };
}

/** Smart bot move choosing either a final guess or the best splitting yes/no question */
export function getGuessWhoBotAction(
  state: GuessWhoState,
  botPlayer: PlayerNum,
  difficulty: Difficulty,
): {kind: 'question'; questionId: GuessQuestionId} | {kind: 'guess'; characterId: number} {
  const elim = new Set(botPlayer === 1 ? state.p1Eliminated : state.p2Eliminated);
  const asked = new Set(botPlayer === 1 ? state.p1Asked : state.p2Asked);
  const remaining = CHARACTERS.filter((c) => !elim.has(c.id));

  if (remaining.length <= 1) {
    return {kind: 'guess', characterId: remaining[0]?.id ?? 0};
  }
  if (remaining.length === 2 && difficulty !== 'easy') {
    const pick = remaining[Math.floor(Math.random() * remaining.length)];
    return {kind: 'guess', characterId: pick.id};
  }

  const unasked = GUESS_QUESTIONS.filter((q) => !asked.has(q.id));
  if (unasked.length === 0) {
    return {kind: 'guess', characterId: remaining[Math.floor(Math.random() * remaining.length)].id};
  }

  if (difficulty === 'easy') {
    const q = unasked[Math.floor(Math.random() * unasked.length)];
    return {kind: 'question', questionId: q.id};
  }

  // Pick the question that splits remaining candidates closest to 50/50
  let bestQ = unasked[0];
  let bestScore = Infinity;
  for (const q of unasked) {
    const yesCount = remaining.filter((c) => q.test(c)).length;
    if (yesCount === 0 || yesCount === remaining.length) continue;
    const imbalance = Math.abs(yesCount - remaining.length / 2);
    if (imbalance < bestScore) {
      bestScore = imbalance;
      bestQ = q;
    }
  }
  return {kind: 'question', questionId: bestQ.id};
}
