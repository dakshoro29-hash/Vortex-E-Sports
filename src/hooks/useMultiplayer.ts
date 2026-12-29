import {useCallback, useEffect, useRef, useState} from 'react';
import type {GameId} from '../shared/gameLogic';
import type {
  ChatMessage,
  ClientMessage,
  GameMovePayload,
  PaddleTickPayload,
  RoomSnapshot,
  RoomSummary,
  ServerMessage,
} from '../shared/protocol';
import {getOrCreateSessionId, persistSessionId} from '../lib/storage';

export type ConnectionState = 'connecting' | 'connected' | 'disconnected';

interface UseMultiplayerOptions {
  playerName: string;
  onPaddleTick?: (code: string, tick: PaddleTickPayload) => void;
}

export function useMultiplayer({playerName, onPaddleTick}: UseMultiplayerOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const playerNameRef = useRef(playerName);
  const onPaddleTickRef = useRef(onPaddleTick);
  const pendingRoomCodeRef = useRef<string | null>(null);

  playerNameRef.current = playerName;
  onPaddleTickRef.current = onPaddleTick;

  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sendRaw = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      setConnectionState('connecting');

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) {
          ws.close();
          return;
        }
        setConnectionState('connected');
        setErrorMessage(null);
        sendRaw({
          type: 'hello',
          sessionId: getOrCreateSessionId(),
          name: playerNameRef.current || 'Player',
        });
        if (pendingRoomCodeRef.current) {
          const code = pendingRoomCodeRef.current;
          pendingRoomCodeRef.current = null;
          sendRaw({type: 'join_room', code});
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as ServerMessage;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'welcome':
            persistSessionId(msg.sessionId);
            setSessionId(msg.sessionId);
            setOnlineCount(msg.onlineCount);
            setRooms(msg.rooms);
            break;
          case 'lobby_update':
            setOnlineCount(msg.onlineCount);
            setRooms(msg.rooms);
            break;
          case 'room_state':
            setActiveRoom(msg.room);
            setErrorMessage(null);
            break;
          case 'paddle_tick':
            onPaddleTickRef.current?.(msg.code, msg.tick);
            break;
          case 'chat_added':
            setActiveRoom((prev) => {
              if (!prev || prev.code !== msg.code) return prev;
              // Idempotent guard against duplicate message IDs
              if (prev.chat.some((c: ChatMessage) => c.id === msg.message.id)) return prev;
              return {...prev, chat: [...prev.chat, msg.message].slice(-80)};
            });
            break;
          case 'error':
            setErrorMessage(msg.message);
            break;
          case 'left_room':
            setActiveRoom(null);
            break;
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnectionState('disconnected');
        if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = window.setTimeout(connect, 1800);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [sendRaw]);

  const syncName = useCallback(
    (name: string) => {
      sendRaw({type: 'set_name', name: name.trim() || 'Player'});
    },
    [sendRaw],
  );

  const createRoom = useCallback(
    (gameId: GameId, name: string, isPrivate: boolean) => {
      setErrorMessage(null);
      sendRaw({type: 'create_room', gameId, name, isPrivate});
    },
    [sendRaw],
  );

  const joinRoom = useCallback(
    (code: string, asSpectator = false) => {
      setErrorMessage(null);
      const cleaned = code.trim().toUpperCase();
      if (!cleaned) return;
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        sendRaw({type: 'join_room', code: cleaned, asSpectator});
      } else {
        pendingRoomCodeRef.current = cleaned;
      }
    },
    [sendRaw],
  );

  const quickMatch = useCallback(
    (gameId: GameId) => {
      setErrorMessage(null);
      sendRaw({type: 'quick_match', gameId});
    },
    [sendRaw],
  );

  const leaveRoom = useCallback(() => {
    setErrorMessage(null);
    sendRaw({type: 'leave_room'});
    setActiveRoom(null);
  }, [sendRaw]);

  const sendMove = useCallback(
    (move: GameMovePayload) => {
      sendRaw({type: 'game_move', move});
    },
    [sendRaw],
  );

  const sendPaddleInput = useCallback(
    (y: number) => {
      sendRaw({type: 'paddle_input', y});
    },
    [sendRaw],
  );

  const sendChat = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      sendRaw({type: 'chat_message', text: cleaned});
    },
    [sendRaw],
  );

  const requestRematch = useCallback(() => {
    sendRaw({type: 'request_rematch'});
  }, [sendRaw]);

  const refreshLobby = useCallback(() => {
    sendRaw({type: 'list_rooms'});
  }, [sendRaw]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  return {
    connectionState,
    sessionId,
    onlineCount,
    rooms,
    activeRoom,
    errorMessage,
    clearError,
    syncName,
    createRoom,
    joinRoom,
    quickMatch,
    leaveRoom,
    sendMove,
    sendPaddleInput,
    sendChat,
    requestRematch,
    refreshLobby,
  };
}
