import type {AnyGameState, CellCoord, GameId, GuessQuestionId, PlayerNum} from './gameLogic';

export interface PlayerInfo {
  sessionId: string;
  name: string;
  seat: PlayerNum | 'spectator';
  connected: boolean;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderId: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface RoomSummary {
  code: string;
  name: string;
  gameId: GameId;
  hostName: string;
  playerCount: number;
  spectatorCount: number;
  status: 'waiting' | 'playing' | 'ended';
  createdAt: number;
}

export interface RoomSnapshot {
  code: string;
  name: string;
  gameId: GameId;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'ended';
  players: PlayerInfo[];
  spectatorCount: number;
  gameState: AnyGameState;
  chat: ChatMessage[];
  rematchVotes: string[];
  yourSeat: PlayerNum | 'spectator';
}

export interface PaddleTickPayload {
  p1Y: number;
  p2Y: number;
  puckX: number;
  puckY: number;
  p1Score: number;
  p2Score: number;
  phase: 'serve' | 'playing' | 'ended';
  serveTimer: number;
  winner: PlayerNum | null;
  rally: number;
  lastEvent: 'none' | 'paddle' | 'wall' | 'score';
}

export type GameMovePayload =
  | {kind: 'connect4'; col: number}
  | {kind: 'checkers'; from: CellCoord; to: CellCoord}
  | {kind: 'gomoku'; r: number; c: number}
  | {kind: 'reversi'; r: number; c: number}
  | {kind: 'chess'; from: CellCoord; to: CellCoord; promotion?: 'Q' | 'R' | 'B' | 'N'}
  | {kind: 'carrom'; angle: number; power: number; strikerX: number}
  | {kind: 'pool8'; angle: number; power: number}
  | {kind: 'billiards'; angle: number; power: number}
  | {kind: 'arcade_progress'; score: number; lives: number; finished: boolean}
  | {kind: 'memory'; index: number}
  | {kind: 'guesswho_question'; questionId: GuessQuestionId}
  | {kind: 'guesswho_guess'; characterId: number}
  | {kind: 'tictactoe'; index: number};

export type ClientMessage =
  | {type: 'hello'; sessionId?: string; name: string}
  | {type: 'set_name'; name: string}
  | {type: 'list_rooms'}
  | {type: 'create_room'; gameId: GameId; name: string; isPrivate: boolean}
  | {type: 'join_room'; code: string; asSpectator?: boolean}
  | {type: 'quick_match'; gameId: GameId}
  | {type: 'leave_room'}
  | {type: 'game_move'; move: GameMovePayload}
  | {type: 'paddle_input'; y: number}
  | {type: 'chat_message'; text: string}
  | {type: 'request_rematch'};

export type ServerMessage =
  | {type: 'welcome'; sessionId: string; name: string; onlineCount: number; rooms: RoomSummary[]}
  | {type: 'lobby_update'; onlineCount: number; rooms: RoomSummary[]}
  | {type: 'room_state'; room: RoomSnapshot}
  | {type: 'paddle_tick'; code: string; tick: PaddleTickPayload}
  | {type: 'chat_added'; code: string; message: ChatMessage}
  | {type: 'error'; message: string}
  | {type: 'left_room'};
