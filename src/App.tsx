import {useCallback, useEffect, useRef, useState} from 'react';
import type {GameId} from './shared/gameLogic';
import type {PaddleTickPayload} from './shared/protocol';
import {setAudioMuted} from './lib/audio';
import {
  loadPlayerName,
  loadProgress,
  savePlayerName,
  saveProgress,
  type PlayerProgress,
} from './lib/storage';
import {useMultiplayer} from './hooks/useMultiplayer';
import {HomeView} from './components/HomeView';
import {LearnView} from './components/LearnView';
import {ControlsLabView, type DrillType} from './components/ControlsLabView';
import {MultiplayerLobby} from './components/MultiplayerLobby';
import {GameArena} from './components/GameArena';

type View = 'home' | 'learn' | 'controls' | 'multiplayer' | 'play';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [selectedGameId, setSelectedGameId] = useState<GameId>('connect4');
  const [selectedDrill, setSelectedDrill] = useState<DrillType>('reaction');
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [playerName, setPlayerName] = useState<string>(() => loadPlayerName() || 'Player');
  const paddleTickRef = useRef<PaddleTickPayload | null>(null);
  const joinedFromUrlRef = useRef(false);

  useEffect(() => {
    setAudioMuted(progress.soundMuted);
  }, [progress.soundMuted]);

  const handlePaddleTick = useCallback((_code: string, tick: PaddleTickPayload) => {
    paddleTickRef.current = tick;
  }, []);

  const mp = useMultiplayer({
    playerName,
    onPaddleTick: handlePaddleTick,
  });

  // Auto-join room if opened via ?room=CODE invite link
  useEffect(() => {
    if (joinedFromUrlRef.current) return;
    if (mp.connectionState !== 'connected') return;
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && /^[A-Za-z0-9]{4,8}$/.test(roomParam)) {
      joinedFromUrlRef.current = true;
      mp.joinRoom(roomParam.toUpperCase());
      setView('play');
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [mp]);

  const lastAutoOpenedRoomRef = useRef<string | null>(null);

  // Whenever server places us into a newly joined room, jump straight to GameArena once
  useEffect(() => {
    const code = mp.activeRoom?.code ?? null;
    if (code && code !== lastAutoOpenedRoomRef.current) {
      lastAutoOpenedRoomRef.current = code;
      setView('play');
      setSelectedGameId(mp.activeRoom!.gameId);
    } else if (!code) {
      lastAutoOpenedRoomRef.current = null;
    }
  }, [mp.activeRoom]);

  const updateProgress = useCallback((updater: (prev: PlayerProgress) => PlayerProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const handleToggleLearned = useCallback(
    (id: GameId) => {
      updateProgress((prev) => {
        const exists = prev.learnedGames.includes(id);
        return {
          ...prev,
          learnedGames: exists
            ? prev.learnedGames.filter((g) => g !== id)
            : [...prev.learnedGames, id],
        };
      });
    },
    [updateProgress],
  );

  const handleRecordReaction = useCallback(
    (ms: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestReactionMs: prev.bestReactionMs === null ? ms : Math.min(prev.bestReactionMs, ms),
        completedDrills: prev.completedDrills.includes('reaction')
          ? prev.completedDrills
          : [...prev.completedDrills, 'reaction'],
      }));
    },
    [updateProgress],
  );

  const handleRecordNav = useCallback(
    (sec: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestNavSeconds: prev.bestNavSeconds === null ? sec : Math.min(prev.bestNavSeconds, sec),
        completedDrills: prev.completedDrills.includes('navigation')
          ? prev.completedDrills
          : [...prev.completedDrills, 'navigation'],
      }));
    },
    [updateProgress],
  );

  const handleRecordCombo = useCallback(
    (streak: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestComboStreak: Math.max(prev.bestComboStreak, streak),
        completedDrills: prev.completedDrills.includes('combo')
          ? prev.completedDrills
          : [...prev.completedDrills, 'combo'],
      }));
    },
    [updateProgress],
  );

  const handleRecordTracking = useCallback(
    (pct: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestTrackingPct: Math.max(prev.bestTrackingPct, pct),
        completedDrills: prev.completedDrills.includes('tracking')
          ? prev.completedDrills
          : [...prev.completedDrills, 'tracking'],
      }));
    },
    [updateProgress],
  );

  const handleRecordCps = useCallback(
    (cps: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestCps: Math.max(prev.bestCps, cps),
        completedDrills: prev.completedDrills.includes('rapidtap')
          ? prev.completedDrills
          : [...prev.completedDrills, 'rapidtap'],
      }));
    },
    [updateProgress],
  );

  const handleRecordPrecision = useCallback(
    (score: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestPrecisionScore: Math.max(prev.bestPrecisionScore, score),
        completedDrills: prev.completedDrills.includes('precision')
          ? prev.completedDrills
          : [...prev.completedDrills, 'precision'],
      }));
    },
    [updateProgress],
  );

  const handleRecordDodge = useCallback(
    (sec: number) => {
      updateProgress((prev) => ({
        ...prev,
        bestDodgeSeconds: Math.max(prev.bestDodgeSeconds, sec),
        completedDrills: prev.completedDrills.includes('dodge')
          ? prev.completedDrills
          : [...prev.completedDrills, 'dodge'],
      }));
    },
    [updateProgress],
  );

  const handleRecordMatch = useCallback(
    (won: boolean) => {
      updateProgress((prev) => ({
        ...prev,
        matchesPlayed: prev.matchesPlayed + 1,
        matchesWon: won ? prev.matchesWon + 1 : prev.matchesWon,
      }));
    },
    [updateProgress],
  );

  const handleUpdateName = useCallback(
    (nextName: string) => {
      const cleaned = nextName.trim().slice(0, 20) || 'Player';
      setPlayerName(cleaned);
      savePlayerName(cleaned);
      mp.syncName(cleaned);
    },
    [mp],
  );

  const handleToggleMute = useCallback(() => {
    updateProgress((prev) => ({...prev, soundMuted: !prev.soundMuted}));
  }, [updateProgress]);

  const navigate = (next: View) => {
    mp.clearError();
    setView(next);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const openSoloPlay = (id: GameId) => {
    if (mp.activeRoom) mp.leaveRoom();
    setSelectedGameId(id);
    setView('play');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const openLearn = (id: GameId) => {
    setSelectedGameId(id);
    setView('learn');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const openControlsWithDrill = (id: GameId, drill: DrillType) => {
    setSelectedGameId(id);
    setSelectedDrill(drill);
    setView('controls');
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleQuickMatch = (id: GameId) => {
    setSelectedGameId(id);
    mp.quickMatch(id);
  };

  const handleLeaveRoom = () => {
    paddleTickRef.current = null;
    mp.leaveRoom();
    setView('multiplayer');
  };

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b ${
      active
        ? 'text-ink border-accent'
        : 'text-ink-muted border-transparent hover:text-ink hover:border-line'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur-xs border-b border-line">
        <div className="max-w-[1240px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/Vortex_Esports_Emblem_89044306.png"
              alt="Vortex E Sports logo"
              className="h-8 w-auto aspect-[16/9] object-cover rounded bg-black shrink-0"
            />
            <span>Vortex E Sports</span>
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => navigate('home')}
              className={navLinkClass(view === 'home')}
            >
              Games
            </button>
            <button
              type="button"
              onClick={() => navigate('learn')}
              className={navLinkClass(view === 'learn')}
            >
              Learn
            </button>
            <button
              type="button"
              onClick={() => navigate('controls')}
              className={navLinkClass(view === 'controls')}
            >
              Controls
            </button>
            <button
              type="button"
              onClick={() => navigate('multiplayer')}
              className={navLinkClass(view === 'multiplayer')}
            >
              Multiplayer
            </button>
          </nav>

          <button
            type="button"
            onClick={() => (mp.activeRoom ? setView('play') : navigate('multiplayer'))}
            className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mp.activeRoom ? 'Resume Match' : 'Play Online'}
          </button>
        </div>

        {/* Compact single-line mobile nav row */}
        <nav
          className="md:hidden flex items-center justify-around border-t border-line/70 px-4 h-10"
          aria-label="Mobile navigation"
        >
          <button type="button" onClick={() => navigate('home')} className={navLinkClass(view === 'home')}>
            Games
          </button>
          <button type="button" onClick={() => navigate('learn')} className={navLinkClass(view === 'learn')}>
            Learn
          </button>
          <button type="button" onClick={() => navigate('controls')} className={navLinkClass(view === 'controls')}>
            Controls
          </button>
          <button type="button" onClick={() => navigate('multiplayer')} className={navLinkClass(view === 'multiplayer')}>
            Lobby
          </button>
        </nav>
      </header>

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            progress={progress}
            onlineCount={mp.onlineCount}
            onPlayGame={openSoloPlay}
            onLearnGame={openLearn}
            onOpenControls={() => navigate('controls')}
            onOpenMultiplayer={() => navigate('multiplayer')}
          />
        )}

        {view === 'learn' && (
          <LearnView
            selectedGameId={selectedGameId}
            onSelectGame={setSelectedGameId}
            learnedGames={progress.learnedGames}
            onToggleLearned={handleToggleLearned}
            onPlaySolo={openSoloPlay}
            onQuickMatch={handleQuickMatch}
            onPracticeControls={openControlsWithDrill}
          />
        )}

        {view === 'controls' && (
          <ControlsLabView
            initialGameId={selectedGameId}
            initialDrill={selectedDrill}
            bestReactionMs={progress.bestReactionMs}
            bestNavSeconds={progress.bestNavSeconds}
            bestComboStreak={progress.bestComboStreak}
            bestTrackingPct={progress.bestTrackingPct}
            bestCps={progress.bestCps}
            bestPrecisionScore={progress.bestPrecisionScore}
            bestDodgeSeconds={progress.bestDodgeSeconds}
            completedDrills={progress.completedDrills}
            onRecordReaction={handleRecordReaction}
            onRecordNav={handleRecordNav}
            onRecordCombo={handleRecordCombo}
            onRecordTracking={handleRecordTracking}
            onRecordCps={handleRecordCps}
            onRecordPrecision={handleRecordPrecision}
            onRecordDodge={handleRecordDodge}
            onPlayGame={openSoloPlay}
          />
        )}

        {view === 'multiplayer' && (
          <MultiplayerLobby
            connectionState={mp.connectionState}
            onlineCount={mp.onlineCount}
            rooms={mp.rooms}
            playerName={playerName}
            errorMessage={mp.errorMessage}
            onUpdateName={handleUpdateName}
            onCreateRoom={(gameId, name, isPrivate) => mp.createRoom(gameId, name, isPrivate)}
            onJoinRoom={(code, asSpectator) => mp.joinRoom(code, asSpectator)}
            onQuickMatch={handleQuickMatch}
            onRefresh={mp.refreshLobby}
            onPlaySolo={openSoloPlay}
          />
        )}

        {view === 'play' && (
          <GameArena
            gameId={selectedGameId}
            activeRoom={mp.activeRoom}
            playerName={playerName}
            soundMuted={progress.soundMuted}
            onToggleMute={handleToggleMute}
            onBack={() => navigate('home')}
            onOpenLearn={openLearn}
            onQuickMatch={handleQuickMatch}
            onRecordMatch={handleRecordMatch}
            paddleTickRef={paddleTickRef}
            onSendMove={mp.sendMove}
            onSendPaddleInput={mp.sendPaddleInput}
            onSendChat={mp.sendChat}
            onRequestRematch={mp.requestRematch}
            onLeaveRoom={handleLeaveRoom}
            errorMessage={mp.errorMessage}
          />
        )}
      </main>

      <footer className="border-t border-line mt-16">
        <div className="max-w-[1240px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-subtle">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/Vortex_Esports_Emblem_89044306.png"
              alt="Vortex E Sports logo"
              className="h-6 w-auto aspect-[16/9] object-cover rounded bg-black shrink-0"
            />
            <p>Vortex E Sports · Learn games, practice controls, play live online.</p>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => navigate('home')} className="hover:text-ink cursor-pointer">
              Games
            </button>
            <button type="button" onClick={() => navigate('learn')} className="hover:text-ink cursor-pointer">
              Learn
            </button>
            <button type="button" onClick={() => navigate('controls')} className="hover:text-ink cursor-pointer">
              Controls
            </button>
            <button type="button" onClick={() => navigate('multiplayer')} className="hover:text-ink cursor-pointer">
              Multiplayer
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
