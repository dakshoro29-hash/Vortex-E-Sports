import {useCallback, useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Pause,
  Play,
  RotateCcw,
  Send,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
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
  createInitialGameState,
  getBilliardsBotShot,
  getCarromBotShot,
  getCheckersBotMove,
  getChessBotMove,
  getConnect4BotMove,
  getGomokuBotMove,
  getGuessWhoBotAction,
  getMemoryBotPick,
  getPool8BotShot,
  getReversiBotMove,
  getTicTacToeBotMove,
  type AnyGameState,
  type CellCoord,
  type Difficulty,
  type GameId,
  type GuessQuestionId,
  type MemorySymbol,
  type PlayerNum,
} from '../shared/gameLogic';
import type {GameMovePayload, PaddleTickPayload, RoomSnapshot} from '../shared/protocol';
import {getGameGuide} from '../lib/gameCatalog';
import {sfx} from '../lib/audio';
import {Connect4Board} from './games/Connect4Board';
import {CheckersBoard} from './games/CheckersBoard';
import {GomokuBoard} from './games/GomokuBoard';
import {ReversiBoard} from './games/ReversiBoard';
import {AirPaddleCanvas} from './games/AirPaddleCanvas';
import {ChessBoard} from './games/ChessBoard';
import {CarromCanvas} from './games/CarromCanvas';
import {PoolTableCanvas} from './games/PoolTableCanvas';
import {PacManCanvas} from './games/PacManCanvas';
import {MarioCanvas} from './games/MarioCanvas';
import {SonicCanvas} from './games/SonicCanvas';
import {NeedForSpeedCanvas} from './games/NeedForSpeedCanvas';
import {MemoryBoard} from './games/MemoryBoard';
import {GuessWhoBoard} from './games/GuessWhoBoard';
import {FruitNinjaCanvas} from './games/FruitNinjaCanvas';
import {FlappyBirdCanvas} from './games/FlappyBirdCanvas';
import {TetrisCanvas} from './games/TetrisCanvas';
import {SnakeCanvas} from './games/SnakeCanvas';
import {SpaceInvadersCanvas} from './games/SpaceInvadersCanvas';
import {BreakoutCanvas} from './games/BreakoutCanvas';
import {AsteroidsCanvas} from './games/AsteroidsCanvas';
import {FroggerCanvas} from './games/FroggerCanvas';
import {WhackAMoleCanvas} from './games/WhackAMoleCanvas';
import {DoodleJumpCanvas} from './games/DoodleJumpCanvas';
import {DinoRunnerCanvas} from './games/DinoRunnerCanvas';
import {PinballCanvas} from './games/PinballCanvas';
import {TicTacToeBoard} from './games/TicTacToeBoard';
import {Minecraft2DCanvas} from './games/Minecraft2DCanvas';

interface GameArenaProps {
  gameId: GameId;
  activeRoom: RoomSnapshot | null;
  playerName: string;
  soundMuted: boolean;
  onToggleMute: () => void;
  onBack: () => void;
  onOpenLearn: (gameId: GameId) => void;
  onQuickMatch: (gameId: GameId) => void;
  onRecordMatch: (won: boolean) => void;
  // Multiplayer callbacks
  paddleTickRef: React.MutableRefObject<PaddleTickPayload | null>;
  onSendMove: (move: GameMovePayload) => void;
  onSendPaddleInput: (y: number) => void;
  onSendChat: (text: string) => void;
  onRequestRematch: () => void;
  onLeaveRoom: () => void;
  errorMessage: string | null;
}

export function GameArena({
  gameId,
  activeRoom,
  playerName,
  soundMuted,
  onToggleMute,
  onBack,
  onOpenLearn,
  onQuickMatch,
  onRecordMatch,
  paddleTickRef,
  onSendMove,
  onSendPaddleInput,
  onSendChat,
  onRequestRematch,
  onLeaveRoom,
  errorMessage,
}: GameArenaProps) {
  const isOnline = Boolean(activeRoom);
  const currentGameId: GameId = activeRoom ? activeRoom.gameId : gameId;
  const guide = getGameGuide(currentGameId);

  const [localMode, setLocalMode] = useState<'bot' | 'local'>('bot');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [paused, setPaused] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [localState, setLocalState] = useState<AnyGameState>(() =>
    createInitialGameState(currentGameId),
  );
  const [paddleScore, setPaddleScore] = useState({p1: 0, p2: 0, winner: null as PlayerNum | null, rally: 0});
  const [paddleResetKey, setPaddleResetKey] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const recordedOutcomeRef = useRef<string | null>(null);
  const memorySeenRef = useRef<Map<number, MemorySymbol>>(new Map());

  // Reset local state when switching games outside of online room
  useEffect(() => {
    if (!isOnline) {
      setLocalState(createInitialGameState(currentGameId));
      setPaddleScore({p1: 0, p2: 0, winner: null, rally: 0});
      setPaddleResetKey((k) => k + 1);
      setPaused(false);
      recordedOutcomeRef.current = null;
      memorySeenRef.current.clear();
    }
  }, [currentGameId, isOnline, localMode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [activeRoom?.chat.length]);

  const activeState: AnyGameState = isOnline ? activeRoom!.gameState : localState;
  const yourSeat: PlayerNum | 'spectator' | 'both' = isOnline
    ? activeRoom!.yourSeat
    : localMode === 'local'
      ? 'both'
      : 1;

  const isArcadeRace =
    activeState.kind === 'pacman' ||
    activeState.kind === 'mario' ||
    activeState.kind === 'sonic' ||
    activeState.kind === 'needforspeed' ||
    activeState.kind === 'fruitninja' ||
    activeState.kind === 'flappybird' ||
    activeState.kind === 'tetris' ||
    activeState.kind === 'snake' ||
    activeState.kind === 'invaders' ||
    activeState.kind === 'breakout' ||
    activeState.kind === 'asteroids' ||
    activeState.kind === 'frogger' ||
    activeState.kind === 'whackamole' ||
    activeState.kind === 'doodlejump' ||
    activeState.kind === 'dinorunner' ||
    activeState.kind === 'pinball' ||
    activeState.kind === 'minecraft2d';

  const canMoveNow = (() => {
    if (isOnline) {
      if (!activeRoom || activeRoom.status !== 'playing') return false;
      if (yourSeat === 'spectator') return false;
      if (activeState.kind === 'airpaddle' || isArcadeRace) return true;
      return activeState.turn === yourSeat;
    }
    if (paused) return false;
    if (activeState.kind === 'airpaddle') return !paddleScore.winner;
    if (isArcadeRace) return true;
    if (activeState.winner) return false;
    if (localMode === 'local') return true;
    return activeState.turn === 1;
  })();

  // Play win/loss sound and record stats once per finished game
  useEffect(() => {
    const winner =
      activeState.kind === 'airpaddle'
        ? isOnline
          ? activeState.winner
          : paddleScore.winner
        : activeState.winner;

    if (!winner) {
      recordedOutcomeRef.current = null;
      return;
    }
    const key = `${isOnline ? activeRoom?.code : 'local'}-${currentGameId}-${winner}`;
    if (recordedOutcomeRef.current === key) return;
    recordedOutcomeRef.current = key;

    if (winner === 'draw') return;
    if (yourSeat === 'both') {
      sfx.win();
    } else if (yourSeat === winner) {
      sfx.win();
      onRecordMatch(true);
    } else if (yourSeat !== 'spectator') {
      sfx.lose();
      onRecordMatch(false);
    }
  }, [activeRoom?.code, activeState, currentGameId, isOnline, onRecordMatch, paddleScore.winner, yourSeat]);

  // Bot turn scheduler for solo turn-based games
  useEffect(() => {
    if (isOnline || localMode !== 'bot' || paused) return;
    if (
      localState.kind === 'airpaddle' ||
      localState.kind === 'pacman' ||
      localState.kind === 'mario' ||
      localState.kind === 'sonic' ||
      localState.kind === 'needforspeed' ||
      localState.kind === 'fruitninja' ||
      localState.kind === 'flappybird' ||
      localState.kind === 'tetris' ||
      localState.kind === 'snake' ||
      localState.kind === 'invaders' ||
      localState.kind === 'breakout' ||
      localState.kind === 'asteroids' ||
      localState.kind === 'frogger' ||
      localState.kind === 'whackamole' ||
      localState.kind === 'doodlejump' ||
      localState.kind === 'dinorunner' ||
      localState.kind === 'pinball' ||
      localState.kind === 'minecraft2d' ||
      localState.winner
    ) {
      return;
    }
    if (localState.turn !== 2) return;

    const isCueGame =
      localState.kind === 'carrom' ||
      localState.kind === 'pool8' ||
      localState.kind === 'billiards';
    const delay = isCueGame ? 1850 : localState.kind === 'memory' ? 920 : localState.kind === 'guesswho' ? 880 : 520;

    const timer = window.setTimeout(() => {
      setLocalState((prev) => {
        if (prev.kind === 'connect4' && prev.turn === 2 && !prev.winner) {
          const col = getConnect4BotMove(prev, 2, difficulty);
          const res = applyConnect4Move(prev, col, 2);
          if (res.ok) {
            sfx.drop();
            return res.state;
          }
        } else if (prev.kind === 'checkers' && prev.turn === 2 && !prev.winner) {
          const m = getCheckersBotMove(prev, 2, difficulty);
          if (m) {
            const res = applyCheckersMove(prev, m.from, m.to, 2);
            if (res.ok) {
              if (res.state.lastMove?.captured) sfx.capture();
              else sfx.stone();
              return res.state;
            }
          }
        } else if (prev.kind === 'gomoku' && prev.turn === 2 && !prev.winner) {
          const c = getGomokuBotMove(prev, 2, difficulty);
          const res = applyGomokuMove(prev, c.r, c.c, 2);
          if (res.ok) {
            sfx.stone();
            return res.state;
          }
        } else if (prev.kind === 'reversi' && prev.turn === 2 && !prev.winner) {
          const m = getReversiBotMove(prev, 2, difficulty);
          if (m) {
            const res = applyReversiMove(prev, m.r, m.c, 2);
            if (res.ok) {
              sfx.flip();
              return res.state;
            }
          }
        } else if (prev.kind === 'chess' && prev.turn === 2 && !prev.winner) {
          const m = getChessBotMove(prev, 2, difficulty);
          if (m) {
            const res = applyChessMove(prev, m.from, m.to, 2, m.promotion);
            if (res.ok) {
              if (res.state.capturedByP2.length > prev.capturedByP2.length) sfx.capture();
              else sfx.stone();
              return res.state;
            }
          }
        } else if (prev.kind === 'carrom' && prev.turn === 2 && !prev.winner) {
          const s = getCarromBotShot(prev, 2, difficulty);
          const res = applyCarromShot(prev, 2, s.angle, s.power, s.strikerX);
          if (res.ok) return res.state;
        } else if (prev.kind === 'pool8' && prev.turn === 2 && !prev.winner) {
          const s = getPool8BotShot(prev, 2, difficulty);
          const res = applyPool8Shot(prev, 2, s.angle, s.power);
          if (res.ok) return res.state;
        } else if (prev.kind === 'billiards' && prev.turn === 2 && !prev.winner) {
          const s = getBilliardsBotShot(prev, 2, difficulty);
          const res = applyBilliardsShot(prev, 2, s.angle, s.power);
          if (res.ok) return res.state;
        } else if (prev.kind === 'memory' && prev.turn === 2 && !prev.winner) {
          const pick = getMemoryBotPick(prev, memorySeenRef.current, difficulty);
          memorySeenRef.current.set(pick, prev.cards[pick].symbol);
          const res = applyMemoryFlip(prev, pick, 2);
          if (res.ok) {
            if (res.state.lastPair?.matched && res.state.revealed.length === 0) sfx.match();
            else sfx.flip();
            return res.state;
          }
        } else if (prev.kind === 'guesswho' && prev.turn === 2 && !prev.winner) {
          const action = getGuessWhoBotAction(prev, 2, difficulty);
          const res =
            action.kind === 'question'
              ? applyGuessWhoQuestion(prev, action.questionId, 2)
              : applyGuessWhoFinalGuess(prev, action.characterId, 2);
          if (res.ok) {
            sfx.stone();
            return res.state;
          }
        } else if (prev.kind === 'tictactoe' && prev.turn === 2 && !prev.winner) {
          const idx = getTicTacToeBotMove(prev, 2, difficulty);
          const res = applyTicTacToeMove(prev, idx, 2);
          if (res.ok) {
            sfx.stone();
            return res.state;
          }
        }
        return prev;
      });
    }, delay);

    return () => window.clearTimeout(timer);
  }, [difficulty, isOnline, localMode, localState, paused]);

  const handleConnect4Drop = useCallback(
    (col: number) => {
      if (isOnline) {
        onSendMove({kind: 'connect4', col});
        sfx.drop();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'connect4') return prev;
        const res = applyConnect4Move(prev, col, prev.turn);
        if (!res.ok) return prev;
        sfx.drop();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleCheckersMove = useCallback(
    (from: CellCoord, to: CellCoord) => {
      if (isOnline) {
        onSendMove({kind: 'checkers', from, to});
        sfx.stone();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'checkers') return prev;
        const res = applyCheckersMove(prev, from, to, prev.turn);
        if (!res.ok) return prev;
        if (res.state.lastMove?.captured) sfx.capture();
        else sfx.stone();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleGomokuPlace = useCallback(
    (r: number, c: number) => {
      if (isOnline) {
        onSendMove({kind: 'gomoku', r, c});
        sfx.stone();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'gomoku') return prev;
        const res = applyGomokuMove(prev, r, c, prev.turn);
        if (!res.ok) return prev;
        sfx.stone();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleReversiPlace = useCallback(
    (r: number, c: number) => {
      if (isOnline) {
        onSendMove({kind: 'reversi', r, c});
        sfx.flip();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'reversi') return prev;
        const res = applyReversiMove(prev, r, c, prev.turn);
        if (!res.ok) return prev;
        sfx.flip();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleChessMove = useCallback(
    (from: CellCoord, to: CellCoord, promotion?: 'Q' | 'R' | 'B' | 'N') => {
      if (isOnline) {
        onSendMove({kind: 'chess', from, to, promotion});
        sfx.stone();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'chess') return prev;
        const res = applyChessMove(prev, from, to, prev.turn, promotion);
        if (!res.ok) return prev;
        if (
          res.state.capturedByP1.length > prev.capturedByP1.length ||
          res.state.capturedByP2.length > prev.capturedByP2.length
        ) {
          sfx.capture();
        } else {
          sfx.stone();
        }
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleCarromShoot = useCallback(
    (angle: number, power: number, strikerX: number) => {
      if (isOnline) {
        onSendMove({kind: 'carrom', angle, power, strikerX});
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'carrom') return prev;
        const res = applyCarromShot(prev, prev.turn, angle, power, strikerX);
        if (!res.ok) return prev;
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handlePoolShoot = useCallback(
    (angle: number, power: number) => {
      if (isOnline) {
        onSendMove({
          kind: currentGameId === 'billiards' ? 'billiards' : 'pool8',
          angle,
          power,
        });
        return;
      }
      setLocalState((prev) => {
        if (prev.kind === 'pool8') {
          const res = applyPool8Shot(prev, prev.turn, angle, power);
          return res.ok ? res.state : prev;
        }
        if (prev.kind === 'billiards') {
          const res = applyBilliardsShot(prev, prev.turn, angle, power);
          return res.ok ? res.state : prev;
        }
        return prev;
      });
    },
    [currentGameId, isOnline, onSendMove],
  );

  const handleMemoryFlip = useCallback(
    (index: number) => {
      if (isOnline) {
        onSendMove({kind: 'memory', index});
        sfx.flip();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'memory') return prev;
        memorySeenRef.current.set(index, prev.cards[index].symbol);
        const res = applyMemoryFlip(prev, index, prev.turn);
        if (!res.ok) return prev;
        if (res.state.lastPair?.matched && res.state.revealed.length === 0) sfx.match();
        else sfx.flip();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleGuessWhoQuestion = useCallback(
    (questionId: GuessQuestionId) => {
      if (isOnline) {
        onSendMove({kind: 'guesswho_question', questionId});
        sfx.stone();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'guesswho') return prev;
        const res = applyGuessWhoQuestion(prev, questionId, prev.turn);
        if (!res.ok) return prev;
        sfx.stone();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleGuessWhoFinalGuess = useCallback(
    (characterId: number) => {
      if (isOnline) {
        onSendMove({kind: 'guesswho_guess', characterId});
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'guesswho') return prev;
        const res = applyGuessWhoFinalGuess(prev, characterId, prev.turn);
        if (!res.ok) return prev;
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleTicTacToeMove = useCallback(
    (index: number) => {
      if (isOnline) {
        onSendMove({kind: 'tictactoe', index});
        sfx.stone();
        return;
      }
      setLocalState((prev) => {
        if (prev.kind !== 'tictactoe') return prev;
        const res = applyTicTacToeMove(prev, index, prev.turn);
        if (!res.ok) return prev;
        sfx.stone();
        return res.state;
      });
    },
    [isOnline, onSendMove],
  );

  const handleRestartLocal = () => {
    setLocalState(createInitialGameState(currentGameId));
    setPaddleScore({p1: 0, p2: 0, winner: null, rally: 0});
    setPaddleResetKey((k) => k + 1);
    setPaused(false);
    recordedOutcomeRef.current = null;
    memorySeenRef.current.clear();
  };

  const handleCopyCode = () => {
    if (!activeRoom) return;
    navigator.clipboard?.writeText(activeRoom.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleCopyLink = () => {
    if (!activeRoom) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${activeRoom.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1600);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
  };

  const p1Online = activeRoom?.players.find((p) => p.seat === 1);
  const p2Online = activeRoom?.players.find((p) => p.seat === 2);

  const winnerValue =
    activeState.kind === 'airpaddle'
      ? isOnline
        ? activeState.winner
        : paddleScore.winner
      : activeState.winner;

  const p1Name = isOnline
    ? p1Online?.name ?? 'Waiting...'
    : localMode === 'local'
      ? 'Player 1'
      : playerName || 'You';
  const p2Name = isOnline
    ? p2Online?.name ?? 'Waiting...'
    : localMode === 'local'
      ? 'Player 2'
      : `Bot (${difficulty})`;

  const statusLabel = (() => {
    if (isOnline && activeRoom?.status === 'waiting') {
      return 'Waiting for another player to join this room';
    }
    if (winnerValue === 'draw') return 'Match ended in a draw';
    if (winnerValue === 1) return `${p1Name} wins`;
    if (winnerValue === 2) return `${p2Name} wins`;
    if (paused && !isOnline) return 'Paused';
    if (activeState.kind === 'airpaddle') {
      const s1 = isOnline ? activeState.p1Score : paddleScore.p1;
      const s2 = isOnline ? activeState.p2Score : paddleScore.p2;
      return `Score ${s1} – ${s2} · First to 7`;
    }
    if (isArcadeRace) {
      if (isOnline) {
        return `${p1Name}: ${activeState.p1Score} pts (${activeState.p1Done ? 'done' : `${activeState.p1Lives}♥`}) · ${p2Name}: ${activeState.p2Score} pts (${activeState.p2Done ? 'done' : `${activeState.p2Lives}♥`})`;
      }
      return `Solo Arcade · ${guide.title}`;
    }
    const turnName = activeState.turn === 1 ? p1Name : p2Name;
    const pieceLabel = activeState.turn === 1 ? guide.p1Label : guide.p2Label;
    return `${turnName}'s turn (${pieceLabel})`;
  })();

  return (
    <div className="max-w-[1240px] mx-auto px-6 py-8">
      {/* Arena Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-line">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={isOnline ? onLeaveRoom : onBack}
            className="flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isOnline ? 'Leave Room' : 'Back'}</span>
          </button>
          <span aria-hidden="true" className="text-line">/</span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold text-ink truncate">
              {isOnline ? activeRoom!.name : guide.title}
            </h1>
            <p className="text-xs text-ink-muted truncate">
              {guide.title} · {isOnline ? `Online Room ${activeRoom!.code}` : localMode === 'local' ? 'Local 2-Player' : `vs Computer (${difficulty})`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{showRules ? 'Hide Rules' : 'Quick Rules'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={soundMuted ? 'Unmute sound' : 'Mute sound'}
            className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{soundMuted ? 'Muted' : 'Sound On'}</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="mt-4 px-4 py-2.5 rounded-lg bg-accent/10 border border-accent/30 text-sm text-accent">
          {errorMessage}
        </div>
      )}

      {showRules && (
        <div className="mt-6 bg-surface border border-line rounded-xl p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">Objective &amp; Key Rules</h2>
            <p className="text-sm text-ink-muted mt-1">{guide.objective}</p>
            <ul className="mt-3 space-y-1.5 text-xs text-ink-muted">
              {guide.rules.map((r) => (
                <li key={r.title}>
                  <strong className="text-ink">{r.title}:</strong> {r.detail}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">Controls</h2>
              <ul className="mt-2 space-y-1.5 text-xs text-ink-muted">
                {guide.controls.map((c) => (
                  <li key={c.action} className="flex justify-between gap-3">
                    <span>{c.action}</span>
                    <span className="font-mono text-ink">{c.keyboard}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <button
                type="button"
                onClick={() => onOpenLearn(currentGameId)}
                className="text-xs font-medium text-accent hover:underline cursor-pointer"
              >
                Open full strategy guide
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Two-Zone Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 items-start">
        <div className="lg:col-span-8 space-y-5">
          {/* Status bar above board */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-line rounded-xl px-5 py-3">
            <div className="flex items-center gap-3 text-sm font-medium text-ink">
              <span
                className={`w-3 h-3 rounded-full shrink-0 ${
                  winnerValue
                    ? 'bg-[#f5c542]'
                    : activeState.kind === 'airpaddle' || isArcadeRace
                      ? 'bg-emerald-brand'
                      : activeState.turn === 1
                        ? 'bg-accent'
                        : 'bg-stone-300 border border-stone-400'
                }`}
              />
              <span className="tabular-nums">{statusLabel}</span>
            </div>

            <div className="flex items-center gap-2">
              {!isOnline &&
                (currentGameId === 'airpaddle' || isArcadeRace) &&
                !winnerValue && (
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
                  >
                    {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    <span>{paused ? 'Resume' : 'Pause'}</span>
                  </button>
                )}
              {!isOnline && (
                <button
                  type="button"
                  onClick={handleRestartLocal}
                  className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Board or Waiting Notice */}
          <div className="bg-surface border border-line rounded-xl p-5 sm:p-7">
            {isOnline && activeRoom!.status === 'waiting' ? (
              <div className="py-12 px-4 text-center max-w-md mx-auto space-y-5">
                <h2 className="font-display text-2xl font-semibold text-ink">
                  Waiting for your opponent
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  Share room code <strong className="font-mono text-ink">{activeRoom!.code}</strong> or send the invite link so a friend can join your table immediately.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-4 py-2 rounded-lg bg-ink text-white text-sm font-medium flex items-center gap-2 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? 'Copied Code' : activeRoom!.code}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="px-4 py-2 rounded-lg border border-line bg-surface hover:bg-surface-muted text-ink text-sm font-medium flex items-center gap-2 cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-4 h-4 text-emerald-brand" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {activeState.kind === 'connect4' && (
                  <Connect4Board
                    state={activeState}
                    canMove={canMoveNow}
                    mySeat={yourSeat === 'spectator' ? 1 : yourSeat}
                    onDrop={handleConnect4Drop}
                  />
                )}
                {activeState.kind === 'checkers' && (
                  <CheckersBoard
                    state={activeState}
                    canMove={canMoveNow}
                    onMove={handleCheckersMove}
                  />
                )}
                {activeState.kind === 'gomoku' && (
                  <GomokuBoard
                    state={activeState}
                    canMove={canMoveNow}
                    onPlace={handleGomokuPlace}
                  />
                )}
                {activeState.kind === 'reversi' && (
                  <ReversiBoard
                    state={activeState}
                    canMove={canMoveNow}
                    onPlace={handleReversiPlace}
                  />
                )}
                {activeState.kind === 'airpaddle' && (
                  <AirPaddleCanvas
                    mode={isOnline ? 'online' : localMode}
                    difficulty={difficulty}
                    paused={paused}
                    mySeat={isOnline ? activeRoom!.yourSeat : 1}
                    resetKey={isOnline ? activeRoom!.players.length : paddleResetKey}
                    onlineTickRef={paddleTickRef}
                    initialOnlineState={isOnline ? activeState : undefined}
                    onOnlineInput={onSendPaddleInput}
                    onScoreChange={(p1, p2, winner, rally) => {
                      if (!isOnline) setPaddleScore({p1, p2, winner, rally});
                    }}
                  />
                )}
                {activeState.kind === 'chess' && (
                  <ChessBoard
                    state={activeState}
                    canMove={canMoveNow}
                    onMove={handleChessMove}
                  />
                )}
                {activeState.kind === 'carrom' && (
                  <CarromCanvas
                    state={activeState}
                    canMove={canMoveNow}
                    onShoot={handleCarromShoot}
                  />
                )}
                {(activeState.kind === 'pool8' || activeState.kind === 'billiards') && (
                  <PoolTableCanvas
                    state={activeState}
                    canMove={canMoveNow}
                    onShoot={handlePoolShoot}
                  />
                )}
                {activeState.kind === 'pacman' && (
                  <PacManCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 300);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'mario' && (
                  <MarioCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 1000);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'sonic' && (
                  <SonicCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 1000);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'needforspeed' && (
                  <NeedForSpeedCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 500);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'fruitninja' && (
                  <FruitNinjaCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 120);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'flappybird' && (
                  <FlappyBirdCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 8);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'memory' && (
                  <MemoryBoard
                    state={activeState}
                    canMove={canMoveNow}
                    onFlip={handleMemoryFlip}
                  />
                )}
                {activeState.kind === 'guesswho' && (
                  <GuessWhoBoard
                    state={activeState}
                    canMove={canMoveNow}
                    viewerSeat={yourSeat}
                    onAskQuestion={handleGuessWhoQuestion}
                    onFinalGuess={handleGuessWhoFinalGuess}
                  />
                )}
                {activeState.kind === 'tetris' && (
                  <TetrisCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 500);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'snake' && (
                  <SnakeCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 80);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'invaders' && (
                  <SpaceInvadersCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 300);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'breakout' && (
                  <BreakoutCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 300);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'asteroids' && (
                  <AsteroidsCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 350);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'frogger' && (
                  <FroggerCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 250);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'whackamole' && (
                  <WhackAMoleCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 220);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'doodlejump' && (
                  <DoodleJumpCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 200);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'dinorunner' && (
                  <DinoRunnerCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 220);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'pinball' && (
                  <PinballCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 450);
                      }
                    }}
                  />
                )}
                {activeState.kind === 'tictactoe' && (
                  <TicTacToeBoard
                    state={activeState}
                    canMove={canMoveNow}
                    onMove={handleTicTacToeMove}
                  />
                )}
                {activeState.kind === 'minecraft2d' && (
                  <Minecraft2DCanvas
                    paused={paused && !isOnline}
                    resetKey={paddleResetKey}
                    onProgress={(score, lives, finished) => {
                      if (isOnline && (yourSeat === 1 || yourSeat === 2)) {
                        onSendMove({kind: 'arcade_progress', score, lives, finished});
                      } else if (finished) {
                        onRecordMatch(score >= 250);
                      }
                    }}
                  />
                )}
              </>
            )}

            {/* Inline Game Over Footer */}
            {winnerValue && (!isOnline || activeRoom!.status === 'ended') && (
              <div className="mt-6 pt-5 border-t border-line flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-display text-lg font-semibold text-ink">
                    {winnerValue === 'draw'
                      ? 'Even match — Draw!'
                      : `${winnerValue === 1 ? p1Name : p2Name} won the round`}
                  </p>
                  {isOnline && (
                    <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                      Rematch votes: {activeRoom!.rematchVotes.length}/2
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {isOnline ? (
                    yourSeat !== 'spectator' && (
                      <button
                        type="button"
                        onClick={onRequestRematch}
                        className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                      >
                        Request Rematch
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={handleRestartLocal}
                      className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                    >
                      Play Again
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Panel */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Players / Seats */}
          <div className="bg-surface border border-line rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-ink">Players</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-line/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-3 h-3 rounded-full bg-accent shrink-0" />
                  <span className="font-medium text-ink truncate">{p1Name}</span>
                </div>
                <span className="text-xs text-ink-muted shrink-0">
                  {guide.p1Label}
                  {isOnline && activeRoom!.yourSeat === 1 ? ' · You' : ''}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-3 h-3 rounded-full bg-[#f4efe4] border border-stone-400 shrink-0" />
                  <span className="font-medium text-ink truncate">{p2Name}</span>
                </div>
                <span className="text-xs text-ink-muted shrink-0">
                  {guide.p2Label}
                  {isOnline && activeRoom!.yourSeat === 2 ? ' · You' : ''}
                </span>
              </div>
            </div>
            {isOnline && activeRoom!.spectatorCount > 0 && (
              <p className="text-xs text-ink-subtle pt-2 border-t border-line/70 tabular-nums">
                {activeRoom!.spectatorCount} watching
              </p>
            )}
          </div>

          {!isOnline ? (
            <div className="bg-surface border border-line rounded-xl p-5 space-y-5">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Match Setup</h2>
                <div className="grid grid-cols-2 gap-1 p-1 bg-surface-muted rounded-lg mt-3">
                  <button
                    type="button"
                    onClick={() => setLocalMode('bot')}
                    className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      localMode === 'bot' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                    }`}
                  >
                    vs Computer
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocalMode('local')}
                    className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      localMode === 'local' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                    }`}
                  >
                    Local 2-Player
                  </button>
                </div>
              </div>

              {localMode === 'bot' && (
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-2">
                    Bot Difficulty
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-surface-muted rounded-lg">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={`py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                          difficulty === d ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-line space-y-2">
                <p className="text-xs text-ink-muted">Want a live human opponent?</p>
                <button
                  type="button"
                  onClick={() => onQuickMatch(currentGameId)}
                  className="w-full py-2.5 px-4 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Find Online Opponent</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-surface border border-line rounded-xl flex flex-col overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-ink">Room Chat</h2>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="text-xs font-medium text-accent hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Invite'}</span>
                </button>
              </div>

              <div className="p-4 h-[280px] overflow-y-auto space-y-2.5 text-sm">
                {activeRoom!.chat.map((msg) => (
                  <div key={msg.id} className={msg.system ? 'text-xs text-ink-subtle italic' : ''}>
                    {msg.system ? (
                      <span>{msg.text}</span>
                    ) : (
                      <p className="leading-snug">
                        <span className="font-semibold text-ink">{msg.senderName}: </span>
                        <span className="text-ink-muted">{msg.text}</span>
                      </p>
                    )}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChatSubmit} className="p-3 border-t border-line flex gap-2">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Say hello or good game..."
                  maxLength={240}
                  className="flex-1 min-w-0 px-3 py-2 text-sm bg-surface-muted rounded-lg border border-transparent focus:border-accent focus:bg-surface outline-none"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="px-3 py-2 rounded-lg bg-ink text-white hover:bg-ink/90 cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
