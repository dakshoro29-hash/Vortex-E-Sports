import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {randomBytes} from 'crypto';
import {WebSocket, WebSocketServer} from 'ws';
import {
  applyArcadeProgress,
  applyBilliardsShot,
  applyCarromShot,
  applyCheckersMove,
  applyChessMove,
  applyConnect4Move,
  applyGomokuMove,
  applyGuessWhoFinalGuess,
  applyGuessWhoQuestion,
  applyMemoryFlip,
  applyPool8Shot,
  applyReversiMove,
  applyTicTacToeMove,
  clampPaddleY,
  COURT_H,
  createInitialGameState,
  stepAirPaddle,
  type AnyGameState,
  type GameId,
  type PlayerNum,
} from './src/shared/gameLogic';
import type {
  ChatMessage,
  ClientMessage,
  PlayerInfo,
  RoomSnapshot,
  RoomSummary,
  ServerMessage,
} from './src/shared/protocol';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface ClientConn {
  ws: WebSocket;
  sessionId: string;
  name: string;
  roomCode: string | null;
}

interface Room {
  code: string;
  name: string;
  gameId: GameId;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'ended';
  createdAt: number;
  players: PlayerInfo[];
  spectators: Map<string, ClientConn>;
  gameState: AnyGameState;
  chat: ChatMessage[];
  rematchVotes: Set<string>;
  paddleTargets: {1: number; 2: number};
  emptySince: number | null;
}

const VALID_GAMES: GameId[] = [
  'connect4',
  'airpaddle',
  'checkers',
  'gomoku',
  'reversi',
  'chess',
  'carrom',
  'pool8',
  'billiards',
  'pacman',
  'mario',
  'sonic',
  'needforspeed',
  'memory',
  'guesswho',
  'fruitninja',
  'flappybird',
  'tetris',
  'snake',
  'invaders',
  'breakout',
  'asteroids',
  'frogger',
  'whackamole',
  'doodlejump',
  'dinorunner',
  'pinball',
  'tictactoe',
  'minecraft2d',
];
const clientsBySocket = new Map<WebSocket, ClientConn>();
const clientsBySession = new Map<string, ClientConn>();
const rooms = new Map<string, Room>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 20);
  return cleaned || 'Player';
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function makeChat(senderId: string, senderName: string, text: string, system = false): ChatMessage {
  return {
    id: `${Date.now()}-${randomBytes(3).toString('hex')}`,
    senderId,
    senderName,
    text,
    timestamp: Date.now(),
    system,
  };
}

function send(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.isPrivate) continue;
    const host = room.players.find((p) => p.seat === 1) ?? room.players[0];
    list.push({
      code: room.code,
      name: room.name,
      gameId: room.gameId,
      hostName: host?.name ?? 'Player',
      playerCount: room.players.filter((p) => p.seat === 1 || p.seat === 2).length,
      spectatorCount: room.spectators.size,
      status: room.status,
      createdAt: room.createdAt,
    });
  }
  return list.sort((a, b) => {
    if (a.status === 'waiting' && b.status !== 'waiting') return -1;
    if (a.status !== 'waiting' && b.status === 'waiting') return 1;
    return b.createdAt - a.createdAt;
  });
}

function broadcastLobby(): void {
  const msg: ServerMessage = {
    type: 'lobby_update',
    onlineCount: clientsBySocket.size,
    rooms: getRoomSummaries(),
  };
  for (const conn of clientsBySocket.values()) {
    send(conn.ws, msg);
  }
}

function getRoomParticipants(room: Room): ClientConn[] {
  const conns: ClientConn[] = [];
  const seen = new Set<string>();
  for (const p of room.players) {
    const c = clientsBySession.get(p.sessionId);
    if (c && c.roomCode === room.code && !seen.has(c.sessionId)) {
      seen.add(c.sessionId);
      conns.push(c);
    }
  }
  for (const spec of room.spectators.values()) {
    if (spec.roomCode === room.code && !seen.has(spec.sessionId)) {
      seen.add(spec.sessionId);
      conns.push(spec);
    }
  }
  return conns;
}

function buildSnapshot(room: Room, sessionId: string): RoomSnapshot {
  const player = room.players.find((p) => p.sessionId === sessionId);
  const yourSeat: PlayerNum | 'spectator' =
    player && (player.seat === 1 || player.seat === 2) ? player.seat : 'spectator';
  let sanitizedState: AnyGameState = room.gameState;
  if (room.gameState.kind === 'guesswho' && !room.gameState.winner) {
    sanitizedState = {
      ...room.gameState,
      p1SecretId: yourSeat === 1 ? room.gameState.p1SecretId : 0,
      p2SecretId: yourSeat === 2 ? room.gameState.p2SecretId : 0,
    };
  }
  return {
    code: room.code,
    name: room.name,
    gameId: room.gameId,
    isPrivate: room.isPrivate,
    status: room.status,
    players: room.players.map((p) => ({...p})),
    spectatorCount: room.spectators.size,
    gameState: sanitizedState,
    chat: room.chat.slice(-60),
    rematchVotes: Array.from(room.rematchVotes),
    yourSeat,
  };
}

function broadcastRoomState(room: Room): void {
  for (const conn of getRoomParticipants(room)) {
    send(conn.ws, {type: 'room_state', room: buildSnapshot(room, conn.sessionId)});
  }
}

function broadcastRoomChat(room: Room, message: ChatMessage): void {
  room.chat.push(message);
  if (room.chat.length > 80) room.chat.splice(0, room.chat.length - 80);
  const payload: ServerMessage = {type: 'chat_added', code: room.code, message};
  for (const conn of getRoomParticipants(room)) {
    send(conn.ws, payload);
  }
}

function detachClientFromRoom(conn: ClientConn, permanent: boolean): void {
  if (!conn.roomCode) return;
  const room = rooms.get(conn.roomCode);
  conn.roomCode = null;
  if (!room) return;

  room.spectators.delete(conn.sessionId);
  const pIdx = room.players.findIndex((p) => p.sessionId === conn.sessionId);
  if (pIdx !== -1) {
    if (permanent) {
      const removed = room.players[pIdx];
      room.players.splice(pIdx, 1);
      room.rematchVotes.delete(removed.sessionId);
      if (room.status === 'playing' && room.players.length < 2) {
        room.status = 'waiting';
        room.gameState = createInitialGameState(room.gameId);
      }
      broadcastRoomChat(room, makeChat('system', 'Room', `${removed.name} left the room.`, true));
    } else {
      room.players[pIdx].connected = false;
    }
  }

  const anyConnected =
    room.players.some((p) => p.connected) || room.spectators.size > 0;
  if (!anyConnected) {
    room.emptySince = Date.now();
    if (permanent && room.players.length === 0) {
      rooms.delete(room.code);
    }
  } else {
    broadcastRoomState(room);
  }
  broadcastLobby();
}

function attachClientToRoom(conn: ClientConn, room: Room, asSpectator = false): void {
  if (conn.roomCode && conn.roomCode !== room.code) {
    detachClientFromRoom(conn, true);
  }
  room.emptySince = null;
  conn.roomCode = room.code;

  // Check if reconnecting to an existing seat
  const existing = room.players.find((p) => p.sessionId === conn.sessionId);
  if (existing) {
    existing.connected = true;
    existing.name = conn.name;
    broadcastRoomState(room);
    broadcastLobby();
    return;
  }

  const takenSeats = new Set(room.players.map((p) => p.seat));
  if (!asSpectator && (!takenSeats.has(1) || !takenSeats.has(2))) {
    const seat: PlayerNum = !takenSeats.has(1) ? 1 : 2;
    room.players.push({
      sessionId: conn.sessionId,
      name: conn.name,
      seat,
      connected: true,
    });
    room.players.sort((a, b) => (a.seat === 1 ? -1 : b.seat === 1 ? 1 : 0));
    broadcastRoomChat(room, makeChat('system', 'Room', `${conn.name} joined as Player ${seat}.`, true));

    if (room.players.length === 2 && room.status === 'waiting') {
      room.status = 'playing';
      room.gameState = createInitialGameState(room.gameId);
      room.paddleTargets = {1: COURT_H / 2, 2: COURT_H / 2};
      room.rematchVotes.clear();
      broadcastRoomChat(room, makeChat('system', 'Room', 'Both players are ready. Match started!', true));
    }
  } else {
    room.spectators.set(conn.sessionId, conn);
    broadcastRoomChat(room, makeChat('system', 'Room', `${conn.name} is spectating.`, true));
  }

  broadcastRoomState(room);
  broadcastLobby();
}

function handleCreateRoom(conn: ClientConn, gameId: GameId, rawName: string, isPrivate: boolean): Room {
  const safeGame: GameId = VALID_GAMES.includes(gameId) ? gameId : 'connect4';
  const code = generateRoomCode();
  const roomName = (rawName || '').trim().slice(0, 36) || `${conn.name}'s Table`;
  const room: Room = {
    code,
    name: roomName,
    gameId: safeGame,
    isPrivate: Boolean(isPrivate),
    status: 'waiting',
    createdAt: Date.now(),
    players: [],
    spectators: new Map(),
    gameState: createInitialGameState(safeGame),
    chat: [makeChat('system', 'Room', `Room ${code} created. Share the code or invite link to play.`, true)],
    rematchVotes: new Set(),
    paddleTargets: {1: COURT_H / 2, 2: COURT_H / 2},
    emptySince: null,
  };
  rooms.set(code, room);
  attachClientToRoom(conn, room, false);
  return room;
}

function handleGameMove(conn: ClientConn, move: ClientMessage & {type: 'game_move'}): void {
  if (!conn.roomCode) return;
  const room = rooms.get(conn.roomCode);
  if (!room || room.status !== 'playing') return;
  const player = room.players.find((p) => p.sessionId === conn.sessionId);
  if (!player || (player.seat !== 1 && player.seat !== 2)) {
    send(conn.ws, {type: 'error', message: 'Spectators cannot make moves.'});
    return;
  }
  const seat = player.seat;
  const st = room.gameState;
  const payload = move.move;

  let result: {ok: true; state: AnyGameState} | {ok: false; reason: string} = {
    ok: false,
    reason: 'Invalid move type',
  };

  if (st.kind === 'connect4' && payload.kind === 'connect4') {
    result = applyConnect4Move(st, payload.col, seat);
  } else if (st.kind === 'checkers' && payload.kind === 'checkers') {
    result = applyCheckersMove(st, payload.from, payload.to, seat);
  } else if (st.kind === 'gomoku' && payload.kind === 'gomoku') {
    result = applyGomokuMove(st, payload.r, payload.c, seat);
  } else if (st.kind === 'reversi' && payload.kind === 'reversi') {
    result = applyReversiMove(st, payload.r, payload.c, seat);
  } else if (st.kind === 'chess' && payload.kind === 'chess') {
    result = applyChessMove(st, payload.from, payload.to, seat, payload.promotion);
  } else if (st.kind === 'carrom' && payload.kind === 'carrom') {
    result = applyCarromShot(st, seat, payload.angle, payload.power, payload.strikerX);
  } else if (st.kind === 'pool8' && payload.kind === 'pool8') {
    result = applyPool8Shot(st, seat, payload.angle, payload.power);
  } else if (st.kind === 'billiards' && payload.kind === 'billiards') {
    result = applyBilliardsShot(st, seat, payload.angle, payload.power);
  } else if (
    (st.kind === 'pacman' ||
      st.kind === 'mario' ||
      st.kind === 'sonic' ||
      st.kind === 'needforspeed' ||
      st.kind === 'fruitninja' ||
      st.kind === 'flappybird' ||
      st.kind === 'tetris' ||
      st.kind === 'snake' ||
      st.kind === 'invaders' ||
      st.kind === 'breakout' ||
      st.kind === 'asteroids' ||
      st.kind === 'frogger' ||
      st.kind === 'whackamole' ||
      st.kind === 'doodlejump' ||
      st.kind === 'dinorunner' ||
      st.kind === 'pinball' ||
      st.kind === 'minecraft2d') &&
    payload.kind === 'arcade_progress'
  ) {
    result = applyArcadeProgress(st, seat, payload.score, payload.lives, payload.finished);
  } else if (st.kind === 'memory' && payload.kind === 'memory') {
    result = applyMemoryFlip(st, payload.index, seat);
  } else if (st.kind === 'guesswho' && payload.kind === 'guesswho_question') {
    result = applyGuessWhoQuestion(st, payload.questionId, seat);
  } else if (st.kind === 'guesswho' && payload.kind === 'guesswho_guess') {
    result = applyGuessWhoFinalGuess(st, payload.characterId, seat);
  } else if (st.kind === 'tictactoe' && payload.kind === 'tictactoe') {
    result = applyTicTacToeMove(st, payload.index, seat);
  }

  if (!result.ok) {
    send(conn.ws, {type: 'error', message: result.reason});
    return;
  }

  room.gameState = result.state;
  if ('winner' in result.state && result.state.winner) {
    room.status = 'ended';
    const summary =
      result.state.winner === 'draw'
        ? 'Match ended in a draw.'
        : `${room.players.find((p) => p.seat === result.state.winner)?.name ?? 'Player'} won the match!`;
    broadcastRoomChat(room, makeChat('system', 'Room', summary, true));
    broadcastLobby();
  }
  broadcastRoomState(room);
}

// Authoritative server physics loop for active Air Paddle rooms (30 Hz tick)
let lastTickAt = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.05, (now - lastTickAt) / 1000);
  lastTickAt = now;

  for (const room of rooms.values()) {
    if (room.emptySince && now - room.emptySince > 60_000) {
      rooms.delete(room.code);
      broadcastLobby();
      continue;
    }

    if (room.gameId !== 'airpaddle' || room.status !== 'playing') continue;
    if (room.gameState.kind !== 'airpaddle') continue;

    const next = stepAirPaddle(
      room.gameState,
      dt,
      room.paddleTargets[1],
      room.paddleTargets[2],
    );
    room.gameState = next;

    const participants = getRoomParticipants(room);
    if (participants.length > 0) {
      const msg: ServerMessage = {
        type: 'paddle_tick',
        code: room.code,
        tick: {
          p1Y: next.p1Y,
          p2Y: next.p2Y,
          puckX: next.puckX,
          puckY: next.puckY,
          p1Score: next.p1Score,
          p2Score: next.p2Score,
          phase: next.phase,
          serveTimer: next.serveTimer,
          winner: next.winner,
          rally: next.rally,
          lastEvent: next.lastEvent,
        },
      };
      const encoded = JSON.stringify(msg);
      for (const c of participants) {
        if (c.ws.readyState === WebSocket.OPEN) c.ws.send(encoded);
      }
    }

    if (next.phase === 'ended' && next.winner) {
      room.status = 'ended';
      const winnerName =
        room.players.find((p) => p.seat === next.winner)?.name ?? `Player ${next.winner}`;
      broadcastRoomChat(
        room,
        makeChat('system', 'Room', `${winnerName} won Air Paddle (${next.p1Score}–${next.p2Score})!`, true),
      );
      broadcastRoomState(room);
      broadcastLobby();
    }
  }
}, 33);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, online: clientsBySocket.size, rooms: rooms.size});
  });

  app.get('/api/lobby', (_req, res) => {
    res.json({onlineCount: clientsBySocket.size, rooms: getRoomSummaries()});
  });

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({server, path: '/ws'});

  wss.on('connection', (ws) => {
    const tempSession = `p_${randomBytes(8).toString('hex')}`;
    const conn: ClientConn = {
      ws,
      sessionId: tempSession,
      name: 'Player',
      roomCode: null,
    };
    clientsBySocket.set(ws, conn);
    clientsBySession.set(tempSession, conn);

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        send(ws, {type: 'error', message: 'Invalid message payload.'});
        return;
      }

      switch (msg.type) {
        case 'hello': {
          const requestedId =
            typeof msg.sessionId === 'string' && /^p_[a-zA-Z0-9_-]{6,48}$/.test(msg.sessionId)
              ? msg.sessionId
              : conn.sessionId;
          if (requestedId !== conn.sessionId) {
            clientsBySession.delete(conn.sessionId);
            conn.sessionId = requestedId;
          }
          conn.name = sanitizeName(msg.name);
          clientsBySession.set(conn.sessionId, conn);

          send(ws, {
            type: 'welcome',
            sessionId: conn.sessionId,
            name: conn.name,
            onlineCount: clientsBySocket.size,
            rooms: getRoomSummaries(),
          });

          // Auto-reattach if session belongs to an active room
          for (const room of rooms.values()) {
            const seat = room.players.find((p) => p.sessionId === conn.sessionId);
            if (seat) {
              seat.connected = true;
              seat.name = conn.name;
              conn.roomCode = room.code;
              room.emptySince = null;
              broadcastRoomState(room);
              break;
            }
          }
          broadcastLobby();
          break;
        }

        case 'set_name': {
          conn.name = sanitizeName(msg.name);
          if (conn.roomCode) {
            const room = rooms.get(conn.roomCode);
            if (room) {
              const p = room.players.find((pl) => pl.sessionId === conn.sessionId);
              if (p) p.name = conn.name;
              broadcastRoomState(room);
            }
          }
          broadcastLobby();
          break;
        }

        case 'list_rooms': {
          send(ws, {
            type: 'lobby_update',
            onlineCount: clientsBySocket.size,
            rooms: getRoomSummaries(),
          });
          break;
        }

        case 'create_room': {
          handleCreateRoom(conn, msg.gameId, msg.name, msg.isPrivate);
          break;
        }

        case 'join_room': {
          const code = (msg.code || '').trim().toUpperCase();
          const room = rooms.get(code);
          if (!room) {
            send(ws, {type: 'error', message: `Room "${code}" was not found.`});
            return;
          }
          attachClientToRoom(conn, room, Boolean(msg.asSpectator));
          break;
        }

        case 'quick_match': {
          const safeGame: GameId = VALID_GAMES.includes(msg.gameId) ? msg.gameId : 'connect4';
          let openRoom: Room | null = null;
          for (const room of rooms.values()) {
            if (
              !room.isPrivate &&
              room.gameId === safeGame &&
              room.status === 'waiting' &&
              room.players.length === 1 &&
              room.players[0].sessionId !== conn.sessionId
            ) {
              openRoom = room;
              break;
            }
          }
          if (openRoom) {
            attachClientToRoom(conn, openRoom, false);
          } else {
            handleCreateRoom(conn, safeGame, `${conn.name}'s Quick Match`, false);
          }
          break;
        }

        case 'leave_room': {
          detachClientFromRoom(conn, true);
          send(ws, {type: 'left_room'});
          break;
        }

        case 'game_move': {
          handleGameMove(conn, msg);
          break;
        }

        case 'paddle_input': {
          if (!conn.roomCode) return;
          const room = rooms.get(conn.roomCode);
          if (!room || room.gameId !== 'airpaddle') return;
          const player = room.players.find((p) => p.sessionId === conn.sessionId);
          if (!player || (player.seat !== 1 && player.seat !== 2)) return;
          if (typeof msg.y === 'number' && Number.isFinite(msg.y)) {
            room.paddleTargets[player.seat] = clampPaddleY(msg.y);
          }
          break;
        }

        case 'chat_message': {
          if (!conn.roomCode) return;
          const room = rooms.get(conn.roomCode);
          if (!room) return;
          const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 240) : '';
          if (!text) return;
          broadcastRoomChat(room, makeChat(conn.sessionId, conn.name, text));
          break;
        }

        case 'request_rematch': {
          if (!conn.roomCode) return;
          const room = rooms.get(conn.roomCode);
          if (!room) return;
          const player = room.players.find((p) => p.sessionId === conn.sessionId);
          if (!player || (player.seat !== 1 && player.seat !== 2)) return;
          room.rematchVotes.add(conn.sessionId);
          if (room.players.length === 2 && room.rematchVotes.size >= 2) {
            room.rematchVotes.clear();
            room.status = 'playing';
            room.gameState = createInitialGameState(room.gameId);
            room.paddleTargets = {1: COURT_H / 2, 2: COURT_H / 2};
            broadcastRoomChat(room, makeChat('system', 'Room', 'Rematch accepted! Starting a fresh round.', true));
            broadcastLobby();
          } else {
            broadcastRoomChat(room, makeChat('system', 'Room', `${conn.name} wants a rematch.`, true));
          }
          broadcastRoomState(room);
          break;
        }
      }
    });

    ws.on('close', () => {
      clientsBySocket.delete(ws);
      const current = clientsBySession.get(conn.sessionId);
      if (current && current.ws === ws) {
        detachClientFromRoom(conn, false);
        // Keep session mapping briefly for seamless reconnect; clean if still offline later
        setTimeout(() => {
          const check = clientsBySession.get(conn.sessionId);
          if (check && check.ws === ws && ws.readyState === WebSocket.CLOSED) {
            clientsBySession.delete(conn.sessionId);
          }
        }, 30_000);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Vortex E Sports server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
